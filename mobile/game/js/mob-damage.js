/**
 * mob-damage.js
 * 역할: 몹이 맞고, 햇빛에 타고, 쓰러져 물건을 떨어뜨리는 일을 맡는다. 도깨비와의 거래도 여기 있다.
 * 사용처: interaction.js·arrows.js 등이 hitMob(), mobs.js가 매 프레임 updateBurning()을 부른다.
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { clock } from './scene.js'; // 3D 무대(scene.js)에서 가져옵니다.
import { BLOCK_ID } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다.
import { getBlock } from './world.js'; // 세계 데이터(world.js)에서 가져옵니다.
import { getIdByKey } from './items.js'; // 물건(items.js)에서 가져옵니다.
import { getRules } from './difficulty.js'; // 난이도(difficulty.js)에서 가져옵니다.
import { isNight } from './sky.js'; // 낮과 밤(sky.js)에서 가져옵니다.
import { isPointInLava } from './physics.js'; // 물리(physics.js)에서 가져옵니다.
import { isRaining } from './weather.js'; // 날씨(weather.js)에서 가져옵니다.
import { mobs } from './mobs.js'; // 몬스터·동물(mobs.js)에서 가져옵니다.
import { pickWeighted, removeMob } from './mob-spawning.js'; // 몹 만들기·없애기(mob-spawning.js)에서 가져옵니다.
import { playEffect } from './audio.js'; // 소리(audio.js)에서 가져옵니다.
import { scaleBossDamage } from './boss.js'; // 보스(boss.js)에서 가져옵니다.
import { spawnColorParticles } from './particles.js'; // 파편(particles.js)에서 가져옵니다.
import { spawnDrop } from './drops.js'; // 떨어진 물건(drops.js)에서 가져옵니다.
import { spawnXpOrbs } from './survival.js'; // 경험치(survival.js)에서 가져옵니다.

// ----- 맞기·쓰러지기 -----

/**
 * 몹을 때린다. (플레이어 공격·화살·햇빛)
 * @param {object} mob - 맞은 몹
 * @param {number} damage - 줄어드는 체력
 * @param {object} [options] - from: 때린 곳 (밀려나는 방향, null이면 밀리지 않음), byPlayer: 플레이어가 때렸는지
 */
export function hitMob(mob, damage = CONFIG.PLAYER_ATTACK_DAMAGE, { from = state.position, byPlayer = true } = {}) { // byPlayer: 플레이어가 때렸는지 (폭발이면 경험치 없음)
  if (mob.dyingTime >= 0) return;                                         // 이미 쓰러지는 중이면 무시
  if (from && byPlayer && mob.type.hostile && mob.type.attack !== 'orb') damage *= getRules().hit; // 난이도 (보호 구슬은 그대로)
  mob.health -= from && mob.type.attack === 'boss' ? scaleBossDamage(mob, damage) : damage; // 보스는 때에 따라 통하는 정도가 다름
  if (from && byPlayer) mob.lastHitByPlayer = true;                                   // 플레이어(또는 플레이어 화살)가 때렸으면 경험치를 줌
  mob.hurtTime = CONFIG.MOB_HURT_SECONDS;                                                     // 0.3초 동안 빨갛게
  if (from) {                                                             // 때린 곳이 있으면
    const away = new THREE.Vector3(mob.position.x - from.x, 0, mob.position.z - from.z); // 반대쪽으로
    if (away.lengthSq() < 0.0001) away.set(0, 0, 1);                      // 겹쳤으면 아무 쪽으로
    mob.knockback.copy(away.normalize().multiplyScalar(CONFIG.MOB_KNOCKBACK_SPEED)); // 밀려나는 속도
    if (mob.isOnGround) mob.velocityY = CONFIG.MOB_HIT_JUMP;                                // 살짝 튀어 오름
    if (!mob.type.hostile) mob.fleeUntil = clock.elapsedTime + CONFIG.ANIMAL_FLEE_SECONDS;         // 동물은 5초 동안 도망
    if (mob.type.neutralByDay) mob.isAngry = true;                        // 거미는 맞으면 화가 남
    if (mob.type.neutral && byPlayer) angerGroup(mob);          // 도깨비·방랑자는 맞으면 화를 냄
  }
  const volume = soundVolumeFor(mob);                                     // 거리에 맞는 소리 크기
  if (mob.health > 0) {                                                 // 살아 있으면 아픈 소리
    playEffect(mob.type.sounds.hurt, volume);                           // 아파하는 소리
    return;                                                             // 여기서 끝
  }
  playEffect(mob.type.sounds.death, volume);                              // 쓰러지는 소리
  mob.dyingTime = 0;                                                      // 쓰러지기 시작 (옆으로 넘어짐)
}

/** 얌전하던 몹을 화나게 한다. 도깨비는 가까운 무리가 다 같이 화를 냄 */
export function angerGroup(mob) {
  if (state.isCreative) return;                                 // 크리에이티브에서는 덤비지 않음
  mobs.filter((other) => other === mob || (mob.kind === 'goblin' && other.kind === 'goblin' && other.position.distanceTo(mob.position) < CONFIG.GOBLIN_HELP_DISTANCE)) // 무리
    .forEach((other) => {                                               // 30초 동안 화남
      other.isAngry = true;                                             // 화를 내고
      other.calmIn = CONFIG.MOB_ANGRY_SECONDS;                                                // 30초 뒤에 풀림
    });
}

