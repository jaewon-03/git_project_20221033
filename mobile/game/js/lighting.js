/**
 * lighting.js
 * 역할: 칸마다 빛 세기(0~15)를 계산한다. 하늘빛은 위에서 곧게 내려와 옆·아래로 한 칸에 1씩 약해지며 번지고,
 *       횃불빛은 횃불에서 둘레로 번진다. 그래서 동굴 입구는 밝고 안쪽으로 갈수록 어두워지며, 바깥은 그대로 밝다.
 * 사용처: mesher.js(청크를 그릴 때 꼭짓점 빛), world.js(블록이 바뀌면 이웃 청크 다시 그리기), mobs.js·main.js(몹·플레이어 밝기), sky.js(동굴 안개)
 * PERF: 청크를 그릴 때 그 청크와 둘레 LIGHT_PADDING칸만 너비 우선 탐색으로 계산한다. 결과는 청크마다 한 바이트(하늘 4비트 + 횃불 4비트)로 기억한다.
 */

import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { BLOCK_TYPES } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다.
import { chunks, toChunkCoords, getBlockIndex } from './world.js'; // 세계 데이터(world.js)에서 가져옵니다.
import { playerLight } from './light-shader.js'; // 빛 재질 값(light-shader.js)에서 가져옵니다.

export const MAX_LIGHT = 15;                                                       // 가장 밝은 빛 단계 (하늘 바로 아래)
const LEVEL_BRIGHTNESS = Array.from({ length: MAX_LIGHT + 1 }, (_, level) => CONFIG.LIGHT_FALLOFF ** (MAX_LIGHT - level)); // 단계 → 밝기(0~1) 표
// 블록이 빛을 얼마나 막는지: 꽉 찬 블록은 15(다 막음), 나뭇잎·물은 1(조금 어두워짐), 나머지(공기·유리·풀)는 0
const LIGHT_FILTER = BLOCK_TYPES.map((type) => (type.opaque ? MAX_LIGHT : (type.liquid || type.key === 'leaves') ? 1 : 0));
// 블록이 내는 빛 단계: 횃불만 (CONFIG.TORCH_LIGHT_LEVEL)
const LIGHT_EMIT = BLOCK_TYPES.map((type) => (type.light === true ? CONFIG.TORCH_LIGHT_LEVEL : type.light || 0)); // 블록마다 내는 빛 (true면 횃불 세기, 숫자면 그 세기)

/** 빛 단계(0~15)를 밝기(0~1)로 바꾼다. 단계가 하나 줄 때마다 0.8배 */
export function lightToBrightness(level) {
  return LEVEL_BRIGHTNESS[level];                                                  // 표에서 찾아 돌려줍니다.
}

/** 그 블록이 빛을 다 막는지 (꽉 찬 블록) */
export function blocksLight(blockId) {
  return LIGHT_FILTER[blockId] >= MAX_LIGHT;                                       // 15면 다 막음
}

/** 그 블록이 빛을 내거나 막는 정도가 다른 블록과 다른지 (바뀌면 빛을 다시 계산해야 함) */
export function lightInfoChanged(oldId, newId) {
  return LIGHT_FILTER[oldId] !== LIGHT_FILTER[newId] || LIGHT_EMIT[oldId] !== LIGHT_EMIT[newId]; // 막는 정도나 내는 빛이 다르면
}

/** 블록이 내는 빛 단계 (횃불 14, 나머지 0) */
export function getEmittedLight(blockId) {
  return LIGHT_EMIT[blockId];                                                      // 표에서 찾아 돌려줍니다.
}

/**
 * 너비 우선 탐색으로 빛을 번지게 한다. 한 칸 갈 때마다 1(나뭇잎·물은 2)씩 약해지고, 꽉 찬 블록은 지나가지 못한다.
 * @param {Uint8Array} levels - 칸마다 빛 단계 (바뀜)
 * @param {number} count - 줄에 든 처음 칸 수
 * PERF: 청크마다 수만 번 도는 곳이라 함수로 더 나누지 않고 한곳에 둔다.
 */
