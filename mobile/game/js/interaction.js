/**
 * interaction.js
 * 역할: 마우스를 누른 순간과 누르고 있는 동안 무엇을 할지 정한다. (때리기·캐기·놓기·물건 쓰기)
 * 사용처: input.js가 버튼을 누를 때 handlePrimaryPress()·handleSecondaryPress(), main.js가 매 프레임 updateActions(dt)를 부른다.
 * NOTE: 실제로 하는 일은 targeting(조준)·breaking(부수기)·placing(놓기)·item-use(물건 쓰기)에 나눠 두었다.
 */

import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { BLOCK_ID, BLOCK_TYPES } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다.
import { CRACK_STAGES, crackMesh, crackTextures } from './targeting.js'; // 조준(targeting.js)에서 가져옵니다.
import { ITEM_ID, ITEM_TYPES, isItem, isTool } from './items.js'; // 물건(items.js)에서 가져옵니다.
import { breakTargetBlock, getHeldEnchant, getToolInfo } from './breaking.js'; // 부수기(breaking.js)에서 가져옵니다.
import { callStar } from './weapons.js'; // 특별한 무기(weapons.js)에서 가져옵니다.
import { countItem, getSelectedItemId, holdItem, useSelectedItem, wearSelectedTool } from './inventory.js'; // 인벤토리(inventory.js)에서 가져옵니다.
import { equipSelectedArmor } from './survival.js'; // 경험치(survival.js)에서 가져옵니다.
import { getBlock, toBlockKey } from './world.js'; // 세계 데이터(world.js)에서 가져옵니다.
import { getPickId } from './creative.js'; // 크리에이티브 물건 목록(creative.js)에서 가져옵니다.
import { hasEffect } from './effects.js'; // 물약 효과(effects.js)에서 가져옵니다.
import { hitMob, offerGold } from './mob-damage.js'; // 몹이 맞는 일(mob-damage.js)에서 가져옵니다.
import { placeBlockAtTarget, placeItemBlock, tillTarget } from './placing.js'; // 놓기(placing.js)에서 가져옵니다.
import { playBlockSound, playEffect } from './audio.js'; // 소리(audio.js)에서 가져옵니다.
import { showMessage } from './ui.js'; // 화면 요소(ui.js)에서 가져옵니다.
import { spawnColorParticles } from './particles.js'; // 파편(particles.js)에서 가져옵니다.
import { swingHand } from './hand.js'; // 손(hand.js)에서 가져옵니다.
import { updateBow, updateEating, useOnMob, useSpecialItem, useTargetBlock } from './item-use.js'; // 물건 쓰기(item-use.js)에서 가져옵니다.

/** 가운데 클릭: 조준한 블록을 손에 든다 (크리에이티브) */
export function handlePickPress() {
  if (!state.isCreative || !state.target) return;               // 크리에이티브에서만
  const id = getPickId(getBlock(state.target.x, state.target.y, state.target.z)); // 그 블록의 번호
  if (id !== null) holdItem(id);                                // 손에 듦
}

/**
 * 왼쪽 버튼을 누른 순간: 몬스터·동물을 조준했으면 때리고, 무한 모드면 블록을 바로 부순다. (아니면 꾹 눌러 캐기)
 */
