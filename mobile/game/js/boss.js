/**
 * boss.js  [NEW] 새 파일
 * 역할: 공허의 섬의 보스 '공허 가오리'. 하늘을 돌다가 별똥을 쏘고, 덮치고, 가끔 가운데에 내려앉아 쉰다.
 *       기둥 위 회복 수정이 보스를 치료하므로 먼저 깨야 한다. 이기면 집으로 가는 별의 문이 열린다.
 * 사용처: mobs.js(MOB_TYPES의 manta), travel.js(나타나게 하기), interaction.js·arrows.js·explosions.js(수정 깨기), main.js(막대 표시)
 * NOTE: 모양(넓은 날개의 가오리)과 이름은 직접 정했다. 상자만 조합했다.
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 현재 상태(state.js)에서 가져옵니다.
import { scene } from './scene.js'; // 화면(scene.js)에서 가져옵니다.
import { BLOCK_TYPES, BLOCK_ID } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다.
import { getBlock, setBlock, setBlocks } from './world.js'; // 월드(world.js)에서 가져옵니다.
import { VOID_PILLARS, getVoidColumn } from './dimensions.js'; // 기둥 자리(dimensions.js)에서 가져옵니다.
import { mobs, createBuilder, spawnMob, hitMob, removeMob } from './mobs.js'; // 몬스터(mobs.js)에서 가져옵니다.
import { damagePlayer } from './health.js'; // 체력(health.js)에서 가져옵니다.
import { shootBall } from './projectiles.js'; // 별똥(projectiles.js)에서 가져옵니다.
import { explode } from './explosions.js'; // 폭발(explosions.js)에서 가져옵니다.
import { spawnXpOrbs } from './survival.js'; // 경험치(survival.js)에서 가져옵니다.
import { spawnDrop } from './drops.js'; // 떨어진 물건(drops.js)에서 가져옵니다.
import { ITEM_ID } from './items.js'; // 물건(items.js)에서 가져옵니다.
import { spawnColorParticles } from './particles.js'; // 파편(particles.js)에서 가져옵니다.
import { savePlayer } from './storage.js'; // 저장(storage.js)에서 가져옵니다.
import { playEffect } from './audio.js'; // 소리(audio.js)에서 가져옵니다.
import { bossBar, bossFill, showMessage } from './ui.js'; // 화면 요소(ui.js)에서 가져옵니다.

let healBeam = null;                        // 회복 수정에서 보스로 이어지는 빛줄기

/** 공허 가오리 모양: 납작한 몸, 세 마디 날개, 빛나는 점, 긴 꼬리 */
export function buildManta() {
  const { group, materials, light, material, box, pivot } = createBuilder(); // 상자 도구
  const back = material(0x232046);                              // 등 (남보라)
  const belly = material(0x8f88c8);                             // 배 (연보라)
  const glow = material(0x5af0d0, true);                        // 빛나는 점 (청록)
  const body = pivot(group, 0, 1, 0);                           // 몸 (기울기를 주는 축)
  box(body, [1.8, 0.7, 3.2], back, 0, 0.1, 0);                  // 등
  box(body, [1.5, 0.3, 2.8], belly, 0, -0.35, 0);               // 배
  const head = pivot(body, 0, 0, 1.6);                          // 머리
  box(head, [1.4, 0.55, 0.8], back, 0, 0.05, 0.35);             // 얼굴
  [-0.5, 0.5].forEach((x) => { box(head, [0.2, 0.3, 0.9], back, x, -0.05, 1); box(head, [0.16, 0.16, 0.06], glow, x * 1.1, 0.15, 0.77); }); // 앞지느러미와 눈
  for (let i = 0; i < 5; i++) box(body, [0.22, 0.06, 0.22], glow, i % 2 ? 0.3 : -0.3, 0.48, 1.1 - i * 0.55); // 등의 별무늬
  const wings = [-1, 1].map((side) => {                         // 양쪽 날개
    const inner = pivot(body, side * 0.85, 0.05, 0.1);          // 안쪽 마디
    box(inner, [1.5, 0.3, 2.5], back, side * 0.75, 0, 0);       // 날개판
    box(inner, [1.3, 0.1, 2.1], belly, side * 0.75, -0.18, 0);  // 아래쪽
    const middle = pivot(inner, side * 1.5, 0, 0);              // 가운데 마디
    box(middle, [1.3, 0.22, 1.7], back, side * 0.65, 0, -0.15); // 날개판
    box(middle, [0.25, 0.05, 0.25], glow, side * 0.6, 0.13, 0); // 무늬
    const outer = pivot(middle, side * 1.3, 0, -0.2);           // 끝 마디
    box(outer, [1, 0.14, 0.9], back, side * 0.5, 0, -0.2);      // 날개 끝
    return { side, inner, middle, outer };                      // 움직일 마디
  });
  const tail = [];                                              // 꼬리 마디
  let parent = body;                                            // 이어 붙일 곳
  for (let i = 0; i < 5; i++) {                                 // 다섯 마디
    const joint = pivot(parent, 0, 0, i === 0 ? -1.6 : -0.9);   // 앞 마디 끝에 이음
    box(joint, [0.34 - i * 0.05, 0.28 - i * 0.04, 0.9], i === 4 ? glow : back, 0, 0, -0.45); // 점점 가늘게
    tail.push(joint);                                           // 목록에
    parent = joint;                                             // 다음은 여기에
  }
  return { group, materials, light, legs: [], arms: [], head: null, body, wings, tail }; // 조각
}

