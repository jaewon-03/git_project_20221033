/**
 * mobs.js
 * 역할: 몬스터와 동물 목록을 갖고, 매 프레임 하나씩 움직인다. (밤에는 몬스터, 낮에는 동물이 나타남)
 * 사용처: main.js가 매 프레임 updateMobs(dt)를 부르고, targeting.js·arrows.js 등이 맞은 몹을 찾는다.
 * NOTE: 하는 일마다 파일을 나눴다. mob-types(성질)·mob-looks(모습)·mob-spawning(만들기)·mob-damage(맞기)·mob-attacks(공격)·mob-moves(걸음)·mob-animation(동작)
 *       모습은 상자 몇 개로 직접 만들고 색도 직접 정했다. 다른 게임의 캐릭터 그림·이름은 쓰지 않는다.
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { clock } from './scene.js'; // 3D 무대(scene.js)에서 가져옵니다.
import { animateMob } from './mob-animation.js'; // 몹 동작(mob-animation.js)에서 가져옵니다.
import { angleDifference } from './math-utils.js'; // 공통 계산(math-utils.js)에서 가져옵니다.
import { canSeePlayer, isMobAggressive, shootAtPlayer, updateFuse } from './mob-attacks.js'; // 몹의 공격(mob-attacks.js)에서 가져옵니다.
import { damagePlayer } from './health.js'; // 체력(health.js)에서 가져옵니다.
import { decideMove, hoverAbove, updateHop, updateTeleport } from './mob-moves.js'; // 몹의 걸음(mob-moves.js)에서 가져옵니다.
import { finishDeath, soundVolumeFor, updateBarter, updateBurning } from './mob-damage.js'; // 몹이 맞는 일(mob-damage.js)에서 가져옵니다.
import { isBodyBlocked, moveBodyWithPhysics } from './physics.js'; // 물리(physics.js)에서 가져옵니다.
import { playEffect } from './audio.js'; // 소리(audio.js)에서 가져옵니다.
import { removeMob, trySpawn } from './mob-spawning.js'; // 몹 만들기·없애기(mob-spawning.js)에서 가져옵니다.
import { shootBall } from './projectiles.js'; // 별똥(projectiles.js)에서 가져옵니다.
import { spawnColorParticles } from './particles.js'; // 파편(particles.js)에서 가져옵니다.
import { updateAnimal } from './animals.js'; // 기르는 동물(animals.js)에서 가져옵니다.
import { updateBodyLight } from './lighting.js'; // 칸마다 빛(lighting.js)에서 가져옵니다.
import { updateBoss } from './boss.js'; // 보스(boss.js)에서 가져옵니다.

export const mobs = [];                     // 지금 세계에 있는 몬스터·동물 목록
let spawnTimer = 0;                         // 다음 등장까지 남은 시간(초)

/** 쓰러진 몹을 옆으로 넘어뜨리고 잠시 뒤 없앤다. */
function updateDying(mob, dt) {
  mob.dyingTime += dt;                                                  // 쓰러진 뒤 지난 시간
  const fall = Math.min(1, mob.dyingTime / 0.4);                        // 넘어지는 진행 (0.4초)
  mob.group.rotation.z = Math.PI / 2 * (1 - (1 - fall) ** 3);           // 옆으로 넘어지고 처음엔 빠르고 끝에 천천히 (툭 멈추지 않게)
  mob.materials.forEach((material) => material.emissive?.setRGB(0.6, 0, 0)); // 빨갛게
  if (mob.dyingTime > CONFIG.MOB_DEATH_SECONDS) finishDeath(mob);                            // 잠시 뒤 사라짐
}

/**
 * 너무 멀거나 세계 밖으로 떨어진 몹을 정리한다.
 * @returns {boolean} 이번 프레임에 계속 움직여도 되면 true
 */