function spreadLight(levels, count) {
  const width = regionWidth;                                                        // 범위 한 변
  const area = regionArea;                                                          // 한 층의 칸 수
  const height = CONFIG.WORLD_LAYERS;                                               // [NEW] 세계의 층 수
  const queue = regionQueue;                                                        // 번질 칸 번호를 담는 줄 (처음 칸이 들어 있음)
  let head = 0;                                                                    // 줄에서 꺼낼 자리
  let tail = count;                                                                // 줄에 넣을 자리
  const capacity = queue.length;                                                   // 줄 길이 (넘치면 앞으로 돌아감)
  while (head !== tail) {                                                          // 줄이 빌 때까지
    const index = queue[head];                                                     // 칸 하나를 꺼내고
    head = (head + 1) % capacity;                                                  // 다음 자리로 (빙 돌아가는 줄)
    const level = levels[index];                                                   // 그 칸의 빛
    if (level <= 1) continue;                                                      // 더 번질 빛이 없으면 건너뜀
    const y = (index / area) | 0;                                                  // 칸 번호 → 층 (0이 세계 바닥)
    const rest = index - y * area;                                                 // 그 층 안 번호
    const z = (rest / width) | 0;                                                  // 앞뒤 위치
    const x = rest - z * width;                                                    // 좌우 위치
    for (let side = 0; side < 6; side++) {                                         // 이웃 6칸
      let next;                                                                    // 이웃 칸 번호
      if (side === 0) {                                                 // 왼쪽 (끝이면 없음)
        if (x === 0) continue;                                          // 왼쪽 끝이면 없음
        next = index - 1;                                               // 왼쪽 칸 번호
      } else if (side === 1) {                                          // 오른쪽
        if (x === width - 1) continue;                                  // 오른쪽 끝이면 없음
        next = index + 1;                                               // 오른쪽 칸 번호
      } else if (side === 2) {                                          // 뒤
        if (z === 0) continue;                                          // 뒤쪽 끝이면 없음
        next = index - width;                                           // 뒤 칸 번호
      } else if (side === 3) {                                          // 앞
        if (z === width - 1) continue;                                  // 앞쪽 끝이면 없음
        next = index + width;                                           // 앞 칸 번호
      } else if (side === 4) {                                          // 아래
        if (y === 0) continue;                                          // 바닥이면 없음
        next = index - area;                                            // 아래 칸 번호
      } else {                                                          // 위
        if (y === height - 1) continue;                                 // 꼭대기면 없음
        next = index + area;                                            // 위 칸 번호
      }
      const block = regionFilter[next];                                                  // 이웃이 빛을 막는 정도
      if (block >= MAX_LIGHT) continue;                                            // 꽉 찬 블록이면 못 감
      const nextLevel = level - 1 - block;                                         // 한 칸 가며 약해진 빛
      if (nextLevel <= levels[next]) continue;                                     // 이미 더 밝으면 그대로
      levels[next] = nextLevel;                                                    // 더 밝게 바꾸고
      queue[tail] = next;                                                          // 그 칸에서 또 번지게 줄에 넣음
      tail = (tail + 1) % capacity;                                                // 다음 자리로
    }
  }
}

// 계산에 쓰는 배열은 한 번만 만들어 계속 다시 씁니다. (PERF: 청크마다 새로 만들면 메모리 정리가 잦아 멈칫함)
const regionWidth = CONFIG.CHUNK_SIZE + CONFIG.LIGHT_PADDING * 2;                  // 계산하는 범위 한 변 (청크 + 둘레)
const regionArea = regionWidth * regionWidth;                                      // 한 층 칸 수
const regionTotal = regionArea * CONFIG.WORLD_LAYERS;                              // [NEW] 전체 칸 수
const regionFilter = new Uint8Array(regionTotal);                                  // 칸마다 빛을 막는 정도
const regionIds = new Uint8Array(regionTotal);                                     // [NEW] 칸마다 블록 번호
const regionSky = new Uint8Array(regionTotal);                                     // 칸마다 하늘빛
const regionBlock = new Uint8Array(regionTotal);                                   // 칸마다 횃불빛
const toLayer = (y) => y - CONFIG.WORLD_BOTTOM_Y;                                  // [NEW] 높이 → 바닥에서 몇 번째 층
const regionQueue = new Int32Array(regionTotal * 2);                               // 번질 칸 줄 (한 칸이 두 번 들어가도 넘치지 않게 칸 수의 2배)

