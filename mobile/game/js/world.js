/**
 * world.js
 * 역할: 청크(16×16 기둥 묶음)에 블록을 담고, 블록 읽기·바꾸기와 청크 생성·정리를 맡는다.
 * 사용처: 다른 js 파일이 import 해서 쓴다. (시작은 main.js)
 */

import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { scene } from './scene.js'; // 3D 무대(scene.js)에서 가져옵니다.
import { BLOCK_ID, BLOCK_TYPES, isSolid, isLiquid } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다.
import { getTerrainHeight, getGeneratedBlock, getBlockInColumn, getTreeInCell, forEachTreeBlock, hashToUnit, createNoise2D } from './terrain.js'; // 지형 생성(terrain.js)에서 가져옵니다.
import { buildChunkMesh } from './mesher.js'; // 청크 그리기(mesher.js)에서 가져옵니다.
import { scheduleSave } from './storage.js'; // 저장(storage.js)에서 가져옵니다.

// 블록 수천 개를 하나씩 물체로 만들면 매우 느리므로, 16×16 기둥 묶음(청크)마다 숫자 배열에 담습니다.
export const chunks = new Map(); // 청크 키("cx,cz") → 청크 정보 { cx, cz, blocks, mesh, waterMesh }
// 사람이 바꾼 블록만 따로 기억합니다. 청크를 정리했다가 다시 만들어도 설치·파괴한 블록이 남게 하려고요.
export const changedBlocks = new Map(); // 블록 좌표 키("x,y,z") → 블록 번호
export const lightBlocks = new Set();   // 빛을 내는 블록(횃불) 좌표 키 목록. 횃불은 사람이 놓은 것뿐이라 바꾼 블록에서만 생깁니다.
export const growingBlocks = new Set(); // [NEW] 자라는 블록(묘목·밀) 좌표 키 목록. 심은 것뿐이라 바꾼 블록에서만 생깁니다. (plants.js가 씀)
const flowerNoise = createNoise2D(CONFIG.WORLD_SEED + 7); // 꽃밭이 모여 피는 곳을 정하는 노이즈

/**
 * 블록 좌표를 "x,y,z" 문자열 키로 만든다.
 */
export function toBlockKey(x, y, z) {
  return `${x},${y},${z}`; // 예: "10,5,-3"
}

/**
 * 월드 좌표를 청크 번호와 청크 안 좌표로 바꾼다. (좌표 변환은 이 함수 하나로만 한다)
 * @param {number} x - 월드 x(정수)
 * @param {number} z - 월드 z(정수)
 * @returns {{cx:number, cz:number, localX:number, localZ:number, key:string}}
 */
export function toChunkCoords(x, z) {
  const size = CONFIG.CHUNK_SIZE;                     // 청크 크기입니다.
  const cx = Math.floor(x / size);                    // 몇 번째 청크인지 (음수 좌표도 맞게 floor 사용)
  const cz = Math.floor(z / size);                    // z 방향 청크 번호입니다.
  const localX = x - cx * size;                       // 청크 안에서의 x (0~15)
  const localZ = z - cz * size;                       // 청크 안에서의 z (0~15)
  return { cx, cz, localX, localZ, key: `${cx},${cz}` }; // 청크 키는 "cx,cz" 문자열입니다.
}

/**
 * 청크 배열 안에서 (localX, y, localZ) 블록이 몇 번째 칸인지 구한다.
 */
export function getBlockIndex(localX, y, localZ) {
  const size = CONFIG.CHUNK_SIZE;                     // 청크 크기입니다.
  return localX + localZ * size + y * size * size;    // 한 층(16×16)씩 쌓인 순서입니다.
}

/**
 * 월드 좌표 (x, y, z)의 블록 번호를 구한다. 아직 없는 청크는 노이즈 규칙으로 계산한다. (나무는 청크를 만들 때만 생김)
 * @returns {number} 블록 번호 (0이면 공기)
 */
