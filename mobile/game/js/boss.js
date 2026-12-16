/**
 * boss.js
 * 역할: 공허의 섬의 보스 둘을 불러내고, 매 프레임 움직이고, 쓰러지면 보상을 준다. 체력 막대도 맞춘다.
 *       '공허 용'은 가운데 섬을 지키고, '공허 가오리'는 바깥 작은 섬의 하늘에 산다. 공략이 서로 다르다.
 *       용: 회복 수정을 깨고 → 땅에 앉아 별빛 숨결을 뿜을 때 옆으로 돌아가 때린다. (boss-dragon.js, boss-crystals.js)
 *       가오리: 둘레를 도는 보호 구슬을 깨고 → 이어지는 돌진을 피하면 → 지쳐서 떨어졌을 때 때린다. (boss-manta.js)
 *       크리에이티브에서는 다른 세계에서도 불러낼 수 있다 (summonBoss).
 * 사용처: mobs.js(updateBoss), mob-damage.js(scaleBossDamage), warp.js(소환 단추), travel.js(나타나게 하기), main.js(막대 표시)
 * NOTE: 모습은 boss-looks.js, 이름·공략 안내는 boss-info.js, 같이 쓰는 움직임은 boss-flight.js에 있다.
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { scene } from './scene.js'; // 3D 무대(scene.js)에서 가져옵니다.
import { BLOCK_ID } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다.
import { BOSS_INFO, getBoss, getBossAdvice } from './boss-info.js'; // 보스 정보(boss-info.js)에서 가져옵니다.
import { ITEM_ID } from './items.js'; // 물건(items.js)에서 가져옵니다.
import { bossBar, bossFill, bossName, showMessage } from './ui.js'; // 화면 요소(ui.js)에서 가져옵니다.
import { clearHazards } from './boss-moves.js'; // 보스의 바닥 공격(boss-moves.js)에서 가져옵니다.
import { completeGoal } from './journal.js'; // 모험 일지(journal.js)에서 가져옵니다.
import { countOrbs, moveManta, removeOrbs, spawnOrbs } from './boss-manta.js'; // 공허 가오리(boss-manta.js)에서 가져옵니다.
import { findSurfaceY, setBlocks } from './world.js'; // 세계 데이터(world.js)에서 가져옵니다.
import { getCrystals, healBeams, updateHealing } from './boss-crystals.js'; // 회복 수정(boss-crystals.js)에서 가져옵니다.
import { getRules } from './difficulty.js'; // 난이도(difficulty.js)에서 가져옵니다.
import { getVoidColumn } from './dimensions.js'; // 기둥 자리(dimensions.js)에서 가져옵니다.
import { mobs } from './mobs.js'; // 몬스터·동물(mobs.js)에서 가져옵니다.
import { moveDragon } from './boss-dragon.js'; // 공허 용(boss-dragon.js)에서 가져옵니다.
import { playEffect } from './audio.js'; // 소리(audio.js)에서 가져옵니다.
import { removeMob, spawnMob } from './mob-spawning.js'; // 몹 만들기·없애기(mob-spawning.js)에서 가져옵니다.
import { savePlayer } from './storage.js'; // 저장(storage.js)에서 가져옵니다.
import { spawnColorParticles } from './particles.js'; // 파편(particles.js)에서 가져옵니다.
import { spawnDrop } from './drops.js'; // 떨어진 물건(drops.js)에서 가져옵니다.
import { spawnXpOrbs } from './survival.js'; // 경험치(survival.js)에서 가져옵니다.

let isDragonAway = false;                   // 크리에이티브에서 용을 돌려보냈는지 (공허를 떠날 때까지 저절로 나오지 않음)
let isWildMantaDone = false;                // 이번에 공허에 와서 가오리가 이미 나타났는지

/**
 * 보스를 불러낸다. 공허의 섬 가운데에서는 회복 수정이 있는 진짜 보스전이고, 다른 곳에서는 부른 사람 위를 돈다.
 * @param {string} kind - 'dragon' 공허 용 | 'manta' 공허 가오리
 * @returns {object} 보스
 */
