/**
 * player.js
 * 역할: 플레이어 시작 위치, 이동·점프·중력·충돌을 맡는다. 카메라 맞추기는 view.js로 옮김. 달리기·수영·낙하 피해·발소리·걸을 때 화면 흔들림.
 * 사용처: 다른 js 파일이 import 해서 쓴다. (시작은 main.js)
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { BLOCK_TYPES, isClimbable } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다.
import { getTerrainHeight, isUnderTree } from './terrain.js'; // 지형 생성(terrain.js)에서 가져옵니다.
import { getBlock, findSurfaceY } from './world.js'; // 세계 데이터(world.js)에서 가져옵니다.
import { moveBodyWithPhysics, isBodyBlocked, isPointInWater, isPointInLava } from './physics.js'; // 물리(physics.js)에서 가져옵니다.
import { hurtPlayer } from './health.js'; // 체력(health.js)에서 가져옵니다.
import { getEnchantLevel, ITEM_TYPES } from './items.js'; // 물건(items.js)에서 가져옵니다.
import { changeWorld } from './travel.js'; // 세계 이동(travel.js)에서 가져옵니다.
import { showMessage } from './ui.js'; // 안내 글(ui.js)에서 가져옵니다.
import { hasEffect } from './effects.js'; // 물약 효과
import { playBlockSound, playEffect } from './audio.js'; // 소리(audio.js)에서 가져옵니다.

/**
 * 물이 아닌 마른 땅 중 (0, 0)에서 가장 가까운 기둥을 찾는다. (처음 한 번만)
 * @returns {{x:number, z:number}} 시작 기둥
 */
function findDrySpawn() {
  for (let radius = 0; radius <= 64; radius += 2) {                          // 가까운 곳부터 넓혀 가며
    for (let step = 0; step < Math.max(1, radius * 4); step++) {             // 그 거리의 둘레를 돌아봅니다.
      const angle = (step / Math.max(1, radius * 4)) * Math.PI * 2;          // 방향
      const x = Math.round(Math.cos(angle) * radius);                       // 기둥 x
      const z = Math.round(Math.sin(angle) * radius);                       // 기둥 z
      const height = getTerrainHeight(x, z);                                 // 땅 높이
      if (height > CONFIG.SEA_LEVEL && height < CONFIG.SNOW_HEIGHT && !isUnderTree(x, z)) return { x, z }; // 물가·눈 산·나무 밑이 아닌 곳이면 여기
    }
  }
  return { x: 0, z: 0 };                                                     // 못 찾으면 가운데
}

/**
 * 시작 위치를 마른 땅 위로 정한다.
 */