export function handlePrimaryPress() {
  swingHand();                                                  // 손을 휘두릅니다.
  state.isEating = false;                                       // 때리면 먹기를 멈춥니다.
  if (state.targetMob) {                                        // 몬스터·동물을 조준했으면
    if (state.attackCooldown <= 0) {                            // 다시 때릴 수 있을 때만
      const itemId = getSelectedItemId();                       // 든 물건
      const weapon = itemId !== null && isItem(itemId) ? ITEM_TYPES[itemId].damage : undefined; // 무기 공격력 (재료·음식은 없음)
      const isCritical = !state.isOnGround && state.velocityY < -1 && !state.isInWater; // 떨어지면서 때리면 치명타
      const sharpness = getHeldEnchant('sharpness') * CONFIG.ENCHANT_SHARPNESS_DAMAGE; // 날카로움 마법
      const damage = Math.round(((weapon ?? CONFIG.PLAYER_ATTACK_DAMAGE) + sharpness) * (isCritical ? CONFIG.CRITICAL_MULTIPLIER : 1)) + (hasEffect('strength') ? CONFIG.STRENGTH_POTION : 0); // 공격력
      const mob = state.targetMob;                              // 맞을 몹
      hitMob(mob, damage);                                      // 때리고 무기 공격력으로
      if (itemId !== null && isItem(itemId) && ITEM_TYPES[itemId].callsStar && mob.type.hostile) callStar(mob.position); // 별빛 검: 별이 떨어짐
      if (isCritical) spawnColorParticles(mob.position.x - 0.5, mob.position.y + mob.height * 0.7, mob.position.z - 0.5, 0xfff2a0, 10); // 치명타면 노란 별가루
      if (isTool(itemId)) wearSelectedTool(1);                  // 무기·도구가 조금 닳습니다.
      state.attackCooldown = CONFIG.ATTACK_COOLDOWN;            // 잠깐 쉽니다.
    }
    return;                                                     // 블록은 캐지 않습니다.
  }
  if (!state.target) {                                          // 허공이면 '슉' 소리만
    playEffect('swing');                                        // '슉' 소리
    return;                                                     // 여기서 끝
  }
  if (state.isCreative) {                                       // 크리에이티브면 바로 부숨 (누르고 있으면 updateActions가 이어서)
    breakTargetBlock();                                         // 바로 부숨
    state.breakCooldown = CONFIG.CREATIVE_BREAK_SECONDS;        // 다음 블록까지 잠깐 쉼
  }
}

/** 음식을 먹기 시작한다. 배부르면 못 먹는다 (황금 사과·공허 열매는 먹을 수 있음) */
function startEating(itemId) {
  const type = ITEM_TYPES[itemId];                              // 음식 정보
  if (state.hunger >= CONFIG.MAX_HUNGER && !type.heal && !type.teleports && !state.isCreative) { // 배부르면
    showMessage('배가 불러요');                                 // 못 먹는다고 알림
    return;                                                     // 여기서 끝
  }
  state.isEating = true;                                        // 먹는 중으로 (꾹 눌러야 함)
  state.eatProgress = 0;                                        // 진행을 처음부터
}

/** 활을 당기기 시작한다. 화살이 있어야 한다. */
function startDrawingBow() {
  if (countItem(ITEM_ID.arrow) <= 0) {                      // 화살이 있어야 함
    showMessage('화살이 없어요 (작업대에서 막대기·깃털·돌로 만들어요)');          // 화살 만드는 법을 알려 줌
    return;                                                 // 여기서 끝
  }
  state.isDrawingBow = true;                                // 활이면 당기기 시작
  state.bowCharge = 0;                                      // 당긴 정도를 처음부터
  playEffect('bowDraw');                                    // 시위 당기는 소리
}

/** 손에 든 물건(도구·음식·활·갑옷…)을 쓴다. */
function useHeldItem(itemId, target, targetId) {
  const kind = ITEM_TYPES[itemId].kind;                       // 종류
  if (useSpecialItem({ itemId, kind }, target, targetId)) {   // 점화석·양동이·구슬·소환 알 같은 특별한 물건
    state.isPlaceHeld = false;                                // 놓기를 멈춤
    return;                                                   // 여기서 끝
  }
  if (kind === 'potion') {                                    // 물약은 꾹 눌러 마심
    state.isEating = true;                                    // 마시는 중으로
    state.eatProgress = 0;                                    // 진행을 처음부터
    return;                                                   // 여기서 끝
  }
  if (kind === 'armor') {                                     // 갑옷이면 입기
    equipSelectedArmor();                                     // 갑옷을 입음
    return;                                                   // 여기서 끝
  }
  if (kind === 'hoe') {                                       // 괭이면 밭 갈기
    tillTarget();                                             // 밭을 갊
    return;                                                   // 여기서 끝
  }
  if (ITEM_TYPES[itemId].places) {                            // 씨앗·문·사다리면 놓기
    placeItemBlock(ITEM_TYPES[itemId].places);                // 블록으로 놓음
    return;                                                   // 여기서 끝
  }
  if (kind === 'bow') {                                       // 활이면
    startDrawingBow();                                          // 당기기 시작
  }
  if (kind === 'food') startEating(itemId);                     // 음식이면 먹기 시작
}