export function summonBoss(kind) {
  const { x, y, z } = state.position;                           // 부른 자리
  const isGuardian = state.dimension === 'void' && Math.hypot(x, z) < CONFIG.VOID_OUTER_START; // 가운데 섬의 보스전인지
  const skyY = state.dimension === 'hell' ? Math.min(y + 12, CONFIG.HELL_ROOF_Y - 8) : y + 15; // 나는 높이 (지옥은 천장 아래)
  const home = isGuardian ? { x: 0, y: 33, z: 0, radius: 24 } : { x, y: skyY, z, radius: 18 }; // 빙빙 도는 하늘 (섬 가운데나 내 머리 위)
  const sign = kind === 'manta' ? -1 : 1;                       // 가오리는 반대쪽에서 나타나 용과 겹치지 않음
  const ahead = { x: x - Math.sin(state.yaw) * 10, z: z - Math.cos(state.yaw) * 10 }; // 바라보는 쪽 10칸 앞
  const rest = isGuardian ? { x: 0, z: kind === 'manta' ? 9 : 0 } : ahead; // 내려앉을 자리
  const restY = state.dimension === 'hell' ? y : Math.max(1, findSurfaceY(Math.floor(rest.x), Math.floor(rest.z))); // 그 자리의 땅 높이 (지옥은 천장이 있어 내 발 높이)
  const boss = spawnMob(kind, home.x - Math.sin(state.yaw) * 22 * sign, home.y, home.z - Math.cos(state.yaw) * 22 * sign); // 하늘에 나타남
  Object.assign(boss, {                                         // 행동 값
    phase: 'circle', phaseTime: 0, velocity: new THREE.Vector3(), spitTimer: 3, healTimer: 0, jawTime: 1.2, fold: 0, // 행동·속도·입·날개 접기
    angle: Math.atan2(boss.position.z - home.z, boss.position.x - home.x), // 나타난 자리부터 돌기 시작
    isGuardian, home, rest: new THREE.Vector3(rest.x, restY, rest.z), // 지키는 보스인지와 자리
    orbs: [], dashCount: 0, dashPlan: 0, sitTime: 0, hasGust: false, rainTimer: 3, calls: 0, dashDir: new THREE.Vector3(), hasHit: false, // 새 공격에 쓰는 값
  });
  playEffect('bossRoar');                                       // 울음
  if (kind === 'manta') spawnOrbs(boss);                        // 보호 구슬 세 개
  if (kind === 'dragon') isDragonAway = false;                  // 다시 부름
  if (kind === 'manta') isWildMantaDone = true;                 // 저절로 또 나타나지 않게
  return boss;                                                  // 돌려줌
}

/** 가운데 섬에 공허 용이 없고 아직 이기지 않았으면 나타나게 한다 */
export function spawnBossIfNeeded() {
  if (state.dimension !== 'void' || state.isBossDefeated || isDragonAway || getBoss('dragon')) return; // 필요 없음
  if (Math.hypot(state.position.x, state.position.z) < CONFIG.VOID_OUTER_START) summonBoss('dragon'); // 가운데 섬에 있을 때만
}

/** 보스를 만나면 한 번만 안내한다 (크리에이티브면 싸우는 방법, 서바이벌이면 공략) */
function noticeBoss() {
  const boss = mobs.find((mob) => mob.type.attack === 'boss' && !mob.isNoticed); // 아직 안내하지 않은 보스
  if (!boss) return;                                            // 없으면 끝
  boss.isNoticed = true;                                        // 보스마다 한 번만
  if (state.isCreative) showMessage(`${boss.type.name} · 크리에이티브에서는 다치지 않아요\nG를 누르면 서바이벌로 바뀌어 싸울 수 있어요`, CONFIG.BOSS_NOTICE_SECONDS); // 싸우는 방법
  else showMessage(`${boss.type.name}\n${getBossAdvice(boss)}`, CONFIG.BOSS_NOTICE_SECONDS); // 공략 안내
}

/** 매 프레임: 바깥 섬에 가면 공허 가오리가 나타나고, 너무 멀어진 보스는 사라진다 */
export function updateBossSpawns() {
  if (state.dimension !== 'void') {                             // 공허를 떠나면 다음에 다시 나타날 수 있음
    isWildMantaDone = false;                                    // 가오리가 다시 나타날 수 있게
    isDragonAway = false;                                       // 용도 다시 나타날 수 있게
  }
  mobs.filter((mob) => mob.type.attack === 'boss' && !mob.isGuardian && mob.dyingTime < 0).forEach((boss) => { // 떠돌이 보스마다
    if (Math.hypot(boss.home.x - state.position.x, boss.home.z - state.position.z) < CONFIG.BOSS_LEAVE_DISTANCE) return; // 아직 가까움
    removeOrbs(boss);                                           // 구슬·바닥 공격과 함께 사라짐
    clearHazards();                                             // 바닥 공격을 치움
    removeMob(boss);                                            // 보스를 없앰
    if (boss.kind === 'manta') isWildMantaDone = false;         // 다시 가면 또 만남
  });
  if (state.isPlaying) noticeBoss();                            // 크리에이티브면 싸우는 방법을 한 번 알려 줌
  if (!state.isPlaying || state.dimension !== 'void') return;   // 공허의 섬에서만
  const distance = Math.hypot(state.position.x, state.position.z); // 가운데에서 거리
  if (distance < CONFIG.VOID_OUTER_START) {                     // 가운데 섬: 용
    spawnBossIfNeeded();                                        // 용이 없으면 부름
    return;                                                     // 여기서 끝
  }
  if (isWildMantaDone || state.isMantaDefeated || distance < CONFIG.VOID_OUTER_START + CONFIG.MANTA_APPEAR_MARGIN) return; // 바깥 섬이 아니거나 이미 만남
  if (!getVoidColumn(Math.floor(state.position.x), Math.floor(state.position.z))) return; // 섬 위에 올라섰을 때
  summonBoss('manta');                                          // 나타남
  showMessage('🌊 바깥 섬의 주인, 공허 가오리가 나타났어요!');     // 안내
}

