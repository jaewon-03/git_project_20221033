/**
 * boss.js  [NEW] 새 파일
 * 역할: 공허의 섬의 보스 둘. '공허 용'은 가운데 섬을 지키고, '공허 가오리'는 바깥 작은 섬의 하늘에 산다.
 *       둘 다 하늘을 돌다가 별똥을 쏘고, 덮치고, 가끔 땅에 내려앉아 쉰다.
 *       가운데 섬에서는 기둥 위 회복 수정이 보스를 치료하므로 먼저 깨야 한다. 용을 이기면 집으로 가는 별의 문이 열린다.
 *       크리에이티브에서는 다른 세계에서도 불러낼 수 있다 (summonBoss).
 * 사용처: mobs.js(MOB_TYPES의 dragon·manta), warp.js(소환 단추), travel.js(나타나게 하기), interaction.js·arrows.js·explosions.js(수정 깨기), main.js(막대 표시)
 * NOTE: 모양(등에 수정이 돋은 남색 용, 넓은 날개의 가오리)과 이름은 직접 정했다. 상자만 조합했다.
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 현재 상태(state.js)에서 가져옵니다.
import { scene } from './scene.js'; // 화면(scene.js)에서 가져옵니다.
import { BLOCK_TYPES, BLOCK_ID } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다.
import { getBlock, setBlock, setBlocks, findSurfaceY } from './world.js'; // 월드(world.js)에서 가져옵니다.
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
import { bossBar, bossFill, bossName, showMessage } from './ui.js'; // 화면 요소(ui.js)에서 가져옵니다.

const healBeams = new Map();                // 보스 → 회복 수정에서 이어지는 빛줄기
let isDragonAway = false;                   // 크리에이티브에서 용을 돌려보냈는지 (공허를 떠날 때까지 저절로 나오지 않음)
let isWildMantaDone = false;                // 이번에 공허에 와서 가오리가 이미 나타났는지

// 보스마다 다른 값: 을/를을 붙인 이름, 몸 가운데 높이, 입까지 거리, 덮치는 거리, 움직이는 함수
const BOSS_INFO = {
  dragon: { object: '공허 용을', subject: '공허 용이', center: 1.9, mouth: 5, reach: 3.6, animate: animateDragon }, // 공허 용
  manta: { object: '공허 가오리를', subject: '공허 가오리가', center: 1, mouth: 2.4, reach: 3.2, animate: animateManta }, // 공허 가오리
};

/** 공허 용 모양: 남색 몸, 긴 목과 꼬리, 보랏빛 날개막, 등을 따라 돋은 청록 수정, 네 다리 */
export function buildDragon() {
  const { group, materials, light, material, box, pivot } = createBuilder(); // 상자 도구
  const hide = material(0x2f5c8c);                              // 살갗 (남색)
  const dark = material(0x213c68);                              // 날개 뼈·발 (짙은 남색)
  const belly = material(0x9cc4cf);                             // 배 (옅은 하늘색)
  const skin = material(0x7a5cc4);                              // 날개막 (보라)
  const horn = material(0xe8dcc0);                              // 뿔·발톱 (상아색)
  const glow = material(0x5af0d0, true);                        // 빛나는 수정과 눈 (청록)
  const body = pivot(group, 0, 1.9, 0);                         // 몸 (기울기를 주는 축)
  box(body, [1.5, 1.35, 3.4], hide, 0, 0, 0);                   // 몸통
  box(body, [1.1, 0.2, 3.1], belly, 0, -0.72, 0);               // 배 비늘
  box(body, [1.75, 1, 1.2], hide, 0, 0.05, 0.9);                // 떡 벌어진 어깨
  for (let i = 0; i < 4; i++) box(body, [0.22, 0.75 - i * 0.1, 0.3], glow, 0, 0.95 - i * 0.05, 1.2 - i * 0.85).rotation.x = -0.45; // 등의 수정 (뒤로 누움)
  const neck = [];                                              // 목 마디
  let parent = body;                                            // 이어 붙일 곳
  for (let i = 0; i < 4; i++) {                                 // 네 마디
    const joint = pivot(parent, 0, i === 0 ? 0.3 : 0, i === 0 ? 1.5 : 0.62); // 앞 마디 끝에 이음
    box(joint, [0.82 - i * 0.08, 0.82 - i * 0.08, 0.78], hide, 0, 0, 0.32); // 점점 가늘게
    box(joint, [0.14, 0.34, 0.2], glow, 0, 0.5 - i * 0.03, 0.3).rotation.x = -0.45; // 목덜미 수정
    neck.push(joint);                                           // 목록에
    parent = joint;                                             // 다음은 여기에
  }
  const skull = pivot(parent, 0, 0.05, 0.75);                   // 머리
  box(skull, [0.95, 0.62, 0.9], hide, 0, 0.12, 0.35);           // 머리통
  box(skull, [0.62, 0.34, 0.85], hide, 0, 0.05, 1.15);          // 주둥이
  [-0.3, 0.3].forEach((x) => {                                  // 양쪽
    box(skull, [0.12, 0.14, 0.2], glow, x * 1.62, 0.22, 0.5);   // 빛나는 눈
    box(skull, [0.12, 0.1, 0.12], dark, x * 0.7, 0.24, 1.48);   // 콧구멍
    box(skull, [0.16, 0.16, 0.8], horn, x * 1.15, 0.55, -0.25).rotation.x = 0.5; // 뒤로 뻗은 뿔
    box(skull, [0.1, 0.1, 0.45], horn, x * 1.7, 0.1, -0.1).rotation.y = -x; // 볼의 작은 뿔
    box(skull, [0.06, 0.16, 0.06], horn, x * 0.8, -0.17, 1.45); // 송곳니
  });
  const jaw = pivot(skull, 0, -0.14, 0.7);                      // 아래턱 (벌어짐)
  box(jaw, [0.54, 0.16, 0.95], dark, 0, -0.06, 0.4);            // 턱
  const wings = [-1, 1].map((side) => {                         // 양쪽 날개
    const inner = pivot(body, side * 0.8, 0.5, 0.9);            // 어깨 마디
    box(inner, [2.1, 0.26, 0.3], dark, side * 1.05, 0.04, 0);   // 앞쪽 뼈
    box(inner, [2, 0.07, 2.3], skin, side * 1.05, 0, -1.2);     // 날개막
    const middle = pivot(inner, side * 2.1, 0, 0);              // 팔꿈치 마디
    box(middle, [1.9, 0.2, 0.24], dark, side * 0.95, 0.04, 0);  // 앞쪽 뼈
    box(middle, [1.8, 0.06, 1.95], skin, side * 0.95, 0, -1.02); // 날개막
    box(middle, [0.14, 0.14, 0.5], horn, side * 0.05, 0.05, 0.3); // 날개 발톱
    const outer = pivot(middle, side * 1.9, 0, 0);              // 끝 마디
    box(outer, [1.5, 0.14, 0.18], dark, side * 0.75, 0.04, 0);  // 앞쪽 뼈
    box(outer, [1.3, 0.05, 1.25], skin, side * 0.68, 0, -0.68); // 날개 끝막
    return { side, inner, middle, outer };                      // 움직일 마디
  });
  const tail = [];                                              // 꼬리 마디
  parent = body;                                                // 다시 몸에서 시작
  for (let i = 0; i < 7; i++) {                                 // 일곱 마디
    const joint = pivot(parent, 0, i === 0 ? 0.1 : 0, i === 0 ? -1.65 : -0.72); // 앞 마디 끝에 이음
    box(joint, [0.8 - i * 0.1, 0.7 - i * 0.085, 0.8], hide, 0, 0, -0.36); // 점점 가늘게
    if (i < 6) box(joint, [0.12, 0.3 - i * 0.02, 0.18], glow, 0, 0.45 - i * 0.05, -0.3).rotation.x = -0.45; // 꼬리 수정
    tail.push(joint);                                           // 목록에
    parent = joint;                                             // 다음은 여기에
  }
  box(parent, [0.5, 0.5, 0.5], glow, 0, 0, -0.85).rotation.set(0.6, 0, 0.8); // 꼬리 끝의 큰 수정
  const feet = [[-0.75, 0.95], [0.75, 0.95], [-0.7, -1.1], [0.7, -1.1]].map(([x, z]) => { // 네 다리
    const leg = pivot(body, x, -0.35, z);                       // 엉덩이·어깨 관절
    box(leg, [0.46, 1.1, 0.55], hide, 0, -0.5, 0);              // 다리
    box(leg, [0.5, 0.26, 0.8], dark, 0, -1.12, 0.14);           // 발
    [-0.15, 0.15].forEach((clawX) => box(leg, [0.1, 0.12, 0.2], horn, clawX, -1.18, 0.6)); // 발톱
    return leg;                                                 // 움직일 다리
  });
  return { group, materials, light, legs: [], arms: [], head: null, body, neck, skull, jaw, wings, tail, feet }; // 조각
}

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

