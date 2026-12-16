/**
 * terrain.js
 * 역할: 시드와 심플렉스 노이즈로 땅 높이를 정하고, 각 칸의 원래 블록을 정한다.
 * 사용처: 다른 js 파일이 import 해서 쓴다. (시작은 main.js)
 */

import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { BLOCK_ID } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다.

// 노이즈: 가까운 곳끼리는 비슷하고 먼 곳은 달라지는 "자연스러운 무작위" 값(-1~1)입니다. 산과 계곡 높이에 씁니다.

/**
 * 씨앗 숫자로 항상 같은 순서의 무작위 수(0~1)를 만드는 함수를 돌려준다. (mulberry32 방식)
 * @param {number} seed - 씨앗 숫자
 * @returns {function(): number} 부를 때마다 0 이상 1 미만의 수를 주는 함수
 */
export function createRandom(seed) {
  let value = seed >>> 0;                                // 32비트 양의 정수로 바꿉니다.
  return function random() { // 부를 때마다 다음 난수를 주는 함수
    value = (value + 0x6d2b79f5) >>> 0;                  // 값을 한 걸음 옮깁니다.
    let mixed = Math.imul(value ^ (value >>> 15), 1 | value);        // 비트를 섞습니다.
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed);   // 한 번 더 섞습니다.
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;            // 0~1 사이로 바꿔 돌려줍니다.
  };
}

// 노이즈 격자 값들
const GRADIENTS = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]]; // 꼭짓점마다 고를 기울기 8가지입니다.
const SKEW = 0.5 * (Math.sqrt(3) - 1);                 // 정사각형 격자를 삼각형 격자로 비트는 값입니다.
const UNSKEW = (3 - Math.sqrt(3)) / 6;                 // 다시 되돌리는 값입니다.

/** 0~255를 씨앗에 따라 섞어, 두 번 이어 붙인 표를 만든다. */
function createShuffledTable(seed) {
  const random = createRandom(seed);                     // 섞을 때 쓸 무작위 함수입니다.
  const shuffled = new Uint8Array(256);                  // 0~255를 섞어 둘 표입니다.
  for (let i = 0; i < 256; i++) shuffled[i] = i;         // 0, 1, 2, … 255를 넣습니다.
  for (let i = 255; i > 0; i--) {                        // 뒤에서부터 하나씩 무작위 자리와 바꿉니다. (피셔-예이츠 섞기)
    const j = Math.floor(random() * (i + 1));            // 바꿀 자리입니다.
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]; // 두 값을 바꿉니다.
  }
  const perm = new Uint8Array(512);                      // 범위를 넘지 않게 두 번 이어 붙인 표입니다.
  for (let i = 0; i < 512; i++) perm[i] = shuffled[i & 255]; // 표를 채웁니다.
  return perm;                                                  // 섞은 표
}

/** 삼각형 꼭짓점 하나가 이 점에 주는 영향(값)을 구한다. */
function getCornerValue(gradientIndex, dx, dy) {
  const falloff = 0.5 - dx * dx - dy * dy;             // 꼭짓점에서 멀수록 작아지고, 일정 거리 밖이면 0 이하입니다.
  if (falloff <= 0) return 0;                          // 너무 멀면 영향이 없습니다.
  const gradient = GRADIENTS[gradientIndex % 8];       // 이 꼭짓점의 기울기입니다.
  return falloff ** 4 * (gradient[0] * dx + gradient[1] * dy); // 거리 감쇠 × 기울기 방향 값입니다.
}

/**
 * 2D 심플렉스 노이즈 함수를 만든다. 씨앗이 같으면 같은 지형이 나온다.
 * @param {number} seed - 씨앗 숫자
 * @returns {function(number, number): number} (x, y)를 넣으면 -1~1 값을 주는 함수
 */
