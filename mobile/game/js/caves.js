/**
 * caves.js
 * 역할: 땅속 빈 곳(구불구불한 굴과 큰 동굴)의 모양을 정한다. 지상·지옥·공허의 섬이 함께 쓴다.
 * 사용처: terrain.js(지상), dimensions.js(지옥·공허의 섬)
 * PERF: 땅속이 깊어 칸마다 노이즈를 새로 계산하면 느리다. 기둥 하나를 위아래로 훑을 때는 같은 값을 다시 쓴다. (createNoiseColumn)
 */

import { CONFIG } from './config.js'; // [NEW] 설정 값(config.js)에서 가져옵니다.
import { hashToUnit, fade } from './terrain.js'; // [NEW] 자리마다 정해진 난수와 부드러운 곡선(terrain.js)에서 가져옵니다.

/** 두 값 사이를 비율(0~1)만큼 섞는다 */
function mix(from, to, ratio) {
  return from + (to - from) * ratio;                            // [NEW] 비율이 0이면 from, 1이면 to
}

/**
 * 기둥 하나(x, z가 정해진 세로줄)에서 쓰는 3D 노이즈 함수를 만든다. terrain.js의 valueNoise3D와 같은 값(-1~1)을 준다.
 * @param {number} x - 무늬 크기를 곱한 x
 * @param {number} z - 무늬 크기를 곱한 z
 * @param {{scaleY:number, salt:number}} pattern - scaleY: 세로 무늬 크기, salt: 무늬마다 다른 숫자
 * @returns {function(number): number} 블록 높이 y를 넣으면 노이즈 값을 주는 함수
 */
export function createNoiseColumn(x, z, { scaleY, salt }) {
  const x0 = Math.floor(x);                                     // [NEW] 아래쪽 격자 꼭짓점 x
  const z0 = Math.floor(z);                                     // [NEW] 앞뒤 격자 꼭짓점 z
  const ratioX = fade(x - x0);                                  // [NEW] 칸 안에서의 위치 (부드럽게)
  const ratioZ = fade(z - z0);                                  // [NEW] 앞뒤 위치
  const corner = (dx, layer, dz) => hashToUnit(x0 + dx, layer, z0 + dz, salt) * 2 - 1; // [NEW] 꼭짓점 값 (-1~1)
  const getLayer = (layer) => mix(mix(corner(0, layer, 0), corner(1, layer, 0), ratioX), mix(corner(0, layer, 1), corner(1, layer, 1), ratioX), ratioZ); // [NEW] 격자 한 층의 값
  let lowLayer = NaN;                                           // [NEW] 마지막으로 계산한 아래층 번호
  let lowValue = 0;                                             // [NEW] 아래층 값
  let highValue = 0;                                            // [NEW] 위층 값
  return (y) => {                                               // [NEW] 높이마다
    const scaledY = y * scaleY;                                 // [NEW] 무늬 크기에 맞춘 높이
    const layer = Math.floor(scaledY);                          // [NEW] 들어 있는 격자 층
    if (layer !== lowLayer) {                                   // [NEW] 다른 층으로 넘어갔을 때만 새로 계산
      highValue = layer + 1 === lowLayer ? lowValue : getLayer(layer + 1); // [NEW] 아래로 한 층 내려갔으면 앞에서 구한 값을 다시 씀
      lowValue = getLayer(layer);                               // [NEW] 아래층 값
      lowLayer = layer;                                         // [NEW] 층 번호를 기억
    }
    return mix(lowValue, highValue, fade(scaledY - layer));     // [NEW] 위아래를 섞음
  };
}

/** 구불구불한 굴: 무늬 두 장이 모두 0 근처인 곳. isTunnel(y, width)를 돌려준다 */
function createTunnelColumn(x, z) {
  const scale = CONFIG.CAVE_SCALE;                              // [NEW] 굴 무늬 크기
  const scaleY = scale * CONFIG.CAVE_FLATNESS;                  // [NEW] 위아래로 촘촘하게 해서 굴이 옆으로 길게
  const firstPattern = createNoiseColumn(x * scale, z * scale, { scaleY, salt: 31 }); // [NEW] 첫 번째 무늬
  const secondPattern = createNoiseColumn(x * scale + 100, z * scale - 100, { scaleY, salt: 47 }); // [NEW] 두 번째 무늬
  return (y, width) => Math.abs(firstPattern(y)) < width && Math.abs(secondPattern(y)) < width; // [NEW] 둘 다 0 근처면 굴
}

