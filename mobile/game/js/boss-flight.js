/**
 * boss-flight.js
 * 역할: 두 보스가 같이 쓰는 움직임(날아가기·돌기·물기·별똥 쏘기)을 맡는다.
 * 사용처: boss-dragon.js와 boss-manta.js가 부른다.
 */

import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { BOSS_INFO } from './boss-info.js'; // 보스 정보(boss-info.js)에서 가져옵니다.
import { damagePlayer } from './health.js'; // 체력(health.js)에서 가져옵니다.
import { playEffect } from './audio.js'; // 소리(audio.js)에서 가져옵니다.
import { shootBall } from './projectiles.js'; // 별똥(projectiles.js)에서 가져옵니다.
import { angleDifference } from './math-utils.js'; // 공통 계산(math-utils.js)에서 가져옵니다.

/** 행동을 바꾼다 */
export function setPhase(boss, phase) {
  boss.phase = phase;                                           // 새 행동
  boss.phaseTime = 0;                                           // 시간 처음으로
}

/** 정한 자리로 부드럽게 날아간다. agility가 클수록 재빠르게 방향을 바꾼다 */
export function flyTo(boss, goal, { speed, agility, dt }) {
  const way = goal.clone().sub(boss.position);                  // 갈 방향
  const wanted = way.lengthSq() > 0.01 ? way.normalize().multiplyScalar(speed) : way.set(0, 0, 0); // 바라는 속도
  boss.velocity.lerp(wanted, 1 - Math.exp(-dt * agility));      // 조금씩 따라감 (무겁게)
  boss.position.addScaledVector(boss.velocity, dt);             // 움직임
}

/** 몸을 그 방향으로 돌린다. 돈 만큼을 돌려준다 */
export function turnTo(boss, targetYaw, { rate, dt }) {
  const turn = angleDifference(boss.yaw, targetYaw); // 가까운 쪽으로
  boss.yaw += turn * (1 - Math.exp(-dt * rate));                // 조금씩
  return turn;                                                  // 남은 각도
}

/** 날아가는 쪽을 보며 몸을 기울인다 */
export function faceFlight(boss, dt) {
  const flat = Math.hypot(boss.velocity.x, boss.velocity.z);    // 옆으로 가는 속도
  const turn = flat > 0.5 ? turnTo(boss, Math.atan2(boss.velocity.x, boss.velocity.z), { rate: 4, dt }) : 0; // 가는 쪽으로
  boss.body.rotation.z += (-turn * 0.7 - boss.body.rotation.z) * Math.min(1, dt * 3); // 도는 쪽으로 기울어짐
  boss.body.rotation.x += (-Math.atan2(boss.velocity.y, Math.max(2, flat)) * 0.7 - boss.body.rotation.x) * Math.min(1, dt * 3); // 오르내릴 때 고개
}

/** 보스에서 사람 쪽으로 가는 방향각 */
export function getYawToPlayer(boss) {
  return Math.atan2(state.position.x - boss.position.x, state.position.z - boss.position.z); // 사람 쪽
}

/** 별똥을 쏜다. count가 3이면 부채꼴로 */
export function spitStars(boss, count = 1) {
  const from = boss.position.clone().addScaledVector(boss.velocity.clone().normalize(), BOSS_INFO[boss.kind].mouth).setY(boss.position.y + BOSS_INFO[boss.kind].center); // 입 앞
  boss.jawTime = 0.6;                                           // 입 벌림
  for (let i = 0; i < count; i++) {                             // 개수만큼
    const aim = new THREE.Vector3(state.position.x, state.position.y + 0.9, state.position.z).sub(from).normalize(); // 사람 쪽
    aim.applyAxisAngle(new THREE.Vector3(0, 1, 0), (i - (count - 1) / 2) * 0.22); // 부채꼴로 벌림
    shootBall(from, aim, { color: 0x9a6bff, size: 0.6, speed: CONFIG.STAR_BALL_SPEED, damage: CONFIG.STAR_BALL_DAMAGE, splash: CONFIG.STAR_BALL_SPLASH, reason: `${boss.type.name}의 별똥에 맞았어요` }); // 발사
  }
  playEffect('ballShoot');                                      // 소리
}

/** 하늘을 돌 때의 자리 */
export function getCirclePoint(boss) {
  const { x, y, z, radius } = boss.home;                        // 도는 자리
  return new THREE.Vector3(x + Math.cos(boss.angle) * radius, y + Math.sin(boss.angle * 2) * 4, z + Math.sin(boss.angle) * radius); // 둥글게, 위아래로 출렁
}

/** 몸이 사람에게 닿았으면 다치게 한다. 닿았으면 true */
export function touchPlayer(boss, damage) {
  const way = new THREE.Vector3(state.position.x, state.position.y + 1, state.position.z).sub(boss.position); // 사람까지
  if (boss.attackCooldown > 0 || state.isGameOver || way.length() > BOSS_INFO[boss.kind].reach) return false; // 안 닿음
  damagePlayer(damage, boss.position, `${boss.type.name}에게 쓰러졌어요`); // 다침
  boss.attackCooldown = CONFIG.BOSS_TOUCH_SECONDS;                                    // 잠깐 쉼
  return true;                                                  // 닿음
}