export function createNoise2D(seed) {
  const perm = createShuffledTable(seed);                       // 씨앗으로 섞은 표
  return function noise2D(x, y) { // (x, y) 자리의 노이즈 값을 주는 함수
    const skew = (x + y) * SKEW;                         // 비튼 좌표로 바꿉니다.
    const cellX = Math.floor(x + skew);                  // 이 점이 들어 있는 칸의 x 번호입니다.
    const cellY = Math.floor(y + skew);                  // 칸의 y 번호입니다.
    const unskew = (cellX + cellY) * UNSKEW;             // 칸의 시작점을 원래 좌표로 되돌릴 값입니다.
    const dx0 = x - (cellX - unskew);                    // 첫 꼭짓점에서 이 점까지 x 거리입니다.
    const dy0 = y - (cellY - unskew);                    // 첫 꼭짓점에서 이 점까지 y 거리입니다.
    const stepX = dx0 > dy0 ? 1 : 0;                     // 칸 안의 두 삼각형 중 어느 쪽인지 정합니다.
    const stepY = dx0 > dy0 ? 0 : 1;                     // (위 삼각형이면 y 먼저)
    const dx1 = dx0 - stepX + UNSKEW;                    // 둘째 꼭짓점까지 x 거리입니다.
    const dy1 = dy0 - stepY + UNSKEW;                    // 둘째 꼭짓점까지 y 거리입니다.
    const dx2 = dx0 - 1 + 2 * UNSKEW;                    // 셋째 꼭짓점까지 x 거리입니다.
    const dy2 = dy0 - 1 + 2 * UNSKEW;                    // 셋째 꼭짓점까지 y 거리입니다.
    const ix = cellX & 255;                              // 표 범위(0~255)로 자릅니다.
    const iy = cellY & 255;                              // 표 범위로 자릅니다.
    const total = // 세 꼭짓점의 영향을 모두 더함
      getCornerValue(perm[ix + perm[iy]], dx0, dy0) +                    // 첫 꼭짓점 영향
      getCornerValue(perm[ix + stepX + perm[iy + stepY]], dx1, dy1) +    // 둘째 꼭짓점 영향
      getCornerValue(perm[ix + 1 + perm[iy + 1]], dx2, dy2);             // 셋째 꼭짓점 영향
    return 70 * total;                                   // 대략 -1~1 범위가 되도록 키웁니다.
  };
}

export const terrainNoise = createNoise2D(CONFIG.WORLD_SEED);  // 이 세계의 지형 노이즈입니다.

/**
 * (x, z) 위치의 땅 높이(맨 위 블록의 y)를 구한다.
 * 큰 무늬 + 중간 무늬 + 작은 무늬를 겹쳐(옥타브) 산·언덕·울퉁불퉁함을 함께 만든다.
 * @param {number} x - 월드 x 좌표(블록)
 * @param {number} z - 월드 z 좌표(블록)
 * @returns {number} 땅 높이(정수)
 */
export function getTerrainHeight(x, z) {
  const scale = CONFIG.TERRAIN_SCALE;                                  // 기본 무늬 크기입니다.
  const large = terrainNoise(x * scale, z * scale);                    // 큰 산맥 모양입니다.
  const medium = terrainNoise(x * scale * 2.3, z * scale * 2.3) * 0.5; // 중간 크기 언덕입니다. (영향 절반)
  const small = terrainNoise(x * scale * 5.1, z * scale * 5.1) * 0.2;  // 작은 울퉁불퉁함입니다. (영향 작게)
  const combined = (large + medium + small) / 1.7;                     // 합친 값을 대략 -1~1로 맞춥니다.
  const normalized = Math.min(1, Math.max(0, (combined + 1) / 2));     // 0~1 범위로 바꿉니다.
  const shaped = normalized ** CONFIG.MOUNTAIN_SHARPNESS;              // 제곱해서 계곡은 넓고 산은 뾰족하게 만듭니다.
  const range = CONFIG.MAX_TERRAIN_HEIGHT - CONFIG.MIN_TERRAIN_HEIGHT; // 높이 차이입니다.
  return Math.floor(CONFIG.MIN_TERRAIN_HEIGHT + shaped * range);       // 실제 블록 높이로 바꿉니다.
}

/**
 * 정수 좌표마다 항상 같은 무작위 수(0~1)를 준다. (광석·나무 위치를 시드에 맞게 정하려고)
 * @param {number} x - 정수 x
 * @param {number} y - 정수 y (2D면 0)
 * @param {number} z - 정수 z
 * @param {number} salt - 쓰임마다 다른 값이 나오게 섞는 숫자
 * @returns {number} 0 이상 1 미만
 */
export function hashToUnit(x, y, z, salt) {
  let value = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647) ^ Math.imul(salt + CONFIG.WORLD_SEED, 1274126177); // 좌표를 큰 소수와 곱해 섞습니다.
  value = Math.imul(value ^ (value >>> 13), 1103515245);                  // 한 번 더 섞고
  value ^= value >>> 16;                                                  // 위아래 비트를 섞은 뒤
  return (value >>> 0) / 4294967296;                                      // 0~1로 바꿉니다.
}

