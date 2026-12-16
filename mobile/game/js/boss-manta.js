/**
 * boss-manta.js
 * 역할: 공허 가오리의 공략: 보호 구슬 → 별비 → 이어지는 돌진 → 지쳐서 떨어짐.
 * 사용처: boss.js가 매 프레임 moveManta()를 부른다.
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { damagePlayer } from './health.js'; // 체력(health.js)에서 가져옵니다.
import { faceFlight, flyTo, getYawToPlayer, setPhase, turnTo } from './boss-flight.js'; // 보스의 날기(boss-flight.js)에서 가져옵니다.
import { findGround, pushPlayer, showDashLine, spawnStarMark } from './boss-moves.js'; // 보스의 바닥 공격(boss-moves.js)에서 가져옵니다.
import { getRules } from './difficulty.js'; // 난이도(difficulty.js)에서 가져옵니다.
import { mobs } from './mobs.js'; // 몬스터·동물(mobs.js)에서 가져옵니다.
import { playEffect } from './audio.js'; // 소리(audio.js)에서 가져옵니다.
import { removeMob, spawnMob } from './mob-spawning.js'; // 몹 만들기·없애기(mob-spawning.js)에서 가져옵니다.
import { showMessage } from './ui.js'; // 화면 요소(ui.js)에서 가져옵니다.
import { spawnColorParticles } from './particles.js'; // 파편(particles.js)에서 가져옵니다.

/** 공허 가오리의 날개와 꼬리를 움직인다 */
export function animateManta(boss, dt) {
  boss.idleTime += dt * (boss.phase === 'dive' || boss.phase === 'dash' ? 1.9 : boss.phase === 'rest' || boss.phase === 'stun' ? 0.6 : 1); // 덮칠 때 빨리
  const flap = boss.idleTime * 2.4;                                // 날갯짓 박자
  const droop = boss.phase === 'stun' ? -0.28 : 0;              // 지치면 날개가 처짐
  boss.wings.forEach(({ side, inner, middle, outer }) => {      // 마디마다 조금씩 늦게 따라옴
    inner.rotation.z = side * (Math.sin(flap) * (droop ? 0.06 : 0.32) + 0.05 + droop);      // 안쪽
    middle.rotation.z = side * Math.sin(flap - 0.7) * 0.38;        // 가운데
    outer.rotation.z = side * Math.sin(flap - 1.4) * 0.42;         // 끝
  });
  boss.tail.forEach((joint, i) => { joint.rotation.set(Math.sin(flap * 0.5 - i * 0.5) * 0.12, Math.sin(flap * 0.7 - i * 0.6) * 0.16, 0); }); // 물결치는 꼬리
}

/** 보호 구슬을 새로 띄운다 */
export function spawnOrbs(boss) {
  removeOrbs(boss);                                             // 남은 것을 치우고
  boss.orbs = Array.from({ length: CONFIG.MANTA_ORBS }, () => spawnMob('mantaorb', boss.position.x, boss.position.y, boss.position.z)); // 세 개
  boss.hadOrbs = true;                                          // 깨진 순간을 알려고
}

/** 보호 구슬을 치운다 */
export function removeOrbs(boss) {
  (boss.orbs || []).filter((orb) => mobs.includes(orb)).forEach(removeMob); // 남아 있는 것만
  boss.orbs = [];                                               // 비움
}

/** 남은 보호 구슬 수를 센다 */
export function countOrbs(boss) {
  return boss.orbs.filter((orb) => mobs.includes(orb) && orb.dyingTime < 0).length; // 안 깨진 것
}