/** 공허의 섬에 보스가 없고 아직 이기지 않았으면 나타나게 한다 */
export function spawnBossIfNeeded() {
  if (state.dimension !== 'void' || state.isBossDefeated || mobs.some((mob) => mob.kind === 'manta')) return; // 필요 없음
  const boss = spawnMob('manta', 0, 34, 0);                     // 섬 한가운데 하늘
  Object.assign(boss, { phase: 'circle', phaseTime: 0, angle: 0, velocity: new THREE.Vector3(), spitTimer: 3, healTimer: 0 }); // 행동 값
  playEffect('bossRoar');                                       // 울음
}

/** 남아 있는 회복 수정의 자리 목록 */
export function getCrystals() {
  return VOID_PILLARS.map(({ x, z, top }) => ({ x, y: top + 1, z })).filter(({ x, y, z }) => getBlock(x, y, z) === BLOCK_ID.healCrystal); // 아직 안 깨진 것
}

/** 이 칸이 회복 수정이면 깨뜨려 폭발시킨다. 깼으면 true. alreadyRemoved는 폭발로 이미 블록이 사라진 때 */
export function shatterCrystal(x, y, z, alreadyRemoved = false) {
  if (!alreadyRemoved && !BLOCK_TYPES[getBlock(x, y, z)].crystal) return false; // 수정이 아님
  if (!alreadyRemoved) setBlock(x, y, z, BLOCK_ID.air);         // 없애고
  spawnColorParticles(x, y, z, 0xff8ad0, 24);                   // 분홍 조각
  setTimeout(() => {                                            // 부서진 바로 뒤에 (이어지는 폭발이 겹치지 않게)
    if (state.dimension !== 'void') return;                     // 그새 떠났으면 끝
    explode(new THREE.Vector3(x + 0.5, y + 0.5, z + 0.5), 3, '회복 수정이 터졌어요'); // 폭발
    const boss = mobs.find((mob) => mob.kind === 'manta' && mob.dyingTime < 0); // 보스
    if (!boss) return;                                          // 없으면 끝
    hitMob(boss, 10, null, true);                               // 이어져 있던 보스도 다침
    const left = getCrystals().length;                          // 남은 수정
    showMessage(left > 0 ? `회복 수정 ${left}개 남음` : '회복 수정을 모두 깼어요! 이제 보스를 공격해요'); // 안내
  }, 60);                                                       // 0.06초 뒤
  return true;                                                  // 깸
}