const openFloor = new Int16Array(regionArea);                                      // [NEW] 기둥마다 하늘빛이 그대로(15) 닿는 가장 낮은 층
const litFloor = new Int16Array(regionArea);                                       // [NEW] 기둥마다 하늘빛이 조금이라도 닿는 가장 낮은 층

/**
 * 기둥 하나를 위에서 아래로 훑어 막는 정도·하늘빛·빛나는 칸을 채운다.
 * @param {{rx:number, rz:number, originX:number, originZ:number}} column - 범위 안 기둥 자리
 * @param {number[]} blockSeeds - 횃불·용암 칸 번호 목록 (여기에 더함)
 */
function fillLightColumn({ rx, rz, originX, originZ }, blockSeeds) {
  const coords = toChunkCoords(originX + rx, originZ + rz);                    // 그 기둥이 속한 청크
  const other = chunks.get(coords.key);                                        // 그 청크 (안 만들었으면 없음)
  const columnIndex = rx + rz * regionWidth;                                   // [NEW] 기둥 번호
  openFloor[columnIndex] = 0;                                                  // [NEW] 안 만든 청크면 빛을 보낼 필요가 없으므로 0
  litFloor[columnIndex] = CONFIG.WORLD_LAYERS;                                 // [NEW] 아직 빛이 닿은 층이 없음
  let level = other ? MAX_LIGHT : 0;                                           // [NEW] 하늘에서 내려오는 빛
  for (let layer = CONFIG.WORLD_LAYERS - 1; layer >= 0; layer--) {             // [NEW] 위에서 아래로
    const index = columnIndex + layer * regionArea;                            // [NEW] 범위 안 칸 번호
    if (!other) {                                                       // 안 만든 청크는 막힌 것으로 봄
      regionFilter[index] = MAX_LIGHT;                                  // 빛이 못 지나가게
      regionIds[index] = 0;                                             // [NEW] 블록은 없는 것으로
      continue;                                                         // 다음으로 넘어감
    }
    const blockId = other.blocks[getBlockIndex(coords.localX, layer + CONFIG.WORLD_BOTTOM_Y, coords.localZ)]; // [NEW] 그 칸 블록
    const filter = LIGHT_FILTER[blockId];                                      // 빛을 막는 정도
    regionFilter[index] = filter;                                              // 기억
    regionIds[index] = blockId;                                                // [NEW] 블록 번호도 기억 (mesher.js가 이웃을 빨리 찾게)
    level = filter >= MAX_LIGHT ? 0 : Math.max(0, level - filter);             // 막히면 0, 나뭇잎·물은 조금 줄어듦 (하늘빛은 곧게 내려올 때는 줄지 않음)
    regionSky[index] = level;                                                  // 그 칸 하늘빛
    if (level === MAX_LIGHT) openFloor[columnIndex] = layer;                   // [NEW] 하늘빛이 그대로 닿는 층
    if (level > 1) litFloor[columnIndex] = layer;                              // [NEW] 빛이 닿는 층
    const emit = LIGHT_EMIT[blockId];                                          // 이 칸이 내는 빛
    if (emit > 0) {                                                     // 횃불이면 처음 칸
      regionBlock[index] = emit;                                        // 내는 빛을 적고
      blockSeeds.push(index);                                           // 여기서부터 번지게
    }
  }
}

