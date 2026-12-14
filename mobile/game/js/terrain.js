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
  return function random() {
    value = (value + 0x6d2b79f5) >>> 0;                  // 값을 한 걸음 옮깁니다.
    let mixed = Math.imul(value ^ (value >>> 15), 1 | value);        // 비트를 섞습니다.
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed);   // 한 번 더 섞습니다.
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;            // 0~1 사이로 바꿔 돌려줍니다.
  };
}

/**
 * 2D 심플렉스 노이즈 함수를 만든다. 씨앗이 같으면 같은 지형이 나온다.
 * @param {number} seed - 씨앗 숫자
 * @returns {function(number, number): number} (x, y)를 넣으면 -1~1 값을 주는 함수
 */
export function createNoise2D(seed) {
  const random = createRandom(seed);                     // 섞을 때 쓸 무작위 함수입니다.
  const shuffled = new Uint8Array(256);                  // 0~255를 섞어 둘 표입니다.
  for (let i = 0; i < 256; i++) shuffled[i] = i;         // 0, 1, 2, … 255를 넣습니다.
  for (let i = 255; i > 0; i--) {                        // 뒤에서부터 하나씩 무작위 자리와 바꿉니다. (피셔-예이츠 섞기)
    const j = Math.floor(random() * (i + 1));            // 바꿀 자리입니다.
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]; // 두 값을 바꿉니다.
  }
  const perm = new Uint8Array(512);                      // 범위를 넘지 않게 두 번 이어 붙인 표입니다.
  for (let i = 0; i < 512; i++) perm[i] = shuffled[i & 255]; // 표를 채웁니다.
  const GRADIENTS = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]]; // 꼭짓점마다 고를 기울기 8가지입니다.
  const SKEW = 0.5 * (Math.sqrt(3) - 1);                 // 정사각형 격자를 삼각형 격자로 비트는 값입니다.
  const UNSKEW = (3 - Math.sqrt(3)) / 6;                 // 다시 되돌리는 값입니다.

  /** 삼각형 꼭짓점 하나가 이 점에 주는 영향(값)을 구한다. */
  function getCornerValue(gradientIndex, dx, dy) {
    const falloff = 0.5 - dx * dx - dy * dy;             // 꼭짓점에서 멀수록 작아지고, 일정 거리 밖이면 0 이하입니다.
    if (falloff <= 0) return 0;                          // 너무 멀면 영향이 없습니다.
    const gradient = GRADIENTS[gradientIndex % 8];       // 이 꼭짓점의 기울기입니다.
    return falloff ** 4 * (gradient[0] * dx + gradient[1] * dy); // 거리 감쇠 × 기울기 방향 값입니다.
  }

  return function noise2D(x, y) {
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
    const total =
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
 * 노이즈 규칙대로 (x, y, z)에 원래 있어야 할 블록 번호를 구한다. (사람이 바꾸기 전 모습)
 * @returns {number} 블록 번호
 */
export function getGeneratedBlock(x, y, z) {
  const height = getTerrainHeight(x, z);              // 이 기둥의 땅 높이입니다.
  if (y > height) return BLOCK_ID.air;                // 땅보다 위는 공기입니다.
  if (y === height) return height >= CONFIG.SNOW_HEIGHT ? BLOCK_ID.snow : BLOCK_ID.grass; // 맨 위는 높은 산이면 눈, 아니면 잔디입니다.
  if (y > height - 1 - CONFIG.DIRT_DEPTH) return BLOCK_ID.dirt; // 그 아래 몇 칸은 흙입니다.
  return BLOCK_ID.stone;                              // 더 깊은 땅속은 돌입니다.
}
