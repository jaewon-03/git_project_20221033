/**
 * boss.js
 * 역할: 공허의 섬의 보스 둘. '공허 용'은 가운데 섬을 지키고, '공허 가오리'는 바깥 작은 섬의 하늘에 산다.
 *       공략이 서로 다르다.
 *       용: 회복 수정을 깨고 → 땅에 앉아 별빛 숨결을 뿜을 때 옆으로 돌아가 때린다. (하늘에 있을 때는 잘 안 통함)
 *       가오리: 둘레를 도는 보호 구슬을 깨고 → 세 번 돌진을 피하면 → 지쳐서 떨어졌을 때 때린다.
 *       가운데 섬에서는 기둥 위 회복 수정이 용을 치료하므로 먼저 깨야 한다. 용을 이기면 집으로 가는 별의 문이 열린다.
 *       크리에이티브에서는 다른 세계에서도 불러낼 수 있다 (summonBoss).
 * 사용처: mobs.js(MOB_TYPES의 dragon·manta), warp.js(소환 단추), travel.js(나타나게 하기), interaction.js·arrows.js·explosions.js(수정 깨기), main.js(막대 표시)
 * NOTE: 모양(등에 수정이 돋은 남색 용, 넓은 날개의 가오리)과 이름은 직접 정했다. 상자만 조합했다.
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 현재 상태(state.js)에서 가져옵니다.
import { getRules } from './difficulty.js'; // [NEW] 난이도 배율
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
import { spawnPool, spawnStarMark, showDashLine, blowGust, pushPlayer, findGround, clearHazards } from './bossMoves.js'; // [NEW] 보스의 공격들
import { completeGoal } from './journal.js'; // [NEW] 모험 일지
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

/** [NEW] 꼬마 가오리 모양: 공허 가오리가 불러내는 작은 부하 */
export function buildMantaling() {
  const { group, materials, light, material, box, pivot } = createBuilder(); // [NEW] 부품 상자
  const back = material(0x3b3670); const glow = material(0x5af0d0, true); // [NEW] 등·빛
  const head = pivot(group, 0, 0.5, 0);                         // [NEW] 몸 전체 (나를 바라봄)
  box(head, [0.5, 0.22, 0.8], back, 0, 0, 0);                   // [NEW] 몸통
  [-0.14, 0.14].forEach((x) => box(head, [0.07, 0.07, 0.03], glow, x, 0.04, 0.41)); // [NEW] 눈
  box(head, [0.07, 0.07, 0.6], back, 0, 0, -0.6);               // [NEW] 꼬리
  const arms = [-1, 1].map((side) => { const wing = pivot(head, side * 0.25, 0.02, 0); box(wing, [0.6, 0.08, 0.55], back, side * 0.3, 0, 0); box(wing, [0.08, 0.04, 0.4], glow, side * 0.6, 0.03, 0); return wing; }); // [NEW] 날개 둘
  return { group, materials, light, legs: [], arms, head };     // [NEW] 몹 모양
}

/** [NEW] 가오리를 지키는 보호 구슬 모양: 빛나는 마름모와 둘레 고리 */
export function buildMantaOrb() {
  const { group, materials, light, material, box, pivot } = createBuilder(); // [NEW] 부품 상자
  const core = pivot(group, 0, 0.45, 0);                        // [NEW] 가운데
  box(core, [0.5, 0.5, 0.5], material(0x5af0d0, true), 0, 0, 0).rotation.set(0.6, 0.8, 0); // [NEW] 빛나는 알맹이
  for (let i = 0; i < 4; i++) box(core, [0.14, 0.14, 0.14], material(0xffffff, true), Math.cos(i * Math.PI / 2) * 0.55, 0, Math.sin(i * Math.PI / 2) * 0.55); // [NEW] 도는 조각
  return { group, materials, light, legs: [], arms: [], head: null, core }; // [NEW] 몹 모양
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
  const home = isGuardian ? { x: 0, y: 33, z: 0, radius: 24 } : { x, y: skyY, z, radius: 18 }; // [NEW] 빙빙 도는 하늘 (섬 가운데나 내 머리 위)
  const sign = kind === 'manta' ? -1 : 1;                       // 가오리는 반대쪽에서 나타나 용과 겹치지 않음
  const ahead = { x: x - Math.sin(state.yaw) * 10, z: z - Math.cos(state.yaw) * 10 }; // 바라보는 쪽 10칸 앞
  const rest = isGuardian ? { x: 0, z: kind === 'manta' ? 9 : 0 } : ahead; // 내려앉을 자리
  const restY = state.dimension === 'hell' ? y : Math.max(1, findSurfaceY(Math.floor(rest.x), Math.floor(rest.z))); // 그 자리의 땅 높이 (지옥은 천장이 있어 내 발 높이)
  const boss = spawnMob(kind, home.x - Math.sin(state.yaw) * 22 * sign, home.y, home.z - Math.cos(state.yaw) * 22 * sign); // 하늘에 나타남
  Object.assign(boss, {                                         // 행동 값
    phase: 'circle', phaseTime: 0, velocity: new THREE.Vector3(), spitTimer: 3, healTimer: 0, jawTime: 1.2, fold: 0, // 행동·속도·입·날개 접기
    angle: Math.atan2(boss.position.z - home.z, boss.position.x - home.x), // 나타난 자리부터 돌기 시작
    isGuardian, home, rest: new THREE.Vector3(rest.x, restY, rest.z), // [NEW] 지키는 보스인지와 자리
    orbs: [], dashCount: 0, dashPlan: 0, sitTime: 0, hasGust: false, rainTimer: 3, calls: 0, dashDir: new THREE.Vector3(), hasHit: false, // [NEW] 새 공격에 쓰는 값
  });
  playEffect('bossRoar');                                       // 울음
  if (kind === 'manta') spawnOrbs(boss);                        // [NEW] 보호 구슬 세 개
  if (kind === 'dragon') isDragonAway = false;                  // 다시 부름
  if (kind === 'manta') isWildMantaDone = true;                 // 저절로 또 나타나지 않게
  return boss;                                                  // 돌려줌
}

