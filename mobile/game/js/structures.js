/**
 * structures.js  새 파일
 * 역할: 마을과 지하 유적: 어디에 있는지 정하고, 블록 목록을 만들고, 상자 안 보물과 몬스터 소환석을 맡는다.
 * 자리는 세계 씨앗으로 정하므로 언제 다시 와도 같은 곳에 있다.
 * 사용처: world.js가 청크를 만들 때 stampStructures()로 건물을 세우고, chests.js가 보물을, travel.js·survival.js가 findNearest()로 자리를 묻는다.
 */
import { CONFIG } from './config.js';                              // 설정값
import { state } from './state.js';                                // 게임 상태
import { BLOCK_ID } from './blocks.js';                            // 블록 번호
import { getAltar } from './dimensions.js';                        // 별의 제단 자리 (마을과 겹치지 않게)
import { getTerrainHeight, getGeneratedBlock, hashToUnit } from './terrain.js'; // 땅 높이·원래 블록·자리마다 정해진 난수

const villages = new Map();                                        // 칸 → 마을 (한 번 찾으면 기억)
const dungeons = new Map();                                        // 칸 → 지하 유적

/**
 * 어느 칸의 마을을 찾는다. 평평하고 물이 아닌 자리를 고른다.
 * @param {number} cellX - 마을 칸 번호 x
 * @param {number} cellZ - 마을 칸 번호 z
 * @returns {{x:number,y:number,z:number,key:string}|null} 마을 가운데 (없으면 null)
 */
function getVillageInCell(cellX, cellZ) {
  const key = `${cellX},${cellZ}`;                                 // 칸 이름
  if (villages.has(key)) return villages.get(key);                 // 이미 찾음
  const isHome = cellX === 0 && cellZ === 0;                       // 시작한 칸
  let best = null;                                                 // 가장 좋은 자리
  if (isHome || hashToUnit(cellX, 0, cellZ, 120) < CONFIG.VILLAGE_CHANCE) { // 있을 칸이면
    for (let i = 0; i < 26; i++) {                                 // 후보 26곳
      const x = Math.round((cellX + 0.2 + hashToUnit(cellX, i, cellZ, 121) * 0.6) * CONFIG.VILLAGE_CELL); // 칸 안쪽
      const z = Math.round((cellZ + 0.2 + hashToUnit(cellX, i, cellZ, 122) * 0.6) * CONFIG.VILLAGE_CELL); // 마을 가운데 z
      const heights = [[0, 0], [0, -11], [-11, 0], [11, 0], [-8, 11], [8, 11], [0, 14], [-8, -8], [8, -8]].map(([dx, dz]) => getTerrainHeight(x + dx, z + dz)); // 집이 설 자리들의 높이
      const low = Math.min(...heights);                            // 가장 낮은 곳·높은 곳
      const high = Math.max(...heights);                           // 가장 높은 곳
      if (low <= CONFIG.SEA_LEVEL || high >= CONFIG.SNOW_HEIGHT) continue; // 물가·눈 산은 빼고
      if (Math.hypot(getAltar().x - x, getAltar().z - z) < 34) continue; // 별의 제단과 겹치면 뺌
      const score = high - low;                                    // 평평할수록 좋음
      if (score <= 6 && (!best || score < best.score)) best = { x, y: heights[0], z, key, score }; // 더 좋으면 바꿈
    }
  }
  villages.set(key, best);                                         // 기억
  return best;                                                     // 결과
}

/**
 * 어느 칸의 지하 유적을 찾는다.
 * @returns {{x:number,y:number,z:number,key:string,kind:string}|null} 방 바닥 가운데와 나오는 몬스터
 */
