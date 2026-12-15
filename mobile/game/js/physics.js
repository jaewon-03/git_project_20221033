/**
 * physics.js
 * 역할: 몸(플레이어·좀비)의 중력과 블록 충돌을 계산한다.
 * 사용처: 다른 js 파일이 import 해서 쓴다. (시작은 main.js)
 */

import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { BLOCK_TYPES, isSolid, isLiquid, isLava, getBlockHeight } from './blocks.js'; // [NEW] 블록 종류(blocks.js)에서 가져옵니다.
import { getBlock } from './world.js'; // 세계 데이터(world.js)에서 가져옵니다.
import { getFenceBoxes } from './mesher.js'; // 울타리 모양(mesher.js)에서 가져옵니다.

/**
 * 블록이 실제로 막는 상자 목록(칸 안 0~1 좌표)을 돌려준다. 꽉 찬 블록은 null (칸 전체로 보고 빨리 계산)
 * 울타리는 뛰어넘지 못하게 그림보다 높은 CONFIG.FENCE_HEIGHT까지 막는다.
 */
function getCollisionBoxes(blockId, x, y, z) {
  const type = BLOCK_TYPES[blockId];                              // 블록 정보
  if (type.shape === 'fence') return getFenceBoxes(x, y, z, blockId).map(([x0, , z0, x1, , z1]) => [x0, 0, z0, x1, CONFIG.FENCE_HEIGHT, z1]); // 기둥과 이어진 가로대 자리
  if (type.shape === 'gate') return [[type.box[0], 0, type.box[2], type.box[3], CONFIG.FENCE_HEIGHT, type.box[5]]]; // 닫힌 울타리 문
  if (type.box) return [type.box];                                // 상자·닫힌 문은 그려진 모양대로
  return null;                                                    // 나머지는 칸 전체 (낮은 블록은 높이만 다름)
}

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
  for (let x = minX; x <= maxX; x++) {                            // 몸이 걸친 칸을 모두 봅니다.
    for (let y = minY - 1; y <= maxY; y++) {                      // 아래 칸의 울타리가 위로 솟아 있을 수 있어 한 칸 아래부터 봅니다.
      for (let z = minZ; z <= maxZ; z++) {                        //
        const blockId = getBlock(x, y, z);                        // 그 칸의 블록
        if (!isSolid(blockId)) continue;                          // 빈 칸·물·풀은 지나갈 수 있습니다.
        const boxes = getCollisionBoxes(blockId, x, y, z);        // 꽉 차지 않은 블록의 실제 모양
        if (!boxes) {                                             // 칸 전체를 채우는 블록이면
          if (y >= minY && position.y + EDGE < y + getBlockHeight(blockId)) return true; // 낮은 블록(침대)은 윗면보다 아래일 때만 막힘
          continue;                                               // 다음 칸
        }
        for (const [x0, y0, z0, x1, y1, z1] of boxes) {           // 작은 상자마다 몸과 겹치는지 봅니다.
          if (position.x + half - EDGE <= x + x0 || position.x - half + EDGE >= x + x1) continue; // 좌우로 안 겹침
          if (position.z + half - EDGE <= z + z0 || position.z - half + EDGE >= z + z1) continue; // 앞뒤로 안 겹침
          if (position.y + height - EDGE <= y + y0 || position.y + EDGE >= y + y1) continue; // 위아래로 안 겹침
          return true;                                            // 겹치면 막힘
        }
      }
    }
  }
  return false;                                                   // 아무 데도 안 걸리면 지나갈 수 있습니다.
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
 * 막히기 직전까지 몸을 붙인다.
 * 블록 모양이 여러 가지(울타리·문·상자·낮은 블록)라서, 막히는 자리를 '반씩 나눠 찾기'로 어떤 모양이든 똑같이 찾는다.
 * @param {{position:THREE.Vector3, width:number, height:number}} body - 움직이는 몸
 * @param {'x'|'y'|'z'} axis - 움직이던 축
 * @param {number} stepDistance - 막힌 이동 거리 (부호가 방향)
 */
export function snapBodyToBlockFace(body, axis, stepDistance) {
  const before = body.position[axis];                             // 움직이기 전 자리 (막히지 않은 자리)
  let free = 0;                                                   // 여기까지는 갈 수 있음
  let blocked = stepDistance;                                     // 여기는 막힘
  for (let i = 0; i < 10; i++) {                                  // 10번 나누면 0.25칸이 0.0003칸까지 좁혀집니다.
    const middle = (free + blocked) / 2;                          // 가운데를 시험해 보고
    body.position[axis] = before + middle;                        //
    if (isBodyBlocked(body.position, body.width, body.height)) blocked = middle; // 막히면 앞쪽 반
    else free = middle;                                           // 안 막히면 뒤쪽 반
  }
  body.position[axis] = before + free;                            // 갈 수 있는 가장 먼 자리
  if (axis !== 'y' || stepDistance > 0) return;                   // 바닥이 아니면 끝
  body.position.y += 0.002;                                       // 발이 바닥 블록 안으로 들어간 것으로 계산되지 않게 아주 조금 띄웁니다.
  if (isBodyBlocked(body.position, body.width, body.height)) body.position.y = before + free; // 천장에 닿으면 그대로
}

/**
 * 몸의 (발에서 위로 height만큼) 높이가 물속인지 확인한다.
 * @param {THREE.Vector3} position - 발 위치
 * @param {number} height - 발에서 몇 칸 위를 볼지
 */
export function isPointInWater(position, height) {
  return isLiquid(getBlock(Math.floor(position.x), Math.floor(position.y + height), Math.floor(position.z))); // 그 칸이 물인지
}

/** [NEW] 몸의 한 높이가 용암에 잠겼는지 */
export function isPointInLava(position, height) {
  return isLava(getBlock(Math.floor(position.x), Math.floor(position.y + height), Math.floor(position.z))); // [NEW] 그 칸이 용암인지
}

/** [NEW] 몸이 들어가 있는 문 종류 ('hell' | 'void' | null) */
export function getPortalAt(position) {
  for (const height of [0.1, 0.65, 1.2]) {                      // [NEW] 발·허리·가슴 높이에서
    const portal = BLOCK_TYPES[getBlock(Math.floor(position.x), Math.floor(position.y + height), Math.floor(position.z))].portal; // [NEW] 문 블록인지
    if (portal) return portal;                                  // [NEW] 문 종류
  }
  return null;                                                  // [NEW] 문이 아님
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
  if (!body.isOnLadder && !body.isFlying) body.velocityY = Math.max(body.velocityY - gravity * dt, -maxFall); // [NEW] 사다리를 타거나 날 때는 중력 없음
  body.isOnGround = false;                                     // 이번 프레임에 땅에 닿는지 새로 확인합니다.
  moveBodyAlongAxis(body, 'x', horizontalMove.x);              // 좌우로 움직입니다.
  moveBodyAlongAxis(body, 'z', horizontalMove.z);              // 앞뒤로 움직입니다.
  moveBodyAlongAxis(body, 'y', body.velocityY * dt);           // 위아래로 움직입니다. (속도 × 시간)
}