export function getBlock(x, y, z) {
  if (y < 0 || y >= CONFIG.WORLD_HEIGHT) return BLOCK_ID.air;   // 세계 높이 밖은 공기입니다.
  const coords = toChunkCoords(x, z);                           // 어느 청크인지 찾습니다.
  const chunk = chunks.get(coords.key);                         // 그 청크를 꺼냅니다.
  if (!chunk) {                                                  // 아직 안 만든(또는 정리한) 청크면
    const changed = changedBlocks.get(toBlockKey(x, y, z));     // 사람이 바꾼 블록이 먼저이고
    return changed !== undefined ? changed : getGeneratedBlock(x, y, z); // 없으면 원래 지형으로 답합니다.
  }
  return chunk.blocks[getBlockIndex(coords.localX, y, coords.localZ)]; // 저장된 블록 번호입니다.
}

/**
 * 청크 하나의 블록 데이터를 노이즈로 채워 만든다. (그림은 따로 buildChunkMesh가 만든다)
 * @returns {object} 만든 청크
 */
export function createChunk(cx, cz) {
  const size = CONFIG.CHUNK_SIZE;                                            // 청크 크기입니다.
  const blocks = new Uint8Array(size * size * CONFIG.WORLD_HEIGHT);          // 칸마다 블록 번호 1바이트(0~255)입니다.
  const heights = new Int16Array(size * size);                               // 기둥마다 땅 높이 (풀·꽃 심을 때 다시 씀)
  for (let localZ = 0; localZ < size; localZ++) {                            // 앞뒤로 한 줄씩
    for (let localX = 0; localX < size; localX++) {                          // 좌우로 한 칸씩
      const worldX = cx * size + localX;                                     // 월드 x 좌표입니다.
      const worldZ = cz * size + localZ;                                     // 월드 z 좌표입니다.
      const height = getTerrainHeight(worldX, worldZ);                       // 이 기둥 높이는 한 번만 계산합니다. (PERF)
      heights[localX + localZ * size] = height;                              // 기억해 둡니다.
      const top = Math.max(height, CONFIG.SEA_LEVEL);                        // 물이 차는 곳은 바다 높이까지 채웁니다.
      for (let y = 0; y <= top; y++) {                                       // 바닥부터 땅(또는 물) 높이까지
        blocks[getBlockIndex(localX, y, localZ)] = getBlockInColumn(worldX, y, worldZ, height); // 블록을 채웁니다.
      }
    }
  }
  plantTrees(cx, cz, blocks);                                                // 나무를 심습니다. (옆 청크 나무의 잎이 넘어오는 것도 포함)
  plantDecorations(cx, cz, blocks, heights);                                 // 잔디 위에 풀·꽃·버섯을 심습니다.
  applyChangedBlocks(cx, cz, blocks);                                        // 사람이 바꿔 둔 블록을 덮어씁니다.
  const chunk = { cx, cz, blocks, mesh: null, waterMesh: null };             // 청크 정보입니다. 물은 따로 반투명 그림(waterMesh)
  chunks.set(`${cx},${cz}`, chunk);                                          // 목록에 넣습니다.
  return chunk;                                                              // 만든 청크를 돌려줍니다.
}

/**
 * 이 청크에 걸치는 나무를 모두 찾아 블록을 채운다. 잎은 빈칸(공기)에만 둔다.
 * PERF: 나무 격자 칸만 확인하므로 청크마다 십여 번만 계산한다.
 */