/** 지금 세계에 있는 보스. 없으면 undefined. kind를 빼면 아무 보스나 */
export function getBoss(kind = null) {
  return mobs.find((mob) => mob.type.attack === 'boss' && (kind === null || mob.kind === kind)); // 종류마다 한 마리뿐
}

/** 보스 이름에 을/를, 이/가를 붙인 글자를 돌려준다 */
export function getBossWords(kind) {
  return BOSS_INFO[kind];                                       // { object, subject }
}

/**
 * 보스를 불러낸다. 공허의 섬 가운데에서는 회복 수정이 있는 진짜 보스전이고, 다른 곳에서는 부른 사람 위를 돈다.
 * @param {string} kind - 'dragon' 공허 용 | 'manta' 공허 가오리
 * @returns {object} 보스
 */
export function summonBoss(kind) {
  const { x, y, z } = state.position;                           // 부른 자리
  const isGuardian = state.dimension === 'void' && Math.hypot(x, z) < CONFIG.VOID_OUTER_START; // 가운데 섬의 보스전인지
  const skyY = state.dimension === 'hell' ? Math.min(y + 12, CONFIG.HELL_ROOF_Y - 8) : y + 15; // 나는 높이 (지옥은 천장 아래)
  const home = isGuardian ? { x: 0, y: 33, z: 0, radius: 24 } : { x, y: skyY, z, radius: 18 }; // 도는 하늘길의 가운데
  const sign = kind === 'manta' ? -1 : 1;                       // 가오리는 반대쪽에서 나타나 용과 겹치지 않음
  const ahead = { x: x - Math.sin(state.yaw) * 10, z: z - Math.cos(state.yaw) * 10 }; // 바라보는 쪽 10칸 앞
  const rest = isGuardian ? { x: 0, z: kind === 'manta' ? 9 : 0 } : ahead; // 내려앉을 자리
  const restY = state.dimension === 'hell' ? y : Math.max(1, findSurfaceY(Math.floor(rest.x), Math.floor(rest.z))); // 그 자리의 땅 높이 (지옥은 천장이 있어 내 발 높이)
  const boss = spawnMob(kind, home.x - Math.sin(state.yaw) * 22 * sign, home.y, home.z - Math.cos(state.yaw) * 22 * sign); // 하늘에 나타남
  Object.assign(boss, {                                         // 행동 값
    phase: 'circle', phaseTime: 0, velocity: new THREE.Vector3(), spitTimer: 3, healTimer: 0, jawTime: 1.2, fold: 0, // 행동·속도·입·날개 접기
    angle: Math.atan2(boss.position.z - home.z, boss.position.x - home.x), // 나타난 자리부터 돌기 시작
    isGuardian, home, rest: new THREE.Vector3(rest.x, restY, rest.z), // 보스전인지와 자리
  });
  playEffect('bossRoar');                                       // 울음
  if (kind === 'dragon') isDragonAway = false;                  // 다시 부름
  if (kind === 'manta') isWildMantaDone = true;                 // 저절로 또 나타나지 않게
  return boss;                                                  // 돌려줌
}