/**
 * 오른쪽 버튼을 누른 순간: 블록을 하나 놓고, 꾹 누르면 일정 간격으로 계속 놓는다.
 */
export function handleSecondaryPress() {
  const itemId = getSelectedItemId();                           // 든 물건
  const target = state.target;                                  // 조준한 블록
  const isSneaking = state.pressedKeys.has('ShiftLeft') || state.pressedKeys.has('ShiftRight'); // Shift를 누르고 있으면 블록 열기 대신 놓기
  if (state.targetMob && (itemId === ITEM_ID.goldIngot || itemId === ITEM_ID.emerald) && offerGold(state.targetMob)) { // 도깨비에게 금·에메랄드를 줌
    useSelectedItem();                                          // 물건 하나를 씀
    swingHand();                                                // 손을 휘두름
    state.isPlaceHeld = false;                                  // 놓기를 멈춤
    return;                                                     // 여기서 끝
  }
  if (state.targetMob && !isSneaking && useOnMob(state.targetMob, itemId)) { // 주민 거래·동물 먹이
    state.isPlaceHeld = false;                                  // 놓기를 멈춤
    return;                                                     // 여기서 끝
  }
  const targetId = target ? getBlock(target.x, target.y, target.z) : BLOCK_ID.air; // 조준한 블록 번호
  if (target && !state.targetMob && !isSneaking && useTargetBlock(target, targetId)) return; // 쓰는 블록이면 쓰고 끝 (Shift를 누르면 블록 놓기)
  if (itemId !== null && isItem(itemId)) {                      // 무기·도구를 들었으면 블록을 놓지 않고 재료·음식도
    useHeldItem(itemId, target, targetId);                        // 물건마다 정해진 일
    return;                                                     // 물건을 썼으니 블록은 안 놓음
  }
  placeBlockAtTarget();                                         // 바로 하나 놓고
  state.placeCooldown = CONFIG.PLACE_REPEAT_SECONDS;            // 다음은 조금 뒤에
}

/** 크리에이티브에서 왼쪽 버튼을 누르고 있으면 블록을 이어서 부순다. */
function updateCreativeBreak(dt) {
  state.breakCooldown = Math.max(0, (state.breakCooldown ?? 0) - dt);     // 크리에이티브 부수기 간격
  if (state.isCreative && state.isPlaying && state.isBreakHeld && state.target && !state.targetMob && state.breakCooldown <= 0) { // 누르고 있으면
    breakTargetBlock();                                                   // 이어서 부숨
    swingHand();                                                          // 손도 흔듦
    state.breakCooldown = CONFIG.CREATIVE_BREAK_SECONDS;                  // 다음까지
  }
}

/**
 * 지금 블록을 캐는 빠르기를 구한다. (도구·마법·물속·공중)
 * @param {{held:object, isRightTool:boolean, canHarvest:boolean}} tool - 든 도구가 그 블록에 맞는지
 */
function getDigSpeed({ held, isRightTool, canHarvest }) {
  const efficiency = getHeldEnchant('efficiency');              // 빠른 손 마법 단계
  const toolBonus = isRightTool ? held.mineSpeed + (efficiency > 0 ? efficiency * efficiency + 1 : 0) : 1; // 알맞은 도구면 등급만큼 빠르고, 마법이면 더 빠름
  const penalty = canHarvest ? 1 : 1 / CONFIG.WRONG_TOOL_SLOWDOWN;                 // 알맞은 곡괭이가 없으면 아주 느립니다.
  return (state.isInWater ? CONFIG.WATER_DIG_RATIO : 1) * (state.isOnGround || state.isInWater ? 1 : CONFIG.AIR_DIG_RATIO) * toolBonus * penalty; // 물속에서는 캐는 속도가 절반입니다. 도구 배수 공중에서는 느림
}

