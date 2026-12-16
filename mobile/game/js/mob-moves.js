/**
 * mob-moves.js
 * 역할: 몹이 어디로 걸어갈지 정한다. (쫓기·도망·어슬렁·떠다니기·뛰기·순간 이동)
 * 사용처: mobs.js가 매 프레임 부른다.
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { clock } from './scene.js'; // 3D 무대(scene.js)에서 가져옵니다.
import { BLOCK_ID } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다.
import { checkStare, isMobAggressive } from './mob-attacks.js'; // 몹의 공격(mob-attacks.js)에서 가져옵니다.
import { getAnimalGoal } from './animals.js'; // 기르는 동물(animals.js)에서 가져옵니다.
import { getBlock } from './world.js'; // 세계 데이터(world.js)에서 가져옵니다.
import { getSelectedItemId } from './inventory.js'; // 인벤토리(inventory.js)에서 가져옵니다.
import { getWayHome, isTrading } from './villagers.js'; // 마을 주민(villagers.js)에서 가져옵니다.
import { hitMob, soundVolumeFor } from './mob-damage.js'; // 몹이 맞는 일(mob-damage.js)에서 가져옵니다.
import { isNight } from './sky.js'; // 낮과 밤(sky.js)에서 가져옵니다.
import { playEffect } from './audio.js'; // 소리(audio.js)에서 가져옵니다.
import { smoothTo } from './math-utils.js'; // 공통 계산(math-utils.js)에서 가져옵니다.
import { teleportRandomly } from './projectiles.js'; // 별똥(projectiles.js)에서 가져옵니다.

/** 플레이어를 쫓을 때의 걸음: 쏘는 몹은 거리를 두고, 나머지는 다가온다. */
function chasePlayer(mob, flatDir, { distance, dt }) {
  const type = mob.type;                                                 // 종류
  const night = isNight();                                               // 밤인지
  if (type.attack === 'ranged' || type.attack === 'fireball') {         // 해골 궁수·불씨 정령
    mob.strafeTimer -= dt;                                              // 옆걸음 방향 바꾸기
    if (mob.strafeTimer <= 0) {                               // 무작위로 정합니다.
      mob.strafeSign *= -1;                                   // 옆걸음 방향을 반대로
      mob.strafeTimer = 2 + Math.random() * 2;                // 2~4초 뒤 다시 바꿈
    }
    if (distance > CONFIG.SHOOTER_FAR_DISTANCE) return { dir: flatDir, speed: type.speed, face: flatDir }; // 멀면 다가오고
    if (distance < CONFIG.SHOOTER_NEAR_DISTANCE) return { dir: flatDir.clone().negate(), speed: type.speed, face: flatDir }; // 너무 가까우면 물러나고
    const side = new THREE.Vector3(-flatDir.z, 0, flatDir.x).multiplyScalar(mob.strafeSign); // 옆 방향
    return { dir: side, speed: type.speed * CONFIG.MOB_SLOW_RATIO, face: flatDir };       // 적당하면 옆으로 움직이며 조준
  }
  const speed = type.speed * (night ? CONFIG.MOB_NIGHT_SPEED : 1);                         // 밤에는 조금 빠름
  return { dir: distance > type.stop ? flatDir : new THREE.Vector3(), speed, face: flatDir }; // 가까이 올 때까지 다가옴
}

/** 어슬렁거리기: 몇 초마다 새 방향을 정해 천천히 걷는다. */
function wander(mob, dt) {
  mob.wanderTimer -= dt;                                                  // 어슬렁거리기
  if (mob.wanderTimer <= 0) {                                             // 때가 되면 새로 정함
    mob.wanderTimer = 2 + Math.random() * 4;                              // 2~6초 동안
    if (Math.random() < CONFIG.MOB_IDLE_CHANCE) mob.wanderDir.set(0, 0, 0);                  // 40%는 가만히
    else {                                                      // 아니면 아무 쪽으로
      const angle = Math.random() * Math.PI * 2;                // 아무 각도
      mob.wanderDir.set(Math.sin(angle), 0, Math.cos(angle));   // 그쪽으로 걸음
    }
  }
  return { dir: mob.wanderDir, speed: mob.type.speed * CONFIG.MOB_SLOW_RATIO, face: mob.wanderDir.lengthSq() > 0 ? mob.wanderDir : null }; // 천천히
}

/**
 * 이번 프레임에 걸어갈 방향과 빠르기를 정한다. (쫓기·쏘기·도망·어슬렁)
 * @returns {{dir: THREE.Vector3, speed: number, face: THREE.Vector3|null}}
 */