/** 가장 가까운 수정이 보스를 치료한다 (빛줄기로 이어짐) */
function updateHealing(boss, dt) {
  const nearest = getCrystals().map((c) => ({ c, d: Math.hypot(c.x - boss.position.x, c.y - boss.position.y, c.z - boss.position.z) })).sort((a, b) => a.d - b.d)[0]; // 가장 가까운 수정
  const isHealing = nearest && nearest.d < 30 && boss.health < boss.type.health; // 치료 중인지
  if (!healBeam) {                                              // 빛줄기를 처음 만들 때
    healBeam = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 1), new THREE.MeshBasicMaterial({ color: 0xff8ad0, transparent: true, opacity: 0.7 })); // 가는 막대
    scene.add(healBeam);                                        // 무대에 올림
  }
  healBeam.visible = Boolean(isHealing);                        // 치료 중일 때만 보임
  if (!isHealing) return;                                       // 끝
  boss.health = Math.min(boss.type.health, boss.health + CONFIG.BOSS_HEAL * dt); // 체력이 참
  const from = new THREE.Vector3(nearest.c.x + 0.5, nearest.c.y + 0.5, nearest.c.z + 0.5); // 수정 자리
  const to = boss.position.clone().setY(boss.position.y + 1);   // 보스 자리
  healBeam.position.copy(from).lerp(to, 0.5);                   // 가운데에 놓고
  healBeam.lookAt(to);                                          // 보스를 향하게
  healBeam.scale.z = from.distanceTo(to);                       // 길이를 맞춤
}

/** 다음 행동으로 넘어간다 */
function nextPhase(boss) {
  const roll = Math.random();                                   // 주사위
  boss.phaseTime = 0;                                           // 시간 처음으로
  if (boss.phase !== 'circle') { boss.phase = 'circle'; return; } // 다른 행동 뒤에는 늘 하늘을 돎
  boss.phase = roll < (state.isCreative ? 0 : 0.55) ? 'dive' : 'rest'; // 덮치거나 가운데에 내려앉아 쉼
  playEffect('bossRoar', 0.8);                                  // 울음
}

/** 행동에 따라 가려는 자리를 정한다 */
function getGoal(boss) {
  if (boss.phase === 'dive') return new THREE.Vector3(state.position.x, state.position.y + 0.2, state.position.z); // 플레이어를 향해
  if (boss.phase === 'rest') return new THREE.Vector3(0, (getVoidColumn(0, 0)?.top ?? 18) + 2.2, 0); // 섬 한가운데 바로 위
  const radius = 24;                                            // 도는 원 크기
  return new THREE.Vector3(Math.cos(boss.angle) * radius, 33 + Math.sin(boss.angle * 2) * 4, Math.sin(boss.angle) * radius); // 하늘 길
}

/** 날개와 꼬리를 움직인다 */
function animateManta(boss, dt) {
  boss.idleTime += dt * (boss.phase === 'dive' ? 1.9 : boss.phase === 'rest' ? 0.6 : 1); // 덮칠 때 빨리
  const t = boss.idleTime * 2.4;                                // 날갯짓 박자
  boss.wings.forEach(({ side, inner, middle, outer }) => {      // 마디마다 조금씩 늦게 따라옴
    inner.rotation.z = side * (Math.sin(t) * 0.32 + 0.05);      // 안쪽
    middle.rotation.z = side * Math.sin(t - 0.7) * 0.38;        // 가운데
    outer.rotation.z = side * Math.sin(t - 1.4) * 0.42;         // 끝
  });
  boss.tail.forEach((joint, i) => { joint.rotation.set(Math.sin(t * 0.5 - i * 0.5) * 0.12, Math.sin(t * 0.7 - i * 0.6) * 0.16, 0); }); // 물결치는 꼬리
}