// 도깨비가 금을 받고 주는 물건: [이름, 최소, 최대, 비율]
const BARTER_TABLE = [['obsidian', 1, 2, 0.16], ['voidPearl', 1, 2, 0.16], ['quartz', 4, 9, 0.2], ['glowDust', 3, 6, 0.16], ['arrow', 6, 12, 0.14], ['string', 2, 5, 0.1], ['alloyScrap', 1, 1, 0.04], ['flameRod', 1, 1, 0.04]];

/** 도깨비에게 금괴를 준다. 받았으면 true (잠깐 살펴본 뒤 물건을 던져 줌) */
export function offerGold(mob) {
  if (mob.kind !== 'goblin' || mob.isAngry || mob.barterTime > 0) return false; // 화났거나 이미 살펴보는 중
  mob.barterTime = CONFIG.BARTER_SECONDS;                                         // 금을 살펴보는 시간
  playEffect('goblinGrunt', 1);                                 // 흐음
  return true;                                                  // 받음
}

/** 금을 살펴보던 도깨비가 다 봤으면 물건을 던져 준다 */
export function updateBarter(mob, dt) {
  if (!mob.barterTime) return;                                  // 거래 중이 아님
  mob.barterTime = Math.max(0, mob.barterTime - dt);            // 시간이 감
  if (mob.barterTime > 0) return;                               // 아직
  const key = pickWeighted(BARTER_TABLE.map(([name, , , weight]) => [name, weight])); // 줄 물건
  const [, min, max] = BARTER_TABLE.find(([name]) => name === key); // 개수 범위
  const toPlayer = new THREE.Vector3(state.position.x - mob.position.x, 0, state.position.z - mob.position.z).normalize(); // 내 쪽
  spawnDrop({ id: getIdByKey(key), count: min + Math.floor(Math.random() * (max - min + 1)) }, mob.position.x + toPlayer.x, mob.position.y + 1, mob.position.z + toPlayer.z); // 던져 줌
  playEffect('pickup', 0.8);                                    // 톡
}

/** 쓰러진 몹이 물건을 떨어뜨리고 사라진다. */
export function finishDeath(mob) {
  const { x, y, z } = mob.position;                                       // 쓰러진 곳
  spawnColorParticles(x - 0.5, y + 0.3, z - 0.5, mob.type.color, 16);     // 조각이 흩어지고
  spawnColorParticles(x - 0.5, y + 0.3, z - 0.5, 0xdddddd, 8);            // 흰 연기
  (mob.growLeft > 0 ? [] : mob.type.drops).forEach(([key, min, max, chance]) => {                   // 떨어뜨릴 물건마다
    if (Math.random() > chance) return;                                   // 확률에 안 걸리면 없음
    const count = min + Math.floor(Math.random() * (max - min + 1));      // 개수 (min~max)
    const id = getIdByKey(key);                                           // 이름 → 번호
    if (count > 0 && id !== null) spawnDrop({ id, count }, x, y + 0.5, z);    // 땅에 떨어뜨립니다.
  });
  if (mob.lastHitByPlayer) spawnXpOrbs(mob.type.hostile ? Math.round(5 * getRules().xp) : 1 + Math.floor(Math.random() * 3), x, y + 0.5, z); // 경험치 구슬 (몬스터 5, 동물 1~3)
  removeMob(mob);                                                         // 사라집니다.
}

/** 가까울수록 큰 소리 크기 (멀면 0) */
export function soundVolumeFor(mob) {
  const distance = mob.position.distanceTo(state.position);               // 거리
  return Math.max(0, 1 - distance / CONFIG.MOB_HEAR_DISTANCE);            // 0~1
}

/** 머리 위로 하늘이 뚫려 있는지 (햇빛에 타는지 확인) */
function isUnderOpenSky(mob) {
  const x = Math.floor(mob.position.x);                                   // 좌표를 정합니다.
  const z = Math.floor(mob.position.z);                                   // 좌표를 정합니다.
  for (let y = Math.floor(mob.position.y + mob.height); y < CONFIG.WORLD_HEIGHT; y++) { // 머리 위부터 꼭대기까지
    if (getBlock(x, y, z) !== BLOCK_ID.air) return false;                 // 무엇이든 있으면 그늘
  }
  return true;                                                            // 됐다고 알려 줍니다.
}

/** 좀비·해골이 낮에 하늘 아래 있으면 1초마다 탄다. (비가 오면 안 탐) */
export function updateBurning(mob, dt) {
  mob.burnTimer -= dt;                                                    // 1초마다 확인
  if (mob.burnTimer > 0) return;                                          // 조건이 맞지 않으면 끝냅니다.
  mob.burnTimer = 1;                                                      // 1초마다 탐
  const inLava = !mob.type.fireproof && isPointInLava(mob.position, 0.3);  // 용암에 빠졌는지 (지옥 몬스터는 괜찮음)
  mob.isBurning = inLava || (mob.type.burns && !isNight() && !isRaining() && !mob.isInWater && isUnderOpenSky(mob)); // 탈 조건
  if (!mob.isBurning) return;                                             // 조건이 맞지 않으면 끝냅니다.
  spawnColorParticles(mob.position.x - 0.5, mob.position.y + mob.height * 0.6, mob.position.z - 0.5, 0xff8a1e, 4); // 불꽃 조각
  playEffect('fizz', soundVolumeFor(mob) * 0.6);                          // 치익
  hitMob(mob, inLava ? CONFIG.MOB_LAVA_DAMAGE : CONFIG.SUN_BURN_DAMAGE, { from: null });                 // 체력이 줄어듦 (밀리지 않음)
}