/** 가운데 섬에 공허 용이 없고 아직 이기지 않았으면 나타나게 한다 */
export function spawnBossIfNeeded() {
  if (state.dimension !== 'void' || state.isBossDefeated || isDragonAway || getBoss('dragon')) return; // 필요 없음
  if (Math.hypot(state.position.x, state.position.z) < CONFIG.VOID_OUTER_START) summonBoss('dragon'); // 가운데 섬에 있을 때만
}

/** [NEW] 보스마다 다른 공략을 한 줄로 알려 준다 */
export function getBossAdvice(boss) {
  if (boss.kind === 'manta') return '보호 구슬을 깨고 → 이어지는 돌진을 피하면 → 지쳐 떨어졌을 때 공격!'; // [NEW] 가오리
  return boss.isGuardian && getCrystals().length > 0 ? '기둥 위 회복 수정을 먼저 깨고 → 땅에 앉았을 때 옆에서 공격!' : '하늘에서는 잘 안 통해요 → 땅에 앉았을 때 옆에서 공격!'; // [NEW] 용
}

/** [NEW] 보스를 만나면 한 번만 안내한다 (크리에이티브면 싸우는 방법, 서바이벌이면 공략) */
function noticeBoss() {
  const boss = mobs.find((mob) => mob.type.attack === 'boss' && !mob.isNoticed); // 아직 안내하지 않은 보스
  if (!boss) return;                                            // 없으면 끝
  boss.isNoticed = true;                                        // 보스마다 한 번만
  if (state.isCreative) showMessage(`${boss.type.name} · 크리에이티브에서는 다치지 않아요\nG를 누르면 서바이벌로 바뀌어 싸울 수 있어요`, CONFIG.BOSS_NOTICE_SECONDS); // [NEW] 싸우는 방법
  else showMessage(`${boss.type.name}\n${getBossAdvice(boss)}`, CONFIG.BOSS_NOTICE_SECONDS); // [NEW] 공략 안내
}

/** 매 프레임: 바깥 섬에 가면 공허 가오리가 나타나고, 너무 멀어진 보스는 사라진다 */
export function updateBossSpawns() {
  if (state.dimension !== 'void') { isWildMantaDone = false; isDragonAway = false; } // 공허를 떠나면 다음에 다시 나타날 수 있음
  mobs.filter((mob) => mob.type.attack === 'boss' && !mob.isGuardian && mob.dyingTime < 0).forEach((boss) => { // 떠돌이 보스마다
    if (Math.hypot(boss.home.x - state.position.x, boss.home.z - state.position.z) < CONFIG.BOSS_LEAVE_DISTANCE) return; // 아직 가까움
    removeOrbs(boss); clearHazards(); removeMob(boss);              // [NEW] 구슬·바닥 공격과 함께 사라짐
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
  removeOrbs(boss); clearHazards();                             // [NEW] 구슬과 바닥 공격도
  removeMob(boss);                                              // [NEW] 사라짐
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
    const guardians = mobs.filter((mob) => mob.kind === 'dragon' && mob.isGuardian && mob.dyingTime < 0); // [NEW] 수정이 지키던 용
    if (guardians.length === 0) return;                         // 없으면 끝
    guardians.forEach((boss) => hitMob(boss, 10, null, true));  // 이어져 있던 보스도 다침
    const left = getCrystals().length;                          // 남은 수정
    showMessage(left > 0 ? `회복 수정 ${left}개 남음` : '회복 수정을 모두 깼어요! 용이 땅에 앉으면 옆에서 공격해요'); // [NEW] 안내
  }, 60);                                                       // 0.06초 뒤
  return true;                                                  // 깸
}