function getDungeonInCell(cellX, cellZ) {
  const key = `${cellX},${cellZ}`;                                 // 칸 이름
  if (dungeons.has(key)) return dungeons.get(key);                 // 이미 찾음
  let found = null;                                                // 결과
  if (hashToUnit(cellX, 0, cellZ, 130) < CONFIG.DUNGEON_CHANCE) {  // 있을 칸이면
    const cell = CONFIG.DUNGEON_CELL;                              // 칸 크기
    const x = cellX * cell + 8 + Math.floor(hashToUnit(cellX, 1, cellZ, 131) * (cell - 16)); // 칸 안쪽 자리
    const z = cellZ * cell + 8 + Math.floor(hashToUnit(cellX, 1, cellZ, 132) * (cell - 16)); // 유적 가운데 z
    const ground = Math.min(...[[0, 0], [4, 4], [-4, 4], [4, -4], [-4, -4]].map(([dx, dz]) => getTerrainHeight(x + dx, z + dz))); // 위쪽 땅 높이
    const highest = ground - 9;                                    // [NEW] 방이 들어갈 수 있는 가장 높은 바닥
    const lowest = CONFIG.DUNGEON_MIN_Y;                           // [NEW] 가장 깊은 바닥
    found = { x, y: lowest + Math.floor(hashToUnit(cellX, 2, cellZ, 133) * (highest - lowest + 1)), z, key, kind: ['zombie', 'skeleton', 'spider'][Math.floor(hashToUnit(cellX, 3, cellZ, 134) * 3)] }; // [NEW] 그 사이 아무 깊이
  }
  dungeons.set(key, found);                                        // 기억
  return found;                                                    // 결과
}

/** 주변 칸의 건물들을 모은다. */
function collectNear({ find, cell }, x, z, reach) {
  const list = [];                                                 // 결과
  for (let cz = Math.floor((z - reach) / cell); cz <= Math.floor((z + reach) / cell); cz++) { // 세로 칸
    for (let cx = Math.floor((x - reach) / cell); cx <= Math.floor((x + reach) / cell); cx++) { // 가로 칸
      const place = find(cx, cz);                                  // 이 칸에 있나
      if (place && Math.abs(place.x - x) <= reach && Math.abs(place.z - z) <= reach) list.push(place); // 가까우면 담음
    }
  }
  return list;                                                     // 알려 줌
}

/** 가까운 마을들 */
export function getVillagesNear(x, z, reach) {
  return collectNear({ find: getVillageInCell, cell: CONFIG.VILLAGE_CELL }, x, z, reach); // 마을 칸에서 찾음
}

/** 가까운 지하 유적들 */
export function getDungeonsNear(x, z, reach) {
  return collectNear({ find: getDungeonInCell, cell: CONFIG.DUNGEON_CELL }, x, z, reach); // 유적 칸에서 찾음
}

/**
 * 가장 가까운 마을이나 유적을 찾는다.
 * @param {'village'|'dungeon'} kind - 찾을 것
 * @param {(place:object)=>boolean} [accept] - 이 조건에 맞는 것만
 */
export function findNearest(kind, x, z, accept = () => true) {
  const find = kind === 'village' ? getVillagesNear : getDungeonsNear; // 찾는 방법
  for (const reach of [60, 160, 420]) {                            // 가까운 곳부터 넓혀 가며
    const list = find(x, z, reach).filter(accept).sort((first, second) => Math.hypot(first.x - x, first.z - z) - Math.hypot(second.x - x, second.z - z)); // 가까운 순
    if (list.length > 0) return list[0];                           // 찾음
  }
  return null;                                                     // 없음
}

/** 마을 안인지 (나무를 심지 않으려고) */
export function isInVillage(x, z) {
  return getVillagesNear(x, z, CONFIG.VILLAGE_RADIUS).length > 0;  // 반지름 안에 마을이 있나
}

// 집 다섯 채: 가운데에서 떨어진 거리, 문이 보는 쪽(turn: 0 남 · 1 동 · 2 북 · 3 서), 안에 놓는 것
const HOUSES = [ // 집 자리와 모양
  { dx: 0, dz: -11, turn: 0, kind: 'smith' },                      // 대장간 (화로·작업대·상자)
  { dx: -11, dz: 0, turn: 1, kind: 'home' },                       // 살림집
  { dx: 11, dz: 0, turn: 3, kind: 'brew' },                        // 물약집
  { dx: -8, dz: 11, turn: 2, kind: 'home' },                       // 살림집
  { dx: 8, dz: 11, turn: 2, kind: 'store' },                       // 창고
];

/** 집 안 좌표(u 옆, v 앞)를 돌려서 세계 방향으로 바꾼다. */
function rotate(u, v, turn) {
  if (turn === 0) return [u, v];                                   // 남쪽 문
  if (turn === 1) return [v, -u];                                  // 동쪽 문
  if (turn === 2) return [-u, -v];                                 // 북쪽 문
  return [-v, u];                                                  // 서쪽 문
}