/**
 * 하늘빛이 옆으로 번질 처음 칸을 줄에 넣는다.
 * PERF: 둘레 기둥도 모두 하늘이 뚫려 있는 높이는 번질 곳이 없으므로 넣지 않는다. (땅 위 빈칸이 대부분이라 크게 빨라짐)
 * @returns {number} 줄에 넣은 칸 수
 */
function queueSkySeeds() {
  let count = 0;                                                               // [NEW] 넣은 칸 수
  for (let column = 0; column < regionArea; column++) {                        // [NEW] 기둥마다
    const rx = column % regionWidth;                                           // [NEW] 기둥 x
    let highest = openFloor[column];                                           // [NEW] 이 높이까지만 살펴봄
    if (rx > 0) highest = Math.max(highest, openFloor[column - 1]);            // [NEW] 왼쪽 기둥이 더 높은 곳에서 막혔으면 거기까지
    if (rx < regionWidth - 1) highest = Math.max(highest, openFloor[column + 1]); // [NEW] 오른쪽 기둥
    if (column >= regionWidth) highest = Math.max(highest, openFloor[column - regionWidth]); // [NEW] 뒤 기둥
    if (column < regionArea - regionWidth) highest = Math.max(highest, openFloor[column + regionWidth]); // [NEW] 앞 기둥
    for (let layer = litFloor[column]; layer <= highest; layer++) {            // [NEW] 빛이 닿는 층부터
      const index = column + layer * regionArea;                               // [NEW] 칸 번호
      if (regionSky[index] > 1) regionQueue[count++] = index;                  // [NEW] 옆으로 번질 처음 칸
    }
  }
  return count;                                                                // [NEW] 넣은 수
}

/** 빛나는 칸(횃불·용암) 중 둘레로 빛을 보낼 수 있는 칸만 줄에 넣는다. PERF: 용암 호수 속처럼 둘레가 모두 밝거나 막힌 칸은 뺀다 */
function queueBlockSeeds(blockSeeds) {
  let count = 0;                                                               // [NEW] 넣은 칸 수
  const sides = [1, -1, regionWidth, -regionWidth, regionArea, -regionArea];   // [NEW] 이웃 여섯 칸까지의 번호 차이
  for (const index of blockSeeds) {                                            // [NEW] 빛나는 칸마다
    const level = regionBlock[index] - 1;                                      // [NEW] 이웃에 줄 수 있는 빛
    const canSpread = sides.some((side) => regionFilter[index + side] < MAX_LIGHT && regionBlock[index + side] < level); // [NEW] 더 어둡고 뚫린 이웃이 있는지
    if (canSpread) regionQueue[count++] = index;                               // [NEW] 있으면 번지게 함
  }
  return count;                                                                // [NEW] 넣은 수
}

/** 계산한 빛을 청크 안 칸마다 기억한다. (하늘빛 4비트 + 횃불빛 4비트) */
function storeChunkLight(chunk) {
  const size = CONFIG.CHUNK_SIZE;                               // 청크 크기
  const pad = CONFIG.LIGHT_PADDING;                             // 둘레 칸 수
  if (!chunk.light) chunk.light = new Uint8Array(size * size * CONFIG.WORLD_LAYERS); // [NEW] 청크 빛 배열 (처음 한 번)
  for (let y = CONFIG.WORLD_BOTTOM_Y; y < CONFIG.WORLD_HEIGHT; y++) {              // [NEW] 청크 안 칸마다
    for (let localZ = 0; localZ < size; localZ++) {                                // 앞뒤
      for (let localX = 0; localX < size; localX++) {                              // 좌우
        const index = localX + pad + (localZ + pad) * regionWidth + toLayer(y) * regionArea; // [NEW] 범위 안 번호
        chunk.light[getBlockIndex(localX, y, localZ)] = (regionSky[index] << 4) | regionBlock[index]; // 하늘 4비트 + 횃불 4비트로 기억
      }
    }
  }
}