/** 가운데 섬에 공허 용이 없고 아직 이기지 않았으면 나타나게 한다 */
export function spawnBossIfNeeded() {
  if (state.dimension !== 'void' || state.isBossDefeated || isDragonAway || getBoss('dragon')) return; // 필요 없음
  if (Math.hypot(state.position.x, state.position.z) < CONFIG.VOID_OUTER_START) summonBoss('dragon'); // 가운데 섬에 있을 때만
}

/** 크리에이티브에서 보스를 만나면 한 번만 안내한다 (보스가 공격하지 않는 이유와 싸우는 방법) */
function noticeBoss() {
  const boss = mobs.find((mob) => mob.type.attack === 'boss' && !mob.isNoticed); // 아직 안내하지 않은 보스
  if (!boss) return;                                            // 없으면 끝
  boss.isNoticed = true;                                        // 보스마다 한 번만
  if (state.isCreative) showMessage(`${boss.type.name} · 크리에이티브에서는 공격하지 않아요\nG를 누르면 서바이벌로 바뀌어 싸울 수 있어요`, CONFIG.BOSS_NOTICE_SECONDS); // 안내
}

/** 매 프레임: 바깥 섬에 가면 공허 가오리가 나타나고, 너무 멀어진 보스는 사라진다 */
export function updateBossSpawns() {
  if (state.dimension !== 'void') { isWildMantaDone = false; isDragonAway = false; } // 공허를 떠나면 다음에 다시 나타날 수 있음
  mobs.filter((mob) => mob.type.attack === 'boss' && !mob.isGuardian && mob.dyingTime < 0).forEach((boss) => { // 떠돌이 보스마다
    if (Math.hypot(boss.home.x - state.position.x, boss.home.z - state.position.z) < CONFIG.BOSS_LEAVE_DISTANCE) return; // 아직 가까움
    removeMob(boss);                                            // 멀어지면 사라짐
    if (boss.kind === 'manta') isWildMantaDone = false;         // 다시 가면 또 만남
  });
  if (state.isPlaying) noticeBoss();                            // 크리에이티브면 싸우는 방법을 한 번 알려 줌
  if (!state.isPlaying || state.dimension !== 'void') return;   // 공허의 섬에서만
  const distance = Math.hypot(state.position.x, state.position.z); // 가운데에서 거리
  if (distance < CONFIG.VOID_OUTER_START) { spawnBossIfNeeded(); return; } // 가운데 섬: 용
  if (isWildMantaDone || state.isMantaDefeated || distance < CONFIG.VOID_OUTER_START + 12) return; // 바깥 섬이 아니거나 이미 만남
  if (!getVoidColumn(Math.floor(state.position.x), Math.floor(state.position.z))) return; // 섬 위에 올라섰을 때
  summonBoss('manta');                                          // 나타남
  showMessage('🌊 바깥 섬의 주인, 공허 가오리가 나타났어요!');     // 안내
}