/**
 * 광맥(광석이 뭉쳐 있는 덩어리) 안인지. 세계를 작은 격자로 나누고, 뽑힌 칸의 한 점 둘레가 광맥이 된다.
 * @param {object} vein - salt: 종류마다 다른 무늬가 나오게 하는 숫자, chance: 격자 한 칸에 광맥이 생길 확률, radius: 광맥 반지름(블록)
 */
export function isInVein(x, y, z, { salt, chance, radius }) {
  const cell = CONFIG.ORE_CELL;                               // 격자 크기
  const cx = Math.floor(x / cell);                       // 들어 있는 격자 칸
  const cy = Math.floor(y / cell);                       // 세로 칸
  const cz = Math.floor(z / cell);                       // 앞뒤 칸
  if (hashToUnit(cx, cy, cz, salt) > chance) return false;    // 안 뽑힌 칸 (대부분 여기서 끝나 빠름)
  const dx = x - (cx * cell + 1 + hashToUnit(cx, cy, cz, salt + 1)); // 광맥 가운데까지 거리 x
  const dy = y - (cy * cell + 1 + hashToUnit(cx, cy, cz, salt + 2)); // y
  const dz = z - (cz * cell + 1 + hashToUnit(cx, cy, cz, salt + 3)); // z
  const rough = hashToUnit(x, y, z, salt + 4) * 0.5 - 0.25;   // 가장자리를 울퉁불퉁하게
  return Math.sqrt(dx * dx + dy * dy + dz * dz) < radius + rough; // 반지름 안이면 광맥
}

/** 이 자리의 광석 번호 (없으면 null). 종류·높이·확률은 CONFIG.ORE_VEINS */
function findOre(x, y, z, height) {
  for (const vein of CONFIG.ORE_VEINS) {                      // 귀한 것부터
    if (y >= vein.minY && y <= vein.maxY && isInVein(x, y, z, vein)) return BLOCK_ID[vein.key]; // 광맥 안
  }
  if (height >= CONFIG.SNOW_HEIGHT && hashToUnit(x, y, z, 290) < CONFIG.EMERALD_CHANCE) return BLOCK_ID.emeraldOre; // 높은 산속 에메랄드
  return null;                                                // 그냥 돌
}
/**
 * 노이즈 규칙대로 (x, y, z)에 원래 있어야 할 블록 번호를 구한다. (사람이 바꾸기 전 모습, 나무는 빼고)
 * 바다 높이보다 낮은 곳은 물, 물가와 물 밑은 모래, 땅속 돌 사이에 석탄·철 광석.
 * @returns {number} 블록 번호
 */
export function getGeneratedBlock(x, y, z) {
  const height = getTerrainHeight(x, z);              // 이 기둥의 땅 높이입니다.
  return getBlockInColumn(x, y, z, height);           // 높이를 알고 있으면 아래 함수를 바로 씁니다. (청크 만들 때 높이를 한 번만 계산)
}

/**
 * 땅 높이를 이미 알 때 (x, y, z)의 원래 블록을 구한다.
 * @param {number} height - 이 기둥의 땅 높이
 * @returns {number} 블록 번호
 */
export function getBlockInColumn(x, y, z, height) {
  if (y > height) return y <= CONFIG.SEA_LEVEL ? BLOCK_ID.water : BLOCK_ID.air; // 땅보다 위는 공기, 바다 높이 아래면 물입니다.
  if (y === 0) return BLOCK_ID.bedrock;               // 맨 아래는 부술 수 없는 기반암
  if (isCave(x, y, z, height)) return y <= CONFIG.CAVE_LAVA_Y ? BLOCK_ID.lava : BLOCK_ID.air; // 동굴은 비우고, 아주 깊은 곳은 용암이 고입니다.
  const isShore = height <= CONFIG.SEA_LEVEL;         // 물가이거나 물 밑인지
  if (y === height) {                                 // 맨 위 블록은
    if (height >= CONFIG.SNOW_HEIGHT) return BLOCK_ID.snow; // 높은 산이면 눈
    return isShore ? BLOCK_ID.sand : BLOCK_ID.grass;  // 물가면 모래, 아니면 잔디입니다.
  }
  if (y > height - 1 - CONFIG.DIRT_DEPTH) return isShore ? BLOCK_ID.sand : BLOCK_ID.dirt; // 그 아래 몇 칸은 흙입니다. 물가는 모래
  if (y < height - 4 && y > 0) {                      // 충분히 깊은 땅속이면 광석이 섞일 수 있습니다.
    const ore = findOre(x, y, z, height);                    // 광맥 안에 있는지
    if (ore !== null) return ore;                            // 광석이면 그 블록
  }
  return BLOCK_ID.stone;                              // 더 깊은 땅속은 돌입니다.
}

