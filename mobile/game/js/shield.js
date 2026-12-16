/**
 * shield.js  새 파일
 * 역할: 방패: 우클릭을 누르고 있으면 앞에서 오는 공격을 막는다.
 * 방패를 들었을 때뿐 아니라, 검을 들고 있어도 가방에 방패가 있으면 막을 수 있다.
 * 사용처: main.js가 매 프레임 updateShield(dt)를, health.js가 맞을 때 blockAttack()을 부른다.
 */
import { CONFIG } from './config.js';                              // 설정값
import { state } from './state.js';                                // 게임 상태
import { ITEM_TYPES, ITEM_ID, isItem, getItemName } from './items.js'; // 물건(items.js)에서 가져옵니다.
import { getSelectedItemId, renderHotbar } from './inventory.js';  // 든 물건
import { scheduleSave } from './storage.js';                       // 저장
import { spawnColorParticles } from './particles.js';              // 불티
import { completeGoal } from './journal.js';                       // 모험 일지
import { playEffect } from './audio.js'; // 소리(audio.js)에서 가져옵니다.
import { showMessage } from './ui.js';                             // 안내 글

/** 막을 때 쓸 방패를 찾는다. */
function findShieldSlot() {
  const heldId = getSelectedItemId();                              // 든 물건
  if (heldId === ITEM_ID.shield) return state.selectedSlot;        // 방패를 들고 있음
  if (heldId === null || !isItem(heldId) || ITEM_TYPES[heldId].kind !== 'sword') return -1; // 검이 아니면 못 막음
  return state.slots.findIndex((item) => item && item.id === ITEM_ID.shield); // 가방의 방패
}

/** 지금 막고 있는지 정한다. (게임 루프에서 부름) */
export function updateShield() {
  state.isBlocking = state.isPlaying && state.isPlaceHeld && !state.isGameOver && findShieldSlot() !== -1; // 우클릭을 누르는 동안
}

/**
 * 앞에서 온 공격을 막는다.
 * @param {number} amount - 막지 않았을 때 다치는 양
 * @param {{x:number,z:number}|null} from - 공격이 온 곳
 * @returns {boolean} 막았으면 true
 */
export function blockAttack(amount, from) {
  if (!state.isBlocking || !from) return false;                    // 안 막고 있거나 방향이 없음
  const dx = from.x - state.position.x;                            // 공격이 온 쪽
  const dz = from.z - state.position.z;                            // 앞뒤 차이
  const distance = Math.hypot(dx, dz) || 1;                        // 거리
  const facing = (-Math.sin(state.yaw) * dx - Math.cos(state.yaw) * dz) / distance; // 앞쪽일수록 1
  if (facing < CONFIG.SHIELD_ANGLE) return false;                  // 옆이나 뒤는 못 막음
  playEffect('shieldBlock');                                       // 텅
  spawnColorParticles(state.position.x - 0.5 - Math.sin(state.yaw) * 0.8, state.position.y + 1, state.position.z - 0.5 - Math.cos(state.yaw) * 0.8, 0xfff2c0, 8); // 불티
  completeGoal('block');                                           // 처음 막음
  const slot = findShieldSlot();                                   // 쓴 방패
  const shield = state.slots[slot];                                // 그 물건
  if (state.isCreative) return true;                               // 크리에이티브는 안 닳음
  shield.durability -= Math.max(1, Math.round(amount / CONFIG.SHIELD_WEAR_RATIO));        // 셀수록 많이 닳음
  if (shield.durability <= 0) {                                    // 부서짐
    state.slots[slot] = null;                                      // 방패 칸을 비움
    playEffect('toolBreak');                                       // 부서지는 소리
    showMessage(`${getItemName(shield.id)}가 부서졌어요`);               // 부서졌다고 알림
  }
  renderHotbar();                                                  // 내구도 막대
  scheduleSave();                                                  // 저장
  return true;                                                     // 막음
}
