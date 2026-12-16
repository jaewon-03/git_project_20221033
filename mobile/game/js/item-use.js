/**
 * item-use.js
 * 역할: 손에 든 물건과 조준한 블록을 쓴다. (문·상자·침대·양동이·점화석·활·음식 등)
 * 사용처: interaction.js가 우클릭할 때와 매 프레임 부른다.
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { clock } from './scene.js'; // 3D 무대(scene.js)에서 가져옵니다.
import { BLOCK_ID, BLOCK_TYPES, isSolid } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다.
import { ITEM_ID, ITEM_TYPES, isItem } from './items.js'; // 물건(items.js)에서 가져옵니다.
import { addItem, getSelectedItemId, removeItem, swapSelectedItem, useSelectedItem, wearSelectedTool } from './inventory.js'; // 인벤토리(inventory.js)에서 가져옵니다.
import { castStaff, throwBoomerang } from './weapons.js'; // 특별한 무기(weapons.js)에서 가져옵니다.
import { changeHunger, healPlayer } from './health.js'; // 체력(health.js)에서 가져옵니다.
import { clearWeather } from './weather.js'; // 날씨(weather.js)에서 가져옵니다.
import { drinkPotion } from './effects.js'; // 물약 효과(effects.js)에서 가져옵니다.
import { explode, igniteBlast } from './explosions.js'; // 폭발(explosions.js)에서 가져옵니다.
import { feedAnimal } from './animals.js'; // 기르는 동물(animals.js)에서 가져옵니다.
import { fillStarFrame, lightPortal } from './travel.js'; // 세계 이름(travel.js)에서 가져옵니다.
import { findTargetLiquid } from './targeting.js'; // 조준(targeting.js)에서 가져옵니다.
import { getAltar } from './dimensions.js'; // 기둥 자리(dimensions.js)에서 가져옵니다.
import { getBlock, pourFluid, setBlock, toBlockKey } from './world.js'; // 세계 데이터(world.js)에서 가져옵니다.
import { getEyePosition, getLookDirection } from './view.js'; // 시점(view.js)에서 가져옵니다.
import { getHeldEnchant } from './breaking.js'; // 부수기(breaking.js)에서 가져옵니다.
import { getPlaceCell, isInsidePlayer } from './placing.js'; // 놓기(placing.js)에서 가져옵니다.
import { isNight } from './sky.js'; // 낮과 밤(sky.js)에서 가져옵니다.
import { mobs } from './mobs.js'; // 몬스터·동물(mobs.js)에서 가져옵니다.
import { openInventory } from './crafting.js'; // 가방·만들기(crafting.js)에서 가져옵니다.
import { playEffect } from './audio.js'; // 소리(audio.js)에서 가져옵니다.
import { shootArrow } from './arrows.js'; // 화살(arrows.js)에서 가져옵니다.
import { showMessage, sleepFade } from './ui.js'; // 화면 요소(ui.js)에서 가져옵니다.
import { spawnColorParticles } from './particles.js'; // 파편(particles.js)에서 가져옵니다.
import { spawnDrop } from './drops.js'; // 떨어진 물건(drops.js)에서 가져옵니다.
import { spawnMob } from './mob-spawning.js'; // 몹 만들기·없애기(mob-spawning.js)에서 가져옵니다.
import { startTrade } from './villagers.js'; // 마을 주민(villagers.js)에서 가져옵니다.
import { swingHand } from './hand.js'; // 손(hand.js)에서 가져옵니다.
import { teleportRandomly, throwItem } from './projectiles.js'; // 별똥(projectiles.js)에서 가져옵니다.
import { toggleBoss } from './warp.js'; // 이동·보스 탭(warp.js)에서 가져옵니다.
import { useFishingRod } from './fishing.js'; // 낚시(fishing.js)에서 가져옵니다.

/** 문을 열거나 닫는다. 위·아래 두 칸을 함께 바꾼다. */
function toggleDoor(x, y, z) {
  const bottomY = BLOCK_TYPES[getBlock(x, y - 1, z)].door ? y - 1 : y; // 아래쪽 반 높이
  const nextId = BLOCK_ID[BLOCK_TYPES[getBlock(x, bottomY, z)].door]; // 바뀔 문 (열림 ↔ 닫힘)
  const isClosing = isSolid(nextId);                            // 닫는 중인지
  if (isClosing && (isInsidePlayer(x, bottomY, z) || isInsidePlayer(x, bottomY + 1, z))) { // 끼이지 않게
    showMessage('문 자리에서 비켜야 닫을 수 있어요');                         // 비켜 달라고 알림
    return;                                                     // 여기서 끝
  }
  setBlock(x, bottomY, z, nextId);                              // 아래 칸
  if (BLOCK_TYPES[getBlock(x, bottomY + 1, z)].door) setBlock(x, bottomY + 1, z, nextId); // 위 칸
  playEffect(isClosing ? 'doorClose' : 'doorOpen');             // 끼익·탁
  swingHand();                                                  // 손을 뻗음
}

