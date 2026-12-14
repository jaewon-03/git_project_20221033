/**
 * world.js
 * 역할: 청크(16×16 기둥 묶음)에 블록을 담고, 블록 읽기·바꾸기와 청크 생성·정리를 맡는다.
 * 사용처: 다른 js 파일이 import 해서 쓴다. (시작은 main.js)
 */

import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { scene } from './scene.js'; // 3D 무대(scene.js)에서 가져옵니다.
import { BLOCK_ID } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다.
import { getTerrainHeight, getGeneratedBlock } from './terrain.js'; // 지형 생성(terrain.js)에서 가져옵니다.
import { buildChunkMesh } from './mesher.js'; // 청크 그리기(mesher.js)에서 가져옵니다.
import { scheduleSave } from './storage.js'; // 저장(storage.js)에서 가져옵니다.

// 블록 수천 개를 하나씩 물체로 만들면 매우 느리므로, 16×16 기둥 묶음(청크)마다 숫자 배열에 담습니다.
export const chunks = new Map(); // 청크 키("cx,cz") → 청크 정보 { cx, cz, blocks, mesh }
// 사람이 바꾼 블록만 따로 기억합니다. 청크를 정리했다가 다시 만들어도 설치·파괴한 블록이 남게 하려고요.
export const changedBlocks = new Map(); // 블록 좌표 키("x,y,z") → 블록 번호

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
 * 월드 좌표 (x, y, z)의 블록 번호를 구한다. 아직 없는 청크는 노이즈 규칙으로 계산한다.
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
  for (let localZ = 0; localZ < size; localZ++) {                            // 앞뒤로 한 줄씩
    for (let localX = 0; localX < size; localX++) {                          // 좌우로 한 칸씩
      const worldX = cx * size + localX;                                     // 월드 x 좌표입니다.
      const worldZ = cz * size + localZ;                                     // 월드 z 좌표입니다.
      const height = getTerrainHeight(worldX, worldZ);                       // 이 기둥 높이는 한 번만 계산합니다. (PERF)
      for (let y = 0; y <= height; y++) {                                    // 바닥부터 땅 높이까지
        blocks[getBlockIndex(localX, y, localZ)] = getGeneratedBlock(worldX, y, worldZ); // 블록을 채웁니다.
      }
    }
  }
  applyChangedBlocks(cx, cz, blocks);                                        // 사람이 바꿔 둔 블록을 덮어씁니다.
  const chunk = { cx, cz, blocks, mesh: null };                              // 청크 정보입니다. 그림(mesh)은 아직 없습니다.
  chunks.set(`${cx},${cz}`, chunk);                                          // 목록에 넣습니다.
  return chunk;                                                              // 만든 청크를 돌려줍니다.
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
  });
}

/**
 * 청크를 정리한다. 그림을 무대에서 빼고 메모리를 풀어 준다. (데이터도 지운다)
 * @param {object} chunk - 정리할 청크
 */
export function removeChunk(chunk) {
  if (chunk.mesh) {                                             // 그림이 있으면
    scene.remove(chunk.mesh);                                   // 무대에서 빼고
    chunk.mesh.geometry.dispose();                              // 그래픽 카드 메모리를 풉니다. (재질은 모든 청크가 같이 쓰므로 그대로 둠)
  }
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
    for (let dx = -distance; dx <= distance; dx++) {            //
      if (dx * dx + dz * dz > distance * distance + 1) continue; // 네모 대신 둥글게 만들어 모서리 낭비를 줄입니다.
      const cx = center.cx + dx;                                // 청크 번호입니다.
      const cz = center.cz + dz;                                //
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
 * (x, y, z) 블록을 바꾸고, 그 블록이 닿아 있는 청크 그림을 다시 만든다.
 * @param {number} x - 월드 x(정수)
 * @param {number} y - 월드 y(정수)
 * @param {number} z - 월드 z(정수)
 * @param {number} blockId - 바꿀 블록 번호 (0이면 지우기)
 * @returns {boolean} 바꿨으면 true
 */
export function setBlock(x, y, z, blockId) {
  if (y < 0 || y >= CONFIG.WORLD_HEIGHT) return false;          // 세계 높이 밖에는 놓을 수 없습니다.
  const coords = toChunkCoords(x, z);                           // 어느 청크인지 찾습니다.
  const chunk = chunks.get(coords.key);                         // 그 청크입니다.
  if (!chunk) return false;                                     // 만들어지지 않은 곳은 바꾸지 않습니다.
  chunk.blocks[getBlockIndex(coords.localX, y, coords.localZ)] = blockId; // 블록 번호를 바꿉니다.
  const blockKey = toBlockKey(x, y, z);                         // 바꾼 자리의 키입니다.
  if (blockId === getGeneratedBlock(x, y, z)) changedBlocks.delete(blockKey); // 원래 지형과 같아졌으면 기억할 필요가 없습니다.
  else changedBlocks.set(blockKey, blockId);                    // 다르면 바꾼 블록으로 기억합니다.
  scheduleSave();                                               // 조금 뒤에 저장합니다.
  const touchedKeys = new Set();                                // 다시 그릴 청크 목록입니다. (같은 청크를 두 번 그리지 않게 Set)
  for (const dx of [-1, 0, 1]) {                                // 바뀐 블록과 그 옆 칸이 속한 청크를 모두 모읍니다.
    for (const dz of [-1, 0, 1]) touchedKeys.add(toChunkCoords(x + dx, z + dz).key); // 청크 경계면 옆 청크도 면·그늘이 바뀌기 때문입니다.
  }
  touchedKeys.forEach((key) => {                                // 모은 청크마다
    const touchedChunk = chunks.get(key);                       // 청크를 꺼내서
    if (touchedChunk) buildChunkMesh(touchedChunk);             // 있으면 다시 그립니다.
  });
  return true;                                                  // 바꿨다고 알려 줍니다.
}

/**
 * (x, z) 기둥에서 가장 위 블록 바로 위 높이를 찾는다. (사람이 쌓은 블록도 반영)
 * @returns {number} 서 있을 수 있는 높이(발 위치)
 */
export function findSurfaceY(x, z) {
  for (let y = CONFIG.WORLD_HEIGHT - 1; y >= 0; y--) {                         // 위에서부터 내려오며
    if (getBlock(x, y, z) !== BLOCK_ID.air) return y + 1;                     // 처음 만나는 블록 바로 위입니다.
  }
  return 0;                                                                    // 블록이 없으면 바닥입니다.
}