// 집 종류마다 안에 놓는 가구: [옆, 높이, 앞뒤, 블록]
const HOUSE_GOODS = {
  home: [[-2, 1, -2, 'bed'], [2, 1, -2, 'chest']],              // 살림집: 침대와 상자
  smith: [[-2, 1, -2, 'furnace'], [-1, 1, -2, 'furnace'], [1, 1, -2, 'craftingTable'], [2, 1, -2, 'chest']], // 대장간: 화로 둘·작업대·상자
  brew: [[-2, 1, -2, 'brewingStand'], [0, 1, -2, 'glowRock'], [2, 1, -2, 'craftingTable']], // 물약집: 솥·빛나는 돌·작업대
  store: [[-2, 1, -2, 'hayBlock'], [-2, 2, -2, 'hayBlock'], [-1, 1, -2, 'hayBlock'], [2, 1, -2, 'chest']], // 창고: 건초와 상자
};

/** 집에 창문·문·횃불을 달고, 종류에 맞는 가구를 놓는다. at은 집 방향에 맞게 놓는 함수 */
function furnishHouse(house, at) {
  [[-3, 0], [3, 0], [-2, 3], [2, 3], [0, -3]].forEach(([side, depth]) => at(side, 2, depth, BLOCK_ID.glass)); // 창문
  const door = house.turn % 2 === 0 ? BLOCK_ID.doorClosedX : BLOCK_ID.doorClosedZ; // 문이 보는 쪽
  at(0, 1, 3, door);                                               // 문 두 칸
  at(0, 2, 3, door);                                               // 위 칸
  at(2, 1, 2, BLOCK_ID.torch);                                     // 안을 밝히는 횃불
  HOUSE_GOODS[house.kind].forEach(([side, dy, depth, key]) => at(side, dy, depth, BLOCK_ID[key])); // 집 종류마다 다른 가구
}

/** 집의 한 기둥(바닥·벽·지붕)을 아래에서 위로 쌓는다. */
function buildHouseColumn({ side, depth, roof }, at) {
  const isWall = Math.abs(side) === 3 || Math.abs(depth) === 3;       // 벽 자리인가
  const isCorner = Math.abs(side) === 3 && Math.abs(depth) === 3;     // 모서리인가
  at(side, 0, depth, isWall ? BLOCK_ID.stone : BLOCK_ID.planks);      // 바닥
  for (let dy = -1; dy >= -5; dy--) at(side, dy, depth, BLOCK_ID.dirt); // 바닥 아래를 메움
  for (let dy = 1; dy <= 3; dy++) {                            // 벽과 기둥
    if (isWall) at(side, dy, depth, isCorner ? BLOCK_ID.wood : BLOCK_ID.planks); // 벽 자리에만 놓음
  }
  const top = 4 + 3 - Math.abs(depth);                             // 박공지붕: 가운데로 갈수록 높음
  for (let dy = 4; dy < top; dy++) {                           // 지붕 밑 세모 벽
    if (Math.abs(side) === 3) at(side, dy, depth, BLOCK_ID.planks); // 양쪽 끝 벽에만 놓음
  }
  at(side, top, depth, roof);                                         // 지붕
}

/** 집 한 채의 블록을 적는다. */
function buildHouse(village, house, put) {
  const cx = village.x + house.dx;                                 // 집 가운데
  const cz = village.z + house.dz;                                 // 앞뒤 가운데
  const y = getTerrainHeight(cx, cz);                              // 바닥 높이
  const roof = house.kind === 'home' ? BLOCK_ID.wood : house.kind === 'smith' ? BLOCK_ID.stone : BLOCK_ID.brick; // 지붕 재료
  const at = (side, dy, depth, id) => {                            // 돌려서 놓기
    const [dx, dz] = rotate(side, depth, house.turn);              // 집 방향에 맞게 돌림
    put(cx + dx, y + dy, cz + dz, id);                             // 그 자리에 놓음
  };
  for (let side = -3; side <= 3; side++) {                                  // 옆으로
    for (let depth = -3; depth <= 4; depth++) {                                // 앞뒤로 (4는 문 앞 디딤돌 줄)
      for (let dy = 1; dy <= 8; dy++) at(side, dy, depth, BLOCK_ID.air);  // 자리를 비움
      if (depth === 4) {                                           // 문 앞 디딤돌
        if (side === 0) {                                          // 문 바로 앞이면
          at(0, 0, 4, BLOCK_ID.stone);                             // 돌을 놓고
          for (let dy = -1; dy >= -3; dy--) at(0, dy, 4, BLOCK_ID.dirt); // 아래는 흙으로 메움
        }
        continue;                                                  // 다음으로 넘어감
      }
      buildHouseColumn({ side, depth, roof }, at);                  // 바닥·벽·지붕
    }
  }
  furnishHouse(house, at);                                          // 창문·문·가구
}