/** 울타리 문을 열거나 닫는다. */
function toggleGate(x, y, z) {
  const nextId = BLOCK_ID[BLOCK_TYPES[getBlock(x, y, z)].gate];  // 바뀔 블록
  const isClosing = isSolid(nextId);                              // 닫히는 쪽인지
  if (isClosing && isInsidePlayer(x, y, z)) {                   // 몸이 끼지 않게
    showMessage('문 자리에서 비켜야 닫을 수 있어요');                         // 비켜 달라고 알림
    return;                                                     // 여기서 끝
  }
  setBlock(x, y, z, nextId);                                      // 바꾸기
  playEffect(isClosing ? 'doorClose' : 'doorOpen');               // 문소리
  swingHand();                                                    // 손 휘두름
}

/**
 * 조준한 블록이 우클릭으로 쓰는 블록(작업대·상자·문·폭약 등)이면 쓴다.
 * @returns {boolean} 썼으면 true
 */
export function useTargetBlock(target, targetId) {
  const type = BLOCK_TYPES[targetId];                             // 블록 정보
  const { x, y, z } = target;                                     // 칸
  if (type.station) openInventory();                              // 작업대·화로
  else if (type.enchants) openInventory(null, true);              // 마법부여대
  else if (targetId === BLOCK_ID.bed) sleepInBed(x, y, z);        // 침대
  else if (type.container) openInventory(toBlockKey(x, y, z));    // 상자
  else if (type.door) toggleDoor(x, y, z);                        // 문
  else if (type.gate) toggleGate(x, y, z);                        // 울타리 문
  else if (type.explosive) {                                    // 폭약
    igniteBlast(x, y, z);                                       // 불을 붙임
    swingHand();                                                // 손을 휘두름
    showMessage('폭약에 불이 붙었어요. 멀리 피해요!');                        // 피하라고 알림
  } else return false;                                          // 쓰는 블록이 아님
  state.isPlaceHeld = false;                                      // 꾹 누르고 있어도 손에 든 블록이 이어서 놓이지 않게
  return true;                                                    // 썼다고 알려 줌
}

/** 양동이 쓰기: 빈 것은 뜨고, 든 것은 붓는다 */
function useBucket(itemId) {
  const pours = ITEM_TYPES[itemId].pours;                       // 든 것 ('water' | 'lava' | 없음)
  swingHand();                                                  // 손을 흔들고
  if (!pours) {                                                 // 빈 양동이
    const liquid = findTargetLiquid();                          // 조준한 액체
    if (!liquid) {                                              // 없음
      showMessage('물이나 용암을 보고 우클릭해요');                          // 쓰는 법을 알려 줌
      return;                                                   // 여기서 끝
    }
    const isLavaCell = liquid.blockId === BLOCK_ID.lava;        // 용암인지
    setBlock(liquid.x, liquid.y, liquid.z, BLOCK_ID.air);       // 떠내고
    const fullId = isLavaCell ? ITEM_ID.lavaBucket : ITEM_ID.waterBucket; // 채운 양동이
    if (swapSelectedItem(fullId) > 0) spawnDrop({ id: fullId, count: 1 }, state.position.x, state.position.y + 1, state.position.z); // 가방이 꽉 차면 떨어뜨림
    playEffect(isLavaCell ? 'fizz' : 'splash', 0.6);            // 소리
    return;                                                     // 끝
  }
  const cell = state.target && getPlaceCell(state.target);      // 부을 칸
  if (!cell) return;                                            // 자리가 없음
  if (pours === 'water' && state.dimension === 'hell') {        // 지옥에서는 물이 말라 버림
    spawnColorParticles(cell.x, cell.y + 0.4, cell.z, 0xe8eef2, 14); // 김
    playEffect('fizz');                                         // 치익
    swapSelectedItem(ITEM_ID.bucket);                           // 빈 양동이로
    showMessage('지옥이 너무 뜨거워 물이 바로 말라 버렸어요'); // 안내
    return;                                                     // 끝
  }
  const result = pourFluid(cell.x, cell.y, cell.z, BLOCK_ID[pours]); // 부음
  if (!result) return;                                          // 못 부음
  playEffect(result === 'hardened' ? 'fizz' : 'splash', 0.7);   // 소리
  if (result === 'hardened') showMessage('용암이 식어 흑요석이 되었어요'); // 안내
  swapSelectedItem(ITEM_ID.bucket);                             // 빈 양동이로
}

