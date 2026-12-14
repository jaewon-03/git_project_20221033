/**
 * inventory.js
 * 역할: 숫자키·휠로 인벤토리 칸을 고르고 화면 표시를 맞춘다.
 * 사용처: 다른 js 파일이 import 해서 쓴다. (시작은 main.js)
 */

import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { inventorySlots, selectedBlockName } from './ui.js'; // 화면 요소(ui.js)에서 가져옵니다.

/**
 * 인벤토리 칸을 고르고 화면 표시(빨간 테두리)를 맞춘다.
 * @param {number} slotIndex - 고를 칸 번호 (0~3)
 */
export function selectInventorySlot(slotIndex) {
  const slotCount = CONFIG.INVENTORY_BLOCKS.length;                   // 칸 수입니다.
  state.selectedSlot = (slotIndex + slotCount) % slotCount;           // 범위를 넘으면 반대쪽 끝으로 돌아갑니다. (휠로 돌릴 때)
  state.selectedBlock = CONFIG.INVENTORY_BLOCKS[state.selectedSlot]; // 그 칸의 블록 종류를 놓을 블록으로 정합니다.
  inventorySlots.forEach((slot, index) => {                           // 칸마다
    const isSelected = index === state.selectedSlot;                  // 고른 칸인지
    slot.classList.toggle('is-selected', isSelected);                 // 고른 칸에만 빨간 테두리를 붙입니다.
    slot.setAttribute('aria-current', isSelected ? 'true' : 'false'); // 화면 읽기 프로그램에도 알려 줍니다.
  });
  selectedBlockName.textContent = inventorySlots[state.selectedSlot].dataset.label; // 고른 블록 이름을 보여 주고
  selectedBlockName.classList.remove('is-showing');                   // 효과를 처음부터 다시 시작하려고 뺐다가
  void selectedBlockName.offsetWidth;                                 // (브라우저에 한 번 그리게 해서 애니메이션을 다시 켭니다)
  selectedBlockName.classList.add('is-showing');                      // 다시 붙입니다. → 잠깐 보였다가 사라짐
}

/**
 * 마우스 휠로 인벤토리 칸을 하나씩 옮긴다.
 * @param {WheelEvent} event - 휠 이벤트 (deltaY가 +면 아래로 굴림)
 */
export function handleWheel(event) {
  if (!state.isPlaying) return;                                       // 게임 중일 때만
  selectInventorySlot(state.selectedSlot + (event.deltaY > 0 ? 1 : -1)); // 아래로 굴리면 다음 칸, 위로 굴리면 이전 칸
}
