/**
 * player.js
 * 역할: 플레이어 시작 위치, 이동·점프·중력·충돌, 카메라 맞추기를 맡는다. [NEW] 달리기·수영·낙하 피해·발소리·걸을 때 화면 흔들림.
 * 사용처: 다른 js 파일이 import 해서 쓴다. (시작은 main.js)
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { camera } from './scene.js'; // 3D 무대(scene.js)에서 가져옵니다.
import { BLOCK_TYPES } from './blocks.js'; // [NEW] 블록 종류(blocks.js)에서 가져옵니다.
import { getTerrainHeight, isUnderTree } from './terrain.js'; // 지형 생성(terrain.js)에서 가져옵니다.
import { getBlock, findSurfaceY } from './world.js'; // [NEW] 세계 데이터(world.js)에서 가져옵니다.
import { moveBodyWithPhysics, isBodyBlocked, isPointInWater } from './physics.js'; // 물리(physics.js)에서 가져옵니다.
import { hurtPlayer } from './health.js'; // [NEW] 체력(health.js)에서 가져옵니다.
import { playBlockSound, playEffect } from './audio.js'; // [NEW] 소리(audio.js)에서 가져옵니다.

/**
 * [NEW] 물이 아닌 마른 땅 중 (0, 0)에서 가장 가까운 기둥을 찾는다. (처음 한 번만)
 * @returns {{x:number, z:number}} 시작 기둥
 */
function findDrySpawn() {
  for (let radius = 0; radius <= 64; radius += 2) {                          // [NEW] 가까운 곳부터 넓혀 가며
    for (let step = 0; step < Math.max(1, radius * 4); step++) {             // [NEW] 그 거리의 둘레를 돌아봅니다.
      const angle = (step / Math.max(1, radius * 4)) * Math.PI * 2;          // [NEW] 방향
      const x = Math.round(Math.cos(angle) * radius);                       // [NEW] 기둥 x
      const z = Math.round(Math.sin(angle) * radius);                       // [NEW] 기둥 z
      const height = getTerrainHeight(x, z);                                 // [NEW] 땅 높이
      if (height > CONFIG.SEA_LEVEL && height < CONFIG.SNOW_HEIGHT && !isUnderTree(x, z)) return { x, z }; // [NEW] 물가·눈 산·나무 밑이 아닌 곳이면 여기
    }
  }
  return { x: 0, z: 0 };                                                     // [NEW] 못 찾으면 가운데
}

/**
 * 시작 위치를 마른 땅 위로 정한다.
 */
export function placePlayerAtSpawn() {
  if (!state.spawnPoint) state.spawnPoint = findDrySpawn();                  // [NEW] 시작 기둥은 처음 한 번만 찾습니다.
  const { x, z } = state.spawnPoint;                                         // [NEW] 시작 기둥
  state.position.set(x + 0.5, findSurfaceY(x, z) + CONFIG.SPAWN_DROP, z + 0.5); // 블록 가운데, 땅보다 조금 위에서 떨어지며 시작합니다. [NEW] 쌓은 블록·나무 위
  state.velocityY = 0;                                                       // 떨어지던 속도를 없앱니다.
  state.fallStartY = state.position.y;                                       // [NEW] 시작할 때 떨어지는 높이는 피해로 치지 않게
}

/**
 * WASD 입력으로 이번 프레임에 움직일 방향(길이 1 이하)을 구한다.
 * @returns {THREE.Vector3} 바라보는 방향 기준으로 돌린 수평 이동 방향
 */
export function getMoveDirection() {
  const direction = new THREE.Vector3(0, 0, 0);           // 처음엔 움직이지 않습니다.
  if (state.pressedKeys.has('KeyW')) direction.z -= 1;    // W: 앞 (Three.js에서 앞은 -z)
  if (state.pressedKeys.has('KeyS')) direction.z += 1;    // S: 뒤
  if (state.pressedKeys.has('KeyA')) direction.x -= 1;    // A: 왼쪽
  if (state.pressedKeys.has('KeyD')) direction.x += 1;    // D: 오른쪽
  if (direction.lengthSq() > 0) direction.normalize();    // 대각선이 더 빠르지 않게 길이를 1로 맞춥니다.
  direction.applyAxisAngle(new THREE.Vector3(0, 1, 0), state.yaw); // 내가 바라보는 쪽으로 돌립니다.
  return direction;                                        // 이동 방향을 돌려줍니다.
}