/** 가장 가까운 수정이 보스를 치료한다 (빛줄기로 이어짐) */
function updateHealing(boss, dt) {
  const nearest = (boss.isGuardian && boss.kind === 'dragon' ? getCrystals() : []).map((c) => ({ c, d: Math.hypot(c.x - boss.position.x, c.y - boss.position.y, c.z - boss.position.z) })).sort((a, b) => a.d - b.d)[0]; // [NEW] 가장 가까운 수정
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

/** 공허 용의 날개·목·꼬리·다리·턱을 움직인다 */
function animateDragon(boss, dt) {
  boss.idleTime += dt * (boss.phase === 'dive' || boss.phase === 'dash' ? 1.9 : boss.phase === 'rest' || boss.phase === 'stun' ? 0.6 : 1); // [NEW] 덮칠 때 빨리
  const isSitting = boss.phase === 'rest' && boss.sitTime > 0 && !(boss.gustLift > 0.05); // [NEW] 땅에 앉았는지 (돌풍 때는 날개를 폄)
  boss.fold += ((isSitting ? 1 : 0) - boss.fold) * Math.min(1, dt * 3); // 앉으면 날개를 접음
  boss.jawTime = Math.max(0, boss.jawTime - dt);                // 입 벌린 시간
  const t = boss.idleTime * 2.4;                                // 날갯짓 박자
  const open = 1 - boss.fold;                                   // 펼친 정도
  const lift = (boss.gustLift ?? 0) * 0.9;                      // [NEW] 돌풍 직전에 날개를 치켜든 정도
  boss.wings.forEach(({ side, inner, middle, outer }) => {      // 마디마다 조금씩 늦게 따라옴
    inner.rotation.set(0, side * boss.fold * 0.75, side * ((Math.sin(t) * 0.5 + 0.12) * open * (1 - lift) + boss.fold * 0.75 + lift)); // [NEW] 어깨: 접으면 위로 세우고 뒤로
    middle.rotation.set(0, side * boss.fold * 0.5, side * (Math.sin(t - 0.8) * 0.42 * open - boss.fold * 1.7)); // 팔꿈치: 접으면 아래로 꺾임
    outer.rotation.set(0, side * boss.fold * 0.3, side * (Math.sin(t - 1.5) * 0.45 * open - boss.fold * 0.5)); // 끝
  });
  const isLow = boss.phase === 'rest' && ((boss.sitTime > 0.7 && boss.sitTime < 3.4) || boss.hasGust); // [NEW] 숨결을 뿜거나 지쳤을 때
  boss.bow = (boss.bow ?? 0) + ((isLow ? 1 : 0) - (boss.bow ?? 0)) * Math.min(1, dt * 4); // [NEW] 고개를 숙인 정도
  boss.neck.forEach((joint, i) => { joint.rotation.set(boss.bow * 0.12 + (i < 2 ? -0.22 : 0.16) + Math.sin(t * 0.5 - i * 0.5) * 0.05, Math.sin(t * 0.35 - i * 0.4) * 0.07, 0); }); // [NEW] S자로 굽은 목
  boss.skull.rotation.x = 0.1 - Math.min(0.25, boss.jawTime * 0.4) * (1 - boss.bow) - boss.bow * (boss.hasGust ? -0.1 : 0.25); // [NEW] 울 때 머리를 듦
  boss.jaw.rotation.x = 0.06 + Math.min(1, boss.jawTime * 3) * 0.55; // 입
  boss.tail.forEach((joint, i) => { joint.rotation.set(Math.sin(t * 0.5 - i * 0.5) * 0.09 + boss.fold * (i < 2 ? 0.12 : -0.05), Math.sin(t * 0.6 - i * 0.55) * 0.15, 0); }); // 물결치는 꼬리
  boss.feet.forEach((leg, i) => { leg.rotation.x = open * (0.95 + Math.sin(t - i) * 0.06); }); // 날 때는 다리를 뒤로 접음
}

/** 공허 가오리의 날개와 꼬리를 움직인다 */
function animateManta(boss, dt) {
  boss.idleTime += dt * (boss.phase === 'dive' || boss.phase === 'dash' ? 1.9 : boss.phase === 'rest' || boss.phase === 'stun' ? 0.6 : 1); // [NEW] 덮칠 때 빨리
  const t = boss.idleTime * 2.4;                                // 날갯짓 박자
  const droop = boss.phase === 'stun' ? -0.28 : 0;              // [NEW] 지치면 날개가 처짐
  boss.wings.forEach(({ side, inner, middle, outer }) => {      // 마디마다 조금씩 늦게 따라옴
    inner.rotation.z = side * (Math.sin(t) * (droop ? 0.06 : 0.32) + 0.05 + droop);      // [NEW] 안쪽
    middle.rotation.z = side * Math.sin(t - 0.7) * 0.38;        // 가운데
    outer.rotation.z = side * Math.sin(t - 1.4) * 0.42;         // 끝
  });
  boss.tail.forEach((joint, i) => { joint.rotation.set(Math.sin(t * 0.5 - i * 0.5) * 0.12, Math.sin(t * 0.7 - i * 0.6) * 0.16, 0); }); // 물결치는 꼬리
}

/** [NEW] 행동을 바꾼다 */
function setPhase(boss, phase) {
  boss.phase = phase;                                           // [NEW] 새 행동
  boss.phaseTime = 0;                                           // [NEW] 시간 처음으로
}

/** [NEW] 정한 자리로 부드럽게 날아간다. agility가 클수록 재빠르게 방향을 바꾼다 */
function flyTo(boss, goal, speed, agility, dt) {
  const way = goal.clone().sub(boss.position);                  // [NEW] 갈 방향
  const wanted = way.lengthSq() > 0.01 ? way.normalize().multiplyScalar(speed) : way.set(0, 0, 0); // [NEW] 바라는 속도
  boss.velocity.lerp(wanted, 1 - Math.exp(-dt * agility));      // [NEW] 조금씩 따라감 (무겁게)
  boss.position.addScaledVector(boss.velocity, dt);             // [NEW] 움직임
}

/** [NEW] 몸을 그 방향으로 돌린다. 돈 만큼을 돌려준다 */
function turnTo(boss, targetYaw, rate, dt) {
  const turn = Math.atan2(Math.sin(targetYaw - boss.yaw), Math.cos(targetYaw - boss.yaw)); // [NEW] 가까운 쪽으로
  boss.yaw += turn * (1 - Math.exp(-dt * rate));                // [NEW] 조금씩
  return turn;                                                  // [NEW] 남은 각도
}

/** [NEW] 날아가는 쪽을 보며 몸을 기울인다 */
function faceFlight(boss, dt) {
  const flat = Math.hypot(boss.velocity.x, boss.velocity.z);    // [NEW] 옆으로 가는 속도
  const turn = flat > 0.5 ? turnTo(boss, Math.atan2(boss.velocity.x, boss.velocity.z), 4, dt) : 0; // [NEW] 가는 쪽으로
  boss.body.rotation.z += (-turn * 0.7 - boss.body.rotation.z) * Math.min(1, dt * 3); // [NEW] 도는 쪽으로 기울어짐
  boss.body.rotation.x += (-Math.atan2(boss.velocity.y, Math.max(2, flat)) * 0.7 - boss.body.rotation.x) * Math.min(1, dt * 3); // [NEW] 오르내릴 때 고개
}

/** [NEW] 보스에서 사람 쪽으로 가는 방향각 */
function getYawToPlayer(boss) {
  return Math.atan2(state.position.x - boss.position.x, state.position.z - boss.position.z); // [NEW] 사람 쪽
}

/** [NEW] 별똥을 쏜다. count가 3이면 부채꼴로 */
function spitStars(boss, count = 1) {
  const from = boss.position.clone().addScaledVector(boss.velocity.clone().normalize(), BOSS_INFO[boss.kind].mouth).setY(boss.position.y + BOSS_INFO[boss.kind].center); // [NEW] 입 앞
  boss.jawTime = 0.6;                                           // [NEW] 입 벌림
  for (let i = 0; i < count; i++) {                             // [NEW] 개수만큼
    const aim = new THREE.Vector3(state.position.x, state.position.y + 0.9, state.position.z).sub(from).normalize(); // [NEW] 사람 쪽
    aim.applyAxisAngle(new THREE.Vector3(0, 1, 0), (i - (count - 1) / 2) * 0.22); // [NEW] 부채꼴로 벌림
    shootBall(from, aim, { color: 0x9a6bff, size: 0.6, speed: 15, damage: 14, splash: 1.6, reason: `${boss.type.name}의 별똥에 맞았어요` }); // [NEW] 발사
  }
  playEffect('ballShoot');                                      // [NEW] 소리
}

/** [NEW] 하늘을 돌 때의 자리 */
function getCirclePoint(boss) {
  const { x, y, z, radius } = boss.home;                        // [NEW] 도는 자리
  return new THREE.Vector3(x + Math.cos(boss.angle) * radius, y + Math.sin(boss.angle * 2) * 4, z + Math.sin(boss.angle) * radius); // [NEW] 둥글게, 위아래로 출렁
}

/** [NEW] 공허 용: 하늘을 돌며 별똥 → 덮치기 또는 땅에 앉기(숨결 → 돌풍 → 지침) */
function moveDragon(boss, dt) {
  const isAngry = boss.health < boss.type.health / 2;           // [NEW] 반 넘게 다치면 화가 남
  const pace = isAngry ? 1.3 : 1;                               // [NEW] 화나면 빨라짐
  if (isAngry && !boss.wasAngry) { boss.wasAngry = true; boss.jawTime = 1.5; playEffect('bossRoar'); showMessage('🐉 용이 화났어요! 더 빨라지고 별똥을 세 개씩 쏴요', 3); } // [NEW] 한 번만 알림
  if (boss.phase === 'rest') { sitDown(boss, dt, pace); return; } // [NEW] 땅에 앉는 중
  boss.angle += dt * 0.42 * pace;                               // [NEW] 빙글빙글
  if (boss.phase === 'circle') {                                // [NEW] 하늘을 돎
    flyTo(boss, getCirclePoint(boss), 12 * pace, 1.3, dt);      // [NEW] 크게 돎
    boss.spitTimer -= dt;                                       // [NEW] 다음 별똥까지
    if (boss.spitTimer <= 0 && !state.isGameOver && !state.isCreative) { boss.spitTimer = 2.6 + Math.random() * 1.6; spitStars(boss, isAngry ? 3 : 1); } // [NEW] 쏘기
    if (boss.phaseTime > (isAngry ? 8 : 11)) {                  // [NEW] 다 돌았으면
      const hasCrystals = boss.isGuardian && getCrystals().length > 0; // [NEW] 수정이 남았나
      const restChance = state.isCreative ? 1 : hasCrystals ? 0.4 : 0.65; // [NEW] 수정을 다 깨면 더 자주 앉음
      setPhase(boss, Math.random() < restChance ? 'rest' : 'dive'); // [NEW] 앉거나 덮침
      boss.sitTime = 0; boss.hasGust = false; boss.jawTime = 1.2; // [NEW] 처음부터
      playEffect('bossRoar', 0.8);                              // [NEW] 울음
      if (boss.phase === 'rest') showMessage('🐉 용이 땅에 내려앉으려고 해요!'); // [NEW] 기회
    }
  } else {                                                      // [NEW] 덮치기
    flyTo(boss, new THREE.Vector3(state.position.x, state.position.y + 0.2, state.position.z), 15 * pace, 1.8, dt); // [NEW] 사람에게
    if (touchPlayer(boss, 20)) setPhase(boss, 'circle');        // [NEW] 물었으면 다시 하늘로
    else if (boss.phaseTime > 5) setPhase(boss, 'circle');      // [NEW] 놓쳐도 다시 하늘로
  }
  faceFlight(boss, dt);                                         // [NEW] 가는 쪽 보기
}

/** [NEW] 용이 땅에 앉아 있는 동안: 숨을 모으고(0~1) → 숨결(1~3.4) → 날개를 들고(~4.4) 돌풍 → 지쳐 있음(~9) */
function sitDown(boss, dt, pace) {
  const gap = boss.rest.clone().sub(boss.position);             // [NEW] 앉을 자리까지
  flyTo(boss, boss.rest, Math.min(12, gap.length() * 2), gap.length() < 4 ? 5 : 1.6, dt); // [NEW] 가까우면 살며시
  if (gap.length() > 1.2 && boss.sitTime === 0) { faceFlight(boss, dt); if (boss.phaseTime > 9) boss.sitTime = 0.01; return; } // [NEW] 아직 내려가는 중
  if (boss.sitTime === 0) { boss.jawTime = 1; playEffect('bossInhale'); } // [NEW] 앉자마자 숨을 들이쉼
  boss.sitTime += dt * (boss.sitTime < 4.4 ? pace : 1 / getRules().rest);         // [NEW] 화나면 공격만 빨라짐 (지친 시간은 같음)
  boss.body.rotation.x += (0 - boss.body.rotation.x) * Math.min(1, dt * 4); // [NEW] 몸을 바로
  boss.body.rotation.z += (0 - boss.body.rotation.z) * Math.min(1, dt * 4); // [NEW] 기울었던 몸을 똑바로
  const isBreathing = boss.sitTime > 1 && boss.sitTime < 3.4;   // [NEW] 숨결을 뿜는 중
  turnTo(boss, getYawToPlayer(boss), boss.sitTime < 1 ? 3 : isBreathing ? 0.9 : 0.3, dt); // [NEW] 숨결 중에는 천천히 돎 → 옆으로 돌아갈 수 있음
  if (boss.sitTime < 1) spawnColorParticles(...getMouth(boss), 0x9a6bff, 1); // [NEW] 입에 빛이 모임
  if (isBreathing) breathe(boss, dt);                           // [NEW] 숨결
  if (boss.sitTime > 3.4 && !boss.hasGust) boss.gustLift = Math.min(1, (boss.gustLift ?? 0) + dt * 1.4); // [NEW] 날개를 치켜듦 (돌풍 예고)
  if (boss.sitTime > 4.4 && !boss.hasGust) { boss.hasGust = true; blowGust(boss.position, CONFIG.DRAGON_GUST_REACH, '용의 날개 돌풍에 날아갔어요'); showMessage('🐉 용이 지쳤어요! 지금 공격해요'); } // [NEW] 돌풍
  if (boss.hasGust) boss.gustLift = Math.max(0, (boss.gustLift ?? 0) - dt * 5); // [NEW] 날개를 내림
  if (boss.sitTime > 9) { setPhase(boss, 'circle'); boss.sitTime = 0; boss.gustLift = 0; } // [NEW] 다시 날아오름
}

/** [NEW] 용의 입 앞 자리 (조각을 뿌릴 자리) */
function getMouth(boss, ahead = 5.2) {
  return [boss.position.x + Math.sin(boss.yaw) * ahead - 0.5, boss.position.y + 1.2, boss.position.z + Math.cos(boss.yaw) * ahead - 0.5]; // [NEW] 보는 쪽 앞
}

/** [NEW] 별빛 숨결: 앞쪽 부채꼴로 뿜고, 바닥에 별불 웅덩이를 남긴다 */
function breathe(boss, dt) {
  boss.jawTime = 0.4;                                           // [NEW] 입을 벌린 채
  const spread = (Math.random() - 0.5) * 0.6;                   // [NEW] 부채꼴 안 아무 쪽
  const reach = 4 + Math.random() * (CONFIG.DRAGON_BREATH_REACH - 4); // [NEW] 아무 거리
  const x = boss.position.x + Math.sin(boss.yaw + spread) * reach; const z = boss.position.z + Math.cos(boss.yaw + spread) * reach; // [NEW] 불티 자리
  if (Math.random() < dt * 45) spawnColorParticles(x - 0.5, boss.position.y + 0.6 + Math.random(), z - 0.5, Math.random() < 0.6 ? 0xb48aff : 0x5af0d0, 2); // [NEW] 보랏빛 숨결
  boss.poolTimer = (boss.poolTimer ?? 0) - dt;                  // [NEW] 다음 웅덩이까지
  if (boss.poolTimer <= 0) { boss.poolTimer = 0.42; spawnPool(x, z, boss.position.y); playEffect('breath'); } // [NEW] 웅덩이 하나
  const toX = state.position.x - boss.position.x; const toZ = state.position.z - boss.position.z; // [NEW] 사람 쪽
  const angle = Math.atan2(toX, toZ) - boss.yaw;                // [NEW] 입이 향한 쪽과의 각도
  const isInCone = Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle))) < 0.42 && Math.hypot(toX, toZ) < CONFIG.DRAGON_BREATH_REACH && Math.abs(state.position.y - boss.position.y) < 3.5; // [NEW] 부채꼴 안인가
  if (isInCone && !state.isGameOver) damagePlayer(CONFIG.DRAGON_BREATH_DAMAGE, boss.position, '용의 별빛 숨결에 휩싸였어요'); // [NEW] 맞음 (방패로 막을 수 있음)
}