/** 점화석: 폭약·지옥문에 불을 붙인다 */
function useLighter(target, targetId) {
  if (!target) return;                                          // 조준한 블록이 없음
  swingHand();                                                  // 탁
  playEffect('lighter');                                        // 불꽃 소리
  const cell = { x: target.x + target.normal.x, y: target.y + target.normal.y, z: target.z + target.normal.z }; // 불을 붙일 칸
  spawnColorParticles(cell.x, cell.y + 0.2, cell.z, 0xffa52a, 6); // 불티
  if (BLOCK_TYPES[targetId].explosive) igniteBlast(target.x, target.y, target.z); // 폭약
  else {                                                        // 지옥문
    const { x, y, z } = target;                                 // 누른 블록
    const around = [cell, { x, y: y + 1, z }, { x, y: y - 1, z }, { x: x + 1, y, z }, { x: x - 1, y, z }, { x, y, z: z + 1 }, { x, y, z: z - 1 }]; // 틀의 앞면을 눌러도 되게 둘레 칸도 봄
    const isLit = around.some((spot) => lightPortal(spot.x, spot.y, spot.z)); // 하나라도 문이 열리면 됨
    if (!isLit && targetId === BLOCK_ID.obsidian) showMessage('흑요석으로 안쪽이 가로 2칸·세로 3칸 이상인 틀을 만들어야 문이 열려요'); // 방법 안내
  }
  wearSelectedTool(1);                                          // 닳음
}

/** 별의 눈: 틀에 끼우거나, 던져서 제단 방향을 본다 */
function useStarEye(target, targetId) {
  if (target && targetId === BLOCK_ID.starFrame && state.dimension === 'over') { // 틀에 끼움
    fillStarFrame(target.x, target.y, target.z);                // 별의 눈을 끼움
    useSelectedItem();                                          // 물건 하나를 씀
    swingHand();                                                // 손을 휘두름
    return;                                                     // 여기서 끝
  }
  if (state.dimension !== 'over') {                             // 다른 세계
    showMessage('별의 눈은 지상 세계에서만 길을 알려 줘요');                     // 지상에서만 된다고 알림
    return;                                                     // 여기서 끝
  }
  const altar = getAltar();                                     // 제단 자리
  const distance = Math.round(Math.hypot(altar.x - state.position.x, altar.z - state.position.z)); // 거리
  throwItem('eye', getEyePosition(), getLookDirection());       // 던짐
  useSelectedItem();                                            // 하나 씀 (대부분 다시 떨어짐)
  swingHand();                                                  // 손
  showMessage(distance < 12 ? '별의 제단이 바로 근처예요!' : `별의 눈이 날아간 쪽으로 약 ${distance}칸 · 별의 제단`); // 안내
}

/** 바라보는 주민·동물에게 우클릭했을 때. 무언가 했으면 true */
export function useOnMob(mob, itemId) {
  if (mob.kind === 'villager') {                                  // 주민
    if (startTrade(mob, clock.elapsedTime)) openInventory(null, false, true); // 거래 창
    return true;                                                  // 끝
  }
  if (!feedAnimal(mob, itemId)) return false;                     // 먹이가 아님
  useSelectedItem();                                              // 하나 씀
  swingHand();                                                    // 내밀기
  return true;                                                    // 먹였음
}

/**
 * 특별한 물건을 쓴다. 여기서 처리했으면 true
 * @param {{itemId:number, kind:string}} item - 물건 번호와 종류 (ITEM_TYPES의 kind)
 */