/** 문 앞에서 광장까지 흙길을 깐다. */
function buildPath(village, house, put) {
  const [fx, fz] = rotate(0, 4, house.turn);                       // 문 앞 자리
  const x0 = village.x + house.dx + fx;                            // 길 시작
  const z0 = village.z + house.dz + fz;                            // 앞뒤 시작
  const steps = Math.max(Math.abs(x0 - village.x), Math.abs(z0 - village.z)); // 칸 수
  for (let i = 0; i <= steps; i++) {                               // 한 칸씩
    const x = Math.round(x0 + (village.x - x0) * (i / steps));     // 길 위 자리
    const z = Math.round(z0 + (village.z - z0) * (i / steps));     // 앞뒤 자리
    for (let lane = 0; lane <= 1; lane++) {                                 // 두 칸 너비
      const px = house.turn % 2 === 0 ? x + lane : x;              // 옆 칸
      const pz = house.turn % 2 === 0 ? z : z + lane;              // 앞뒤 자리
      const y = getTerrainHeight(px, pz);                          // 땅 높이
      put(px, y, pz, hashToUnit(px, 5, pz, 124) < 0.55 ? BLOCK_ID.dirt : BLOCK_ID.stone); // 흙과 돌을 섞음
      put(px, y + 1, pz, BLOCK_ID.air);                            // 위의 풀을 치움
    }
  }
}

/** 우물·등불·밭을 짓는다. */
function buildSquare(village, put) {
  const { x, z } = village;                                        // 광장 가운데
  const y = getTerrainHeight(x, z);                                // 땅 높이
  for (let dx = -2; dx <= 2; dx++) {                               // 우물 5×5
    for (let dz = -2; dz <= 2; dz++) { // 앞뒤로
      const ring = Math.max(Math.abs(dx), Math.abs(dz));           // 가운데에서 몇 번째 테두리
      for (let dy = 1; dy <= 5; dy++) put(x + dx, y + dy, z + dz, BLOCK_ID.air); // 자리를 비움
      for (let dy = -1; dy >= -4; dy--) put(x + dx, y + dy, z + dz, ring === 0 && dy >= -2 ? BLOCK_ID.water : BLOCK_ID.stone); // 바닥과 우물 속
      put(x + dx, y, z + dz, ring === 0 ? BLOCK_ID.water : BLOCK_ID.stone); // 윗면
      if (ring === 1) put(x + dx, y + 1, z + dz, Math.abs(dx) === 1 && Math.abs(dz) === 1 ? BLOCK_ID.fence : BLOCK_ID.air); // 기둥 네 개
      if (ring === 1 && Math.abs(dx) === 1 && Math.abs(dz) === 1) put(x + dx, y + 2, z + dz, BLOCK_ID.fence); // 기둥 위 칸
      if (ring <= 1) put(x + dx, y + 3, z + dz, ring === 0 ? BLOCK_ID.crystalLamp : BLOCK_ID.planks); // 우물 지붕과 등불
    }
  }
  [[-6, -6], [6, -6], [-5, 6], [5, 6]].forEach(([dx, dz]) => {     // 등불 네 개
    const ground = getTerrainHeight(x + dx, z + dz);               // 땅 높이
    put(x + dx, ground, z + dz, BLOCK_ID.stone);                   // 받침
    put(x + dx, ground + 1, z + dz, BLOCK_ID.fence);               // 기둥
    put(x + dx, ground + 2, z + dz, BLOCK_ID.fence);               // 기둥 위 칸
    put(x + dx, ground + 3, z + dz, BLOCK_ID.glowRock);            // 빛나는 돌
  });
  const fieldY = getTerrainHeight(x, z + 14);                      // 밭 높이
  for (let dx = -3; dx <= 3; dx++) {                               // 밭 7×5
    for (let dz = 12; dz <= 16; dz++) { // 앞뒤로
      const isEdge = Math.abs(dx) === 3 || dz === 12 || dz === 16; // 테두리
      for (let dy = -1; dy >= -4; dy--) put(x + dx, fieldY + dy, z + dz, BLOCK_ID.dirt); // 아래를 메움
      for (let dy = 1; dy <= 6; dy++) put(x + dx, fieldY + dy, z + dz, BLOCK_ID.air); // 위를 비움
      put(x + dx, fieldY, z + dz, isEdge ? BLOCK_ID.wood : dx === 0 ? BLOCK_ID.water : BLOCK_ID.farmland); // 나무 테두리·물길·농지
      if (!isEdge && dx !== 0) put(x + dx, fieldY + 1, z + dz, BLOCK_ID[`wheat${Math.floor(hashToUnit(dx, dz, 3, 125) * 4)}`]); // 밀 (자란 정도는 제각각)
    }
  }
}