/**
 * 청크(와 둘레)의 빛을 계산한다. 청크 안 칸의 빛은 chunk.light에 기억하고, 둘레까지 담은 범위를 돌려준다. (mesher.js가 씀)
 * @param {object} chunk - 그릴 청크
 * @returns {{sky: Uint8Array, block: Uint8Array, filter: Uint8Array, ids: Uint8Array, originX: number, originZ: number}} 계산한 범위
 */
export function computeChunkLight(chunk) {
  const size = CONFIG.CHUNK_SIZE;                                                  // 청크 크기
  const pad = CONFIG.LIGHT_PADDING;                                                // 둘레 칸 수
  const originX = chunk.cx * size - pad;                                           // 범위 시작 월드 x
  const originZ = chunk.cz * size - pad;                                           // 범위 시작 월드 z
  regionSky.fill(0);                                                               // 하늘빛을 비우고
  regionBlock.fill(0);                                                             // 횃불빛도 비웁니다.
  const blockSeeds = [];                                                           // 횃불 칸 번호들
  for (let rz = 0; rz < regionWidth; rz++) {                                       // 범위 안 기둥마다
    for (let rx = 0; rx < regionWidth; rx++) {                                     // 하나씩 돌며
      fillLightColumn({ rx, rz, originX, originZ }, blockSeeds);                   // [NEW] 기둥 하나를 채움
    }
  }
  spreadLight(regionSky, queueSkySeeds()); // [NEW] 하늘빛을 동굴 입구·처마 밑으로 번지게
  spreadLight(regionBlock, queueBlockSeeds(blockSeeds)); // [NEW] 횃불빛을 번지게
  storeChunkLight(chunk);                                       // 청크에 기억
  return { sky: regionSky, block: regionBlock, filter: regionFilter, ids: regionIds, originX, originZ }; // 메시 만들 때 쓰는 범위
}

/**
 * 계산한 범위에서 월드 칸 (x, y, z)의 빛 단계를 읽는다. 범위 밖 위쪽은 하늘(15), 아래쪽은 0
 * @returns {number} 하늘 단계 × 16 + 횃불 단계 (막힌 칸이면 -1)
 */
export function readRegionLight(region, x, y, z) {
  if (y >= CONFIG.WORLD_HEIGHT) return MAX_LIGHT << 4;                             // 세계 위는 하늘
  if (y < CONFIG.WORLD_BOTTOM_Y) return -1;                                        // [NEW] 세계 아래는 막힘
  const rx = x - region.originX;                                                   // 범위 안 x
  const rz = z - region.originZ;                                                   // 범위 안 z
  if (rx < 0 || rz < 0 || rx >= regionWidth || rz >= regionWidth) return MAX_LIGHT << 4; // 범위 밖(거의 없음)은 밝게
  const index = rx + rz * regionWidth + toLayer(y) * regionArea;                   // [NEW] 칸 번호
  if (region.filter[index] >= MAX_LIGHT) return -1;                                // 꽉 찬 블록 안은 빛이 없음 (평균에서 뺌)
  return (region.sky[index] << 4) | region.block[index];                           // 두 빛을 한 숫자로
}

/** 범위 안 칸 번호: 월드 좌표 (x, y, z)를 배열 번호로 바꾼다 */
export function getRegionIndex(region, x, y, z) {
  return (x - region.originX) + (z - region.originZ) * regionWidth + toLayer(y) * regionArea; // [NEW] 가로 + 앞뒤 + 층
}

/** (dx, dy, dz)만큼 떨어진 칸까지의 배열 번호 차이 */
export function getRegionStep(dx, dy, dz) {
  return dx + dz * regionWidth + dy * regionArea;                                  // [NEW] 한 칸 옆은 1, 앞은 한 줄, 위는 한 층
}

/**
 * 이 칸이 사방이 꽉 찬 블록에 묻혀 있어 한 면도 안 보이는지. (청크 안쪽 칸만 물어봄)
 * PERF: 땅속 블록은 대부분 묻혀 있어서, 이웃 블록을 하나씩 찾지 않고 계산해 둔 표로 바로 거른다.
 * @param {{index:number, layer:number}} cell - 칸 번호와 층
 */