/** [NEW] 몸이 사람에게 닿았으면 다치게 한다. 닿았으면 true */
function touchPlayer(boss, damage) {
  const way = new THREE.Vector3(state.position.x, state.position.y + 1, state.position.z).sub(boss.position); // [NEW] 사람까지
  if (boss.attackCooldown > 0 || state.isGameOver || way.length() > BOSS_INFO[boss.kind].reach) return false; // [NEW] 안 닿음
  damagePlayer(damage, boss.position, `${boss.type.name}에게 쓰러졌어요`); // [NEW] 다침
  boss.attackCooldown = 1.5;                                    // [NEW] 잠깐 쉼
  return true;                                                  // [NEW] 닿음
}

/** [NEW] 보호 구슬을 새로 띄운다 */
function spawnOrbs(boss) {
  removeOrbs(boss);                                             // [NEW] 남은 것을 치우고
  boss.orbs = Array.from({ length: CONFIG.MANTA_ORBS }, () => spawnMob('mantaorb', boss.position.x, boss.position.y, boss.position.z)); // [NEW] 세 개
  boss.hadOrbs = true;                                          // [NEW] 깨진 순간을 알려고
}

/** [NEW] 보호 구슬을 치운다 */
function removeOrbs(boss) {
  (boss.orbs || []).filter((orb) => mobs.includes(orb)).forEach(removeMob); // [NEW] 남아 있는 것만
  boss.orbs = [];                                               // [NEW] 비움
}