/** 지하 유적 방 하나를 짓는다. */
function buildDungeon(room, put) {
  for (let dx = -4; dx <= 4; dx++) {                               // 9×9 (벽 포함)
    for (let dz = -4; dz <= 4; dz++) { // 앞뒤로
      for (let dy = 0; dy <= 5; dy++) {                            // 바닥부터 천장까지
        const x = room.x + dx;                                     // 자리
        const y = room.y + dy;                                     // 높이
        const z = room.z + dz;                                     // 앞뒤
        const isSide = Math.abs(dx) === 4 || Math.abs(dz) === 4;   // 벽
        if (!isSide && dy > 0 && dy < 5) {                         // 방 안은 비움
          put(x, y, z, BLOCK_ID.air);                              // 빈칸으로
          continue;                                                // 다음으로 넘어감
        }
        if (isSide && (dy === 1 || dy === 2) && Math.abs(dx) !== Math.abs(dz) && getGeneratedBlock(x, y, z) === BLOCK_ID.air) { // 동굴과 닿으면 들어가는 구멍
          put(x, y, z, BLOCK_ID.air);                              // 빈칸으로
          continue;                                                // 다음으로 넘어감
        }
        put(x, y, z, hashToUnit(x, y, z, 135) < 0.7 ? BLOCK_ID.mossBrick : BLOCK_ID.stone); // 이끼 벽돌과 돌
      }
    }
  }
  put(room.x, room.y + 1, room.z, BLOCK_ID.spawner);               // 가운데 소환석
  getDungeonChests(room).forEach(([x, y, z]) => put(x, y, z, BLOCK_ID.chest)); // 보물 상자
}

/** 지하 유적의 상자 자리 */
function getDungeonChests(room) {
  const side = hashToUnit(room.x, 0, room.z, 136) < 0.5 ? 1 : -1;  // 어느 쪽 벽에 둘지
  return [[room.x + 3 * side, room.y + 1, room.z - 1], [room.x - 1, room.y + 1, room.z - 3 * side]]; // 두 개
}

/** 블록 목록을 청크마다 나눠 담는다. (한 번 만들면 기억) */
function getBlocksByChunk(place, build) {
  if (place.blocks) return place.blocks;                           // 이미 만듦
  const cells = new Map();                                         // 자리 → 블록 (나중에 놓은 것이 이김)
  build((x, y, z, id) => {                                         // 짓기
    if (y > CONFIG.WORLD_BOTTOM_Y && y < CONFIG.WORLD_HEIGHT) cells.set(`${x},${y},${z}`, [x, y, z, id]); // 세계 높이 안이면 담음
  });
  place.blocks = new Map();                                        // 청크 → 목록
  place.chests = [];                                               // 상자 자리
  cells.forEach((cell) => {                                        // 자리마다
    const key = `${Math.floor(cell[0] / CONFIG.CHUNK_SIZE)},${Math.floor(cell[2] / CONFIG.CHUNK_SIZE)}`; // 어느 청크
    if (!place.blocks.has(key)) place.blocks.set(key, []);         // 처음이면 새 목록
    place.blocks.get(key).push(cell);                              // 담기
    if (cell[3] === BLOCK_ID.chest) place.chests.push(`${cell[0]},${cell[1]},${cell[2]}`); // 상자면 기억
  });
  return place.blocks;                                             // 결과
}

/** 마을의 블록 */
function getVillageBlocks(village) {
  return getBlocksByChunk(village, (put) => {                      // 처음이면 지음
    HOUSES.forEach((house) => buildPath(village, house, put));     // 길
    buildSquare(village, put);                                     // 우물·등불·밭
    HOUSES.forEach((house) => buildHouse(village, house, put));    // 집
  });
}