/**
 * [NEW] W를 누를 때 불러서 '두 번 눌러 달리기'를 확인한다. (input.js)
 * @param {number} now - 지금 시각(초)
 */
export function handleForwardTap(now) {
  if (now - state.lastWTapAt < CONFIG.DOUBLE_TAP_SECONDS) state.isDoubleTapSprint = true; // [NEW] 짧은 시간에 두 번 눌렀으면 달리기
  state.lastWTapAt = now;                                  // [NEW] 누른 시각을 기억합니다.
}

/**
 * [NEW] 땅에 내려앉았을 때 떨어진 높이만큼 다친다. (물에 떨어지면 안전)
 */
function checkFallDamage() {
  const fallHeight = state.fallStartY - state.position.y;                    // [NEW] 떨어진 높이(블록)
  const extra = fallHeight - CONFIG.FALL_DAMAGE_START;                       // [NEW] 안전한 높이를 넘은 만큼
  if (extra > 0 && !state.isInWater) hurtPlayer(Math.ceil(extra * CONFIG.FALL_DAMAGE_PER_BLOCK), null, '높은 곳에서 떨어졌어요'); // [NEW] 넘은 만큼 다칩니다.
}

/**
 * 플레이어 위치를 갱신한다. (이동·점프·수영·중력·충돌)
 * @param {number} dt - 지난 프레임부터 흐른 시간(초)
 */
export function updatePlayer(dt) {
  if (!state.isPlaying) return;                            // 멈춘 동안에는 움직이지 않습니다.
  state.surviveTime += dt;                                 // 버틴 시간을 셉니다.
  if (isBodyBlocked(state.position, CONFIG.PLAYER_WIDTH, CONFIG.PLAYER_HEIGHT)) state.position.y = Math.floor(state.position.y) + 1; // [NEW] 블록 안에 끼었으면(나무 속에서 시작 등) 위로 빼 줍니다.
  const isForward = state.pressedKeys.has('KeyW');         // [NEW] 앞으로 가는 중인지
  if (!isForward) state.isDoubleTapSprint = false;         // [NEW] W를 떼면 두 번 누름 달리기는 끝
  state.isSprinting = isForward && (state.isDoubleTapSprint || state.pressedKeys.has('ShiftLeft') || state.pressedKeys.has('ShiftRight')); // [NEW] Shift 또는 W 두 번
  const wasInWater = state.isInWater;                      // [NEW] 지난 프레임에 물속이었는지
  const isHeadOut = !isPointInWater(state.position, CONFIG.EYE_HEIGHT); // [NEW] 머리가 물 밖인지
  if (state.pressedKeys.has('Space')) {                    // 스페이스를 누르고 있으면
    if (state.isOnGround) state.velocityY = CONFIG.JUMP_POWER; // 땅에 있을 때만 점프합니다. (공중에서는 다시 못 뜀)
    else if (state.isInWater) state.velocityY = Math.max(state.velocityY, isHeadOut ? CONFIG.JUMP_POWER * 0.9 : CONFIG.SWIM_UP_SPEED); // [NEW] 물속이면 떠오르고, 수면이면 뛰어올라 물가로 나갈 수 있습니다.
  }
  let speed = CONFIG.PLAYER_SPEED;                         // [NEW] 기본 속도
  if (state.isSprinting) speed *= CONFIG.SPRINT_MULTIPLIER; // [NEW] 달리면 빠르고
  if (state.isInWater) speed *= CONFIG.SWIM_SPEED_MULTIPLIER; // [NEW] 물속이면 느립니다.
  const move = getMoveDirection().multiplyScalar(speed * dt); // 속도 × 시간 = 이번 프레임 수평 이동 거리입니다.
  const body = { position: state.position, velocityY: state.velocityY, isOnGround: state.isOnGround, isInWater: state.isInWater, width: CONFIG.PLAYER_WIDTH, height: CONFIG.PLAYER_HEIGHT }; // 물리 계산용 몸 정보입니다.
  const wasOnGround = state.isOnGround;                    // [NEW] 지난 프레임에 땅에 있었는지
  const fallSpeed = state.velocityY;                       // [NEW] 물에 닿기 직전 속도 (풍덩 소리 크기)
  moveBodyWithPhysics(body, move, dt);                     // 중력과 충돌을 적용해 움직입니다.
  state.velocityY = body.velocityY;                        // 계산한 속도를 저장합니다.
  state.isOnGround = body.isOnGround;                      // 땅에 닿았는지 저장합니다.
  state.isInWater = body.isInWater;                        // [NEW] 물속인지 저장합니다.
  state.isHeadInWater = isPointInWater(state.position, CONFIG.EYE_HEIGHT); // [NEW] 눈이 물속인지 (화면을 파랗게)
  if (state.isInWater && !wasInWater && fallSpeed < -4) playEffect('splash', Math.min(1, -fallSpeed / 15)); // [NEW] 세게 떨어져 물에 들어가면 풍덩
  if (state.isOnGround || state.isInWater) {               // [NEW] 땅에 있거나 물속이면
    if (state.isOnGround && !wasOnGround) checkFallDamage(); // [NEW] 막 내려앉았으면 낙하 피해를 확인하고
    state.fallStartY = state.position.y;                   // [NEW] 떨어지기 시작하는 높이를 지금으로 맞춥니다.
  } else {                                                 // [NEW] 공중이면
    state.fallStartY = Math.max(state.fallStartY, state.position.y); // [NEW] 가장 높았던 곳을 기억합니다.
  }
  updateFootsteps(move.length(), dt);                      // [NEW] 발소리와 화면 흔들림
  if (state.position.y < CONFIG.FALL_LIMIT_Y) placePlayerAtSpawn(); // 세계 밖으로 떨어지면 시작 위치로 돌아갑니다.
}