/** 보스를 움직인다 (mobs.js의 updateMob이 대신 부름) */
export function updateManta(boss, dt) {
  if (boss.dyingTime >= 0) { updateBossDeath(boss, dt); return; } // 쓰러지는 중
  boss.phaseTime += dt;                                         // 행동한 시간
  boss.angle += dt * 0.42;                                      // 도는 각도
  const limit = boss.phase === 'circle' ? 13 : boss.phase === 'dive' ? 5 : 8; // 행동마다 길이(초)
  if (boss.phaseTime > limit) nextPhase(boss);                  // 다음 행동
  const goal = getGoal(boss);                                   // 가려는 자리
  const toGoal = goal.clone().sub(boss.position);               // 방향
  const speed = boss.phase === 'dive' ? 15 : boss.phase === 'rest' ? Math.min(10, toGoal.length() * 2) : 12; // 빠르기
  const wanted = toGoal.lengthSq() > 0.01 ? toGoal.normalize().multiplyScalar(speed) : new THREE.Vector3(); // 바라는 속도
  boss.velocity.lerp(wanted, 1 - Math.exp(-dt * (boss.phase === 'dive' ? 1.8 : 1.3))); // 크게 휘며 방향을 틂
  boss.position.addScaledVector(boss.velocity, dt);             // 이동 (기둥은 통과)
  const flat = Math.hypot(boss.velocity.x, boss.velocity.z);    // 옆으로 가는 빠르기
  if (flat > 0.5) {                                             // 움직이면 그쪽을 봄
    const targetYaw = Math.atan2(boss.velocity.x, boss.velocity.z); // 방향 각도
    const turn = Math.atan2(Math.sin(targetYaw - boss.yaw), Math.cos(targetYaw - boss.yaw)); // 돌아야 할 각도
    boss.yaw += turn * (1 - Math.exp(-dt * 4));                 // 부드럽게
    boss.body.rotation.z += (-turn * 0.7 - boss.body.rotation.z) * Math.min(1, dt * 3); // 도는 쪽으로 기울기
  }
  boss.body.rotation.x += (-Math.atan2(boss.velocity.y, Math.max(2, flat)) * 0.7 - boss.body.rotation.x) * Math.min(1, dt * 3); // 위아래 기울기
  boss.group.rotation.y = boss.yaw;                             // 적용
  const toPlayer = new THREE.Vector3(state.position.x, state.position.y + 1, state.position.z).sub(boss.position); // 플레이어 쪽
  boss.attackCooldown = Math.max(0, boss.attackCooldown - dt);  // 몸통 공격 간격
  if (boss.attackCooldown <= 0 && boss.phase === 'dive' && toPlayer.length() < 3.2 && !state.isGameOver) { // 덮쳐서 닿음
    damagePlayer(boss.type.damage, boss.position, '공허 가오리에게 쓰러졌어요'); // 크게 다침
    boss.attackCooldown = 1.5;                                  // 쉼
    nextPhase(boss);                                            // 다시 하늘로
  }
  boss.spitTimer -= dt;                                         // 별똥 간격
  if (boss.phase === 'circle' && boss.spitTimer <= 0 && !state.isGameOver && !state.isCreative) { // 하늘을 돌 때 쏨
    boss.spitTimer = 2.6 + Math.random() * 1.6;                 // 다음까지
    const from = boss.position.clone().addScaledVector(boss.velocity.clone().normalize(), 2.4); // 입 앞
    const aim = new THREE.Vector3(state.position.x, state.position.y + 0.9, state.position.z).sub(from).normalize(); // 플레이어 쪽
    shootBall(from, aim, { color: 0x9a6bff, size: 0.6, speed: 15, damage: 14, splash: 1.6, reason: '공허 가오리의 별똥에 맞았어요' }); // 별똥
    playEffect('ballShoot');                                    // 쏘는 소리
  }
  updateHealing(boss, dt);                                      // 회복 수정
  boss.hurtTime = Math.max(0, boss.hurtTime - dt);              // 맞은 표시
  boss.materials.forEach((material) => material.emissive?.setRGB(boss.hurtTime > 0 ? 0.6 : 0, 0, boss.hurtTime > 0 ? 0.1 : 0)); // 붉게 번쩍
  animateManta(boss, dt);                                       // 날갯짓
}

