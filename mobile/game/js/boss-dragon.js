/**
 * boss-dragon.js
 * 역할: 공허 용의 공략: 하늘을 돌며 별똥 → 덮치기 또는 땅에 앉기(숨결 → 돌풍 → 지침).
 * 사용처: boss.js가 매 프레임 moveDragon()을 부른다.
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { blowGust, spawnPool } from './boss-moves.js'; // 보스의 바닥 공격(boss-moves.js)에서 가져옵니다.
import { damagePlayer } from './health.js'; // 체력(health.js)에서 가져옵니다.
import { faceFlight, flyTo, getCirclePoint, getYawToPlayer, setPhase, spitStars, touchPlayer, turnTo } from './boss-flight.js'; // 보스의 날기(boss-flight.js)에서 가져옵니다.
import { getCrystals } from './boss-crystals.js'; // 회복 수정(boss-crystals.js)에서 가져옵니다.
import { getRules } from './difficulty.js'; // 난이도(difficulty.js)에서 가져옵니다.
import { playEffect } from './audio.js'; // 소리(audio.js)에서 가져옵니다.
import { showMessage } from './ui.js'; // 화면 요소(ui.js)에서 가져옵니다.
import { spawnColorParticles } from './particles.js'; // 파편(particles.js)에서 가져옵니다.

/** 공허 용의 날개·목·꼬리·다리·턱을 움직인다 */
export function animateDragon(boss, dt) {
  boss.idleTime += dt * (boss.phase === 'dive' || boss.phase === 'dash' ? 1.9 : boss.phase === 'rest' || boss.phase === 'stun' ? 0.6 : 1); // 덮칠 때 빨리
  const isSitting = boss.phase === 'rest' && boss.sitTime > 0 && !(boss.gustLift > 0.05); // 땅에 앉았는지 (돌풍 때는 날개를 폄)
  boss.fold += ((isSitting ? 1 : 0) - boss.fold) * Math.min(1, dt * 3); // 앉으면 날개를 접음
  boss.jawTime = Math.max(0, boss.jawTime - dt);                // 입 벌린 시간
  const flap = boss.idleTime * 2.4;                                // 날갯짓 박자
  const open = 1 - boss.fold;                                   // 펼친 정도
  const lift = (boss.gustLift ?? 0) * 0.9;                      // 돌풍 직전에 날개를 치켜든 정도
  boss.wings.forEach(({ side, inner, middle, outer }) => {      // 마디마다 조금씩 늦게 따라옴
    inner.rotation.set(0, side * boss.fold * 0.75, side * ((Math.sin(flap) * 0.5 + 0.12) * open * (1 - lift) + boss.fold * 0.75 + lift)); // 어깨: 접으면 위로 세우고 뒤로
    middle.rotation.set(0, side * boss.fold * 0.5, side * (Math.sin(flap - 0.8) * 0.42 * open - boss.fold * 1.7)); // 팔꿈치: 접으면 아래로 꺾임
    outer.rotation.set(0, side * boss.fold * 0.3, side * (Math.sin(flap - 1.5) * 0.45 * open - boss.fold * 0.5)); // 끝
  });
  const isLow = boss.phase === 'rest' && ((boss.sitTime > 0.7 && boss.sitTime < CONFIG.DRAGON_BREATH_END) || boss.hasGust); // 숨결을 뿜거나 지쳤을 때
  boss.bow = (boss.bow ?? 0) + ((isLow ? 1 : 0) - (boss.bow ?? 0)) * Math.min(1, dt * 4); // 고개를 숙인 정도
  boss.neck.forEach((joint, i) => { joint.rotation.set(boss.bow * 0.12 + (i < 2 ? -0.22 : 0.16) + Math.sin(flap * 0.5 - i * 0.5) * 0.05, Math.sin(flap * 0.35 - i * 0.4) * 0.07, 0); }); // S자로 굽은 목
  boss.skull.rotation.x = 0.1 - Math.min(0.25, boss.jawTime * 0.4) * (1 - boss.bow) - boss.bow * (boss.hasGust ? -0.1 : 0.25); // 울 때 머리를 듦
  boss.jaw.rotation.x = 0.06 + Math.min(1, boss.jawTime * 3) * 0.55; // 입
  boss.tail.forEach((joint, i) => { joint.rotation.set(Math.sin(flap * 0.5 - i * 0.5) * 0.09 + boss.fold * (i < 2 ? 0.12 : -0.05), Math.sin(flap * 0.6 - i * 0.55) * 0.15, 0); }); // 물결치는 꼬리
  boss.feet.forEach((leg, i) => { leg.rotation.x = open * (0.95 + Math.sin(flap - i) * 0.06); }); // 날 때는 다리를 뒤로 접음
}