/** 구슬을 가오리 둘레로 돌린다 */
function moveOrbs(boss, dt) {
  boss.orbAngle = (boss.orbAngle ?? 0) + dt * CONFIG.MANTA_ORB_SPEED;              // 빙글빙글
  boss.orbs.forEach((orb, i) => {                               // 구슬마다
    if (!mobs.includes(orb) || orb.dyingTime >= 0) return;      // 깨짐
    const angle = boss.orbAngle + (i / boss.orbs.length) * Math.PI * 2; // 고르게 벌림
    orb.position.set(boss.position.x + Math.cos(angle) * 4.2, boss.position.y + 0.4 + Math.sin(angle * 2) * 0.7, boss.position.z + Math.sin(angle) * 4.2); // 둘레
    orb.core.rotation.y += dt * 4;                              // 구슬도 돎
  });
}

/** 공허 가오리: 낮게 돌며 별비 → 세 번 돌진 → (구슬이 없으면) 지쳐서 떨어짐 → 구슬 다시 생김 */
export function moveManta(boss, dt) {
  moveOrbs(boss, dt);                                           // 구슬 돌리기
  const orbs = countOrbs(boss);                                 // 남은 구슬
  if (orbs === 0 && boss.hadOrbs) {                             // 방금 다 깨짐
    boss.hadOrbs = false;                                       // 한 번만
    showMessage('🌊 보호 구슬을 다 깼어요! 돌진을 피하면 지쳐서 떨어져요', 3.5); // 다음 할 일
    playEffect('bossHurt');                                     // 아파함
    if (boss.phase === 'circle') startAim(boss, getRules().dashes); // 바로 돌진 준비
  }
  callMantalings(boss);                                         // 많이 다치면 부하를 부름
  if (boss.phase === 'circle') {                                // 사람 둘레를 낮게 돎
    boss.angle += dt * CONFIG.MANTA_CIRCLE_SPEED;                                    // 빠르게
    const goal = new THREE.Vector3(state.position.x + Math.cos(boss.angle) * 11, state.position.y + 5 + Math.sin(boss.angle * 2) * 1.3, state.position.z + Math.sin(boss.angle) * 11); // 화살이 닿는 높이
    flyTo(boss, goal, { speed: CONFIG.MANTA_FLY_SPEED, agility: 1.7, dt });                             // 날기
    faceFlight(boss, dt);                                       // 가는 쪽 보기
    boss.rainTimer -= dt;                                       // 다음 별비까지
    if (boss.rainTimer <= 0 && !state.isGameOver) {             // 별비
      boss.rainTimer = CONFIG.MANTA_RAIN_SECONDS;                                     // 다음 별비까지 시간
      rainStars();                                              // 별을 떨어뜨림
    }
    if (boss.phaseTime > CONFIG.MANTA_CIRCLE_SECONDS) startAim(boss, getRules().dashes); // 돌진 준비
  } else if (boss.phase === 'aim') aimDash(boss, dt);           // 겨누는 중
  else if (boss.phase === 'dash') dash(boss, dt);               // 돌진
  else lieStunned(boss, dt);                                    // 지쳐 있음
}

/** 둘레 다섯 곳에 별비를 예고한다 (한 곳은 사람 발밑) */
function rainStars() {
  for (let i = 0; i < CONFIG.MANTA_RAIN_COUNT; i++) {                                 // 다섯 개
    const angle = Math.random() * Math.PI * 2;                  // 첫째는 발밑
    const distance = i === 0 ? 0 : 2 + Math.random() * 4.5;     // 나머지는 둘레에 흩어짐
    spawnStarMark(state.position.x + Math.cos(angle) * distance, state.position.z + Math.sin(angle) * distance, state.position.y, CONFIG.STAR_RAIN_DELAY + i * 0.16); // 차례로
  }
  playEffect('starCharge');                                     // 반짝이는 소리
}