export function useSpecialItem({ itemId, kind }, target, targetId) {
  if (kind === 'lighter') useLighter(target, targetId);         // 점화석
  else if (kind === 'bucket') useBucket(itemId);                // 양동이
  else if (kind === 'eye') useStarEye(target, targetId);        // 별의 눈
  else if (kind === 'pearl') {                                  // 공허 구슬
    throwItem('pearl', getEyePosition(), getLookDirection());   // 보는 쪽으로 던짐
    useSelectedItem();                                          // 물건 하나를 씀
    swingHand();                                                // 손을 휘두름
  } else if (kind === 'rod') useFishingRod();                   // 낚싯대: 던지기·당기기
  else if (kind === 'staff') castStaff();                         // 별 지팡이
  else if (kind === 'boomerang') throwBoomerang();                // 부메랑
  else if (kind === 'egg') {                                    // 소환 알
    if (!target) return true;                                   // 조준한 블록이 없음
    if (['dragon', 'manta'].includes(ITEM_TYPES[itemId].spawns)) { // 보스는 하늘에서 나타남
      if (toggleBoss(ITEM_TYPES[itemId].spawns)) useSelectedItem(); // 보스가 나타났으면 알을 씀
      swingHand();                                              // 손을 휘두름
      return true;                                              // 그렇다고 알려 줌
    }
    spawnMob(ITEM_TYPES[itemId].spawns, target.x + target.normal.x + 0.5, target.y + target.normal.y + (target.normal.y < 0 ? -1 : 0), target.z + target.normal.z + 0.5); // 그 자리에
    useSelectedItem();                                          // 하나 씀
    swingHand();                                                // 손을 휘두름
    playEffect('pickup');                                       // 쓰는 소리
  } else return false;                                          // 특별한 물건이 아님
  return true;                                                  // 처리함
}

/**
 * 활: 우클릭을 누르고 있는 동안 당기고(최대 1초), 떼면 당긴 만큼 세게 화살을 쏜다.
 * @param {number} dt - 흐른 시간(초)
 */
export function updateBow(dt) {
  if (!state.isDrawingBow) return;                              // 당기는 중이 아니면 끝
  const itemId = getSelectedItemId();                           // 든 물건
  const stillBow = state.isPlaying && itemId !== null && isItem(itemId) && ITEM_TYPES[itemId].kind === 'bow'; // 아직 활을 들고 있는지
  if (stillBow && state.isPlaceHeld) {                          // 계속 누르고 있으면
    state.bowCharge = Math.min(1, state.bowCharge + dt / CONFIG.BOW_FULL_CHARGE_SECONDS); // 더 당깁니다.
    return;                                                     // 여기서 끝
  }
  if (stillBow && state.bowCharge >= CONFIG.BOW_MIN_CHARGE && removeItem(ITEM_ID.arrow, 1)) { // 손을 뗐고 충분히 당겼으면 화살 하나를 씀
    const power = getHeldEnchant('power');                        // 힘 마법 단계
    const damage = Math.max(2, Math.round(CONFIG.ARROW_MAX_DAMAGE * state.bowCharge * (1 + power * CONFIG.ENCHANT_POWER))); // 당긴 만큼, 마법만큼 셈
    shootArrow(getEyePosition(), getLookDirection(), { charge: state.bowCharge, damage }); // 발사
    wearSelectedTool(1);                                        // 활이 조금 닳습니다.
    swingHand();                                                // 손이 튕기는 느낌
  }
  state.isDrawingBow = false;                                   // 당기기 끝
  state.bowCharge = 0;                                          // 당긴 정도를 되돌림
}

/**
 * 음식을 꾹 눌러 먹는다. 다 먹으면 배고픔이 찬다.
 * @param {number} dt - 흐른 시간(초)
 */
