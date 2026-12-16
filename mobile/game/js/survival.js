/**
 * survival.js
 * 역할: 마크 야생에 있던 생존 규칙을 모은다.
 *       숨(물속에서 줄고 0이면 다침), 갑옷(피해를 줄이고 닳음), 경험치 구슬·레벨, 죽으면 가진 물건을 그 자리에 떨어뜨리기, Q로 버리기.
 * 사용처: main.js(매 프레임 updateSurvival), health.js(갑옷·죽음), interaction.js(경험치·갑옷 입기), mob-damage.js(경험치), input.js(Q 키)
 * PERF: 경험치 구슬은 모양·재질을 하나만 만들어 같이 쓰고, 수를 CONFIG.XP_ORB_LIMIT로 제한한다.
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { scene } from './scene.js'; // 3D 무대(scene.js)에서 가져옵니다.
import { BLOCK_TYPES, isSolid, getBlockHeight } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다.
import { getBlock } from './world.js'; // 세계 데이터(world.js)에서 가져옵니다.
import { ITEM_TYPES, ITEM_ID, isArmor, getItemName, getEnchantLevel } from './items.js'; // 물건(items.js)에서 가져옵니다.
import { renderHotbar, getSelectedItemId } from './inventory.js'; // 인벤토리(inventory.js)에서 가져옵니다.
import { spawnDrop } from './drops.js'; // 떨어진 물건(drops.js)에서 가져옵니다.
import { hurtPlayer } from './health.js'; // 체력(health.js)에서 가져옵니다.
import { getLookDirection } from './view.js'; // 시점(view.js)에서 가져옵니다. (Q로 던질 방향)
import { scheduleSave } from './storage.js'; // 저장(storage.js)에서 가져옵니다.
import { playEffect } from './audio.js'; // 소리(audio.js)에서 가져옵니다.
import { spawnColorParticles } from './particles.js'; // 파편(particles.js)에서 가져옵니다.
import { hasEffect } from './effects.js'; // 물약 효과
import { findNearest } from './structures.js'; // 유적 지도가 가리키는 곳
import { chestContents } from './chests.js'; // 이미 연 상자
import { showMessage, armorChip, armorText, airChip, airBubbles, xpBar, xpFill, xpLevel, burnOverlay, compassChip, compassNeedle, compassText } from './ui.js'; // 화면 요소(ui.js)에서 가져옵니다.

// ===== 갑옷 =====

/** 입은 갑옷이 막아 주는 점수 합 (가죽 7 · 철 15 · 다이아몬드 20) */
export function getArmorPoints() {
  return state.armor.reduce((sum, piece) => sum + (piece ? ITEM_TYPES[piece.id].armor : 0), 0); // 칸마다 더함
}

/**
 * 몬스터·화살에게 맞을 때 갑옷만큼 피해를 줄이고, 입은 갑옷을 하나씩 닳게 한다.
 * @param {number} amount - 원래 피해
 * @returns {number} 줄어든 피해 (1 이상)
 */
export function applyArmor(amount) {
  const points = getArmorPoints();                              // 갑옷 점수
  const protection = state.armor.reduce((sum, piece) => sum + getEnchantLevel(piece, 'protection'), 0); // 보호 마법 단계의 합
  if (points === 0) return amount;                              // 안 입었으면 그대로
  state.armor.forEach((piece, slot) => {                        // 입은 갑옷마다
    if (!piece) return;                                         // 빈 칸은 건너뜀
    if (Math.random() < 1 / (getEnchantLevel(piece, 'unbreaking') + 1)) piece.durability -= 1; // 튼튼함이 있으면 덜 닳음
    if (piece.durability > 0) return;                           // 아직 남았으면 끝
    state.armor[slot] = null;                                   // 다 닳으면 부서져 사라짐
    playEffect('toolBreak');                                    // 쨍그랑
    showMessage(`${getItemName(piece.id)}이(가) 부서졌어요`);     // 알림
  });
  const reduction = Math.min(CONFIG.ARMOR_MAX_REDUCTION, points * CONFIG.ARMOR_REDUCTION + protection * CONFIG.ENCHANT_PROTECTION); // 줄이는 비율 (최대 80%)
  return Math.max(1, Math.round(amount * (1 - reduction)));     // 줄어든 피해 (적어도 1)
}

/**
 * 든 갑옷을 맞는 부위에 입는다. 이미 입은 것이 있으면 서로 바꾼다. (우클릭)
 * @returns {boolean} 입었으면 true
 */