function plantTrees(cx, cz, blocks) {
  const size = CONFIG.CHUNK_SIZE;                                  // 청크 크기입니다.
  const cell = CONFIG.TREE_CELL;                                   // 나무 격자 크기입니다.
  const minX = cx * size - 2;                                      // 잎이 2칸까지 넘어오므로 청크보다 2칸 넓게 봅니다.
  const maxX = cx * size + size + 1;                               //
  const minZ = cz * size - 2;                                      //
  const maxZ = cz * size + size + 1;                               //
  for (let cellZ = Math.floor(minZ / cell); cellZ <= Math.floor(maxZ / cell); cellZ++) { // 걸치는 격자 칸마다
    for (let cellX = Math.floor(minX / cell); cellX <= Math.floor(maxX / cell); cellX++) { //
      const tree = getTreeInCell(cellX, cellZ);                    // 그 칸의 나무입니다.
      if (!tree) continue;                                         // 없으면 다음 칸으로
      forEachTreeBlock(tree, (x, y, z, blockId) => {               // 나무 블록마다
        const localX = x - cx * size;                              // 이 청크 안 x
        const localZ = z - cz * size;                              // 이 청크 안 z
        if (localX < 0 || localX >= size || localZ < 0 || localZ >= size || y >= CONFIG.WORLD_HEIGHT) return; // 청크 밖이면 건너뜁니다.
        const index = getBlockIndex(localX, y, localZ);            // 배열 칸 번호입니다.
        if (blockId === BLOCK_ID.leaves && blocks[index] !== BLOCK_ID.air) return; // 잎은 빈칸에만 둡니다. (기둥·땅을 덮지 않게)
        blocks[index] = blockId;                                   // 블록을 둡니다.
      });
    }
  }
}

/**
 * 잔디 위 빈칸에 풀·꽃·버섯을 심는다. 좌표마다 같은 무작위 값을 써서 다시 만들어도 같은 자리에 난다.
 * 꽃은 꽃밭 노이즈가 높은 곳에 모여 피고, 버섯은 나뭇잎 그늘 아래에만 난다.
 */
function plantDecorations(cx, cz, blocks, heights) {
  const size = CONFIG.CHUNK_SIZE;                                         // 청크 크기
  for (let localZ = 0; localZ < size; localZ++) {                         // 기둥마다
    for (let localX = 0; localX < size; localX++) {                       // 하나씩 돌며
      const height = heights[localX + localZ * size];                     // 땅 높이
      if (height + 1 >= CONFIG.WORLD_HEIGHT) continue;                    // 세계 꼭대기면 건너뜀
      if (blocks[getBlockIndex(localX, height, localZ)] !== BLOCK_ID.grass) continue; // 맨 위가 잔디일 때만
      if (blocks[getBlockIndex(localX, height + 1, localZ)] !== BLOCK_ID.air) continue; // 위가 비어 있어야 (나무 기둥 자리 제외)
      const worldX = cx * size + localX;                                  // 월드 좌표
      const worldZ = cz * size + localZ;                                  // 세계 z 좌표
      const chance = hashToUnit(worldX, 0, worldZ, 11);                   // 이 칸의 무작위 값 (0~1)
      let shaded = false;                                                 // 머리 위에 나뭇잎이 있는지
      for (let dy = 2; dy <= 8 && height + dy < CONFIG.WORLD_HEIGHT; dy++) { // 위로 몇 칸
        if (blocks[getBlockIndex(localX, height + dy, localZ)] === BLOCK_ID.leaves) { shaded = true; break; } // 잎을 만나면 그늘
      }
      let plant = BLOCK_ID.air;                                           // 심을 것 (없으면 공기)
      if (shaded && chance < CONFIG.MUSHROOM_CHANCE) plant = BLOCK_ID.mushroom; // 그늘이면 가끔 버섯
      else if (flowerNoise(worldX * 0.05, worldZ * 0.05) > 0.45 && chance < CONFIG.FLOWER_CHANCE) { // 꽃밭이면 꽃
        plant = hashToUnit(worldX, 1, worldZ, 12) < 0.5 ? BLOCK_ID.flowerRed : BLOCK_ID.flowerYellow; // 빨강·노랑 반반
      } else if (chance < CONFIG.GRASS_CHANCE) plant = BLOCK_ID.tallGrass; // 그 밖에는 풀
      if (plant !== BLOCK_ID.air) blocks[getBlockIndex(localX, height + 1, localZ)] = plant; // 심습니다.
    }
  }
}