/** 보스를 돌려보낸다 (크리에이티브). 공허에 있는 동안은 저절로 다시 나오지 않음 */
export function dismissBoss(boss) {
  if (boss.kind === 'dragon') isDragonAway = true;              // 용 (가오리는 이미 나타났다고 기억됨)
  removeMob(boss);                                              // 없앰
}

/** 깨진 회복 수정을 모두 되살린다 (보스전을 처음부터 다시 할 때) */
export function restoreCrystals() {
  setBlocks(VOID_PILLARS.flatMap(({ x, z, top }) => [[x, top, z, BLOCK_ID.obsidian], [x, top + 1, z, BLOCK_ID.healCrystal]])); // 기둥 꼭대기와 수정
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
    const guardians = mobs.filter((mob) => mob.type.attack === 'boss' && mob.isGuardian && mob.dyingTime < 0); // 가운데 섬의 보스들
    if (guardians.length === 0) return;                         // 없으면 끝
    guardians.forEach((boss) => hitMob(boss, 10, null, true));  // 이어져 있던 보스도 다침
    const left = getCrystals().length;                          // 남은 수정
    showMessage(left > 0 ? `회복 수정 ${left}개 남음` : '회복 수정을 모두 깼어요! 이제 보스를 공격해요'); // 안내
  }, 60);                                                       // 0.06초 뒤
  return true;                                                  // 깸
}