/** 보스를 돌려보낸다 (크리에이티브). 공허에 있는 동안은 저절로 다시 나오지 않음 */
export function dismissBoss(boss) {
  if (boss.kind === 'dragon') isDragonAway = true;              // 용 (가오리는 이미 나타났다고 기억됨)
  removeOrbs(boss);                                             // 구슬과 바닥 공격도
  clearHazards();                                               // 바닥 공격을 치움
  removeMob(boss);                                              // 사라짐
}

/** 때린 피해가 보스에게 얼마나 통하는지 (mobs.js의 hitMob이 부름) */
export function scaleBossDamage(boss, damage) {
  let ratio = 1;                                                // 통하는 정도
  if (boss.kind === 'dragon') ratio = boss.phase === 'rest' && boss.sitTime > 0 ? CONFIG.DRAGON_REST_DAMAGE : CONFIG.DRAGON_AIR_DAMAGE; // 앉았을 때가 기회
  else if (countOrbs(boss) > 0) {                               // 구슬이 지키는 중
    ratio = CONFIG.MANTA_GUARD_DAMAGE;                          // 거의 안 통함
    playEffect('shieldBlock', 0.7);                             // 텅
    if (!(boss.guardNoticeAt > performance.now() - CONFIG.GUARD_NOTICE_MS)) {     // 가끔만 알림
      boss.guardNoticeAt = performance.now();                   // 알린 때를 기억
      showMessage('보호 구슬이 막고 있어요. 둘레를 도는 구슬부터 깨요');             // 어떻게 깨는지 알려 줌
    }
  } else ratio = boss.phase === 'stun' ? CONFIG.MANTA_STUN_DAMAGE : CONFIG.MANTA_OPEN_DAMAGE; // 지쳤을 때가 기회
  return Math.max(1, Math.round(damage * ratio));               // 적어도 1
}

/** 보스를 움직인다 (mobs.js의 updateMob이 대신 부름) */
export function updateBoss(boss, dt) {
  if (boss.dyingTime >= 0) {                                    // 쓰러지는 중
    updateBossDeath(boss, dt);                                  // 쓰러지는 동작
    return;                                                     // 여기서 끝
  }
  boss.phaseTime += dt;                                         // 이 행동을 한 시간
  boss.attackCooldown = Math.max(0, boss.attackCooldown - dt);  // 다음 공격까지
  if (boss.kind === 'dragon') moveDragon(boss, dt);             // 용의 공략
  else moveManta(boss, dt);                                     // 가오리의 공략
  boss.group.rotation.y = boss.yaw;                             // 몸 방향
  updateHealing(boss, dt);                                      // 수정의 치료 (용만)
  boss.hurtTime = Math.max(0, boss.hurtTime - dt);              // 붉은 반짝임
  boss.materials.forEach((material) => material.emissive?.setRGB(boss.hurtTime > 0 ? 0.6 : 0, 0, boss.hurtTime > 0 ? 0.1 : 0)); // 맞으면 붉게
  BOSS_INFO[boss.kind].animate(boss, dt);                       // 날개·꼬리
}