/** 공허 용: 하늘을 돌며 별똥 → 덮치기 또는 땅에 앉기(숨결 → 돌풍 → 지침) */
export function moveDragon(boss, dt) {
  const isAngry = boss.health < boss.type.health / 2;           // 반 넘게 다치면 화가 남
  const pace = isAngry ? CONFIG.DRAGON_ANGRY_PACE : 1;                               // 화나면 빨라짐
  if (isAngry && !boss.wasAngry) {                              // 한 번만 알림
    boss.wasAngry = true;                                       // 다시 알리지 않게 기억
    boss.jawTime = 1.5;                                         // 입을 벌려 울부짖음
    playEffect('bossRoar');                                     // 울부짖는 소리
    showMessage('🐉 용이 화났어요! 더 빨라지고 별똥을 세 개씩 쏴요', 3);            // 화났다고 알림
  }
  if (boss.phase === 'rest') {                                  // 땅에 앉는 중
    sitDown(boss, dt, pace);                                    // 앉아 있을 때의 행동
    return;                                                     // 여기서 끝
  }
  boss.angle += dt * CONFIG.DRAGON_CIRCLE_SPEED * pace;                               // 빙글빙글
  if (boss.phase === 'circle') {                                // 하늘을 돎
    flyTo(boss, getCirclePoint(boss), { speed: CONFIG.DRAGON_FLY_SPEED * pace, agility: 1.3, dt });      // 크게 돎
    boss.spitTimer -= dt;                                       // 다음 별똥까지
    if (boss.spitTimer <= 0 && !state.isGameOver && !state.isCreative) { // 쏘기
      boss.spitTimer = CONFIG.DRAGON_SPIT_SECONDS + Math.random() * 1.6;               // 다음에 쏠 때까지 시간
      spitStars(boss, isAngry ? 3 : 1);                         // 화나면 세 개씩 쏨
    }
    if (boss.phaseTime > (isAngry ? CONFIG.DRAGON_ANGRY_CIRCLE_SECONDS : CONFIG.DRAGON_CIRCLE_SECONDS)) {                  // 다 돌았으면
      const hasCrystals = boss.isGuardian && getCrystals().length > 0; // 수정이 남았나
      const restChance = state.isCreative ? 1 : hasCrystals ? CONFIG.DRAGON_REST_CHANCE : CONFIG.DRAGON_REST_CHANCE_NO_CRYSTAL; // 수정을 다 깨면 더 자주 앉음
      setPhase(boss, Math.random() < restChance ? 'rest' : 'dive'); // 앉거나 덮침
      boss.sitTime = 0;                                         // 처음부터
      boss.hasGust = false;                                     // 돌풍을 아직 안 썼음
      boss.jawTime = 1.2;                                       // 입을 벌림
      playEffect('bossRoar', 0.8);                              // 울음
      if (boss.phase === 'rest') showMessage('🐉 용이 땅에 내려앉으려고 해요!'); // 기회
    }
  } else {                                                      // 덮치기
    flyTo(boss, new THREE.Vector3(state.position.x, state.position.y + 0.2, state.position.z), { speed: CONFIG.DRAGON_DIVE_SPEED * pace, agility: 1.8, dt }); // 사람에게
    if (touchPlayer(boss, CONFIG.DRAGON_DIVE_DAMAGE)) setPhase(boss, 'circle');        // 물었으면 다시 하늘로
    else if (boss.phaseTime > CONFIG.DRAGON_DIVE_SECONDS) setPhase(boss, 'circle');      // 놓쳐도 다시 하늘로
  }
  faceFlight(boss, dt);                                         // 가는 쪽 보기
}