/** 가장 가까운 수정이 보스를 치료한다 (빛줄기로 이어짐) */
function updateHealing(boss, dt) {
  const nearest = (boss.isGuardian ? getCrystals() : []).map((c) => ({ c, d: Math.hypot(c.x - boss.position.x, c.y - boss.position.y, c.z - boss.position.z) })).sort((a, b) => a.d - b.d)[0]; // 가장 가까운 수정
  const isHealing = nearest && nearest.d < 30 && boss.health < boss.type.health; // 치료 중인지
  let healBeam = healBeams.get(boss);                           // 이 보스의 빛줄기
  if (!healBeam) {                                              // 빛줄기를 처음 만들 때
    healBeam = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 1), new THREE.MeshBasicMaterial({ color: 0xff8ad0, transparent: true, opacity: 0.7 })); // 가는 막대
    scene.add(healBeam);                                        // 무대에 올림
    healBeams.set(boss, healBeam);                              // 기억
  }
  healBeam.visible = Boolean(isHealing);                        // 치료 중일 때만 보임
  if (!isHealing) return;                                       // 끝
  boss.health = Math.min(boss.type.health, boss.health + CONFIG.BOSS_HEAL * dt); // 체력이 참
  const from = new THREE.Vector3(nearest.c.x + 0.5, nearest.c.y + 0.5, nearest.c.z + 0.5); // 수정 자리
  const to = boss.position.clone().setY(boss.position.y + BOSS_INFO[boss.kind].center); // 보스 자리 (몸 가운데)
  healBeam.position.copy(from).lerp(to, 0.5);                   // 가운데에 놓고
  healBeam.lookAt(to);                                          // 보스를 향하게
  healBeam.scale.z = from.distanceTo(to);                       // 길이를 맞춤
}

/** 다음 행동으로 넘어간다 */
function nextPhase(boss) {
  const roll = Math.random();                                   // 주사위
  boss.phaseTime = 0;                                           // 시간 처음으로
  if (boss.phase !== 'circle') { boss.phase = 'circle'; return; } // 다른 행동 뒤에는 늘 하늘을 돎
  boss.phase = roll < (state.isCreative ? 0 : 0.55) ? 'dive' : 'rest'; // 덮치거나 내려앉아 쉼
  boss.jawTime = 1.2;                                           // 입을 벌리고
  playEffect('bossRoar', 0.8);                                  // 울음
}

/** 행동에 따라 가려는 자리를 정한다 */
function getGoal(boss) {
  if (boss.phase === 'dive') return new THREE.Vector3(state.position.x, state.position.y + 0.2, state.position.z); // 플레이어를 향해
  if (boss.phase === 'rest') return boss.rest.clone();          // 땅에 내려앉음
  const { x, y, z, radius } = boss.home;                        // 하늘길 가운데
  return new THREE.Vector3(x + Math.cos(boss.angle) * radius, y + Math.sin(boss.angle * 2) * 4, z + Math.sin(boss.angle) * radius); // 하늘 길
}