function keepMobNear(mob, distance) {
  const isFar = distance > CONFIG.MOB_DESPAWN_DISTANCE;           // 너무 멀리 있는지
  mob.group.visible = !isFar;                                     // 멀면 안 그림
  if (isFar && mob.isKept) return false;                          // 기르는 동물은 멀어도 사라지지 않고 제자리에 멈춰 있음
  if (!isFar && mob.position.y >= CONFIG.FALL_LIMIT_Y) return true; // 가까이에 잘 있음
  removeMob(mob);                                                 // 멀거나 떨어지면 없앰
  return false;                                                   // 이 몹은 여기서 끝
}

/** 종류마다 다른 특별한 행동(거래·짝짓기·순간 이동·떠다니기·뛰기)을 한 프레임 진행한다. */
function updateHabits(mob, distance, dt) {
  const type = mob.type;                                          // 종류
  updateBarter(mob, dt);                                        // 도깨비 거래
  if (!type.hostile && mob.kind !== 'villager') updateAnimal(mob, dt); // 짝 찾기와 자라기
  if (type.teleports) updateTeleport(mob, distance, dt);        // 방랑자의 순간 이동
  if (type.flies) hoverAbove(mob, dt);                          // 떠 있는 높이
  if (type.hops) updateHop(mob, dt);                            // 통통 뛰기
}

/**
 * 정한 쪽으로 걷는다. 벽에 막히면 뛰어넘거나 기어오른다.
 * @returns {number} 실제로 움직인 거리
 */
function walkMob(mob, plan, dt) {
  const type = mob.type;                                                  // 종류
  const knocked = mob.knockback.lengthSq() >= 1;                          // 밀려나는 중인지
  const speed = plan.speed * (mob.isInWater ? CONFIG.MOB_WATER_SPEED : 1) * (type.hops && mob.isOnGround ? 0 : 1); // 물속은 느리게, 튀는 종류는 공중에서만 나아감
  const move = knocked || mob.fuse > 0 ? new THREE.Vector3() : plan.dir.clone().multiplyScalar(speed * dt); // 밀려나거나 부푸는 동안에는 걷지 않음
  move.addScaledVector(mob.knockback, dt);                                // 밀림도 더함
  mob.knockback.multiplyScalar(Math.max(0, 1 - dt * 8));                  // 밀림은 금방 줄어듦
  const before = mob.position.clone();                                    // 움직이기 전
  moveBodyWithPhysics(mob, move, dt);                                     // 중력·충돌
  const moved = Math.hypot(mob.position.x - before.x, mob.position.z - before.z); // 실제 움직인 거리
  const isBlocked = move.lengthSq() > 0 && moved < move.length() * 0.5;   // 벽에 막혔는지
  if (type.flies) {                                                     // 떠다니는 종류는 막히면 위로
    if (isBlocked) mob.velocityY = CONFIG.MOB_FLY_UP_SPEED;                                 // 위로 떠오름
  } else if (isBlocked && type.climbs) mob.velocityY = CONFIG.MOB_CLIMB_SPEED;               // 거미는 벽을 타고 오름
  else if (isBlocked && mob.isOnGround) mob.velocityY = CONFIG.JUMP_POWER; // 아니면 뛰어 넘음 (1칸 턱)
  if (mob.isInWater) mob.velocityY = Math.max(mob.velocityY, isBlocked ? CONFIG.JUMP_POWER * 0.9 : 1.5); // 물에서는 떠서 헤엄
  if (type.slowFall) mob.velocityY = Math.max(mob.velocityY, -2.5);       // 닭은 날개로 천천히 내려옴
  return moved;                                                           // 걸은 만큼 다리를 움직임 (animateMob)
}

/** 몸을 가는 쪽으로 부드럽게 돌린다. */
function turnMob(mob, face, dt) {
  if (face && face.lengthSq() > 0) {                                      // 가는(보는) 쪽이 있으면
    const targetYaw = Math.atan2(face.x, face.z);               // 그쪽 각도 (모델 앞이 +z)
    const turnSpeed = mob.type.hostile ? CONFIG.MOB_TURN_SPEED : CONFIG.ANIMAL_TURN_SPEED;                               // 몬스터는 빨리, 동물은 느긋하게 돎
    mob.yaw += angleDifference(mob.yaw, targetYaw) * (1 - Math.exp(-turnSpeed * dt)); // 짧은 쪽으로 부드럽게 돎 (툭 돌지 않게)
  }
  mob.group.rotation.y = mob.yaw;                                         // 몸 방향 적용
}