// ===== 동굴 =====

/** 0~1 사이 값을 부드러운 곡선으로 (값 노이즈 사이를 매끄럽게 이음) */
function fade(t) {
  return t * t * (3 - 2 * t);                          // 처음과 끝이 완만한 곡선
}

/**
 * 3D 값 노이즈: 정수 격자 꼭짓점마다 시드로 정한 무작위 값을 두고, 사이는 부드럽게 섞는다. (-1~1)
 * @param {number} salt - 쓰임마다 다른 무늬가 나오게 섞는 숫자
 */
export function valueNoise3D(x, y, z, salt) {
  const x0 = Math.floor(x);                              // 아래쪽 격자 꼭짓점
  const y0 = Math.floor(y);                              // 높이
  const z0 = Math.floor(z);                              // 앞뒤
  const tx = fade(x - x0);                               // 칸 안에서의 위치 (부드럽게)
  const ty = fade(y - y0);                               // 위아래
  const tz = fade(z - z0);                               // 앞뒤
  const corner = (dx, dy, dz) => hashToUnit(x0 + dx, y0 + dy, z0 + dz, salt) * 2 - 1; // 꼭짓점 값 (-1~1)
  const lerp = (from, to, ratio) => from + (to - from) * ratio;                                    // 두 값 사이
  const bottom = lerp(lerp(corner(0, 0, 0), corner(1, 0, 0), tx), lerp(corner(0, 0, 1), corner(1, 0, 1), tx), tz); // 아래 네 꼭짓점을 섞고
  const top = lerp(lerp(corner(0, 1, 0), corner(1, 1, 0), tx), lerp(corner(0, 1, 1), corner(1, 1, 1), tx), tz);    // 위 네 꼭짓점을 섞은 뒤
  return lerp(bottom, top, ty);                                                 // 위아래를 섞습니다.
}

/**
 * (x, y, z)가 동굴(빈 굴)인지. 무늬 두 장이 모두 0 근처인 곳만 비워서 구불구불한 굴이 생긴다.
 * 바다·호수 밑은 천장을 두껍게 남겨 물이 새 보이지 않게 하고, 마른 땅에서는 가끔 땅 위로 입구가 뚫린다.
 * @param {number} height - 이 기둥의 땅 높이
 */
function isCave(x, y, z, height) {
  const isDryLand = height > CONFIG.SEA_LEVEL + 2;                              // 물가에서 떨어진 마른 땅인지
  if (y > (isDryLand ? height : height - 4)) return false;                      // 물 밑은 천장을 4칸 남김
  const scale = CONFIG.CAVE_SCALE;                                                  // 굴 무늬 크기
  const firstPattern = valueNoise3D(x * scale, y * scale * 1.6, z * scale, 31);                        // 첫 번째 무늬 (위아래로 촘촘하게 해서 굴이 옆으로 길게)
  if (Math.abs(firstPattern) > CONFIG.CAVE_WIDTH) return false;                            // 0에서 멀면 동굴이 아님 (PERF: 두 번째 무늬는 계산 안 함)
  const secondPattern = valueNoise3D(x * scale + 100, y * scale * 1.6, z * scale - 100, 47);            // 두 번째 무늬
  const width = CONFIG.CAVE_WIDTH * (y >= height - 1 ? 0.6 : 1);                // 땅 위로 뚫리는 입구는 좁게
  return Math.abs(secondPattern) < width && Math.abs(firstPattern) < width;                            // 두 무늬가 모두 0 근처면 동굴
}

// ===== 나무 =====
// 세계를 TREE_CELL × TREE_CELL 격자로 나누고, 칸마다 나무를 0~1그루 둡니다. 나무끼리 너무 붙지 않고, 어느 청크에서 계산해도 같은 자리에 나옵니다.
const forestNoise = createNoise2D(CONFIG.WORLD_SEED + 99); // 숲이 빽빽한 곳과 듬성한 곳을 나누는 노이즈입니다.

/**
 * 격자 칸 (cellX, cellZ)에 나무가 있으면 위치와 크기를 돌려준다.
 * @returns {{x:number, z:number, baseY:number, trunk:number}|null} 나무 정보 (없으면 null)
 */