/** 쓰러지는 장면: 빛을 뿜으며 떠오르다 사라진다 */
function updateBossDeath(boss, dt) {
  boss.dyingTime += dt;                                         // 시간
  if (healBeam) healBeam.visible = false;                       // 빛줄기를 끔
  boss.position.y += dt * 1.6;                                  // 떠오름
  boss.group.rotation.y += dt * 2.2;                            // 빙글
  const flash = Math.sin(boss.dyingTime * 18) * 0.5 + 0.5;      // 깜빡임
  boss.materials.forEach((material) => material.emissive?.setRGB(flash * 0.5, flash * 0.9, flash * 0.9)); // 청록빛
  if (Math.random() < dt * 14) spawnColorParticles(boss.position.x + (Math.random() - 0.5) * 5, boss.position.y + Math.random(), boss.position.z + (Math.random() - 0.5) * 4, 0x9affea, 4); // 빛 조각
  animateManta(boss, dt);                                       // 날갯짓은 계속
  if (boss.dyingTime < 4.5) return;                             // 아직
  const { x, y, z } = boss.position;                            // 사라진 자리
  removeMob(boss);                                              // 없앰
  state.isBossDefeated = true;                                  // 이김
  playEffect('explosion', 0.8);                                 // 쿵
  spawnXpOrbs(CONFIG.BOSS_XP, x, y, z);                         // 경험치
  openHomePortal();                                             // 집으로 가는 문
  savePlayer();                                                 // 저장
  showMessage('🎉 공허 가오리를 이겼어요! 섬 가운데 별의 문으로 집에 갈 수 있어요'); // 안내
}

/** 섬 가운데에 집으로 가는 별의 문과 기념품을 놓는다 */
export function openHomePortal() {
  const y = (getVoidColumn(0, 0)?.top ?? CONFIG.VOID_SURFACE_Y) + 1; // 땅 바로 위
  const list = [];                                              // 놓을 블록
  for (let dx = -2; dx <= 2; dx++) {                            // 5×5
    for (let dz = -2; dz <= 2; dz++) {                          // 앞뒤로
      const isEdge = Math.max(Math.abs(dx), Math.abs(dz)) === 2; // 테두리인지
      list.push([dx, y - 1, dz, BLOCK_ID.voidBrick]);           // 바닥
      list.push([dx, y, dz, isEdge ? BLOCK_ID.voidBrick : BLOCK_ID.starPortal]); // 테두리와 문
      for (let dy = 1; dy <= 4; dy++) list.push([dx, y + dy, dz, BLOCK_ID.air]); // 위는 비움
    }
  }
  for (let dy = 0; dy <= 2; dy++) list.push([0, y + dy, 0, BLOCK_ID.voidBrick]); // 가운데 기둥
  list.push([0, y + 3, 0, BLOCK_ID.starEgg]);                   // 꼭대기의 별의 알
  setBlocks(list);                                              // 한꺼번에 놓음
  spawnDrop(ITEM_ID.glideWings, 1, 3.5, y + 1.2, 0.5);          // 활공 날개
}

/** 보스 체력 막대를 화면에 맞춘다 */
export function updateBossBar() {
  const boss = mobs.find((mob) => mob.kind === 'manta');        // 보스
  bossBar.classList.toggle('is-hidden', !boss);                 // 있을 때만 보임
  if (!boss) { if (healBeam) healBeam.visible = false; return; } // 없으면 빛줄기도 끔
  const ratio = Math.max(0, boss.health / boss.type.health);    // 남은 비율
  bossFill.style.width = `${ratio * 100}%`;                     // 막대 길이
  bossBar.setAttribute('aria-valuenow', String(Math.round(ratio * 100))); // 화면 읽기 프로그램용 값
}