/**
 * 사람이 바꾼 블록 중 이 청크 안에 있는 것을 청크 데이터에 덮어쓴다.
 * PERF: 바꾼 블록 전체를 한 번 훑는다. 수천 개까지는 충분히 빠르다.
 */
export function applyChangedBlocks(cx, cz, blocks) {
  changedBlocks.forEach((blockId, key) => {                     // 바꾼 블록마다
    const [x, y, z] = key.split(',').map(Number);              // "x,y,z" 키를 숫자 3개로 나눕니다.
    const coords = toChunkCoords(x, z);                         // 어느 청크에 속하는지 봅니다.
    if (coords.cx !== cx || coords.cz !== cz) return;           // 이 청크가 아니면 건너뜁니다.
    blocks[getBlockIndex(coords.localX, y, coords.localZ)] = blockId; // 바꾼 블록으로 덮어씁니다.
    if (BLOCK_TYPES[blockId].light) lightBlocks.add(key);       // 저장된 횃불도 빛 목록에 넣습니다.
    if (BLOCK_TYPES[blockId].grows) growingBlocks.add(key);     // [NEW] 심어 둔 묘목·밀도 자라는 목록에 넣습니다.
  });
}

/**
 * 청크를 정리한다. 그림을 무대에서 빼고 메모리를 풀어 준다. (데이터도 지운다)
 * @param {object} chunk - 정리할 청크
 */
export function removeChunk(chunk) {
  [chunk.mesh, chunk.waterMesh].forEach((mesh) => {             // 땅 그림과 물 그림 둘 다
    if (!mesh) return;                                          // 없으면 건너뛰고
    scene.remove(mesh);                                         // 무대에서 빼고
    mesh.geometry.dispose();                                    // 그래픽 카드 메모리를 풉니다. (재질은 모든 청크가 같이 쓰므로 그대로 둠)
  });
  chunks.delete(`${chunk.cx},${chunk.cz}`);                     // 목록에서 지웁니다.
}

/**
 * 플레이어 주변에 필요한 청크는 만들고, 멀어진 청크는 정리한다. (매 프레임)
 * 가까운 청크부터 한 프레임에 CHUNKS_PER_FRAME개씩만 만들어 화면이 멈추지 않게 한다.
 * @param {number} budget - 이번에 새로 만들 수 있는 청크 수
 */
export function updateChunks(budget = CONFIG.CHUNKS_PER_FRAME) {
  const center = toChunkCoords(Math.floor(state.position.x), Math.floor(state.position.z)); // 플레이어가 있는 청크입니다.
  const distance = CONFIG.RENDER_DISTANCE;                      // 보여 줄 범위(청크)입니다.
  const missing = [];                                           // 아직 없는 청크 목록입니다.
  for (let dz = -distance; dz <= distance; dz++) {              // 주변 청크를 모두 봅니다.
    for (let dx = -distance; dx <= distance; dx++) {            // (좌우)
      if (dx * dx + dz * dz > distance * distance + 1) continue; // 네모 대신 둥글게 만들어 모서리 낭비를 줄입니다.
      const cx = center.cx + dx;                                // 청크 번호입니다.
      const cz = center.cz + dz;                                // (앞뒤)
      if (!chunks.has(`${cx},${cz}`)) missing.push({ cx, cz, order: dx * dx + dz * dz }); // 이미 있으면 다시 만들지 않습니다. (중복 방지)
    }
  }
  missing.sort((a, b) => a.order - b.order);                   // 가까운 청크부터 만듭니다.
  missing.slice(0, budget).forEach(({ cx, cz }) => buildChunkMesh(createChunk(cx, cz))); // 정해진 개수만 만들고 그립니다.
  const unloadDistance = distance + CONFIG.UNLOAD_MARGIN;      // 이보다 멀면 정리합니다.
  chunks.forEach((chunk) => {                                   // 있는 청크마다
    const far = Math.max(Math.abs(chunk.cx - center.cx), Math.abs(chunk.cz - center.cz)); // 몇 청크 떨어졌는지
    if (far > unloadDistance) removeChunk(chunk);               // 멀어졌으면 정리합니다.
  });
}