export function equipSelectedArmor() {
  const itemId = getSelectedItemId();                           // 든 물건
  if (itemId === null || !isArmor(itemId)) return false;        // 갑옷이 아니면 끝
  const slot = ITEM_TYPES[itemId].armorSlot;                    // 입는 부위
  const held = state.slots[state.selectedSlot];                 // 손에 든 칸
  [state.armor[slot], state.slots[state.selectedSlot]] = [held, state.armor[slot]]; // 입고, 벗은 것은 손으로
  playEffect('armorEquip');                                     // 철컥
  showMessage(`${getItemName(itemId)}을(를) 입었어요 · 🛡️ ${getArmorPoints()}`); // 알림
  renderHotbar();                                               // 아래 칸 다시 그림
  scheduleSave();                                               // 저장 예약
  return true;                                                  // 입었음
}

// ===== 숨 (물속) =====

/**
 * 머리가 물에 잠기면 숨이 줄고, 다 떨어지면 1초마다 다친다. 물 밖에서는 금방 다시 찬다.
 * @param {number} dt - 흐른 시간(초)
 */
function updateAir(dt) {
  const before = Math.ceil(state.air);                          // 줄기 전 방울 수
  if (!state.isHeadInWater || hasEffect('breath')) {              // 물 밖이거나 물숨 물약
    state.air = Math.min(CONFIG.MAX_AIR, state.air + CONFIG.AIR_REFILL_SPEED * dt); // 숨이 다시 차고
    state.airTimer = 0;                                         // 숨 막힘 타이머를 처음으로
    return;                                                     // 끝
  }
  state.air = Math.max(0, state.air - dt / (CONFIG.AIR_LOSS_SECONDS * (1 + getEnchantLevel(state.armor[0], 'respiration')))); // 물속이면 숨이 줄고
  if (Math.ceil(state.air) < before) playEffect('bubble');      // 방울이 하나 줄 때마다 뽀글
  if (state.air > 0) return;                                    // 아직 남았으면 끝
  state.airTimer += dt;                                         // 숨이 막힌 시간
  if (state.airTimer < 1) return;                               // 1초마다
  state.airTimer = 0;                                           // 다시 세고
  hurtPlayer(CONFIG.DROWN_DAMAGE, null, '물에 빠져 숨이 막혔어요'); // 다칩니다.
}

let heatTimer = 0;                                               // 다음 용암·뜨거운 돌 피해까지 남은 시간(초)
let burnTick = 0;                                                // 다음 불 피해까지 남은 시간(초)

/** 불 보호 마법을 반영한 피해량 */
function getHeatDamage(amount) {
  const level = state.armor.reduce((sum, piece) => sum + getEnchantLevel(piece, 'fireProtection'), 0); // 불 보호 단계 합
  return Math.max(1, Math.round(amount * (1 - Math.min(0.8, level * 0.08)))); // 단계마다 8%씩 줄어듦
}

/** 용암·뜨거운 돌·몸에 붙은 불 */
function updateHeat(dt) {
  heatTimer = Math.max(0, heatTimer - dt);                       // 시간이 감
  if (hasEffect('fire')) {                                      // 불막이 물약이면 안 다침
    state.burnTime = 0;                                         // 불을 끔
    return;                                                     // 여기서 끝
  }
  if (state.isInLava) {                                          // 용암 속
    state.burnTime = CONFIG.BURN_SECONDS;                        // 불이 붙고
    if (heatTimer <= 0) {                                       // 0.5초마다 크게 다침
      heatTimer = CONFIG.HEAT_DAMAGE_SECONDS;                                          // 0.5초 뒤에 다시
      hurtPlayer(getHeatDamage(CONFIG.LAVA_DAMAGE), null, '용암에 빠졌어요'); // 용암에 데임
      playEffect('fizz');                                       // 치익 타는 소리
    }
    return;                                                      // 끝
  }
  const { x, y, z } = state.position;                            // 내 자리
  const floor = BLOCK_TYPES[getBlock(Math.floor(x), Math.floor(y - 0.1), Math.floor(z))]; // 밟은 블록
  const isCareful = state.pressedKeys.has('ShiftLeft') && !state.pressedKeys.has('KeyW'); // 가만히 Shift를 누르면 안 데임
  if (floor.hurts && state.isOnGround && !isCareful && heatTimer <= 0) { // 뜨거운 돌
    heatTimer = CONFIG.HEAT_DAMAGE_SECONDS;                                            // 0.5초 뒤에 다시
    hurtPlayer(getHeatDamage(CONFIG.HOT_STONE_DAMAGE), null, '뜨거운 돌에 데었어요'); // 돌에 데임
  }
  if (state.burnTime <= 0) return;                               // 불이 안 붙었으면 끝
  state.burnTime = state.isInWater || (state.rainLevel > CONFIG.RAIN_VISIBLE_LEVEL && state.dimension === 'over') ? 0 : state.burnTime - dt; // 물이나 비에 꺼짐
  burnTick -= dt;                                                // 시간이 감
  if (burnTick > 0) return;                                      // 아직
  burnTick = 1;                                                  // 1초마다
  hurtPlayer(getHeatDamage(CONFIG.BURN_DAMAGE), null, '불에 탔어요'); // 조금씩 다침
  spawnColorParticles(x - 0.5, y + 0.6, z - 0.5, 0xff8a1e, 5);   // 불티
}