/** [NEW] 남은 보호 구슬 수를 센다 */
function countOrbs(boss) {
  return boss.orbs.filter((orb) => mobs.includes(orb) && orb.dyingTime < 0).length; // [NEW] 안 깨진 것
}

/** [NEW] 구슬을 가오리 둘레로 돌린다 */
function moveOrbs(boss, dt) {
  boss.orbAngle = (boss.orbAngle ?? 0) + dt * 1.5;              // [NEW] 빙글빙글
  boss.orbs.forEach((orb, i) => {                               // [NEW] 구슬마다
    if (!mobs.includes(orb) || orb.dyingTime >= 0) return;      // [NEW] 깨짐
    const angle = boss.orbAngle + (i / boss.orbs.length) * Math.PI * 2; // [NEW] 고르게 벌림
    orb.position.set(boss.position.x + Math.cos(angle) * 4.2, boss.position.y + 0.4 + Math.sin(angle * 2) * 0.7, boss.position.z + Math.sin(angle) * 4.2); // [NEW] 둘레
    orb.core.rotation.y += dt * 4;                              // [NEW] 구슬도 돎
  });
}

/** [NEW] 공허 가오리: 낮게 돌며 별비 → 세 번 돌진 → (구슬이 없으면) 지쳐서 떨어짐 → 구슬 다시 생김 */
function moveManta(boss, dt) {
  moveOrbs(boss, dt);                                           // [NEW] 구슬 돌리기
  const orbs = countOrbs(boss);                                 // [NEW] 남은 구슬
  if (orbs === 0 && boss.hadOrbs) {                             // [NEW] 방금 다 깨짐
    boss.hadOrbs = false;                                       // [NEW] 한 번만
    showMessage('🌊 보호 구슬을 다 깼어요! 돌진을 피하면 지쳐서 떨어져요', 3.5); // [NEW] 다음 할 일
    playEffect('bossHurt');                                     // [NEW] 아파함
    if (boss.phase === 'circle') startAim(boss, getRules().dashes); // [NEW] 바로 돌진 준비
  }
  callMantalings(boss);                                         // [NEW] 많이 다치면 부하를 부름
  if (boss.phase === 'circle') {                                // [NEW] 사람 둘레를 낮게 돎
    boss.angle += dt * 0.75;                                    // [NEW] 빠르게
    const goal = new THREE.Vector3(state.position.x + Math.cos(boss.angle) * 11, state.position.y + 5 + Math.sin(boss.angle * 2) * 1.3, state.position.z + Math.sin(boss.angle) * 11); // [NEW] 화살이 닿는 높이
    flyTo(boss, goal, 13, 1.7, dt);                             // [NEW] 날기
    faceFlight(boss, dt);                                       // [NEW] 가는 쪽 보기
    boss.rainTimer -= dt;                                       // [NEW] 다음 별비까지
    if (boss.rainTimer <= 0 && !state.isGameOver) { boss.rainTimer = 4.2; rainStars(); } // [NEW] 별비
    if (boss.phaseTime > 9) startAim(boss, getRules().dashes); // [NEW] 돌진 준비
  } else if (boss.phase === 'aim') aimDash(boss, dt);           // [NEW] 겨누는 중
  else if (boss.phase === 'dash') dash(boss, dt);               // [NEW] 돌진
  else lieStunned(boss, dt);                                    // [NEW] 지쳐 있음
}