/** 거미가 가까운 플레이어에게 뛰어올라 덮친다. */
function leapAtPlayer(mob, toPlayer, dt) {
  const distance = toPlayer.length();                                     // 수평 거리
  const isAggressive = isMobAggressive(mob);                              // 지금 공격하는 상태인지
  mob.leapCooldown = Math.max(0, mob.leapCooldown - dt);                  // 거미 덮치기 쉬는 시간
  if (mob.kind === 'spider' && isAggressive && distance < CONFIG.SPIDER_LEAP_DISTANCE && distance > 1.5 && mob.isOnGround && mob.leapCooldown <= 0) { // 거미가 가까우면
    mob.velocityY = CONFIG.SPIDER_LEAP_POWER;                                                    // 뛰어올라
    mob.knockback.copy(toPlayer).normalize().multiplyScalar(CONFIG.SPIDER_LEAP_POWER);           // 플레이어 쪽으로 덮침 (밀림 값을 앞쪽으로 씀)
    mob.leapCooldown = CONFIG.SPIDER_LEAP_SECONDS;                                               // 2.5초 쉼
  }
}

/** 해골 궁수가 플레이어가 보이면 일정한 간격으로 화살을 쏜다. */
function updateArcher(mob, distance, dt) {
  mob.shootTimer -= dt;                                                 // 쏘기 간격
  if (mob.shootTimer <= 0 && distance < CONFIG.SKELETON_SHOOT_DISTANCE && !state.isGameOver && canSeePlayer(mob)) { // 보이고 가까우면
    shootAtPlayer(mob);                                                 // 쏩니다.
    mob.shootTimer = CONFIG.SKELETON_SHOOT_SECONDS * (0.8 + Math.random() * 0.4); // 다음 간격
  }
}

/** 떠다니는 몬스터가 불덩이를 세 발씩 끊어 쏜다. */
function updateFireballs(mob, dt) {
  const type = mob.type;                                                  // 종류
  mob.shootTimer -= dt;                                       // 쏘기 간격
  if (mob.shootTimer <= 0 && canSeePlayer(mob)) {             // 보이면
    mob.burst = ((mob.burst ?? 0) + 1) % 3;                   // 세 발씩
    mob.shootTimer = mob.burst === 0 ? CONFIG.EMBER_REST_SECONDS : CONFIG.EMBER_SHOT_SECONDS;            // 세 발 뒤에 쉼
    const from = new THREE.Vector3(mob.position.x, mob.position.y + mob.height * 0.72, mob.position.z); // 불씨 가운데
    const aim = new THREE.Vector3(state.position.x + (Math.random() - 0.5), state.position.y + 1, state.position.z + (Math.random() - 0.5)).sub(from).normalize(); // 살짝 빗나가게
    shootBall(from.addScaledVector(aim, 0.6), aim, { color: 0xff8a1e, size: 0.32, speed: CONFIG.EMBER_BALL_SPEED, damage: type.damage, burns: !type.ball, reason: '불씨 정령의 불덩이에 맞았어요', ...type.ball }); // 불덩이
    playEffect('ballShoot', soundVolumeFor(mob));             // 화륵
  }
}

