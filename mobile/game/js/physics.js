/**
 * physics.js
 * 역할: 몸(플레이어·좀비)의 중력과 블록 충돌을 계산한다.
 * 사용처: 다른 js 파일이 import 해서 쓴다. (시작은 main.js)
 */

import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { isSolid, isLiquid, getBlockHeight } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다.
import { getBlock } from './world.js'; // 세계 데이터(world.js)에서 가져옵니다.

/**
 * 발 위치가 position인 몸(상자)이 블록과 겹치는지 확인한다.
 * @param {THREE.Vector3} position - 확인할 발 위치
 * @param {number} width - 몸 폭(블록)
 * @param {number} height - 키(블록)
 * @returns {boolean} 블록과 겹치면 true
 */
export function isBodyBlocked(position, width, height) {
  const EDGE = 0.001;                                           // 딱 맞닿은 면은 겹친 것으로 보지 않게 아주 조금 줄입니다.
  const half = width / 2;                                       // 몸 폭의 절반입니다.
  const minX = Math.floor(position.x - half + EDGE);            // 몸이 걸친 가장 왼쪽 블록 x
  const maxX = Math.floor(position.x + half - EDGE);            // 가장 오른쪽 블록 x
  const minY = Math.floor(position.y + EDGE);                   // 발이 있는 블록 y
  const maxY = Math.floor(position.y + height - EDGE);          // 머리가 있는 블록 y
  const minZ = Math.floor(position.z - half + EDGE);            // 가장 앞쪽 블록 z
  const maxZ = Math.floor(position.z + half - EDGE);            // 가장 뒤쪽 블록 z
  for (let x = minX; x <= maxX; x++) {                          // 몸이 걸친 블록을 모두 봅니다.
    for (let y = minY; y <= maxY; y++) {                        // 발부터 머리까지
      for (let z = minZ; z <= maxZ; z++) {                      // 앞부터 뒤까지
        const blockId = getBlock(x, y, z);                      // [NEW] 이 칸의 블록
        if (!isSolid(blockId)) continue;                        // [NEW] 공기·물·풀은 지나갈 수 있습니다.
        if (position.y + EDGE < y + getBlockHeight(blockId)) return true; // 단단한 블록과 겹치면 막힌 것입니다. [NEW] 낮은 블록(침대)은 그 높이까지만
      }
    }
  }
  return false;                                                 // 모두 공기면 지나갈 수 있습니다.
}

/**
 * 몸을 한 축(x, y, z 중 하나)으로 움직이고, 블록에 막히면 그 축 이동을 멈춘다.
 * 축을 하나씩 따로 움직여야 벽에 비스듬히 부딪혀도 벽을 따라 미끄러지듯 걸을 수 있다.
 * @param {object} body - 움직일 몸 { position, velocityY, isOnGround, width, height }
 * @param {'x'|'y'|'z'} axis - 움직일 축
 * @param {number} distance - 움직일 거리(블록, 부호 포함)
 */
export function moveBodyAlongAxis(body, axis, distance) {
  const steps = Math.max(1, Math.ceil(Math.abs(distance) / CONFIG.MOVE_STEP)); // 잘게 나눌 횟수입니다. (빨리 떨어져도 뚫지 않게)
  const stepDistance = distance / steps;                                       // 한 번에 움직일 거리입니다.
  for (let i = 0; i < steps; i++) {                                            // 나눈 만큼 반복합니다.
    body.position[axis] += stepDistance;                                       // 일단 움직여 봅니다.
    if (!isBodyBlocked(body.position, body.width, body.height)) continue;      // 안 막혔으면 계속 갑니다.
    body.position[axis] -= stepDistance;                                       // 막혔으면 되돌립니다.
    snapBodyToBlockFace(body, axis, stepDistance);                             // 막은 블록 면에 몸을 딱 붙입니다. (틈이 남지 않게)
    if (axis === 'y') {                                                        // 위아래로 막혔을 때
      if (stepDistance < 0) body.isOnGround = true;                            // 떨어지다 막혔으면 땅 위에 선 것입니다.
      body.velocityY = 0;                                                      // 천장이나 바닥에 막히면 위아래 속도를 없앱니다.
    }
    return;                                                                    // 이 축 이동은 여기서 끝입니다.
  }
}

/**
 * 막힌 쪽 블록 면에 몸을 딱 붙인다. 잘게 나눈 한 걸음을 통째로 되돌리면 벽·바닥과 최대 한 걸음만큼 틈이 생기기 때문이다.
 * @param {object} body - 몸 { position, width, height }
 * @param {'x'|'y'|'z'} axis - 막힌 축
 * @param {number} stepDistance - 막힌 한 걸음 거리(부호로 방향을 안다)
 */