/** [NEW] 둘레 다섯 곳에 별비를 예고한다 (한 곳은 사람 발밑) */
function rainStars() {
  for (let i = 0; i < 5; i++) {                                 // [NEW] 다섯 개
    const angle = Math.random() * Math.PI * 2; const distance = i === 0 ? 0 : 2 + Math.random() * 4.5; // [NEW] 첫째는 발밑
    spawnStarMark(state.position.x + Math.cos(angle) * distance, state.position.z + Math.sin(angle) * distance, state.position.y, CONFIG.STAR_RAIN_DELAY + i * 0.16); // [NEW] 차례로
  }
  playEffect('starCharge');                                     // [NEW] 반짝이는 소리
}

/** [NEW] 돌진을 겨누기 시작한다 */
function startAim(boss, dashes) {
  if (dashes) { boss.dashCount = dashes; boss.dashPlan = dashes; } // [NEW] 몇 번 할지 (처음 횟수도 기억)
  setPhase(boss, 'aim');                                        // [NEW] 겨눔
  const side = boss.position.clone().sub(state.position).setY(0); // [NEW] 지금 있는 쪽
  if (side.lengthSq() < 1) side.set(Math.random() - 0.5, 0, Math.random() - 0.5); // [NEW] 바로 위면 아무 쪽
  boss.aimFrom = state.position.clone().addScaledVector(side.normalize(), 13); // [NEW] 13칸 떨어진 자리
  boss.hasLine = false;                                         // [NEW] 아직 예고 줄을 안 그음
  playEffect('mantaCharge');                                    // [NEW] 웅
}

/** [NEW] 낮게 내려와 사람을 겨눈다. 마지막에 방향을 정하고 바닥에 줄을 긋는다 */
function aimDash(boss, dt) {
  const wait = boss.dashCount === boss.dashPlan ? 2 : 1.35; // [NEW] 첫 돌진은 조금 더 기다림
  flyTo(boss, boss.aimFrom.clone().setY(state.position.y + 0.3), Math.min(20, boss.position.distanceTo(boss.aimFrom) * 3 + 2), 4, dt); // [NEW] 자리로
  turnTo(boss, boss.hasLine ? Math.atan2(boss.dashDir.x, boss.dashDir.z) : getYawToPlayer(boss), 9, dt); // [NEW] 사람 보기
  boss.body.rotation.x += (-0.25 - boss.body.rotation.x) * Math.min(1, dt * 5); // [NEW] 고개를 듦 (달려들 자세)
  boss.body.rotation.z *= Math.max(0, 1 - dt * 4);              // [NEW] 기울기 바로
  if (!boss.hasLine && boss.phaseTime > wait - 0.75) {          // [NEW] 달려들기 0.75초 전
    boss.hasLine = true;                                        // [NEW] 방향을 정함 → 이제 옆으로 비키면 됨
    boss.dashDir.set(state.position.x - boss.position.x, 0, state.position.z - boss.position.z).normalize(); // [NEW] 사람 쪽
    showDashLine(boss.position, Math.atan2(boss.dashDir.x, boss.dashDir.z), state.position.y, 27, 0.8); // [NEW] 바닥 예고 줄
  }
  if (boss.phaseTime < wait) return;                            // [NEW] 아직
  setPhase(boss, 'dash');                                       // [NEW] 돌진!
  boss.hasHit = false;                                          // [NEW] 이번 돌진에 아직 안 부딪힘
  playEffect('mantaDash');                                      // [NEW] 쌔앵
}