// ===== 경험치 =====

/** 그 레벨에서 다음 레벨까지 필요한 경험치 (레벨이 오를수록 많이) */
function getXpForNextLevel(level) {
  return level < 16 ? 2 * level + 7 : 5 * level - 38;           // 처음엔 7, 그 뒤 조금씩 늘어남
}

/** 모은 경험치로 레벨과 다음 레벨까지의 비율을 계산한다. */
export function getLevelInfo(totalXp = state.xp) {
  let level = 0;                                                // 0레벨부터
  let rest = totalXp;                                           // 남은 경험치
  while (rest >= getXpForNextLevel(level)) {                    // 레벨마다 필요한 만큼 빼며 올림
    rest -= getXpForNextLevel(level);                           // 쓴 만큼 빼고
    level += 1;                                                 // 한 레벨 올림
  }
  return { level, progress: rest / getXpForNextLevel(level) };  // 레벨과 막대 비율(0~1)
}

/** 경험치를 더하고, 레벨이 오르면 소리와 알림 */
export function addXp(amount) {
  const beforeLevel = getLevelInfo().level;                     // 더하기 전 레벨
  state.xp += amount;                                           // 더하고
  if (getLevelInfo().level > beforeLevel) {                     // 레벨이 오르면
    playEffect('levelUp');                                      // 레벨 업 소리
    showMessage(`레벨 업! ${getLevelInfo().level}레벨`);             // 새 레벨을 알림
  }
  scheduleSave();                                               // 저장 예약
}

/**
 * 레벨을 cost만큼 쓴다. (마법부여) 지금 레벨 안에서 모은 정도(막대)는 그대로 남는다.
 */
export function spendLevels(cost) {
  const { level, progress } = getLevelInfo();              // 지금 레벨
  const next = Math.max(0, level - cost);                  // 쓰고 남은 레벨
  let total = 0;                                           // 그 레벨까지 필요한 경험치
  for (let i = 0; i < next; i++) total += getXpForNextLevel(i); // 0레벨부터 더함
  state.xp = total + Math.floor(progress * getXpForNextLevel(next)); // 막대 정도까지 더해 저장
  scheduleSave();                                          // 저장을 예약
}

const orbs = [];                                                // 세계에 떠 있는 경험치 구슬 목록
const orbGeometry = new THREE.IcosahedronGeometry(0.11, 0);     // 작은 각진 구슬 모양 (모두 같이 씀)
const orbMaterial = new THREE.MeshBasicMaterial({ color: 0xc8ff5a }); // 밝은 연두색 (빛을 받지 않아 어두운 곳에서도 보임)

/**
 * 경험치 구슬을 뿌린다. 값이 크면 여러 개로 나눈다.
 * @param {number} amount - 경험치 합
 */