/**
 * 블록 데이터만 바꾸고(그림은 나중에), 다시 그려야 할 청크 키를 모은다.
 * @param {Set<string>} touchedKeys - 다시 그릴 청크 키를 모으는 곳
 * @returns {boolean} 바꿨으면 true
 */
function writeBlock(x, y, z, blockId, touchedKeys) {
  if (y < 0 || y >= CONFIG.WORLD_HEIGHT) return false;          // 세계 높이 밖에는 놓을 수 없습니다.
  const coords = toChunkCoords(x, z);                           // 어느 청크인지 찾습니다.
  const chunk = chunks.get(coords.key);                         // 그 청크입니다.
  if (!chunk) return false;                                     // 만들어지지 않은 곳은 바꾸지 않습니다.
  const index = getBlockIndex(coords.localX, y, coords.localZ);  // 배열 칸 번호
  const oldId = chunk.blocks[index];                            // 바꾸기 전 블록
  chunk.blocks[index] = blockId;                                // 블록 번호를 바꿉니다.
  if (BLOCK_TYPES[oldId].light) lightBlocks.delete(toBlockKey(x, y, z)); // 횃불을 치웠으면 빛 목록에서 빼고
  if (BLOCK_TYPES[blockId].light) lightBlocks.add(toBlockKey(x, y, z)); // 횃불을 놓았으면 넣습니다.
  if (BLOCK_TYPES[oldId].grows) growingBlocks.delete(toBlockKey(x, y, z)); // [NEW] 묘목·밀을 치웠으면 자라는 목록에서 빼고
  if (BLOCK_TYPES[blockId].grows) growingBlocks.add(toBlockKey(x, y, z)); // [NEW] 심었으면 넣습니다.
  // NOTE: 나무는 지형 공식(getGeneratedBlock)에 없어서, '원래와 같으면 지우기'를 하면 부순 나무가 다시 생깁니다. 그래서 바꾼 블록은 항상 기억합니다.
  changedBlocks.set(toBlockKey(x, y, z), blockId);              // 바꾼 블록으로 기억합니다.
  for (const dx of [-1, 0, 1]) {                                // 바뀐 블록과 그 옆 칸이 속한 청크를 모두 모읍니다.
    for (const dz of [-1, 0, 1]) touchedKeys.add(toChunkCoords(x + dx, z + dz).key); // 청크 경계면 옆 청크도 면·그늘이 바뀌기 때문입니다.
  }
  return true;                                                  // 바꿨다고 알려 줍니다.
}

/**
 * 모은 청크를 한 번씩만 다시 그리고 저장을 예약한다.
 */
function rebuildTouchedChunks(touchedKeys) {
  touchedKeys.forEach((key) => {                                // 모은 청크마다
    const touchedChunk = chunks.get(key);                       // 청크를 꺼내서
    if (touchedChunk) buildChunkMesh(touchedChunk);             // 있으면 다시 그립니다.
  });
  if (touchedKeys.size > 0) scheduleSave();                     // 조금 뒤에 저장합니다.
}

/**
 * (x, y, z) 블록을 바꾸고, 그 블록이 닿아 있는 청크 그림을 다시 만든다.
 * @param {number} x - 월드 x(정수)
 * @param {number} y - 월드 y(정수)
 * @param {number} z - 월드 z(정수)
 * @param {number} blockId - 바꿀 블록 번호 (0이면 지우기)
 * @returns {boolean} 바꿨으면 true
 */
export function setBlock(x, y, z, blockId) {
  const touchedKeys = new Set();                                // 다시 그릴 청크 목록입니다. (같은 청크를 두 번 그리지 않게 Set)
  const changed = writeBlock(x, y, z, blockId, touchedKeys);    // 데이터를 바꾸고
  rebuildTouchedChunks(touchedKeys);                            // 그림을 다시 만듭니다.
  return changed;                                               // 바꿨는지 알려 줍니다.
}