/**
 * 청크에 걸친 마을·유적 블록을 하나씩 알려 준다. (world.js가 청크를 만들 때 부름)
 * @param {number} cx - 청크 x
 * @param {number} cz - 청크 z
 * @param {(x:number,y:number,z:number,id:number)=>void} write - 블록을 적는 함수
 */
export function stampStructures(cx, cz, write) {
  const x = (cx + 0.5) * CONFIG.CHUNK_SIZE;                        // 청크 가운데
  const z = (cz + 0.5) * CONFIG.CHUNK_SIZE;                        // 앞뒤 가운데
  const key = `${cx},${cz}`;                                       // 청크 이름
  getDungeonsNear(x, z, 14).forEach((room) => (getBlocksByChunk(room, (put) => buildDungeon(room, put)).get(key) || []).forEach((cell) => write(...cell))); // 지하 유적
  getVillagesNear(x, z, 30).forEach((village) => (getVillageBlocks(village).get(key) || []).forEach((cell) => write(...cell))); // 마을
}

/** 마을 주민이 서 있을 자리 다섯 곳 (집 문 앞) */
export function getVillagerSpots(village) {
  return HOUSES.map((house) => {                                   // 문 앞 한 칸 더
    const [fx, fz] = rotate(0, 5, house.turn);                     // 집 방향에 맞게 돌림
    return { x: village.x + house.dx + fx, z: village.z + house.dz + fz }; // 세계 자리로 바꿈
  });
}

// 상자에 들어 있을 수 있는 것: [이름, 최소, 최대, 들어 있을 확률]
const LOOT = { // 상자에 든 물건 [이름, 최소, 최대, 나올 확률]
  village: [['bread', 1, 4, 0.8], ['apple', 1, 4, 0.6], ['wheat', 3, 9, 0.6], ['ironIngot', 1, 4, 0.5], ['emerald', 1, 3, 0.45], ['seeds', 2, 6, 0.5], ['torch', 2, 8, 0.5], ['goldIngot', 1, 2, 0.2], ['treasureMap', 1, 1, 0.35]], // 마을 상자
  dungeon: [['arrow', 4, 16, 0.6], ['ironIngot', 2, 6, 0.7], ['goldIngot', 1, 5, 0.55], ['diamond', 1, 2, 0.3], ['lapis', 2, 8, 0.5], ['redDust', 2, 8, 0.45], ['string', 2, 6, 0.5], ['bread', 1, 3, 0.5], ['goldenApple', 1, 1, 0.3], ['voidPearl', 1, 2, 0.25], ['starShard', 1, 2, 0.25], ['potionHeal', 1, 1, 0.35], ['potionStrength', 1, 1, 0.25], ['emerald', 1, 4, 0.4], ['ironSword', 1, 1, 0.25]], // 유적 상자
};

/**
 * 이 자리가 마을이나 유적의 상자인지 알려 준다.
 * @param {string} blockKey - 'x,y,z'
 * @returns {'village'|'dungeon'|null} 상자 종류
 */
export function getLootKind(blockKey, dimension = state.dimension) {
  if (dimension !== 'over') return null;                           // 지상에만 있음
  const [x, , z] = blockKey.split(',').map(Number);                // 자리
  const villages = getVillagesNear(x, z, 24);                      // 가까운 마을들
  const isVillageChest = villages.some((village) => {              // 그 마을의 상자인지
    getVillageBlocks(village);                                     // 상자 자리를 먼저 계산
    return village.chests.includes(blockKey);                      // 목록에 있으면 마을 상자
  });
  if (isVillageChest) return 'village';                            // 마을 상자
  const rooms = getDungeonsNear(x, z, 8);                          // 가까운 유적들
  const isDungeonChest = rooms.some((room) => {                    // 그 유적의 상자인지
    getBlocksByChunk(room, (put) => buildDungeon(room, put));      // 상자 자리를 먼저 계산
    return room.chests.includes(blockKey);                         // 목록에 있으면 유적 상자
  });
  if (isDungeonChest) return 'dungeon';                            // 유적 상자
  return null;                                                     // 내가 놓은 상자
}

/** 상자 안 보물을 뽑는다: [[이름, 개수], …] */
export function rollLoot(kind) {
  return LOOT[kind].filter(([, , , chance]) => Math.random() < chance) // 들어 있을 것만
    .map(([key, min, max]) => [key, min + Math.floor(Math.random() * (max - min + 1))]); // 개수 정하기
}