/** [NEW] 정한 방향으로 곧게 돌진한다 */
function dash(boss, dt) {
  boss.velocity.copy(boss.dashDir).multiplyScalar(CONFIG.MANTA_DASH_SPEED); // [NEW] 곧게
  boss.position.addScaledVector(boss.velocity, dt);             // [NEW] 움직임
  boss.body.rotation.x += (0.08 - boss.body.rotation.x) * Math.min(1, dt * 8); // [NEW] 몸을 폄
  if (Math.random() < dt * 40) spawnColorParticles(boss.position.x - 0.5, boss.position.y + 0.6, boss.position.z - 0.5, 0x5af0d0, 1); // [NEW] 물빛 꼬리
  const gap = Math.hypot(state.position.x - boss.position.x, state.position.z - boss.position.z); // [NEW] 사람까지
  if (!boss.hasHit && gap < 2.7 && Math.abs(state.position.y - boss.position.y) < 2.4 && !state.isGameOver) { // [NEW] 부딪힘
    boss.hasHit = true;                                         // [NEW] 한 번만
    const isGuarded = state.isBlocking;                         // [NEW] 방패를 들었나
    damagePlayer(boss.type.damage, boss.position.clone().addScaledVector(boss.dashDir, -4), '공허 가오리의 돌진에 부딪혔어요'); // [NEW] 달려온 쪽에서 맞음
    pushPlayer(boss.dashDir.x, boss.dashDir.z, isGuarded ? 5 : 13, isGuarded ? 2 : 6); // [NEW] 밀려남 (막으면 조금만)
  }
  if (boss.phaseTime < 26 / CONFIG.MANTA_DASH_SPEED) return;    // [NEW] 아직 달리는 중
  boss.dashCount -= 1;                                          // [NEW] 한 번 끝
  if (boss.dashCount > 0) { startAim(boss); return; }           // [NEW] 또 겨눔
  if (countOrbs(boss) > 0) { setPhase(boss, 'circle'); return; } // [NEW] 구슬이 있으면 안 지침
  setPhase(boss, 'stun');                                       // [NEW] 지쳐 떨어짐
  boss.stunSpot = findStunSpot(boss);                           // [NEW] 떨어질 자리
  playEffect('bossHurt');                                       // [NEW] 끙
  showMessage('🌊 가오리가 지쳐 떨어졌어요! 지금 공격해요', 3); // [NEW] 기회
}

/** [NEW] 지쳐서 누울 땅을 사람 가까이에서 찾는다 */
function findStunSpot(boss) {
  const side = boss.position.clone().sub(state.position).setY(0).normalize(); // [NEW] 지금 있는 쪽
  for (const distance of [5, 4, 3, -4]) {                       // [NEW] 조금 떨어진 곳부터
    const x = state.position.x + side.x * distance; const z = state.position.z + side.z * distance; // [NEW] 후보
    const y = findGround(x, z, state.position.y);               // [NEW] 땅
    if (y !== null) return new THREE.Vector3(x, y, z);          // [NEW] 찾음
  }
  return state.position.clone();                                // [NEW] 없으면 사람 자리
}

/** [NEW] 지쳐서 땅에 누워 있다. 끝나면 구슬을 다시 띄우고 날아오른다 */
function lieStunned(boss, dt) {
  boss.position.lerp(boss.stunSpot, 1 - Math.exp(-dt * 5));     // [NEW] 땅으로 스르르
  boss.velocity.set(0, 0, 0);                                   // [NEW] 멈춤
  boss.body.rotation.z = Math.sin(boss.phaseTime * 3) * 0.12;   // [NEW] 비틀비틀
  boss.body.rotation.x += (0.12 - boss.body.rotation.x) * Math.min(1, dt * 4); // [NEW] 고개를 숙임
  const spin = boss.phaseTime * 5;                              // [NEW] 머리 위 별
  if (Math.random() < dt * 14) spawnColorParticles(boss.position.x + Math.sin(boss.yaw) * 2 + Math.cos(spin) * 0.8 - 0.5, boss.position.y + 1.9, boss.position.z + Math.cos(boss.yaw) * 2 + Math.sin(spin) * 0.8 - 0.5, 0xffe27a, 1); // [NEW] 빙글빙글
  if (boss.phaseTime < CONFIG.MANTA_STUN_SECONDS * getRules().rest) return;       // [NEW] 아직 지침
  setPhase(boss, 'circle');                                     // [NEW] 다시 날아오름
  boss.rainTimer = 2;                                           // [NEW] 곧 별비
  spawnOrbs(boss);                                              // [NEW] 구슬도 다시
  showMessage('🌊 보호 구슬이 다시 생겼어요');                   // [NEW] 안내
}

/** [NEW] 체력이 60%, 30% 아래로 내려가면 꼬마 가오리를 두 마리씩 부른다 */
function callMantalings(boss) {
  const limit = [0.6, 0.3][boss.calls];                         // [NEW] 다음에 부를 때
  if (limit === undefined || boss.health > boss.type.health * limit) return; // [NEW] 아직
  boss.calls += 1;                                              // [NEW] 부름
  [-1, 1].forEach((side) => { const baby = spawnMob('mantaling', boss.position.x + side * 2, boss.position.y + 1, boss.position.z); baby.isAngry = true; }); // [NEW] 양옆에
  showMessage('🌊 가오리가 꼬마 가오리를 불렀어요!');             // [NEW] 안내
}