/** 큰 동굴: 무늬 값이 높은 곳을 통째로 비워 넓은 방을 만든다. isCavern(y, limit)을 돌려준다 (limit이 작을수록 넓음) */
function createCavernColumn(x, z) {
  const scale = CONFIG.CAVERN_SCALE;                            // [NEW] 방 무늬 크기
  const scaleY = scale * CONFIG.CAVERN_FLATNESS;                // [NEW] 천장이 너무 높지 않게 납작하게
  const shape = createNoiseColumn(x * scale, z * scale, { scaleY, salt: 53 }); // [NEW] 방 모양
  const rough = createNoiseColumn(x * scale * 4, z * scale * 4, { scaleY: scaleY * 4, salt: 59 }); // [NEW] 울퉁불퉁한 벽·기둥
  return (y, limit) => shape(y) + rough(y) * CONFIG.CAVERN_ROUGHNESS > limit; // [NEW] 기준보다 높으면 빈 방
}

/**
 * 지상 세계의 기둥 하나에서 동굴인 칸을 알려 주는 함수를 만든다.
 * 바다·호수 밑은 천장을 두껍게 남겨 물이 새 보이지 않게 하고, 마른 땅에서는 가끔 땅 위로 입구가 뚫린다.
 * @param {number} height - 이 기둥의 땅 높이
 * @returns {function(number): boolean} 높이 y가 빈 곳이면 true
 */
export function createCaveColumn(x, z, height) {
  const isDryLand = height > CONFIG.SEA_LEVEL + 2;              // [NEW] 물가에서 떨어진 마른 땅인지
  const roof = isDryLand ? height : height - 4;                 // [NEW] 물 밑은 천장을 4칸 남김
  const isTunnel = createTunnelColumn(x, z);                    // [NEW] 구불구불한 굴
  const isCavern = createCavernColumn(x, z);                    // [NEW] 큰 동굴
  return (y) => {                                               // [NEW] 높이마다
    if (y > roof) return false;                                 // [NEW] 땅 위나 물 밑 천장
    const width = y >= 0 ? CONFIG.CAVE_WIDTH * (y >= height - 1 ? 0.6 : 1) : CONFIG.DEEP_CAVE_WIDTH; // [NEW] 땅 위로 뚫리는 입구는 좁게, 깊은 곳은 넓게
    if (isTunnel(y, width)) return true;                        // [NEW] 굴
    if (y > CONFIG.CAVERN_TOP_Y) return false;                  // [NEW] 큰 동굴은 깊은 곳에만
    const closing = Math.max(0, y - CONFIG.CAVERN_TOP_Y + CONFIG.CAVERN_FADE) / CONFIG.CAVERN_FADE; // [NEW] 위쪽 끝에서 천장이 둥글게 닫히게 (0~1)
    return isCavern(y, CONFIG.CAVERN_LIMIT + closing * 0.5);    // [NEW] 큰 동굴
  };
}

/**
 * 공허의 섬 속의 빈 곳을 알려 주는 함수를 만든다. 섬 겉은 두껍게 남겨 걸을 때 발이 빠지지 않게 한다.
 * @param {{top:number, bottom:number}} column - 이 자리 섬의 윗면·아랫면 높이
 */
export function createIslandCaveColumn(x, z, { top, bottom }) {
  const isTunnel = createTunnelColumn(x, z);                    // [NEW] 굴
  const isCavern = createCavernColumn(x, z);                    // [NEW] 큰 동굴
  return (y) => {                                               // [NEW] 높이마다
    if (y > top - CONFIG.VOID_CAVE_ROOF || y < bottom + CONFIG.VOID_CAVE_FLOOR) return false; // [NEW] 섬 겉껍질은 남김
    return isTunnel(y, CONFIG.DEEP_CAVE_WIDTH) || isCavern(y, CONFIG.CAVERN_LIMIT); // [NEW] 둘 중 하나면 빈 곳
  };
}