/** 쓰러지는 장면: 빛을 뿜으며 떠오르다 사라진다 */
function updateBossDeath(boss, dt) {
  if (boss.dyingTime === 0) {                                   // 구슬과 바닥 공격을 치움
    removeOrbs(boss);                                           // 남은 구슬을 치움
    clearHazards();                                             // 바닥 공격을 치움
  }
  boss.dyingTime += dt;                                         // 시간
  const healBeam = healBeams.get(boss);                         // 이 보스의 빛줄기
  if (healBeam) healBeam.visible = false;                       // 끔
  boss.position.y += dt * 1.6;                                  // 떠오름
  boss.group.rotation.y += dt * 2.2;                            // 빙글
  const flash = Math.sin(boss.dyingTime * 18) * 0.5 + 0.5;      // 깜빡임
  boss.materials.forEach((material) => material.emissive?.setRGB(flash * 0.5, flash * 0.9, flash * 0.9)); // 청록빛
  if (Math.random() < dt * 14) spawnColorParticles(boss.position.x + (Math.random() - 0.5) * 5, boss.position.y + Math.random(), boss.position.z + (Math.random() - 0.5) * 4, 0x9affea, 4); // 빛 조각
  BOSS_INFO[boss.kind].animate(boss, dt);                                    // 날갯짓은 계속
  if (boss.dyingTime < CONFIG.BOSS_DEATH_SECONDS) return;                             // 아직
  const { x, y, z } = boss.position;                            // 사라진 자리
  removeMob(boss);                                              // 없앰
  playEffect('explosion', 0.8);                                 // 쿵
  spawnXpOrbs(Math.round(CONFIG.BOSS_XP * getRules().xp), x, y, z);                         // 경험치
  completeGoal(boss.kind);                                      // 모험 일지
  const rewardId = boss.kind === 'dragon' ? ITEM_ID.starStaff : ITEM_ID.waveBoomerang; // 보스마다 다른 무기
  if (!state.isCreative) spawnDrop({ id: rewardId, count: 1 }, state.position.x, state.position.y + 1.2, state.position.z); // 내 앞에
  if (boss.kind === 'manta' && state.dimension === 'void') {    // 공허에서 가오리를 이김
    state.isMantaDefeated = true;                               // 저절로는 다시 나타나지 않음
    spawnDrop({ id: ITEM_ID.voidPearl, count: 6 }, state.position.x, state.position.y + 1, state.position.z); // 선물은 발밑에 (섬 밖으로 떨어지지 않게)
    spawnDrop({ id: ITEM_ID.alloyIngot, count: 2 }, state.position.x, state.position.y + 1, state.position.z); // 흑강 주괴
    savePlayer();                                               // 저장
    showMessage('🎉 공허 가오리를 이겼어요! 가오리 부메랑과 공허 구슬, 흑강을 얻었어요'); // 안내
    return;                                                     // 끝
  }
  if (!boss.isGuardian || boss.kind !== 'dragon') {             // 다른 곳에서 불러낸 보스면 여기까지
    showMessage(`🎉 ${BOSS_INFO[boss.kind].object} 이겼어요!`);      // 이겼다고 알림
    return;                                                     // 여기서 끝
  }
  state.isBossDefeated = true;                                  // 이김
  openHomePortal();                                             // 집으로 가는 문
  savePlayer();                                                 // 저장
  showMessage('🎉 공허 용을 이겼어요! 용의 별 지팡이를 얻었고, 섬 가운데 별의 문으로 집에 갈 수 있어요', 5); // 안내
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
  spawnDrop({ id: ITEM_ID.glideWings, count: 1 }, 3.5, y + 1.2, 0.5);          // 활공 날개
}

/** 막대 이름 옆에 적을 지금 상태 (무엇을 해야 하는지 알 수 있게) */
function getBossState(boss) {
  if (boss.dyingTime >= 0) return '쓰러지는 중';                  // 이김
  if (boss.kind === 'manta') return boss.phase === 'stun' ? '지쳤어요!' : countOrbs(boss) > 0 ? `보호 구슬 ${countOrbs(boss)}` : '돌진을 피해요'; // 가오리
  if (boss.phase === 'rest' && boss.sitTime > 0) return boss.hasGust ? '지쳤어요!' : '땅에 앉았어요'; // 용
  const left = boss.isGuardian ? getCrystals().length : 0;      // 남은 수정
  return left > 0 ? `회복 수정 ${left}` : '하늘을 나는 중';       // 하늘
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
  const boss = mobs.filter((mob) => mob.type.attack === 'boss').sort((first, second) => first.position.distanceToSquared(state.position) - second.position.distanceToSquared(state.position))[0]; // 가장 가까운 보스
  bossBar.classList.toggle('is-hidden', !boss);                 // 있을 때만 보임
  if (!boss) return;                                            // 없으면 끝
  const label = `${boss.type.name} · ${getBossState(boss)}`;    // 이름
  if (bossName.textContent !== label) bossName.textContent = label; // 바뀌었을 때만 고쳐 씀 (PERF)
  const ratio = Math.max(0, boss.health / boss.type.health);    // 남은 비율
  bossFill.style.width = `${ratio * 100}%`;                     // 막대 길이
  bossBar.setAttribute('aria-valuenow', String(Math.round(ratio * 100))); // 화면 읽기 프로그램용 값
}