export function updateEating(dt) {
  if (!state.isEating) return;                                  // 먹는 중이 아니면 끝
  const itemId = getSelectedItemId();                           // 든 물건
  const food = itemId !== null && isItem(itemId) ? ITEM_TYPES[itemId].food || ITEM_TYPES[itemId].effect : undefined; // 음식이면 채우는 양
  if (!state.isPlaying || !state.isPlaceHeld || !food) {        // 손을 떼거나 바꾸면 멈춤
    state.isEating = false;                                     // 먹기를 멈춤
    state.eatProgress = 0;                                      // 진행을 처음부터
    return;                                                     // 여기서 끝
  }
  const before = state.eatProgress;                             // 이전 진행
  state.eatProgress += dt / CONFIG.EAT_SECONDS;                 // 먹는 중
  if (Math.floor(before * 6) !== Math.floor(state.eatProgress * 6)) playEffect(ITEM_TYPES[itemId].effect ? 'bubble' : 'eat'); // 꿀꺽 또는 냠냠
  if (state.eatProgress < 1) return;                            // 아직이면 계속
  if (ITEM_TYPES[itemId].effect) {                                // 물약이면
    drinkPotion(ITEM_TYPES[itemId]);                              // 효과
    useSelectedItem();                                            // 한 병 씀
    if (!state.isCreative) addItem(ITEM_ID.bottle, 1);            // 빈 병이 남음
    state.isEating = false;                                     // 다 마심
    state.eatProgress = 0;                                      // 진행을 처음부터
    state.isPlaceHeld = false;                                  // 놓기를 멈춤
    return;                                                       // 끝
  }
  changeHunger(food);                                           // 배고픔이 차고
  useSelectedItem();                                            // 음식 하나를 씁니다.
  playEffect('burp');                                           // 꺽
  state.eatProgress = 0;                                        // 처음부터
  const heal = ITEM_TYPES[itemId].heal || 0;                      // 체력을 채워 주는 음식인지
  if (ITEM_TYPES[itemId].teleports && teleportRandomly({ position: state.position, width: CONFIG.PLAYER_WIDTH, height: CONFIG.PLAYER_HEIGHT }, 9)) { // 공허 열매는 먹으면 순간 이동
    state.fallStartY = state.position.y;                        // 옮긴 높이부터 떨어진 높이를 다시 셈
    playEffect('teleport');                                     // 순간 이동 소리
  }
  if (heal > 0) {                                               // 황금 사과
    healPlayer(heal);                                           // 체력을 채움
    showMessage(`체력이 ${heal} 찼어요`);                             // 얼마나 찼는지 알림
  }
  state.isEating = heal === 0 && state.hunger < CONFIG.MAX_HUNGER; // 배가 덜 찼으면 이어서 먹음 (황금 사과는 하나씩만)
}

/**
 * 침대에 눕는다. 여기를 다시 태어날 곳으로 정하고, 밤(또는 천둥)이면 아침까지 잔다.
 */
function sleepInBed(x, y, z) {
  if (state.dimension !== 'over') {                             // 다른 세계에서는
    setBlock(x, y, z, BLOCK_ID.air);                            // 침대가 사라지고
    explode(new THREE.Vector3(x + 0.5, y + 0.5, z + 0.5), 5, { reason: '다른 세계에서 자려다 침대가 터졌어요' }); // 크게 터짐
    return;                                                     // 끝
  }
  state.spawnPoint = { x, z };                                  // 다시 태어날 곳 = 이 침대 (위에서 떨어지며 시작)
  if (!isNight() && state.weather !== 'thunder') {              // 낮이면 못 잠
    showMessage('다시 태어날 곳을 이 침대로 정했어요 · 잠은 밤에만 잘 수 있어요');       // 자리는 정했지만 잠은 못 잔다고 알림
    return;                                                     // 여기서 끝
  }
  const danger = mobs.some((mob) => mob.type.hostile && mob.position.distanceTo(state.position) < CONFIG.SLEEP_SAFE_DISTANCE); // 근처 몬스터
  if (danger) {                                                 // 화면에 알림을 띄웁니다.
    showMessage('근처에 몬스터가 있어서 잘 수 없어요');                        // 왜 못 자는지 알림
    return;                                                     // 여기서 끝
  }
  if (state.isSleeping) return;                                 // 이미 자는 중
  state.isSleeping = true;                                      // 잠듦
  sleepFade.classList.add('is-sleeping');                       // 화면이 까맣게
  setTimeout(() => {                                            // 잠시 뒤
    state.timeOfDay = CONFIG.WAKE_TIME;                         // 아침이 되고
    clearWeather();                                             // 날씨가 갭니다.
    sleepFade.classList.remove('is-sleeping');                  // 화면이 밝아지고
    state.isSleeping = false;                                   // 상태를 바꿉니다.
    showMessage('푹 자고 아침이 되었어요 · 다시 태어날 곳을 정했어요'); // 화면에 알림을 띄웁니다.
  }, 1600);                                                     // 1.6초 (화면이 어두워지는 시간)
}