/**
 * [NEW] 여러 블록을 한꺼번에 바꾸고 청크는 한 번씩만 다시 그린다. (묘목이 나무로 자랄 때)
 * @param {Array<[number, number, number, number]>} list - [x, y, z, 블록번호] 목록
 * @returns {boolean} 하나라도 바꿨으면 true
 */
export function setBlocks(list) {
  const touchedKeys = new Set();                                // [NEW] 다시 그릴 청크 목록
  let changed = false;                                          // [NEW] 바꿨는지
  list.forEach(([x, y, z, blockId]) => { if (writeBlock(x, y, z, blockId, touchedKeys)) changed = true; }); // [NEW] 데이터만 먼저 모두 바꾸고
  rebuildTouchedChunks(touchedKeys);                            // [NEW] 그림은 청크마다 한 번만
  return changed;                                               // [NEW] 결과
}

/**
 * 빈칸 옆에 물이 있으면 물이 흘러들어 채운다. (바다 높이 아래만, 옆·아래로 번짐, 최대 칸 수 제한)
 * @returns {number} 채운 칸 수
 */
export function fillWaterAround(x, y, z) {
  const SIDES = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]]; // 물이 들어올 수 있는 방향 (옆 4칸과 위)
  const hasWaterNeighbor = (px, py, pz) => SIDES.some(([dx, dy, dz]) => isLiquid(getBlock(px + dx, py + dy, pz + dz))); // 옆이나 위에 물이 있는지
  if (y > CONFIG.SEA_LEVEL || getBlock(x, y, z) !== BLOCK_ID.air || !hasWaterNeighbor(x, y, z)) return 0; // 조건이 안 되면 그대로 둡니다.
  const touchedKeys = new Set();                                // 다시 그릴 청크입니다.
  const queue = [[x, y, z]];                                    // 채울 칸 목록 (너비 우선 탐색)
  const seen = new Set([toBlockKey(x, y, z)]);                  // 이미 본 칸입니다.
  let filled = 0;                                               // 채운 칸 수입니다.
  while (queue.length > 0 && filled < CONFIG.WATER_SPREAD_LIMIT) { // 정한 칸 수까지만
    const [cx, cy, cz] = queue.shift();                         // 앞에서 하나 꺼내서
    if (!writeBlock(cx, cy, cz, BLOCK_ID.water, touchedKeys)) continue; // 물로 채웁니다.
    filled += 1;                                                // 센 뒤
    for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0]]) { // 옆과 아래로 번집니다.
      const nx = cx + dx; const ny = cy + dy; const nz = cz + dz; // 이웃 칸입니다.
      const key = toBlockKey(nx, ny, nz);                       // 이웃 키입니다.
      if (seen.has(key) || ny < 0 || getBlock(nx, ny, nz) !== BLOCK_ID.air) continue; // 본 칸·막힌 칸은 건너뜁니다.
      seen.add(key);                                            // 봤다고 표시하고
      queue.push([nx, ny, nz]);                                 // 채울 목록에 넣습니다.
    }
  }
  rebuildTouchedChunks(touchedKeys);                            // 한꺼번에 다시 그립니다.
  return filled;                                                // 채운 칸 수를 알려 줍니다.
}

/**
 * (x, z) 기둥에서 가장 위 '딛을 수 있는' 블록 바로 위 높이를 찾는다. (사람이 쌓은 블록도 반영)
 * @returns {number} 서 있을 수 있는 높이(발 위치)
 */
export function findSurfaceY(x, z) {
  for (let y = CONFIG.WORLD_HEIGHT - 1; y >= 0; y--) {                         // 위에서부터 내려오며
    if (isSolid(getBlock(x, y, z))) return y + 1;                             // 처음 만나는 단단한 블록 바로 위입니다. 물은 건너뜁니다.
  }
  return 0;                                                                    // 블록이 없으면 바닥입니다.
}