/** 용이 땅에 앉아 있는 동안: 숨을 모으고(0~1) → 숨결(1~3.4) → 날개를 들고(~4.4) 돌풍 → 지쳐 있음(~9) */
function sitDown(boss, dt, pace) {
  const gap = boss.rest.clone().sub(boss.position);             // 앉을 자리까지
  flyTo(boss, boss.rest, { speed: Math.min(12, gap.length() * 2), agility: gap.length() < 4 ? 5 : 1.6, dt }); // 가까우면 살며시
  if (gap.length() > 1.2 && boss.sitTime === 0) {               // 아직 내려가는 중
    faceFlight(boss, dt);                                       // 날아가는 쪽을 보게
    if (boss.phaseTime > CONFIG.DRAGON_LAND_LIMIT_SECONDS) boss.sitTime = 0.01;                // 너무 오래 걸리면 그냥 앉은 것으로 침
    return;                                                     // 여기서 끝
  }
  if (boss.sitTime === 0) {                                     // 앉자마자 숨을 들이쉼
    boss.jawTime = 1;                                           // 입을 벌려 숨을 모음
    playEffect('bossInhale');                                   // 숨 들이쉬는 소리
  }
  boss.sitTime += dt * (boss.sitTime < CONFIG.DRAGON_GUST_TIME ? pace : 1 / getRules().rest);         // 화나면 공격만 빨라짐 (지친 시간은 같음)
  boss.body.rotation.x += (0 - boss.body.rotation.x) * Math.min(1, dt * 4); // 몸을 바로
  boss.body.rotation.z += (0 - boss.body.rotation.z) * Math.min(1, dt * 4); // 기울었던 몸을 똑바로
  const isBreathing = boss.sitTime > CONFIG.DRAGON_BREATH_START && boss.sitTime < CONFIG.DRAGON_BREATH_END;   // 숨결을 뿜는 중
  turnTo(boss, getYawToPlayer(boss), { rate: boss.sitTime < 1 ? 3 : isBreathing ? 0.9 : 0.3, dt }); // 숨결 중에는 천천히 돎 → 옆으로 돌아갈 수 있음
  if (boss.sitTime < 1) spawnColorParticles(...getMouth(boss), 0x9a6bff, 1); // 입에 빛이 모임
  if (isBreathing) breathe(boss, dt);                           // 숨결
  if (boss.sitTime > CONFIG.DRAGON_BREATH_END && !boss.hasGust) boss.gustLift = Math.min(1, (boss.gustLift ?? 0) + dt * 1.4); // 날개를 치켜듦 (돌풍 예고)
  if (boss.sitTime > CONFIG.DRAGON_GUST_TIME && !boss.hasGust) {                    // 돌풍
    boss.hasGust = true;                                        // 돌풍은 한 번만
    blowGust(boss.position, CONFIG.DRAGON_GUST_REACH, '용의 날개 돌풍에 날아갔어요'); // 가까운 사람을 밀어냄
    showMessage('🐉 용이 지쳤어요! 지금 공격해요');                          // 공격할 때라고 알림
  }
  if (boss.hasGust) boss.gustLift = Math.max(0, (boss.gustLift ?? 0) - dt * 5); // 날개를 내림
  if (boss.sitTime > CONFIG.DRAGON_SIT_SECONDS) {                                       // 다시 날아오름
    setPhase(boss, 'circle');                                   // 다시 하늘을 돎
    boss.sitTime = 0;                                           // 앉은 시간을 지움
    boss.gustLift = 0;                                          // 돌풍 자세를 풂
  }
}

/** 용의 입 앞 자리 (조각을 뿌릴 자리) */
function getMouth(boss, ahead = 5.2) {
  return [boss.position.x + Math.sin(boss.yaw) * ahead - 0.5, boss.position.y + 1.2, boss.position.z + Math.cos(boss.yaw) * ahead - 0.5]; // 보는 쪽 앞
}

/** 별빛 숨결: 앞쪽 부채꼴로 뿜고, 바닥에 별불 웅덩이를 남긴다 */
function breathe(boss, dt) {
  boss.jawTime = 0.4;                                           // 입을 벌린 채
  const spread = (Math.random() - 0.5) * 0.6;                   // 부채꼴 안 아무 쪽
  const reach = 4 + Math.random() * (CONFIG.DRAGON_BREATH_REACH - 4); // 아무 거리
  const x = boss.position.x + Math.sin(boss.yaw + spread) * reach; // 불티 자리
  const z = boss.position.z + Math.cos(boss.yaw + spread) * reach; // 앞뒤 자리
  if (Math.random() < dt * 45) spawnColorParticles(x - 0.5, boss.position.y + 0.6 + Math.random(), z - 0.5, Math.random() < 0.6 ? 0xb48aff : 0x5af0d0, 2); // 보랏빛 숨결
  boss.poolTimer = (boss.poolTimer ?? 0) - dt;                  // 다음 웅덩이까지
  if (boss.poolTimer <= 0) {                                    // 웅덩이 하나
    boss.poolTimer = CONFIG.DRAGON_POOL_SECONDS;                                      // 다음 웅덩이까지 시간
    spawnPool(x, z, boss.position.y);                           // 바닥에 별불을 깖
    playEffect('breath');                                       // 불 뿜는 소리
  }
  const toX = state.position.x - boss.position.x;               // 사람 쪽
  const toZ = state.position.z - boss.position.z;               // 앞뒤 차이
  const angle = Math.atan2(toX, toZ) - boss.yaw;                // 입이 향한 쪽과의 각도
  const isInCone = Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle))) < 0.42 && Math.hypot(toX, toZ) < CONFIG.DRAGON_BREATH_REACH && Math.abs(state.position.y - boss.position.y) < 3.5; // 부채꼴 안인가
  if (isInCone && !state.isGameOver) damagePlayer(CONFIG.DRAGON_BREATH_DAMAGE, boss.position, '용의 별빛 숨결에 휩싸였어요'); // 맞음 (방패로 막을 수 있음)
}