/** 돌진을 겨누기 시작한다 */
function startAim(boss, dashes) {
  if (dashes) {                                                 // 몇 번 할지 (처음 횟수도 기억)
    boss.dashCount = dashes;                                    // 남은 돌진 횟수
    boss.dashPlan = dashes;                                     // 처음 정한 횟수
  }
  setPhase(boss, 'aim');                                        // 겨눔
  const side = boss.position.clone().sub(state.position).setY(0); // 지금 있는 쪽
  if (side.lengthSq() < 1) side.set(Math.random() - 0.5, 0, Math.random() - 0.5); // 바로 위면 아무 쪽
  boss.aimFrom = state.position.clone().addScaledVector(side.normalize(), CONFIG.MANTA_AIM_DISTANCE); // 13칸 떨어진 자리
  boss.hasLine = false;                                         // 아직 예고 줄을 안 그음
  playEffect('mantaCharge');                                    // 웅
}

/** 낮게 내려와 사람을 겨눈다. 마지막에 방향을 정하고 바닥에 줄을 긋는다 */
function aimDash(boss, dt) {
  const wait = boss.dashCount === boss.dashPlan ? CONFIG.MANTA_FIRST_AIM_SECONDS : CONFIG.MANTA_NEXT_AIM_SECONDS; // 첫 돌진은 조금 더 기다림
  flyTo(boss, boss.aimFrom.clone().setY(state.position.y + 0.3), { speed: Math.min(20, boss.position.distanceTo(boss.aimFrom) * 3 + 2), agility: 4, dt }); // 자리로
  turnTo(boss, boss.hasLine ? Math.atan2(boss.dashDir.x, boss.dashDir.z) : getYawToPlayer(boss), { rate: 9, dt }); // 사람 보기
  boss.body.rotation.x += (-0.25 - boss.body.rotation.x) * Math.min(1, dt * 5); // 고개를 듦 (달려들 자세)
  boss.body.rotation.z *= Math.max(0, 1 - dt * 4);              // 기울기 바로
  if (!boss.hasLine && boss.phaseTime > wait - CONFIG.MANTA_LINE_SECONDS) {          // 달려들기 0.75초 전
    boss.hasLine = true;                                        // 방향을 정함 → 이제 옆으로 비키면 됨
    boss.dashDir.set(state.position.x - boss.position.x, 0, state.position.z - boss.position.z).normalize(); // 사람 쪽
    showDashLine(boss.position, Math.atan2(boss.dashDir.x, boss.dashDir.z), { nearY: state.position.y, length: 27, seconds: 0.8 }); // 바닥 예고 줄
  }
  if (boss.phaseTime < wait) return;                            // 아직
  setPhase(boss, 'dash');                                       // 돌진!
  boss.hasHit = false;                                          // 이번 돌진에 아직 안 부딪힘
  playEffect('mantaDash');                                      // 쌔앵
}

/** 정한 방향으로 곧게 돌진한다 */
function dash(boss, dt) {
  boss.velocity.copy(boss.dashDir).multiplyScalar(CONFIG.MANTA_DASH_SPEED); // 곧게
  boss.position.addScaledVector(boss.velocity, dt);             // 움직임
  boss.body.rotation.x += (0.08 - boss.body.rotation.x) * Math.min(1, dt * 8); // 몸을 폄
  if (Math.random() < dt * 40) spawnColorParticles(boss.position.x - 0.5, boss.position.y + 0.6, boss.position.z - 0.5, 0x5af0d0, 1); // 물빛 꼬리
  const gap = Math.hypot(state.position.x - boss.position.x, state.position.z - boss.position.z); // 사람까지
  if (!boss.hasHit && gap < CONFIG.MANTA_HIT_DISTANCE && Math.abs(state.position.y - boss.position.y) < 2.4 && !state.isGameOver) { // 부딪힘
    boss.hasHit = true;                                         // 한 번만
    const isGuarded = state.isBlocking;                         // 방패를 들었나
    damagePlayer(boss.type.damage, boss.position.clone().addScaledVector(boss.dashDir, -4), '공허 가오리의 돌진에 부딪혔어요'); // 달려온 쪽에서 맞음
    pushPlayer(boss.dashDir, isGuarded ? CONFIG.MANTA_GUARDED_PUSH : CONFIG.MANTA_PUSH, isGuarded ? 2 : 6); // 밀려남 (막으면 조금만)
  }
  if (boss.phaseTime < CONFIG.MANTA_DASH_DISTANCE / CONFIG.MANTA_DASH_SPEED) return;    // 아직 달리는 중
  boss.dashCount -= 1;                                          // 한 번 끝
  if (boss.dashCount > 0) {                                     // 또 겨눔
    startAim(boss);                                             // 다시 겨눔
    return;                                                     // 여기서 끝
  }
  if (countOrbs(boss) > 0) {                                    // 구슬이 있으면 안 지침
    setPhase(boss, 'circle');                                   // 다시 하늘을 돎
    return;                                                     // 여기서 끝
  }
  setPhase(boss, 'stun');                                       // 지쳐 떨어짐
  boss.stunSpot = findStunSpot(boss);                           // 떨어질 자리
  playEffect('bossHurt');                                       // 끙
  showMessage('🌊 가오리가 지쳐 떨어졌어요! 지금 공격해요', 3); // 기회
}