export function getTreeInCell(cellX, cellZ) {
  const cell = CONFIG.TREE_CELL;                                             // 격자 크기입니다.
  const x = cellX * cell + 1 + Math.floor(hashToUnit(cellX, 0, cellZ, 2) * (cell - 2)); // 칸 안 아무 x (가장자리 1칸은 비워 나무끼리 떨어지게)
  const z = cellZ * cell + 1 + Math.floor(hashToUnit(cellX, 0, cellZ, 3) * (cell - 2)); // 칸 안 아무 z
  const forest = (forestNoise(x * 0.012, z * 0.012) + 1) / 2;                // 이곳 숲 밀도(0~1)입니다.
  if (hashToUnit(cellX, 0, cellZ, 1) > CONFIG.TREE_CHANCE * forest * 1.4) return null; // 확률에 걸리지 않으면 나무가 없습니다.
  const ground = getTerrainHeight(x, z);                                     // 나무를 심을 땅 높이입니다.
  if (ground <= CONFIG.SEA_LEVEL || ground >= CONFIG.SNOW_HEIGHT - 1) return null; // 물가·모래·눈 덮인 산에는 심지 않습니다.
  const range = CONFIG.TREE_MAX_TRUNK - CONFIG.TREE_MIN_TRUNK + 1;           // 기둥 높이 가짓수입니다.
  const trunk = CONFIG.TREE_MIN_TRUNK + Math.floor(hashToUnit(cellX, 0, cellZ, 4) * range); // 이 나무의 기둥 높이입니다.
  return { x, z, baseY: ground + 1, trunk };                                 // 잔디 바로 위부터 자랍니다.
}

/**
 * (x, z) 기둥 위에 나무(기둥·잎)가 걸쳐 있는지 확인한다. (시작 위치를 나무 밑에 두지 않으려고)
 * @returns {boolean} 나무가 있으면 true
 */
export function isUnderTree(x, z) {
  const cell = CONFIG.TREE_CELL;                                             // 격자 크기
  for (let cellZ = Math.floor((z - 2) / cell); cellZ <= Math.floor((z + 2) / cell); cellZ++) { // 잎이 닿을 수 있는 격자 칸만
    for (let cellX = Math.floor((x - 2) / cell); cellX <= Math.floor((x + 2) / cell); cellX++) { // 옆 격자 칸
      const tree = getTreeInCell(cellX, cellZ);                              // 그 칸의 나무
      if (tree && Math.abs(tree.x - x) <= 2 && Math.abs(tree.z - z) <= 2) return true; // 잎 반지름(2칸) 안이면 나무 밑입니다.
    }
  }
  return false;                                                              // 나무가 없습니다.
}

/**
 * 나무 한 그루를 이루는 블록을 하나씩 알려 준다. (기둥 먼저, 그다음 잎)
 * @param {object} tree - getTreeInCell이 준 나무 정보
 * @param {function(number, number, number, number): void} visit - (x, y, z, 블록 번호)를 받는 함수
 */
export function forEachTreeBlock(tree, visit) {
  const topY = tree.baseY + tree.trunk - 1;                                  // 기둥 맨 위 칸입니다.
  for (let y = tree.baseY; y <= topY; y++) visit(tree.x, y, tree.z, BLOCK_ID.wood); // 기둥(나무 블록)을 세웁니다.
  for (let dy = -1; dy <= 2; dy++) {                                         // 잎은 기둥 꼭대기 아래 1칸부터 위 2칸까지 4층입니다.
    const radius = dy <= 0 ? 2 : 1;                                          // 아래 두 층은 넓게(반지름 2), 위 두 층은 좁게(1)
    for (let dx = -radius; dx <= radius; dx++) {                             // 좌우
      for (let dz = -radius; dz <= radius; dz++) {                           // 앞뒤
        const isCorner = Math.abs(dx) === radius && Math.abs(dz) === radius; // 네 모서리 칸인지
        if (isCorner && (dy === 2 || hashToUnit(tree.x + dx, topY + dy, tree.z + dz, 5) < 0.5)) continue; // 모서리는 맨 위층에선 빼고, 나머지는 반쯤 빼서 둥글고 자연스럽게
        visit(tree.x + dx, topY + dy, tree.z + dz, BLOCK_ID.leaves);         // 잎을 둡니다.
      }
    }
  }
}