export function decideMove(mob, toPlayer, dt) {
  const distance = toPlayer.length();                                   // 플레이어까지 수평 거리
  const type = mob.type;                                                  // 종류
  const isAggressive = isMobAggressive(mob) && Math.abs(state.position.y - mob.position.y) < CONFIG.MOB_FOLLOW_HEIGHT; // 위아래로 너무 멀면 안 쫓아감
  const flatDir = toPlayer.clone().normalize();                           // 플레이어 쪽 방향 (수평)
  if (mob.barterTime > 0) return { dir: new THREE.Vector3(), speed: 0, face: flatDir }; // 금을 살펴보는 도깨비는 가만히
  if (isAggressive && distance < CONFIG.MOB_FOLLOW_DISTANCE && !state.isGameOver) { // 가까우면 쫓아옵니다.
    return chasePlayer(mob, flatDir, { distance, dt });                  // 쫓거나 거리를 둠
  }
  if (!type.hostile && clock.elapsedTime < mob.fleeUntil) {               // 맞은 동물은 도망
    const away = flatDir.clone().negate();                                // 반대쪽으로
    return { dir: away, speed: type.fleeSpeed, face: away };              // 결과를 돌려줍니다.
  }
  if (mob.kind === 'villager') {                                  // 주민
    if (isTrading(mob) || distance < CONFIG.VILLAGER_GREET_DISTANCE) return { dir: new THREE.Vector3(), speed: 0, face: flatDir }; // 가까이 오면 서서 바라봄
    const wayHome = getWayHome(mob);                              // 집에서 멀면
    if (wayHome) return { dir: wayHome, speed: type.speed, face: wayHome }; // 돌아감
  } else if (!type.hostile) {                                     // 동물
    const goal = getAnimalGoal(mob, getSelectedItemId(), distance); // 짝이나 먹이 쪽
    if (goal) return { dir: goal, speed: type.speed * CONFIG.ANIMAL_FOLLOW_SPEED, face: goal.lengthSq() > 0 ? goal : flatDir }; // 따라감
  }
  return wander(mob, dt);                                                // 할 일이 없으면 어슬렁
}

/** 떠다니는 몹의 높이: 쫓을 때는 플레이어보다 조금 위, 아니면 바닥에서 2칸쯤 */
export function hoverAbove(mob, dt) {
  mob.isFlying = true;                                          // 중력을 받지 않음
  const x = Math.floor(mob.position.x);                         // 칸
  const z = Math.floor(mob.position.z);                         // 앞뒤 칸
  let floor = Math.floor(mob.position.y);                       // 바닥 찾기
  while (floor > mob.position.y - 8 && getBlock(x, floor - 1, z) === BLOCK_ID.air && floor > CONFIG.WORLD_BOTTOM_Y + 1) floor -= 1; // 아래로 내려가며 (용암 위도 바닥으로 봄)
  const isChasing = isMobAggressive(mob) && mob.position.distanceTo(state.position) < CONFIG.MOB_FOLLOW_DISTANCE; // 쫓는 중인지
  const target = Math.max(floor + 1.2, isChasing ? state.position.y + 2 : floor + 2) + Math.sin(mob.idleTime * 1.3) * 0.4; // 가려는 높이
  const wanted = Math.max(-2.2, Math.min(2.2, (target - mob.position.y) * 1.6)); // 바라는 속도
  mob.velocityY = smoothTo(mob.velocityY, wanted, 4 * dt);       // 부드럽게
}

/** 튀는 몹: 바닥에서 잠깐 움츠렸다 뛴다 */
export function updateHop(mob, dt) {
  if (!mob.isOnGround) return;                                  // 공중이면 끝
  if (mob.wasInAir) {                                           // 내려앉는 소리
    mob.wasInAir = false;                                       // 한 번만 소리 나게
    playEffect('blobSquish', soundVolumeFor(mob) * 0.5);        // 철퍽 소리 (멀면 작게)
  }
  mob.hopTimer = (mob.hopTimer ?? 1) - dt;                      // 다음 뛰기까지
  if (mob.hopTimer > 0) return;                                 // 아직
  mob.hopTimer = isMobAggressive(mob) ? 0.45 : 1.4 + Math.random(); // 쫓을 때는 빨리 뜀
  mob.velocityY = CONFIG.JUMP_POWER * 1.05;                     // 뜀
  mob.wasInAir = true;                                          // 공중 표시
}

/** 그림자 방랑자: 눈을 마주치면 화내고, 맞거나 젖거나 가끔 심심하면 순간 이동한다 */
export function updateTeleport(mob, distance, dt) {
  checkStare(mob, distance);                                    // 눈 마주침
  mob.warpIn = (mob.warpIn ?? 8) - dt;                          // 다음 이동까지
  mob.sinceWarp = (mob.sinceWarp ?? 9) + dt;                    // 마지막 이동 뒤 지난 시간
  const wasHit = mob.hurtTime > 0.2 && mob.sinceWarp > CONFIG.WANDERER_DODGE_SECONDS;     // 방금 맞았는지 (연달아 달아나지는 않음)
  if (mob.isInWater && mob.hurtTime <= 0) hitMob(mob, 2, { from: null }); // 물을 싫어함
  if (!(mob.warpIn <= 0 || wasHit || mob.isInWater)) return;    // 이동할 때가 아님
  mob.warpIn = 7 + Math.random() * 8;                           // 다음 시각
  mob.sinceWarp = 0;                                            // 처음부터 다시 셈
  if (mob.isAngry && !mob.isInWater && !wasHit && distance < 10) return; // 쫓는 중이고 가까우면 그냥 걸어감
  if (teleportRandomly(mob, mob.isAngry ? 6 : 12)) playEffect('teleport', soundVolumeFor(mob)); // 슉
}