/** 공허 용의 날개·목·꼬리·다리·턱을 움직인다 */
function animateDragon(boss, dt) {
  boss.idleTime += dt * (boss.phase === 'dive' ? 1.9 : boss.phase === 'rest' ? 0.6 : 1); // 덮칠 때 빨리
  const isSitting = boss.phase === 'rest' && boss.position.distanceTo(boss.rest) < 1.2; // 땅에 앉았는지
  boss.fold += ((isSitting ? 1 : 0) - boss.fold) * Math.min(1, dt * 3); // 앉으면 날개를 접음
  boss.jawTime = Math.max(0, boss.jawTime - dt);                // 입 벌린 시간
  const t = boss.idleTime * 2.4;                                // 날갯짓 박자
  const open = 1 - boss.fold;                                   // 펼친 정도
  boss.wings.forEach(({ side, inner, middle, outer }) => {      // 마디마다 조금씩 늦게 따라옴
    inner.rotation.set(0, side * boss.fold * 0.75, side * ((Math.sin(t) * 0.5 + 0.12) * open + boss.fold * 0.75)); // 어깨: 접으면 위로 세우고 뒤로
    middle.rotation.set(0, side * boss.fold * 0.5, side * (Math.sin(t - 0.8) * 0.42 * open - boss.fold * 1.7)); // 팔꿈치: 접으면 아래로 꺾임
    outer.rotation.set(0, side * boss.fold * 0.3, side * (Math.sin(t - 1.5) * 0.45 * open - boss.fold * 0.5)); // 끝
  });
  boss.neck.forEach((joint, i) => { joint.rotation.set((i < 2 ? -0.22 : 0.16) + Math.sin(t * 0.5 - i * 0.5) * 0.05, Math.sin(t * 0.35 - i * 0.4) * 0.07, 0); }); // S자로 굽은 목
  boss.skull.rotation.x = 0.1 - Math.min(0.25, boss.jawTime * 0.4); // 울 때 머리를 듦
  boss.jaw.rotation.x = 0.06 + Math.min(1, boss.jawTime * 3) * 0.55; // 입
  boss.tail.forEach((joint, i) => { joint.rotation.set(Math.sin(t * 0.5 - i * 0.5) * 0.09 + boss.fold * (i < 2 ? 0.12 : -0.05), Math.sin(t * 0.6 - i * 0.55) * 0.15, 0); }); // 물결치는 꼬리
  boss.feet.forEach((leg, i) => { leg.rotation.x = open * (0.95 + Math.sin(t - i) * 0.06); }); // 날 때는 다리를 뒤로 접음
}

/** 공허 가오리의 날개와 꼬리를 움직인다 */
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
export function updateBoss(boss, dt) {
  if (boss.dyingTime >= 0) { updateBossDeath(boss, dt); return; } // 쓰러지는 중
  boss.phaseTime += dt;                                         // 행동한 시간
  boss.angle += dt * 0.42;                                      // 도는 각도
  const limit = boss.phase === 'circle' ? 13 : boss.phase === 'dive' ? 5 : 8; // 행동마다 길이(초)
  if (boss.phaseTime > limit) nextPhase(boss);                  // 다음 행동
  const goal = getGoal(boss);                                   // 가려는 자리
  const toGoal = goal.clone().sub(boss.position);               // 방향
  const speed = boss.phase === 'dive' ? 15 : boss.phase === 'rest' ? Math.min(12, toGoal.length() * 2) : 12; // 빠르기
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
  if (boss.attackCooldown <= 0 && boss.phase === 'dive' && toPlayer.length() < BOSS_INFO[boss.kind].reach && !state.isGameOver) { // 덮쳐서 닿음
    damagePlayer(boss.type.damage, boss.position, `${boss.type.name}에게 쓰러졌어요`); // 크게 다침
    boss.attackCooldown = 1.5;                                  // 쉼
    nextPhase(boss);                                            // 다시 하늘로
  }
  boss.spitTimer -= dt;                                         // 별똥 간격
  if (boss.phase === 'circle' && boss.spitTimer <= 0 && !state.isGameOver && !state.isCreative) { // 하늘을 돌 때 쏨
    boss.spitTimer = 2.6 + Math.random() * 1.6;                 // 다음까지
    const from = boss.position.clone().addScaledVector(boss.velocity.clone().normalize(), BOSS_INFO[boss.kind].mouth).setY(boss.position.y + BOSS_INFO[boss.kind].center); // 입 앞
    boss.jawTime = 0.6;                                         // 입을 벌림
    const aim = new THREE.Vector3(state.position.x, state.position.y + 0.9, state.position.z).sub(from).normalize(); // 플레이어 쪽
    shootBall(from, aim, { color: 0x9a6bff, size: 0.6, speed: 15, damage: 14, splash: 1.6, reason: `${boss.type.name}의 별똥에 맞았어요` }); // 별똥
    playEffect('ballShoot');                                    // 쏘는 소리
  }
  updateHealing(boss, dt);                                      // 회복 수정
  boss.hurtTime = Math.max(0, boss.hurtTime - dt);              // 맞은 표시
  boss.materials.forEach((material) => material.emissive?.setRGB(boss.hurtTime > 0 ? 0.6 : 0, 0, boss.hurtTime > 0 ? 0.1 : 0)); // 붉게 번쩍
  BOSS_INFO[boss.kind].animate(boss, dt);                                    // 날갯짓
}

