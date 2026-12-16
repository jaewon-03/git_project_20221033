/**
 * vertex-shade.js
 * 역할: 블록 면의 꼭짓점마다 구석 그늘과 하늘빛·횃불빛 밝기를 구한다. 꼭짓점 둘레 네 칸을 평균해서 부드럽게 번지게 한다.
 * 사용처: mesher.js(청크를 그릴 때)
 * PERF: 청크 하나에 꼭짓점이 2만 개쯤 되므로, 살펴볼 칸의 번호 차이를 미리 구해 두고 배열을 새로 만들지 않는다.
 */

import { CONFIG } from './config.js'; // [NEW] 설정 값(config.js)에서 가져옵니다.
import { BLOCK_TYPES } from './blocks.js'; // [NEW] 블록 종류(blocks.js)에서 가져옵니다.
import { MAX_LIGHT, lightToBrightness, getRegionStep } from './lighting.js'; // [NEW] 칸마다 빛(lighting.js)에서 가져옵니다.

const AO_BRIGHTNESS = [0.45, 0.65, 0.82, 1.0]; // [NEW] 구석 그늘(앰비언트 오클루전) 밝기. 주변이 막힐수록(0) 어둡다
const CASTS_SHADOW = BLOCK_TYPES.map((type) => type.opaque === true || type.key === 'leaves'); // [NEW] 블록마다 구석 그늘을 만드는지 (꽉 찬 블록과 나뭇잎)
const total = { sky: 0, block: 0, count: 0 }; // [NEW] 네 칸의 빛을 더해 둘 곳 (계속 다시 씀)
const result = { brightness: 1, sky: 0, block: 0 }; // [NEW] 돌려줄 값 (계속 다시 씀)

/** 칸까지의 거리를 번호 차이와 층 차이로 바꾼다 */
function toStep([dx, dy, dz]) {
  return { index: getRegionStep(dx, dy, dz), layer: dy };       // [NEW] 배열 번호 차이와 층 차이
}

/**
 * 면의 꼭짓점 하나가 살펴볼 네 칸을 미리 구한다: 면 바로 바깥(base), 옆 두 칸(sideA, sideB), 대각선(diagonal).
 * @param {{dir:number[]}} face - 블록 면
 * @param {number[]} corner - 꼭짓점 (0 또는 1인 x, y, z)
 */
export function getCornerSamples(face, corner) {
  const [firstAxis, secondAxis] = [0, 1, 2].filter((axis) => face.dir[axis] === 0); // [NEW] 면과 나란한 두 축
  const move = (...axes) => face.dir.map((value, axis) => (axes.includes(axis) ? corner[axis] * 2 - 1 : value)); // [NEW] 그 축으로 꼭짓점 쪽에 한 칸 옮긴 자리
  return { base: toStep(face.dir), sideA: toStep(move(firstAxis)), sideB: toStep(move(secondAxis)), diagonal: toStep(move(firstAxis, secondAxis)) }; // [NEW] 네 칸
}

/** 한 칸의 빛을 합에 더한다. 꽉 막힌 칸은 빼고, 더했으면 true */
function addLight(region, index, layer) {
  if (layer >= CONFIG.WORLD_LAYERS) {                           // [NEW] 세계 위는 밝은 하늘
    total.sky += 1;                                             // [NEW] 하늘빛은 가장 밝게
    total.count += 1;                                           // [NEW] 센 칸
    return true;                                                // [NEW] 더했음
  }
  if (layer < 0 || region.filter[index] >= MAX_LIGHT) return false; // [NEW] 세계 아래나 꽉 찬 블록 안은 빛이 없음
  const torch = region.block[index];                            // [NEW] 횃불빛 단계
  total.sky += lightToBrightness(region.sky[index]);            // [NEW] 하늘빛 밝기
  if (torch > 0) total.block += lightToBrightness(torch);       // [NEW] 횃불빛 밝기 (0단계는 0)
  total.count += 1;                                             // [NEW] 센 칸
  return true;                                                  // [NEW] 더했음
}

/** 그 칸의 블록이 구석 그늘을 만들면 1, 아니면 0 */
function countShadow(region, index, layer) {
  if (layer < 0 || layer >= CONFIG.WORLD_LAYERS) return 0;      // [NEW] 세계 밖은 그늘 없음
  return CASTS_SHADOW[region.ids[index]] ? 1 : 0;               // [NEW] 꽉 찬 블록이나 나뭇잎이면 1
}

/**
 * 꼭짓점 하나의 밝기를 구한다.
 * @param {object} region - 계산해 둔 빛 범위 (computeChunkLight)
 * @param {{index:number, layer:number}} cell - 그릴 블록의 칸 번호와 층
 * @param {object} samples - getCornerSamples로 미리 구한 네 칸
 * @returns {{brightness:number, sky:number, block:number}} 구석 그늘 밝기, 하늘빛, 횃불빛 (다음에 부르면 값이 바뀌므로 바로 쓸 것)
 */
export function shadeVertex(region, { index, layer }, { base, sideA, sideB, diagonal }) {
  const hasA = countShadow(region, index + sideA.index, layer + sideA.layer); // [NEW] 옆 칸 A가 막혔는지
  const hasB = countShadow(region, index + sideB.index, layer + sideB.layer); // [NEW] 옆 칸 B가 막혔는지
  const hasDiagonal = countShadow(region, index + diagonal.index, layer + diagonal.layer); // [NEW] 대각선이 막혔는지
  result.brightness = AO_BRIGHTNESS[hasA && hasB ? 0 : 3 - (hasA + hasB + hasDiagonal)]; // [NEW] 막힌 칸이 많을수록 어둡게 (양옆이 다 막히면 가장 어둡게)
  total.sky = 0;                                                // [NEW] 합을 비우고
  total.block = 0;                                              // [NEW] 횃불빛 합도
  total.count = 0;                                              // [NEW] 센 칸 수도
  addLight(region, index + base.index, layer + base.layer);     // [NEW] 면 바로 바깥 칸
  const isOpenA = addLight(region, index + sideA.index, layer + sideA.layer); // [NEW] 옆 칸 A
  const isOpenB = addLight(region, index + sideB.index, layer + sideB.layer); // [NEW] 옆 칸 B
  if (isOpenA || isOpenB) addLight(region, index + diagonal.index, layer + diagonal.layer); // [NEW] 대각선 (양옆이 막혔으면 빛이 못 옴)
  result.sky = total.count > 0 ? total.sky / total.count : 0;   // [NEW] 하늘빛 평균 (모두 막혔으면 깜깜)
  result.block = total.count > 0 ? total.block / total.count : 0; // [NEW] 횃불빛 평균
  return result;                                                // [NEW] 결과
}