/** 캐기 진행을 버리고 처음으로 되돌린다. */
function resetDigging(key) {
  state.breaking.key = key;                                     // 지금 캐는 블록 (없으면 빈 글자)
  state.breaking.progress = 0;                                  // 진행은 처음부터
}

/** 조준한 블록을 조금씩 캔다. 다 캐면 부순다. */
function digTarget(target, dt) {
  const key = toBlockKey(target.x, target.y, target.z);       // 캐는 블록
  if (key !== state.breaking.key) {                             // 다른 블록으로 바꿨으면
    resetDigging(key);                                          // 처음부터
    state.breaking.soundTimer = 0;                            // 소리 간격도 처음부터
  }
  const blockId = getBlock(target.x, target.y, target.z);     // 블록 번호
  const type = BLOCK_TYPES[blockId];                          // 블록 종류
  const speed = getDigSpeed(getToolInfo(blockId));              // 든 도구로 캐는 빠르기
  if (type.unbreakable) state.breaking.progress = 0;           // 기반암은 금이 가지 않습니다.
  else state.breaking.progress += type.hardness > 0 ? (dt * speed) / type.hardness : 1; // 단단할수록 천천히 찹니다. 풀·꽃(0)은 바로
  state.breaking.soundTimer -= dt;                            // 톡톡 소리 간격
  if (state.breaking.soundTimer <= 0) {                       // 때가 되면
    playBlockSound(type.sound, 'dig');                        // 톡 소리를 내고
    swingHand();                                              // 손을 휘두릅니다.
    state.breaking.soundTimer = CONFIG.DIG_SOUND_SECONDS;                         // 0.25초마다
  }
  if (state.breaking.progress >= 1) breakTargetBlock();       // 다 차면 부서집니다.
}

/** 캐는 블록 위에 진행에 맞는 금 그림을 덮는다. */
function updateCrack(target) {
  const showCrack = state.breaking.progress > 0 && target;      // 캐는 중이면 금 그림을 보입니다.
  crackMesh.visible = Boolean(showCrack);                       // 캐는 중일 때만 보임
  if (showCrack) {                                              // 보이면 자리와 무늬를 맞춤
    const stage = Math.min(CRACK_STAGES - 1, Math.floor(state.breaking.progress * CRACK_STAGES)); // 진행에 맞는 단계
    crackMesh.material.map = crackTextures[stage];              // 그 단계 그림으로
    crackMesh.position.set(target.x + 0.5, target.y + 0.5, target.z + 0.5); // 블록 가운데에
  }
}

/** 오른쪽 버튼을 누르고 있으면 일정한 간격으로 블록을 계속 놓는다. */
function updatePlacing(dt) {
  state.placeCooldown -= dt;                                    // 계속 놓기 간격
  if (state.isPlaying && state.isPlaceHeld && state.placeCooldown <= 0) { // 오른쪽을 꾹 누르고 있고 때가 되면
    placeBlockAtTarget();                                       // 하나 더 놓고
    state.placeCooldown = CONFIG.PLACE_REPEAT_SECONDS;          // 다시 기다립니다.
  }
}

/**
 * 꾹 누르고 있는 동안 캐기 진행·금 그림·계속 놓기를 처리한다. (매 프레임)
 * @param {number} dt - 흐른 시간(초)
 */
export function updateActions(dt) {
  state.attackCooldown = Math.max(0, state.attackCooldown - dt); // 때리기 쉬는 시간이 줄고
  updateEating(dt);                                             // 음식 먹기
  updateCreativeBreak(dt);                                      // 크리에이티브 이어서 부수기
  const target = state.target;                                  // 조준한 블록
  const canDig = state.isPlaying && state.isBreakHeld && target && !state.targetMob && !state.isCreative; // 캐는 중인지 targetMob
  if (canDig) digTarget(target, dt);                            // 꾹 눌러 캐기
  else resetDigging('');                                        // 손을 떼면 처음부터
  updateCrack(target);                                          // 금 그림
  updateBow(dt);                                                // 활 당기기·쏘기
  updatePlacing(dt);                                            // 계속 놓기
}