export function isBuried({ filter }, { index, layer }) {
  if (layer === 0 || layer === CONFIG.WORLD_LAYERS - 1) return false;              // [NEW] 세계 맨 위·맨 아래는 바깥이 빈 곳
  return filter[index + 1] >= MAX_LIGHT && filter[index - 1] >= MAX_LIGHT          // [NEW] 좌우
    && filter[index + regionWidth] >= MAX_LIGHT && filter[index - regionWidth] >= MAX_LIGHT // [NEW] 앞뒤
    && filter[index + regionArea] >= MAX_LIGHT && filter[index - regionArea] >= MAX_LIGHT; // [NEW] 위아래
}

/**
 * 세계의 칸 (x, y, z) 빛 단계를 읽는다. (청크에 기억한 값)
 * @returns {number} 하늘 단계 × 16 + 횃불 단계
 */
export function getLightLevels(x, y, z) {
  if (y >= CONFIG.WORLD_HEIGHT) return MAX_LIGHT << 4;                             // 세계 위는 하늘
  if (y < CONFIG.WORLD_BOTTOM_Y) return 0;                                         // [NEW] 세계 아래는 깜깜
  const coords = toChunkCoords(x, z);                                              // 어느 청크인지
  const chunk = chunks.get(coords.key);                                            // 그 청크
  if (!chunk || !chunk.light) return MAX_LIGHT << 4;                               // 아직 계산 전이면 밝게
  return chunk.light[getBlockIndex(coords.localX, y, coords.localZ)];              // 기억한 값
}

/**
 * 몸(발 위치, 키)이 받는 빛을 구해 빛 값(uniform)을 부드럽게 맞춘다. 발·허리·머리 칸 중 가장 밝은 빛을 쓴다.
 * @param {{position: THREE.Vector3, height: number}} body - 발 위치와 키(블록). 몹을 그대로 넘겨도 됨
 * @param {{value: THREE.Vector2}} lightUniform - 바꿀 빛 값
 * @param {number} dt - 흐른 시간(초) (0이면 바로 맞춤)
 */
export function updateBodyLight({ position, height }, lightUniform, dt) {
  const x = Math.floor(position.x);                                                // 칸 x
  const z = Math.floor(position.z);                                                // 칸 z
  let sky = 0;                                                                     // 가장 밝은 하늘 단계
  let block = 0;                                                                   // 가장 밝은 횃불 단계
  [0.1, height * 0.5, height * 0.9].forEach((offset) => {                  // 발·허리·머리 높이
    const levels = getLightLevels(x, Math.floor(position.y + offset), z);          // 그 칸 빛
    sky = Math.max(sky, levels >> 4);                                              // 하늘 4비트
    block = Math.max(block, levels & 15);                                          // 횃불 4비트
  });
  const amount = dt > 0 ? 1 - Math.exp(-CONFIG.ENTITY_LIGHT_SPEED * dt) : 1;       // 이번에 따라갈 비율 (눈이 적응하듯 천천히)
  const value = lightUniform.value;                                                // 바꿀 값
  value.x += (lightToBrightness(sky) - value.x) * amount;                          // 하늘빛 밝기
  value.y += (lightToBrightness(block) * (block > 0 ? 1 : 0) - value.y) * amount;  // 횃불빛 밝기 (0단계면 완전히 0)
}

/**
 * 플레이어 자리의 빛을 맞춘다. (3인칭 캐릭터·1인칭 손·든 물건이 이 값을 씀) 매 프레임
 * @param {number} dt - 흐른 시간(초)
 */
export function updatePlayerLight(dt) {
  updateBodyLight({ position: state.position, height: CONFIG.PLAYER_HEIGHT }, playerLight, dt);          // 플레이어 몸이 받는 빛
}