export function spawnXpOrbs(amount, x, y, z) {
  let left = amount;                                            // 남은 경험치
  while (left > 0) {                                            // 다 뿌릴 때까지
    const value = Math.min(left, left > 10 ? 5 : left > 3 ? 3 : 1); // 구슬 하나 값 (많으면 큰 구슬)
    left -= value;                                              // 그만큼 빼고
    if (orbs.length >= CONFIG.XP_ORB_LIMIT) {                   // 구슬이 너무 많으면 바로 넣어 줌 (PERF)
      addXp(value);                                             // 구슬 없이 바로 받음
      continue;                                                 // 다음으로 넘어감
    }
    const mesh = new THREE.Mesh(orbGeometry, orbMaterial);      // 구슬 하나
    mesh.scale.setScalar(0.8 + value * 0.12);                   // 값이 크면 조금 크게
    mesh.position.set(x, y, z);                                 // 나온 곳
    scene.add(mesh);                                            // 무대에 넣음
    const angle = Math.random() * Math.PI * 2;                  // 아무 방향으로 튐
    orbs.push({ mesh, value, age: 0, velocity: new THREE.Vector3(Math.cos(angle) * 1.4, 3 + Math.random() * 2, Math.sin(angle) * 1.4) }); // 목록에 넣음
  }
}

/** 목록의 index번 구슬을 지운다. (모양·재질은 같이 쓰므로 무대에서만 뺌) */
function removeOrb(index) {
  scene.remove(orbs[index].mesh);                               // 무대에서 빼고
  orbs.splice(index, 1);                                        // 목록에서 지움
}

/** 떠다니는 경험치 구슬을 모두 없앤다 (다른 세계로 갈 때) */
export function clearOrbs() {
  while (orbs.length > 0) removeOrb(orbs.length - 1);            // 뒤에서부터 지움
}
/**
 * 구슬을 움직이고, 가까우면 끌려와서 경험치가 된다. (매 프레임)
 * @param {number} dt - 흐른 시간(초)
 */
function updateOrbs(dt) {
  for (let i = orbs.length - 1; i >= 0; i--) {                  // 뒤에서부터 (지우면서 돌아도 안전)
    const orb = orbs[i];                                        // 구슬 하나
    const position = orb.mesh.position;                         // 지금 위치
    orb.age += dt;                                              // 나이
    if (orb.age > CONFIG.DROP_LIFETIME) {                       // 오래되면 사라짐
      removeOrb(i);                                             // 구슬을 없앰
      continue;                                                 // 다음으로 넘어감
    }
    const dx = state.position.x - position.x;                   // 플레이어까지 x 거리
    const dy = state.position.y + 0.8 - position.y;             // 플레이어 허리까지 높이 차이
    const dz = state.position.z - position.z;                   // 플레이어까지 z 거리
    const distance = Math.hypot(dx, dy, dz);                    // 거리
    if (orb.age > 0.4 && distance < CONFIG.XP_ORB_MAGNET && !state.isGameOver) { // 조금 지난 뒤 가까우면
      const pull = (1 - distance / CONFIG.XP_ORB_MAGNET) * 14 + 2; // 가까울수록 세게 끌림
      orb.velocity.set(dx / distance * pull, dy / distance * pull, dz / distance * pull); // 플레이어 쪽으로
      if (distance < CONFIG.XP_PICKUP_DISTANCE) {                                     // 닿으면 경험치
        addXp(orb.value);                                       // 경험치를 받고
        playEffect('xp');                                       // '띵' 소리
        removeOrb(i);                                           // 구슬을 없앰
        continue;                                               // 다음으로 넘어감
      }
    } else {                                                    // 멀면 혼자 떨어짐
      orb.velocity.y -= CONFIG.GRAVITY * 0.6 * dt;              // 가볍게 떨어지고
      orb.velocity.x *= Math.max(0, 1 - dt * 2);                // 옆으로 튀는 힘은 줄어듦
      orb.velocity.z *= Math.max(0, 1 - dt * 2);                // (앞뒤도)
    }
    position.addScaledVector(orb.velocity, dt);                 // 움직이고
    const blockId = getBlock(Math.floor(position.x), Math.floor(position.y - 0.1), Math.floor(position.z)); // 아래 칸
    const floorY = Math.floor(position.y - 0.1) + getBlockHeight(blockId); // 그 칸 윗면
    if (isSolid(blockId) && position.y - 0.1 < floorY) {        // 바닥에서 살짝 튐
      position.y = floorY + 0.1;                                // 바닥 위로 올리고
      orb.velocity.y = Math.abs(orb.velocity.y) * 0.3;          // 약하게 튀어 오름
    }
    orb.mesh.rotation.y += dt * 3;                              // 빙글빙글
    orb.mesh.material.color.setHSL(0.22 + Math.sin(orb.age * 6) * 0.04, 1, 0.6); // 색이 살짝 반짝임 (모두 같은 재질이라 같이 반짝임)
    if (position.y < CONFIG.FALL_LIMIT_Y) removeOrb(i);         // 세계 밖이면 지움
  }
}