/** 지쳐서 누울 땅을 사람 가까이에서 찾는다 */
function findStunSpot(boss) {
  const side = boss.position.clone().sub(state.position).setY(0).normalize(); // 지금 있는 쪽
  for (const distance of [5, 4, 3, -4]) {                       // 조금 떨어진 곳부터
    const x = state.position.x + side.x * distance;             // 후보
    const z = state.position.z + side.z * distance;             // 앞뒤 후보
    const y = findGround(x, z, state.position.y);               // 땅
    if (y !== null) return new THREE.Vector3(x, y, z);          // 찾음
  }
  return state.position.clone();                                // 없으면 사람 자리
}

/** 지쳐서 땅에 누워 있다. 끝나면 구슬을 다시 띄우고 날아오른다 */
function lieStunned(boss, dt) {
  boss.position.lerp(boss.stunSpot, 1 - Math.exp(-dt * 5));     // 땅으로 스르르
  boss.velocity.set(0, 0, 0);                                   // 멈춤
  boss.body.rotation.z = Math.sin(boss.phaseTime * 3) * 0.12;   // 비틀비틀
  boss.body.rotation.x += (0.12 - boss.body.rotation.x) * Math.min(1, dt * 4); // 고개를 숙임
  const spin = boss.phaseTime * 5;                              // 머리 위 별
  if (Math.random() < dt * 14) spawnColorParticles(boss.position.x + Math.sin(boss.yaw) * 2 + Math.cos(spin) * 0.8 - 0.5, boss.position.y + 1.9, boss.position.z + Math.cos(boss.yaw) * 2 + Math.sin(spin) * 0.8 - 0.5, 0xffe27a, 1); // 빙글빙글
  if (boss.phaseTime < CONFIG.MANTA_STUN_SECONDS * getRules().rest) return;       // 아직 지침
  setPhase(boss, 'circle');                                     // 다시 날아오름
  boss.rainTimer = 2;                                           // 곧 별비
  spawnOrbs(boss);                                              // 구슬도 다시
  showMessage('🌊 보호 구슬이 다시 생겼어요');                   // 안내
}

/** 체력이 60%, 30% 아래로 내려가면 꼬마 가오리를 두 마리씩 부른다 */
function callMantalings(boss) {
  const limit = CONFIG.MANTA_CALL_HEALTH[boss.calls];                         // 다음에 부를 때
  if (limit === undefined || boss.health > boss.type.health * limit) return; // 아직
  boss.calls += 1;                                              // 부름
  [-1, 1].forEach((side) => {                                   // 양옆에
    const baby = spawnMob('mantaling', boss.position.x + side * 2, boss.position.y + 1, boss.position.z); // 꼬마 가오리를 부름
    baby.isAngry = true;                                        // 태어나자마자 덤빔
  });
  showMessage('🌊 가오리가 꼬마 가오리를 불렀어요!');             // 안내
}