/** 플레이어가 가까우면 종류에 맞게 공격한다. (부딪히기·덮치기·활·불덩이) */
function attackPlayer(mob, toPlayer, dt) {
  const type = mob.type;                                                  // 종류
  const distance = toPlayer.length();                                     // 수평 거리
  const heightGap = Math.abs(state.position.y - mob.position.y);          // 높이 차이
  const isAggressive = isMobAggressive(mob);                                  // 지금 공격하는 상태인지
  mob.attackCooldown = Math.max(0, mob.attackCooldown - dt);              // 공격 쉬는 시간
  if (isAggressive && type.attack === 'melee' && distance < type.reach && heightGap < 1.5 && mob.attackCooldown <= 0) { // 가까이 닿으면
    damagePlayer(type.damage, mob.position, `${type.name}에게 쓰러졌어요`); // 플레이어가 다칩니다.
    mob.attackCooldown = 1;                                               // 1초 쉼
  }
  if (mob.kind === 'spider') leapAtPlayer(mob, toPlayer, dt);             // 거미 덮치기
  if (type.attack === 'ranged' && isAggressive) updateArcher(mob, distance, dt); // 해골 궁수
  if (type.attack === 'fireball' && isAggressive && distance < CONFIG.EMBER_SHOOT_DISTANCE && !state.isGameOver) updateFireballs(mob, dt); // 불씨 정령·꼬마 가오리
}

/** 맞으면 빨갛게, 타면 주황으로, 터지기 직전에는 하얗게 빛나게 한다. */
function updateMobGlow(mob, dt) {
  mob.hurtTime = Math.max(0, mob.hurtTime - dt);                          // 번쩍임 시간
  const flicker = mob.isBurning ? 0.35 + Math.sin(clock.elapsedTime * 25) * 0.15 : 0; // 타는 중이면 주황으로 일렁임
  mob.materials.forEach((material) => material.emissive?.setRGB(mob.hurtTime > 0 ? 0.6 : flicker, mob.hurtTime > 0 ? 0 : flicker * 0.45, 0)); // 맞으면 빨강, 타면 주황
  if (mob.fuse > 0 && mob.hurtTime <= 0 && Math.sin(mob.fuse * mob.fuse * 22) > 0) mob.materials.forEach((material) => material.emissive?.setRGB(0.5, 0.45, 0.4)); // 부풀 때 하얗게 깜빡임 (점점 빨리)
}

/** 가끔 울음소리를 낸다. 가까울수록 크게 들린다. */
function updateMobVoice(mob, dt) {
  mob.idleIn -= dt;                                                       // 울음 간격
  if (mob.idleIn <= 0) {                                                  // 때가 되면
    mob.idleIn = CONFIG.MOB_SOUND_SECONDS * (0.5 + Math.random());        // 다음 간격
    const volume = soundVolumeFor(mob);                                   // 가까울수록 크게
    if (volume > 0) playEffect(mob.type.sounds.idle, volume);                 // 들리는 거리면 소리
  }
}

/** 몹 하나를 한 프레임 움직인다. */
function updateMob(mob, dt) {
  if (mob.type.attack === 'orb') {                                      // 보호 구슬은 boss.js가 움직임
    updateOrb(mob, dt);                                                 // 둘레를 돌게
    return;                                                             // 여기서 끝
  }
  if (mob.type.attack === 'boss') {                                     // 보스는 boss.js가 움직임
    updateBoss(mob, dt);                                                // 보스의 행동
    updateBodyLight(mob, mob.light, dt);                                // 몸 밝기를 자리에 맞춤
    return;                                                             // 여기서 끝
  }
  const type = mob.type;                                                  // 종류
  if (mob.dyingTime >= 0) {                                             // 쓰러지는 중이면 넘어지는 동작만
    updateDying(mob, dt);                                               // 넘어지는 동작
    return;                                                             // 여기서 끝
  }
  const toPlayer = new THREE.Vector3(state.position.x - mob.position.x, 0, state.position.z - mob.position.z); // 플레이어 쪽 수평
  const distance = toPlayer.length();                                     // 수평 거리
  if (!keepMobNear(mob, distance)) return;                                // 멀거나 떨어졌으면 끝
  if (isBodyBlocked(mob.position, mob.width, mob.height)) mob.position.y = Math.floor(mob.position.y) + 1; // 몸 안에 블록이 생기면 위로 빼 줌
  if (mob.calmIn > 0 && !state.isGameOver) {                            // 시간이 지나면 화가 풀림
    mob.calmIn -= dt;                                                   // 화가 풀릴 시간을 줄임
    if (mob.calmIn <= 0) mob.isAngry = false;                           // 다 되면 화를 풂
  }
  updateHabits(mob, distance, dt);                                        // 종류마다 특별한 행동
  const plan = decideMove(mob, toPlayer, dt);                   // 어디로 갈지
  if (type.attack === 'explode' && updateFuse(mob, distance, dt)) return;       // 폭탄 버섯이 터졌으면 끝
  const moved = walkMob(mob, plan, dt);                                   // 걷고, 실제로 움직인 거리를 받음
  turnMob(mob, plan.face, dt);                                            // 가는 쪽을 보게
  attackPlayer(mob, toPlayer, dt);                                        // 가까우면 공격
  updateBurning(mob, dt);                                                 // 햇빛에 타는지
  updateMobGlow(mob, dt);                                                 // 맞거나 탈 때 색
  updateMobVoice(mob, dt);                                                // 울음소리
  updateBodyLight(mob, mob.light, dt);               // 움직인 자리의 빛을 부드럽게 따라감
  animateMob(mob, { isMoving: moved > dt * 0.2, distance, moved }, dt);                 // 다리·팔 움직임 걸은 거리도 넘김
}