// ===== 버리기·죽음 =====

/** 든 물건 하나를 바라보는 쪽으로 던진다. (Q 키) */
export function dropSelectedItem() {
  const item = state.slots[state.selectedSlot];                 // 든 칸
  if (!item || state.isGameOver) return;                        // 빈 손이면 끝
  const direction = getLookDirection();                         // 바라보는 방향
  const velocity = direction.multiplyScalar(CONFIG.THROW_SPEED).add(new THREE.Vector3(0, 1.5, 0)); // 앞으로 살짝 위로
  spawnDrop({ ...item, count: 1 }, state.position.x, state.position.y + 1.4, state.position.z, { velocity, pickupDelay: CONFIG.DROP_PICKUP_DELAY }); // 눈높이 조금 아래에서 던짐
  item.count -= 1;                                              // 하나 줄이고
  if (item.count <= 0) state.slots[state.selectedSlot] = null;  // 다 버리면 빈 칸
  playEffect('swing');                                          // 슉
  renderHotbar();                                               // 아래 칸 다시 그림
  scheduleSave();                                               // 저장 예약
}

/** 죽으면 가방·갑옷의 물건을 모두 그 자리에 흩뿌리고, 경험치도 일부만 구슬로 떨어뜨린다. */
export function dropEverythingOnDeath() {
  const { x, y, z } = state.position;                           // 쓰러진 곳
  if (y < CONFIG.FALL_LIMIT_Y + 2) return;                      // 세계 밖으로 떨어졌으면 아무것도 남지 않음 (그래도 아래에서 가방은 비움)
  [...state.slots, ...state.armor].forEach((item) => {          // 가방과 갑옷의 모든 물건
    if (item) spawnDrop(item, x, y + 0.8, z, { pickupDelay: CONFIG.DROP_PICKUP_DELAY }); // 그 자리에 흩뿌림
  });
  spawnXpOrbs(Math.min(CONFIG.DEATH_XP_LIMIT, getLevelInfo().level * CONFIG.DEATH_XP_PER_LEVEL), x, y + 0.8, z); // 경험치는 레벨 × 7만큼만 남김 (최대 100)
}

/** 다시 시작할 때: 가방·갑옷·경험치를 비운다. (떨어뜨린 물건은 쓰러진 자리에 있음) */
export function clearInventoryAfterDeath() {
  state.slots = state.slots.map(() => null);                    // 가방을 비우고
  state.armor = [null, null, null, null];                       // 갑옷도 벗고
  state.xp = 0;                                                 // 경험치도 처음으로
  state.air = CONFIG.MAX_AIR;                                   // 숨도 가득
  renderHotbar();                                               // 아래 칸 다시 그림
  scheduleSave();                                               // 저장 예약
}

// ===== 화면 표시 =====

let lastHud = '';                                               // 마지막으로 그린 표시 (바뀔 때만 다시 그리려고, PERF)

/** 갑옷 점수·숨 방울·경험치 막대를 지금 값에 맞춘다. */
function updateSurvivalHud() {
  const points = getArmorPoints();                              // 갑옷 점수
  const bubbles = Math.ceil(state.air);                         // 남은 숨 방울
  const { level, progress } = getLevelInfo();                   // 레벨과 막대 비율
  const key = `${points}|${bubbles}|${state.isHeadInWater}|${level}|${progress.toFixed(3)}|${state.burnTime > 0}`; // 바뀌었는지 비교할 값
  if (key === lastHud) return;                                  // 바뀐 게 없으면 끝 (PERF: 화면 요소를 매 프레임 건드리지 않음)
  lastHud = key;                                                // 기억
  armorChip.classList.toggle('is-hidden', points === 0);        // 갑옷을 입었을 때만 보임
  armorText.textContent = String(points);                       // 점수
  armorChip.setAttribute('aria-valuenow', String(points));      // 화면 읽기 프로그램에도
  const showAir = state.isHeadInWater || bubbles < CONFIG.MAX_AIR; // 물속이거나 숨이 덜 찼을 때만
  airChip.classList.toggle('is-hidden', !showAir);              // 숨 표시
  airBubbles.textContent = '●'.repeat(bubbles) + '○'.repeat(CONFIG.MAX_AIR - bubbles); // 남은 방울 ● / 빈 방울 ○
  airChip.setAttribute('aria-valuenow', String(bubbles));       // 화면 읽기 프로그램용 값
  burnOverlay.classList.toggle('is-active', state.burnTime > 0); // 몸에 불이 붙으면 화면 아래에 불길
  xpFill.style.width = `${progress * 100}%`;                    // 경험치 막대
  xpLevel.textContent = level > 0 ? String(level) : '';         // 레벨 숫자 (0이면 숨김)
  xpBar.setAttribute('aria-valuenow', String(Math.round(progress * 100))); // 화면 읽기 프로그램에도
}