/** [NEW] 때린 피해가 보스에게 얼마나 통하는지 (mobs.js의 hitMob이 부름) */
export function scaleBossDamage(boss, damage) {
  let ratio = 1;                                                // [NEW] 통하는 정도
  if (boss.kind === 'dragon') ratio = boss.phase === 'rest' && boss.sitTime > 0 ? CONFIG.DRAGON_REST_DAMAGE : CONFIG.DRAGON_AIR_DAMAGE; // [NEW] 앉았을 때가 기회
  else if (countOrbs(boss) > 0) {                               // [NEW] 구슬이 지키는 중
    ratio = CONFIG.MANTA_GUARD_DAMAGE;                          // [NEW] 거의 안 통함
    playEffect('shieldBlock', 0.7);                             // [NEW] 텅
    if (!(boss.guardNoticeAt > performance.now() - 6000)) { boss.guardNoticeAt = performance.now(); showMessage('보호 구슬이 막고 있어요. 둘레를 도는 구슬부터 깨요'); } // [NEW] 가끔만 알림
  } else ratio = boss.phase === 'stun' ? CONFIG.MANTA_STUN_DAMAGE : CONFIG.MANTA_OPEN_DAMAGE; // [NEW] 지쳤을 때가 기회
  return Math.max(1, Math.round(damage * ratio));               // [NEW] 적어도 1
}

/** 보스를 움직인다 (mobs.js의 updateMob이 대신 부름) */
export function updateBoss(boss, dt) {
  if (boss.dyingTime >= 0) { updateBossDeath(boss, dt); return; } // 쓰러지는 중
  boss.phaseTime += dt;                                         // [NEW] 이 행동을 한 시간
  boss.attackCooldown = Math.max(0, boss.attackCooldown - dt);  // [NEW] 다음 공격까지
  if (boss.kind === 'dragon') moveDragon(boss, dt);             // [NEW] 용의 공략
  else moveManta(boss, dt);                                     // [NEW] 가오리의 공략
  boss.group.rotation.y = boss.yaw;                             // [NEW] 몸 방향
  updateHealing(boss, dt);                                      // [NEW] 수정의 치료 (용만)
  boss.hurtTime = Math.max(0, boss.hurtTime - dt);              // [NEW] 붉은 반짝임
  boss.materials.forEach((material) => material.emissive?.setRGB(boss.hurtTime > 0 ? 0.6 : 0, 0, boss.hurtTime > 0 ? 0.1 : 0)); // [NEW] 맞으면 붉게
  BOSS_INFO[boss.kind].animate(boss, dt);                       // [NEW] 날개·꼬리
}

/** 쓰러지는 장면: 빛을 뿜으며 떠오르다 사라진다 */
function updateBossDeath(boss, dt) {
  if (boss.dyingTime === 0) { removeOrbs(boss); clearHazards(); } // [NEW] 구슬과 바닥 공격을 치움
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
  spawnXpOrbs(Math.round(CONFIG.BOSS_XP * getRules().xp), x, y, z);                         // [NEW] 경험치
  completeGoal(boss.kind);                                      // [NEW] 모험 일지
  const rewardId = boss.kind === 'dragon' ? ITEM_ID.starStaff : ITEM_ID.waveBoomerang; // [NEW] 보스마다 다른 무기
  if (!state.isCreative) spawnDrop(rewardId, 1, state.position.x, state.position.y + 1.2, state.position.z); // [NEW] 내 앞에
  if (boss.kind === 'manta' && state.dimension === 'void') {    // 공허에서 가오리를 이김
    state.isMantaDefeated = true;                               // 저절로는 다시 나타나지 않음
    spawnDrop(ITEM_ID.voidPearl, 6, state.position.x, state.position.y + 1, state.position.z); // 선물은 발밑에 (섬 밖으로 떨어지지 않게)
    spawnDrop(ITEM_ID.alloyIngot, 2, state.position.x, state.position.y + 1, state.position.z); // 흑강 주괴
    savePlayer();                                               // 저장
    showMessage('🎉 공허 가오리를 이겼어요! 가오리 부메랑과 공허 구슬, 흑강을 얻었어요'); // [NEW] 안내
    return;                                                     // 끝
  }
  if (!boss.isGuardian || boss.kind !== 'dragon') { showMessage(`🎉 ${BOSS_INFO[boss.kind].object} 이겼어요!`); return; } // 다른 곳에서 불러낸 보스면 여기까지
  state.isBossDefeated = true;                                  // 이김
  openHomePortal();                                             // 집으로 가는 문
  savePlayer();                                                 // 저장
  showMessage('🎉 공허 용을 이겼어요! 용의 별 지팡이를 얻었고, 섬 가운데 별의 문으로 집에 갈 수 있어요', 5); // [NEW] 안내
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

/** [NEW] 막대 이름 옆에 적을 지금 상태 (무엇을 해야 하는지 알 수 있게) */
function getBossState(boss) {
  if (boss.dyingTime >= 0) return '쓰러지는 중';                  // [NEW] 이김
  if (boss.kind === 'manta') return boss.phase === 'stun' ? '지쳤어요!' : countOrbs(boss) > 0 ? `보호 구슬 ${countOrbs(boss)}` : '돌진을 피해요'; // [NEW] 가오리
  if (boss.phase === 'rest' && boss.sitTime > 0) return boss.hasGust ? '지쳤어요!' : '땅에 앉았어요'; // [NEW] 용
  const left = boss.isGuardian ? getCrystals().length : 0;      // [NEW] 남은 수정
  return left > 0 ? `회복 수정 ${left}` : '하늘을 나는 중';       // [NEW] 하늘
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
  const label = `${boss.type.name} · ${getBossState(boss)}`; if (bossName.textContent !== label) bossName.textContent = label; // [NEW] 이름
  const ratio = Math.max(0, boss.health / boss.type.health);    // 남은 비율
  bossFill.style.width = `${ratio * 100}%`;                     // 막대 길이
  bossBar.setAttribute('aria-valuenow', String(Math.round(ratio * 100))); // 화면 읽기 프로그램용 값
}