/** 보호 구슬: 깨지면 빛 조각으로 흩어진다 (자리는 boss.js의 moveOrbs가 정함) */
function updateOrb(mob, dt) {
  if (mob.dyingTime >= 0) {                                       // 깨짐
    spawnColorParticles(mob.position.x - 0.5, mob.position.y, mob.position.z - 0.5, 0x5af0d0, 18); // 물빛 조각
    removeMob(mob);                                               // 사라짐
    return;                                                       // 끝
  }
  mob.hurtTime = Math.max(0, mob.hurtTime - dt);                  // 맞은 티
  mob.group.scale.setScalar(1 + mob.hurtTime * 0.8);              // 맞으면 잠깐 커짐
}

/**
 * 모든 몹을 움직이고, 모자라면 새로 내보낸다. (매 프레임)
 * @param {number} dt - 흐른 시간(초)
 */
export function updateMobs(dt) {
  if (!state.isPlaying) return;                                           // 멈춘 동안에는 몹도 멈춤
  spawnTimer -= dt;                                                       // 등장 간격
  if (spawnTimer <= 0) {                                                // 때가 되면 하나씩
    spawnTimer = CONFIG.MOB_SPAWN_SECONDS;                              // 다음에 만들 때까지 시간
    trySpawn();                                                         // 몹 하나를 만들어 봄
  }
  [...mobs].forEach((mob) => updateMob(mob, dt));                         // 복사본으로 돎 (도는 중에 지워져도 안전)
}

/**
 * 점이 어떤 몹 몸 안에 있는지 찾는다. (화살 맞음)
 * @param {THREE.Vector3} point - 확인할 점
 * @param {object} [ignore] - 빼고 볼 몹 (화살을 쏜 해골)
 */
export function findMobAt(point, ignore = null) {
  return mobs.find((mob) => {                                             // 몹 중에서
    if (mob === ignore || mob.dyingTime >= 0) return false;               // 쏜 몹·쓰러지는 몹은 빼고
    const half = mob.width / 2 + 0.1;                                     // 몸 폭 절반 (조금 넉넉히)
    return Math.abs(point.x - mob.position.x) < half && Math.abs(point.z - mob.position.z) < half // 좌우·앞뒤가 몸 안이고
      && point.y > mob.position.y && point.y < mob.position.y + mob.height + 0.1; // 발부터 머리까지
  });
}

/**
 * 물체(맞은 상자)가 어느 몹의 것인지 찾는다. (조준)
 * @param {THREE.Object3D} object - 광선에 맞은 물체
 */
export function findMobByObject(object) {
  return mobs.find((mob) => {                                             // 몹 중에서
    for (let current = object; current; current = current.parent) {       // 부모를 따라 올라가며
      if (current === mob.group) return mob.dyingTime < 0;                // 그 몹의 그룹이면 (쓰러지는 중은 빼고)
    }
    return false;                                                         // 안 된다고 알려 줍니다.
  });
}