/**
 * [NEW] 걸은 거리만큼 발소리를 내고 화면 흔들림을 진행한다.
 * @param {number} distance - 이번 프레임에 걸은 거리(블록)
 */
function updateFootsteps(distance, dt) {
  const isWalking = state.isOnGround && distance > 0.001;  // [NEW] 땅 위에서 걷는 중인지
  state.bobAmount += ((isWalking ? 1 : 0) - state.bobAmount) * Math.min(1, dt * 10); // [NEW] 흔들림 세기를 부드럽게 맞춥니다.
  if (!isWalking) return;                                  // [NEW] 걷지 않으면 끝
  state.bobPhase += distance * 2.4;                        // [NEW] 걸은 만큼 흔들림이 진행됩니다.
  state.stepDistance += distance;                          // [NEW] 걸은 거리를 모읍니다.
  if (state.stepDistance < CONFIG.STEP_DISTANCE) return;   // [NEW] 아직 한 걸음이 안 됐으면 끝
  state.stepDistance = 0;                                  // [NEW] 한 걸음!
  const below = getBlock(Math.floor(state.position.x), Math.floor(state.position.y - 0.1), Math.floor(state.position.z)); // [NEW] 발밑 블록
  if (BLOCK_TYPES[below].sound) playBlockSound(BLOCK_TYPES[below].sound, 'step'); // [NEW] 그 블록 재질의 발소리
}

/**
 * 카메라를 플레이어 눈 위치와 시야 각도에 맞춘다. [NEW] 걸을 때 흔들림과 달리기 시야각도 적용한다.
 * @param {number} dt - 흐른 시간(초)
 */
export function updateCamera(dt = 0) {
  const bob = Math.abs(Math.cos(state.bobPhase)) * CONFIG.HEAD_BOB * state.bobAmount; // [NEW] 걸음마다 위아래로 살짝
  const sway = Math.sin(state.bobPhase) * CONFIG.HEAD_BOB * 0.5 * state.bobAmount;    // [NEW] 좌우로 살짝
  camera.position.set(state.position.x + Math.cos(state.yaw) * sway, state.position.y + CONFIG.EYE_HEIGHT + bob, state.position.z - Math.sin(state.yaw) * sway); // 발 위치 + 눈 높이입니다. [NEW] + 흔들림
  camera.rotation.set(state.pitch, state.yaw, 0); // 위아래(x축), 좌우(y축) 회전을 적용합니다.
  const targetFov = state.isSprinting && state.isPlaying ? CONFIG.SPRINT_FOV : CONFIG.FOV; // [NEW] 달리면 시야가 넓어집니다.
  if (Math.abs(camera.fov - targetFov) > 0.01) {           // [NEW] 아직 다르면
    camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 8); // [NEW] 부드럽게 맞추고
    camera.updateProjectionMatrix();                       // [NEW] 다시 계산합니다.
  }
}