export function placePlayerAtSpawn() {
  if (state.dimension !== 'over') changeWorld('over', 0, 0);    // 다른 세계에 있었으면 지상으로 돌아옵니다.
  state.isFlying = false;                                       // 날기·활공을 멈추고
  state.isGliding = false;                                      // 땅으로 떨어지게
  if (!state.spawnPoint) state.spawnPoint = findDrySpawn();                  // 시작 기둥은 처음 한 번만 찾습니다.
  const { x, z } = state.spawnPoint;                                         // 시작 기둥
  state.position.set(x + 0.5, findSurfaceY(x, z) + CONFIG.SPAWN_DROP, z + 0.5); // 블록 가운데, 땅보다 조금 위에서 떨어지며 시작합니다. 쌓은 블록·나무 위
  state.velocityY = 0;                                                       // 떨어지던 속도를 없앱니다.
  state.fallStartY = state.position.y;                                       // 시작할 때 떨어지는 높이는 피해로 치지 않게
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
 * W를 누를 때 불러서 '두 번 눌러 달리기'를 확인한다. (input.js)
 * @param {number} now - 지금 시각(초)
 */
export function handleForwardTap(now) {
  if (now - state.lastWTapAt < CONFIG.DOUBLE_TAP_SECONDS) state.isDoubleTapSprint = true; // 짧은 시간에 두 번 눌렀으면 달리기
  state.lastWTapAt = now;                                  // 누른 시각을 기억합니다.
}

/**
 * Space를 누른 순간. 크리에이티브에서는 두 번 누르면 날기를 켜고 끄고, 활공 날개를 입었으면 공중에서 활공을 켠다.
 * @param {number} now - 지금 시각(초)
 */
export function handleSpaceTap(now) {
  const isDouble = now - state.lastSpaceTapAt < CONFIG.DOUBLE_TAP_SECONDS; // 빠르게 두 번인지
  state.lastSpaceTapAt = isDouble ? -Infinity : now;            // 세 번째가 또 두 번으로 세지 않게
  if (state.isCreative && isDouble) {                           // 크리에이티브: 날기
    state.isFlying = !state.isFlying;                           // 켜고 끔
    state.velocityY = 0;                                        // 떨어지던 속도를 멈춤
    if (state.isFlying) showMessage('날기 시작! Space 위로 · Shift 아래로 · Space 두 번 멈추기'); // 사용법
    return;                                                     // 끝
  }
  const wings = state.armor[1];                                 // 몸 칸에 입은 것
  const canGlide = wings && ITEM_TYPES[wings.id].glides && !state.isOnGround && !state.isInWater && !state.isFlying; // 공중에서 날개를 입었는지
  if (!canGlide) return;                                        // 아니면 보통 점프
  state.isGliding = !state.isGliding;                           // 활공 켜고 끔
  if (state.isGliding) playEffect('swing');                     // 날개 펴는 소리
}

/** 공중에 있을 때의 위아래 속도를 정한다 (날기·활공) */
function updateAirMotion(dt) {
  if (state.isFlying) {                                         // 날기
    const up = state.pressedKeys.has('Space') ? 1 : 0;          // 위로
    const down = state.pressedKeys.has('ShiftLeft') || state.pressedKeys.has('ShiftRight') ? 1 : 0; // 아래로
    const target = (up - down) * CONFIG.FLY_VERTICAL_SPEED * (state.isSprinting ? CONFIG.FLY_SPRINT : 1); // 가려는 속도
    state.velocityY += (target - state.velocityY) * Math.min(1, dt * 10); // 부드럽게 바뀜
  } else if (state.isGliding) {                                 // 활공
    const dive = Math.max(0, -Math.sin(state.pitch)) * CONFIG.GLIDE_DIVE_SPEED;      // 아래를 볼수록 빨리 내려감
    state.velocityY = Math.max(state.velocityY, -CONFIG.GLIDE_FALL - dive); // 천천히 내려옴
  }
}

/**
 * 땅에 내려앉았을 때 떨어진 높이만큼 다친다. (물에 떨어지면 안전)
 */
function checkFallDamage() {
  const fallHeight = state.fallStartY - state.position.y;                    // 떨어진 높이(블록)
  const extra = fallHeight - CONFIG.FALL_DAMAGE_START;                       // 안전한 높이를 넘은 만큼
  const softness = Math.max(0.2, 1 - getEnchantLevel(state.armor[3], 'featherFalling') * CONFIG.ENCHANT_FEATHER); // 가벼운 착지 신발이면 덜 다침
  if (extra > 0 && !state.isInWater) hurtPlayer(Math.ceil(extra * CONFIG.FALL_DAMAGE_PER_BLOCK * softness), null, '높은 곳에서 떨어졌어요'); // 높을수록 많이 다침
}

/** 몸(발·허리 높이)이 사다리 칸에 들어가 있는지 */
function isTouchingLadder() {
  const x = Math.floor(state.position.x);                                   // 서 있는 칸 x
  const z = Math.floor(state.position.z);                                   // 서 있는 칸 z
  return isClimbable(getBlock(x, Math.floor(state.position.y), z)) || isClimbable(getBlock(x, Math.floor(state.position.y + 0.9), z)); // 발이나 허리가 사다리면
}

/** Shift를 누르고 있는지 (왼쪽·오른쪽 모두) */
function isShiftHeld() {
  return state.pressedKeys.has('ShiftLeft') || state.pressedKeys.has('ShiftRight'); // 둘 중 하나라도
}

/** 이동 속도를 정한다. (달리기·물속·수렁·용암·물약·방패·날기) */
function getMoveSpeed() {
  let speed = CONFIG.PLAYER_SPEED;                         // 기본 속도
  if (state.isSprinting) speed *= CONFIG.SPRINT_MULTIPLIER; // 달리면 빠르고
  if (state.isInWater) speed *= CONFIG.SWIM_SPEED_MULTIPLIER; // 물속이면 느립니다.
  const floorType = BLOCK_TYPES[getBlock(Math.floor(state.position.x), Math.floor(state.position.y - 0.1), Math.floor(state.position.z))]; // 밟고 있는 블록
  if (floorType.slow && state.isOnGround) speed *= CONFIG.MIRE_SLOW; // 수렁 모래에서는 발이 빠져 느림
  if (state.isInLava) speed *= CONFIG.LAVA_SPEED_MULTIPLIER;                             // 용암은 물보다 더 끈적함
  if (hasEffect('speed')) speed *= CONFIG.SPEED_POTION;           // 빠름 물약
  if (state.isBlocking) speed *= CONFIG.SHIELD_SLOW;              // 방패를 들면 천천히
  if (state.isFlying) speed = CONFIG.FLY_SPEED * (state.isSprinting ? CONFIG.FLY_SPRINT : 1); // 나는 속도
  return speed;                                                 // 1초에 가는 칸 수
}

/** Space를 누르면 뛰거나 떠오른다. */
function updateJump() {
  const isHeadOut = !isPointInWater(state.position, CONFIG.EYE_HEIGHT); // 머리가 물 밖인지
  if (!state.pressedKeys.has('Space') || state.isFlying) return; // 안 누르거나 나는 중이면 끝
  if (state.isOnGround) state.velocityY = CONFIG.JUMP_POWER; // 땅에 있을 때만 점프합니다. (공중에서는 다시 못 뜀)
  else if (state.isInLava) state.velocityY = CONFIG.SWIM_UP_SPEED * 0.8; // 용암에서는 느리게 떠오름
  else if (state.isInWater) state.velocityY = Math.max(state.velocityY, isHeadOut ? CONFIG.JUMP_POWER * 0.9 : CONFIG.SWIM_UP_SPEED); // 물속에서는 계속 떠오르고, 물 위로 머리가 나오면 폴짝 뛰어 뭍으로 올라감
}

/** 사다리를 잡고 오르내린다. 붙어 있지 않으면 아무것도 안 한다. */
function updateLadder(dt) {
  state.isOnLadder = !state.isFlying && isTouchingLadder();     // 사다리에 붙었는지 (날 때는 무시)
  if (!state.isOnLadder) return;                                // 사다리가 아니면 끝
  const isSneaking = isShiftHeld(); // Shift면 그 자리에 매달림
  if (state.pressedKeys.has('KeyW') || state.pressedKeys.has('Space')) state.velocityY = CONFIG.LADDER_CLIMB_SPEED; // W·Space로 오르고
  else if (isSneaking) state.velocityY = 0;              // Shift면 멈춰 있고
  else state.velocityY = Math.max(state.velocityY - CONFIG.GRAVITY * dt, -CONFIG.LADDER_SLIDE_SPEED); // 아니면 천천히 미끄러져 내려옴 (사다리에서는 중력이 꺼져 있어 여기서 조금씩 더함)
  state.fallStartY = state.position.y;                   // 사다리에서는 낙하 피해가 쌓이지 않음
  state.isSprinting = false;                             // 사다리에서는 달리지 않음
}

/** 이번 프레임에 걸어갈 거리를 정한다. (걷기 + 활공 + 보스에게 밀림) */
function getMoveStep(dt) {
  const move = getMoveDirection().multiplyScalar(getMoveSpeed() * dt);   // 이번 프레임에 걸어갈 거리
  if (state.isGliding) move.set(-Math.sin(state.yaw), 0, -Math.cos(state.yaw)).multiplyScalar(CONFIG.GLIDE_SPEED * Math.max(0.35, Math.cos(state.pitch)) * dt); // 활공은 보는 쪽으로 저절로 나아감
  if (Math.abs(state.pushX) + Math.abs(state.pushZ) > 0.2) {      // 보스에게 밀리는 중
    move.x += state.pushX * dt;                                 // 밀려남
    move.z += state.pushZ * dt;                                 // 앞뒤로도 밀려남
    const rest = Math.exp(-dt * CONFIG.PUSH_FADE_SPEED);                             // 점점 약해짐
    state.pushX *= rest;                                        // 줄이기
    state.pushZ *= rest;                                        // 앞뒤 힘도 줄임
  }
  return move;                                                  // 정한 거리
}

/** 내 몸을 물리 계산에 넣어 움직이고, 결과(속도·땅·물·용암)를 저장한다. */
function movePlayerBody(move, dt) {
  const body = { position: state.position, velocityY: state.velocityY, isOnGround: state.isOnGround, isInWater: state.isInWater, isOnLadder: state.isOnLadder, isFlying: state.isFlying, width: CONFIG.PLAYER_WIDTH, height: CONFIG.PLAYER_HEIGHT }; // 물리 계산용 몸 정보입니다. 사다리면 중력 없음
  moveBodyWithPhysics(body, move, dt);                     // 중력과 충돌을 적용해 움직입니다.
  state.velocityY = body.velocityY;                        // 계산한 속도를 저장합니다.
  state.isOnGround = body.isOnGround;                      // 땅에 닿았는지 저장합니다.
  state.isInWater = body.isInWater;                        // 물속인지 저장합니다.
  state.isInLava = isPointInLava(state.position, 0.2) || isPointInLava(state.position, 0.9); // 몸이 용암에 닿았는지
  state.isHeadInLava = isPointInLava(state.position, CONFIG.EYE_HEIGHT); // 눈이 용암 속인지
  state.isHeadInWater = isPointInWater(state.position, CONFIG.EYE_HEIGHT) && !state.isHeadInLava; // 눈이 물속인지 (화면을 파랗게)
}

/**
 * 움직인 뒤 땅·물에 닿았는지 보고 날기·낙하 피해·풍덩 소리를 처리한다.
 * @param {{wasInWater:boolean, wasOnGround:boolean, fallSpeed:number}} before - 움직이기 직전 상태
 */
function handleLanding({ wasInWater, wasOnGround, fallSpeed }) {
  if (state.isFlying && state.isOnGround && isShiftHeld()) state.isFlying = false; // 땅에 내려앉으면 날기를 멈춤
  if (state.isOnGround || state.isInWater) state.isGliding = false; // 땅이나 물에 닿으면 날개를 접음
  if (state.isFlying || state.isGliding) state.fallStartY = state.position.y; // 날던 동안은 떨어진 높이로 세지 않음
  if (state.isInWater && !wasInWater && fallSpeed < -4) playEffect('splash', Math.min(1, -fallSpeed / 15)); // 세게 떨어져 물에 들어가면 풍덩
  if (state.isOnGround || state.isInWater) {               // 땅에 있거나 물속이면
    if (state.isOnGround && !wasOnGround && !state.isSafeLanding) checkFallDamage(); // 막 내려앉았으면 낙하 피해를 확인하고 (모드를 바꾼 직후는 빼고)
    state.isSafeLanding = false;                           // 한 번만 봐줌
    if (state.isOnGround && !wasOnGround && fallSpeed < -3) state.landingDip = Math.min(0.22, -fallSpeed * 0.011); // 세게 내려앉을수록 화면이 살짝 내려앉음 (view.js가 되돌림)
    state.fallStartY = state.position.y;                   // 떨어지기 시작하는 높이를 지금으로 맞춥니다.
  } else {                                                 // 공중이면
    state.fallStartY = Math.max(state.fallStartY, state.position.y); // 가장 높았던 곳을 기억합니다.
  }
}

/**
 * 플레이어 위치를 갱신한다. (이동·점프·수영·중력·충돌)
 * @param {number} dt - 지난 프레임부터 흐른 시간(초)
 */
export function updatePlayer(dt) {
  if (!state.isPlaying) return;                            // 멈춘 동안에는 움직이지 않습니다.
  state.surviveTime += dt;                                 // 버틴 시간을 셉니다.
  if (isBodyBlocked(state.position, CONFIG.PLAYER_WIDTH, CONFIG.PLAYER_HEIGHT)) state.position.y = Math.floor(state.position.y) + 1; // 블록 안에 끼었으면(나무 속에서 시작 등) 위로 빼 줍니다.
  if (!state.isCreative) state.isFlying = false;                // 서바이벌에서는 날 수 없음
  const isForward = state.pressedKeys.has('KeyW');             // 앞으로 가는 중인지
  if (!isForward) state.isDoubleTapSprint = false;         // W를 떼면 두 번 누름 달리기는 끝
  state.isSprinting = isForward && (state.hunger > CONFIG.SPRINT_MIN_HUNGER || state.isCreative) && (state.isDoubleTapSprint || (isShiftHeld() && !state.isFlying)); // 날 때 Shift는 내려가기라 W 두 번으로만 달림
  const wasInWater = state.isInWater;                           // 지난 프레임에 물속이었는지
  updateJump();                                                 // 점프·떠오르기
  updateAirMotion(dt);                                          // 날기·활공
  updateLadder(dt);                                             // 사다리
  const move = getMoveStep(dt);                                 // 이번 프레임에 걸어갈 거리
  const before = { wasInWater, wasOnGround: state.isOnGround, fallSpeed: state.velocityY }; // 움직이기 직전 상태 (착지·풍덩을 알아내려고)
  movePlayerBody(move, dt);                                     // 중력과 충돌을 적용해 움직입니다.
  handleLanding(before);                                        // 땅·물에 닿았을 때
  updateFootsteps(move.length(), dt);                      // 발소리와 화면 흔들림
  if (state.position.y < CONFIG.FALL_LIMIT_Y) handleVoidFall(); // 세계 밖으로 떨어졌으면
}

/** 세계 아래로 떨어졌을 때: 지상은 시작 자리로, 공허의 섬은 쓰러짐 (크리에이티브는 위로 돌려보냄) */
function handleVoidFall() {
  if (state.dimension === 'over') {                             // 지상
    placePlayerAtSpawn();                                       // 시작 자리로 돌려보냄
    return;                                                     // 여기서 끝
  }
  if (!state.isCreative) {                                      // 쓰러짐
    hurtPlayer(CONFIG.MAX_HEALTH, null, '끝없는 공허 속으로 떨어졌어요');    // 쓰러짐
    return;                                                     // 여기서 끝
  }
  state.position.y = CONFIG.WORLD_HEIGHT;                       // 크리에이티브는 섬 위 하늘로
  state.isFlying = true;                                        // 나는 채로
  state.velocityY = 0;                                          // 멈춤
}

/**
 * 걸은 거리만큼 발소리를 내고 화면 흔들림을 진행한다.
 * @param {number} distance - 이번 프레임에 걸은 거리(블록)
 */
function updateFootsteps(distance, dt) {
  const isWalking = state.isOnGround && distance > 0.001;  // 땅 위에서 걷는 중인지
  state.bobAmount += ((isWalking ? 1 : 0) - state.bobAmount) * Math.min(1, dt * 10); // 흔들림 세기를 부드럽게 맞춥니다.
  if (!isWalking) return;                                  // 걷지 않으면 끝
  state.bobPhase += distance * 2.4;                        // 걸은 만큼 흔들림이 진행됩니다.
  state.stepDistance += distance;                          // 걸은 거리를 모읍니다.
  if (state.stepDistance < CONFIG.STEP_DISTANCE) return;   // 아직 한 걸음이 안 됐으면 끝
  state.stepDistance = 0;                                  // 한 걸음!
  const below = getBlock(Math.floor(state.position.x), Math.floor(state.position.y - 0.1), Math.floor(state.position.z)); // 발밑 블록
  if (BLOCK_TYPES[below].sound) playBlockSound(BLOCK_TYPES[below].sound, 'step'); // 그 블록 재질의 발소리
}