let compassSpin = 0;                                            // 길을 잃은 바늘이 도는 각도
let mapTarget = null;                                          // 지도가 가리키는 유적
let mapTimer = 0;                                              // 다시 찾을 때까지

/** 지도가 가리킬 유적: 상자를 하나도 안 연 가장 가까운 곳 */
function findMapTarget(dt) {
  mapTimer -= dt;                                               // 시간이 감
  if (mapTimer > 0) return mapTarget;                           // 조금 전에 찾은 곳
  mapTimer = 2;                                                 // 2초마다
  mapTarget = findNearest('dungeon', state.position.x, state.position.z, (room) => !(room.chests || []).some((key) => chestContents.has(key))); // 안 가 본 유적
  return mapTarget;                                             // 찾은 곳
}

/** 나침반·유적 지도를 들고 있으면 방향과 거리를 보여 준다 (매 프레임) */
function updateCompass(dt) {
  const heldId = getSelectedItemId();                           // 든 물건
  const isMap = heldId === ITEM_ID.treasureMap;                 // 유적 지도인가
  const isHolding = isMap || heldId === ITEM_ID.compass;        // 둘 중 하나를 들었나
  compassChip.classList.toggle('is-hidden', !isHolding);        // 들었을 때만
  if (!isHolding) return;                                       // 끝
  const room = isMap && state.dimension === 'over' ? findMapTarget(dt) : null; // 유적
  const goal = isMap ? room : state.spawnPoint || { x: 0, z: 0 }; // 가리킬 곳
  const isLost = state.dimension !== 'over' || !goal;           // 다른 세계거나 없음
  const dx = isLost ? 0 : goal.x + 0.5 - state.position.x;      // 그쪽까지
  const dz = isLost ? 0 : goal.z + 0.5 - state.position.z;      // 앞뒤 차이
  const forward = -dx * Math.sin(state.yaw) - dz * Math.cos(state.yaw); // 앞쪽으로 얼마
  const right = dx * Math.cos(state.yaw) - dz * Math.sin(state.yaw); // 오른쪽으로 얼마
  compassSpin += dt * 5;                                        // 길을 잃으면 빙글빙글
  const angle = isLost ? compassSpin : Math.atan2(right, forward); // 바늘 각도
  compassNeedle.style.transform = `rotate(${angle}rad)`;        // 돌리기
  const distance = Math.round(Math.hypot(dx, dz));              // 몇 칸
  const depth = room ? Math.round(state.position.y - room.y - 1) : 0; // 얼마나 아래인지
  const mapText = distance > 6 || Math.abs(depth) < 2 ? `지하 유적 ${distance}칸` : depth > 0 ? `바로 아래로 ${depth}칸 파요` : `바로 위로 ${-depth}칸`; // 다 왔으면 깊이
  const text = isLost ? '길을 잃은 바늘' : isMap ? mapText : `시작 자리 ${distance}칸`; // 글자
  if (compassText.textContent !== text) compassText.textContent = text; // 바뀌었을 때만
}

/**
 * 생존 규칙을 한 프레임 진행한다. (매 프레임, main.js)
 * @param {number} dt - 흐른 시간(초)
 */
export function updateSurvival(dt) {
  updateCompass(dt);                                            // 나침반
  if (state.isPlaying && !state.isGameOver && !state.isCreative) { // 숨·불 (크리에이티브는 걱정 없음)
    updateAir(dt);                                              // 물속 숨
    updateHeat(dt);                                             // 용암·불
  }
  if (state.isCreative) {                                       // 크리에이티브면 늘 가득
    state.air = CONFIG.MAX_AIR;                                 // 숨을 가득 채움
    state.burnTime = 0;                                         // 불을 끔
  }
  if (state.isPlaying) updateOrbs(dt);                          // 구슬이 움직임
  updateSurvivalHud();                                          // 표시는 늘 맞춤
}