/** 쓰러지는 장면: 빛을 뿜으며 떠오르다 사라진다 */
function updateBossDeath(boss, dt) {
  boss.dyingTime += dt;                                         // 시간
  const healBeam = healBeams.get(boss);                         // 이 보스의 빛줄기
  if (healBeam) healBeam.visible = false;                       // 끔
  boss.position.y += dt * 1.6;                                  // 떠오름
  boss.group.rotation.y += dt * 2.2;                            // 빙글
  const flash = Math.sin(boss.dyingTime * 18) * 0.5 + 0.5;      // 깜빡임
  boss.materials.forEach((material) => material.emissive?.setRGB(flash * 0.5, flash * 0.9, flash * 0.9)); // 청록빛
  if (Math.random() < dt * 14) spawnColorParticles(boss.position.x + (Math.random() - 0.5) * 5, boss.position.y + Math.random(), boss.position.z + (Math.random() - 0.5) * 4, 0x9affea, 4); // 빛 조각
  BOSS_INFO[boss.kind].animate(boss, dt);                                    // 날갯짓은 계속
  if (boss.dyingTime < 4.5) return;                             // 아직
  const { x, y, z } = boss.position;                            // 사라진 자리
  removeMob(boss);                                              // 없앰
  playEffect('explosion', 0.8);                                 // 쿵
  spawnXpOrbs(CONFIG.BOSS_XP, x, y, z);                         // 경험치
  if (boss.kind === 'manta' && state.dimension === 'void') {    // 공허에서 가오리를 이김
    state.isMantaDefeated = true;                               // 저절로는 다시 나타나지 않음
    spawnDrop(ITEM_ID.voidPearl, 6, state.position.x, state.position.y + 1, state.position.z); // 선물은 발밑에 (섬 밖으로 떨어지지 않게)
    spawnDrop(ITEM_ID.alloyIngot, 2, state.position.x, state.position.y + 1, state.position.z); // 흑강 주괴
    savePlayer();                                               // 저장
    showMessage('🎉 공허 가오리를 이겼어요! 공허 구슬과 흑강을 얻었어요'); // 안내
    return;                                                     // 끝
  }
  if (!boss.isGuardian || boss.kind !== 'dragon') { showMessage(`🎉 ${BOSS_INFO[boss.kind].object} 이겼어요!`); return; } // 다른 곳에서 불러낸 보스면 여기까지
  state.isBossDefeated = true;                                  // 이김
  openHomePortal();                                             // 집으로 가는 문
  savePlayer();                                                 // 저장
  showMessage('🎉 공허 용을 이겼어요! 섬 가운데 별의 문으로 집에 갈 수 있어요'); // 안내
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

/** 보스 체력 막대를 화면에 맞춘다 (둘이면 가까운 쪽) */
export function updateBossBar() {
  healBeams.forEach((beam, boss) => {                           // 빛줄기마다
    if (mobs.includes(boss)) return;                            // 보스가 아직 있음
    scene.remove(beam);                                         // 사라졌으면 빛줄기도 치움
    beam.geometry.dispose();                                    // 모양 정리 (PERF)
    beam.material.dispose();                                    // 재질 정리
    healBeams.delete(boss);                                     // 목록에서 뺌
  });
  const boss = mobs.filter((mob) => mob.type.attack === 'boss').sort((a, b) => a.position.distanceToSquared(state.position) - b.position.distanceToSquared(state.position))[0]; // 가장 가까운 보스
  bossBar.classList.toggle('is-hidden', !boss);                 // 있을 때만 보임
  if (!boss) return;                                            // 없으면 끝
  if (bossName.textContent !== boss.type.name) bossName.textContent = boss.type.name; // 이름
  const ratio = Math.max(0, boss.health / boss.type.health);    // 남은 비율
  bossFill.style.width = `${ratio * 100}%`;                     // 막대 길이
  bossBar.setAttribute('aria-valuenow', String(Math.round(ratio * 100))); // 화면 읽기 프로그램용 값
}