export function snapBodyToBlockFace(body, axis, stepDistance) {
  const EDGE = 0.001;                                                // 면에 닿기만 하고 파고들지 않게 남기는 아주 작은 틈입니다.
  const before = body.position[axis];                                // 붙이기 전 위치입니다. (실패하면 되돌리려고)
  const half = body.width / 2;                                       // 몸 폭의 절반입니다.
  const low = axis === 'y' ? 0 : half;                               // 위치에서 몸 아래쪽(뒤쪽) 끝까지 거리입니다. (y는 발이 기준)
  const high = axis === 'y' ? body.height : half;                    // 위치에서 몸 위쪽(앞쪽) 끝까지 거리입니다.
  if (stepDistance > 0) {                                            // +방향으로 막혔으면 (오른쪽·위·뒤)
    body.position[axis] = Math.floor(before + stepDistance + high) - high - EDGE; // 막은 블록의 앞면에 몸 끝을 맞춥니다.
  } else if (axis === 'y') {                                         // [NEW] 아래로 막혔으면 (발밑 블록 윗면에 서기)
    body.position.y = getFloorTop(body, Math.floor(before + stepDistance)) + EDGE; // [NEW] 발밑 블록 윗면 (침대는 낮음)
  } else {                                                           // -방향으로 막혔으면 (왼쪽·아래·앞)
    body.position[axis] = Math.floor(before + stepDistance - low) + 1 + low + EDGE; // 막은 블록의 뒷면(윗면)에 몸 끝을 맞춥니다.
  }
  if (isBodyBlocked(body.position, body.width, body.height)) body.position[axis] = before; // 붙인 자리가 막혀 있으면 원래대로 둡니다.
}

/**
 * [NEW] 몸 아래 칸(cellY)에서 발을 받치는 블록들의 가장 높은 윗면을 구한다. (보통 cellY+1, 침대면 cellY+0.5625)
 */
function getFloorTop(body, cellY) {
  const half = body.width / 2 - 0.001;                               // [NEW] 몸 폭 절반
  let top = cellY + 1;                                               // [NEW] 받치는 블록이 없으면 보통 블록 높이
  let found = false;                                                 // [NEW] 받치는 블록을 찾았는지
  for (let x = Math.floor(body.position.x - half); x <= Math.floor(body.position.x + half); x++) { // [NEW] 발이 걸친 칸마다
    for (let z = Math.floor(body.position.z - half); z <= Math.floor(body.position.z + half); z++) { // [NEW] 하나씩 돌며
      const blockId = getBlock(x, cellY, z);                         // [NEW] 그 칸 블록
      if (!isSolid(blockId)) continue;                               // [NEW] 단단한 블록만
      const blockTop = cellY + getBlockHeight(blockId);              // [NEW] 윗면 높이
      top = found ? Math.max(top, blockTop) : blockTop;              // [NEW] 가장 높은 윗면
      found = true;                                                  // [NEW] 찾았다고 표시
    }
  }
  return top;                                                        // [NEW] 결과를 돌려줍니다.
}

/**
 * 몸의 (발에서 위로 height만큼) 높이가 물속인지 확인한다.
 * @param {THREE.Vector3} position - 발 위치
 * @param {number} height - 발에서 몇 칸 위를 볼지
 */
export function isPointInWater(position, height) {
  return isLiquid(getBlock(Math.floor(position.x), Math.floor(position.y + height), Math.floor(position.z))); // 그 칸이 물인지
}

/**
 * 중력과 충돌을 적용해 몸을 움직인다. (플레이어와 좀비가 같이 쓴다)
 * @param {object} body - 움직일 몸 { position, velocityY, isOnGround, width, height }
 * @param {THREE.Vector3} horizontalMove - 이번 프레임 수평 이동 거리(블록)
 * @param {number} dt - 흐른 시간(초)
 */
export function moveBodyWithPhysics(body, horizontalMove, dt) {
  body.isInWater = isPointInWater(body.position, 0.4);          // 허리 아래가 물에 잠겼는지 봅니다.
  const gravity = body.isInWater ? CONFIG.GRAVITY * CONFIG.WATER_GRAVITY_RATIO : CONFIG.GRAVITY; // 물속에서는 중력이 약합니다. (천천히 가라앉음)
  const maxFall = body.isInWater ? CONFIG.WATER_MAX_SINK : CONFIG.MAX_FALL_SPEED; // 물속에서는 천천히만 가라앉습니다.
  body.velocityY = Math.max(body.velocityY - gravity * dt, -maxFall); // 중력만큼 아래로 빨라집니다. (최대 속도까지)
  body.isOnGround = false;                                     // 이번 프레임에 땅에 닿는지 새로 확인합니다.
  moveBodyAlongAxis(body, 'x', horizontalMove.x);              // 좌우로 움직입니다.
  moveBodyAlongAxis(body, 'z', horizontalMove.z);              // 앞뒤로 움직입니다.
  moveBodyAlongAxis(body, 'y', body.velocityY * dt);           // 위아래로 움직입니다. (속도 × 시간)
}
