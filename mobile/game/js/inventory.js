/**
 * inventory.js
 * 역할: 아래쪽 인벤토리(9칸)를 만들고, 칸 고르기·블록 넣기·꺼내 쓰기·칸 그림(입체 아이콘)을 맡는다.
 * 사용처: 다른 js 파일이 import 해서 쓴다. (시작은 main.js)
 */

import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { inventoryBar, selectedBlockName } from './ui.js'; // 화면 요소(ui.js)에서 가져옵니다.
import { BLOCK_TYPES, BLOCK_ID, atlasCanvas, TILE_INDEX, TILE_SIZE_PX } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다.
import { scheduleSave } from './storage.js'; // [NEW] 저장(storage.js)에서 가져옵니다.

const ICON_SIZE = 48;          // [NEW] 칸 그림 그림판 크기(픽셀)
let slotElements = [];         // [NEW] 칸 HTML 요소 목록 (createHotbar가 채움)

/**
 * [NEW] 처음 가진 블록으로 인벤토리를 채운다. (CONFIG.START_ITEMS)
 */
export function fillStartItems() {
  state.hotbar = Array.from({ length: CONFIG.HOTBAR_SIZE }, () => null); // [NEW] 9칸을 비우고
  CONFIG.START_ITEMS.forEach(([key, count], index) => {                  // [NEW] 정한 순서대로
    if (index < CONFIG.HOTBAR_SIZE) state.hotbar[index] = { id: BLOCK_ID[key], count }; // [NEW] 칸에 넣습니다.
  });
}

/**
 * [NEW] 인벤토리 칸(HTML)을 9개 만든다. 칸마다 그림판·숫자키·개수가 있다.
 */
export function createHotbar() {
  inventoryBar.innerHTML = '';                                            // [NEW] 예전 칸을 비웁니다.
  slotElements = [];                                                      // [NEW] 목록도 비웁니다.
  for (let i = 0; i < CONFIG.HOTBAR_SIZE; i++) {                          // [NEW] 9칸
    const slot = document.createElement('li');                            // [NEW] 칸
    slot.className = 'inventory-slot';                                    // [NEW] 칸 모양
    const icon = document.createElement('canvas');                        // [NEW] 입체 블록 그림판
    icon.className = 'slot-icon';                                         // [NEW]
    icon.width = ICON_SIZE;                                               // [NEW]
    icon.height = ICON_SIZE;                                              // [NEW]
    const number = document.createElement('span');                        // [NEW] 숫자키 표시
    number.className = 'slot-number';                                     // [NEW]
    number.textContent = String(i + 1);                                   // [NEW] 1~9
    const count = document.createElement('span');                         // [NEW] 개수 표시
    count.className = 'slot-count';                                       // [NEW]
    slot.append(icon, number, count);                                     // [NEW] 칸에 넣고
    inventoryBar.appendChild(slot);                                       // [NEW] 줄에 붙입니다.
    slotElements.push(slot);                                              // [NEW] 목록에 넣습니다.
  }
  renderHotbar();                                                         // [NEW] 그림과 개수를 그립니다.
}

/**
 * [NEW] 블록 하나를 입체(위·왼쪽·오른쪽 면) 그림으로 그린다. 아틀라스에서 면 그림을 잘라 비스듬히 붙인다.
 * @param {CanvasRenderingContext2D} ctx - 그릴 그림판 도구
 * @param {number} blockId - 블록 번호
 */
function drawBlockIcon(ctx, blockId) {
  ctx.clearRect(0, 0, ICON_SIZE, ICON_SIZE);                              // [NEW] 비우고
  ctx.imageSmoothingEnabled = false;                                      // [NEW] 픽셀을 또렷하게
  const faces = BLOCK_TYPES[blockId].faces;                               // [NEW] 면 그림 이름들
  const s = ICON_SIZE / 2 - 2;                                            // [NEW] 정육면체 한 변 길이(픽셀)
  const cx = ICON_SIZE / 2;                                               // [NEW] 가운데 x
  const top = 2;                                                          // [NEW] 맨 위 y
  const drawFace = (tileName, a, b, c, d, e, f, shade) => {               // [NEW] 면 하나: 변환 행렬(a~f)로 기울여 그리고 어둡게
    ctx.save();                                                           // [NEW] 설정 저장
    ctx.setTransform(a, b, c, d, e, f);                                   // [NEW] 비스듬히 기울입니다.
    ctx.drawImage(atlasCanvas, TILE_INDEX[tileName] * TILE_SIZE_PX, 0, TILE_SIZE_PX, TILE_SIZE_PX, 0, 0, 1, 1); // [NEW] 16px 칸을 1×1에 그림
    if (shade < 1) { ctx.fillStyle = `rgba(0, 0, 0, ${1 - shade})`; ctx.fillRect(0, 0, 1, 1); } // [NEW] 옆면은 어둡게
    ctx.restore();                                                        // [NEW] 설정 되돌림
  };
  const h = s / 2;                                                        // [NEW] 비스듬한 면의 세로 기울기
  drawFace(faces.top, s, h, -s, h, cx, top, 1);                           // [NEW] 윗면 (마름모)
  drawFace(faces.side, s, h, 0, s, cx - s, top + h, 0.72);                // [NEW] 왼쪽 면
  drawFace(faces.side, s, -h, 0, s, cx, top + s, 0.86);                   // [NEW] 오른쪽 면
}

/**
 * [NEW] 칸 그림·개수·고른 칸 표시를 지금 인벤토리에 맞춘다.
 */
export function renderHotbar() {
  slotElements.forEach((slot, index) => {                                 // [NEW] 칸마다
    const item = state.hotbar[index];                                     // [NEW] 칸 안 물건
    const icon = slot.querySelector('.slot-icon');                        // [NEW] 그림판
    const ctx = icon.getContext('2d');                                    // [NEW] 그리는 도구
    if (item) drawBlockIcon(ctx, item.id); else ctx.clearRect(0, 0, ICON_SIZE, ICON_SIZE); // [NEW] 물건이 있으면 그리고, 없으면 비웁니다.
    slot.querySelector('.slot-count').textContent = item && !CONFIG.CREATIVE_MODE && item.count > 1 ? String(item.count) : ''; // [NEW] 2개 이상이면 개수 (무한 모드면 숨김)
    slot.dataset.label = item ? BLOCK_TYPES[item.id].name : '빈 칸';    // [NEW] 이름 (블록 이름 보여 줄 때 씀)
    slot.title = `${index + 1}번: ${slot.dataset.label}`;                 // [NEW] 마우스를 올리면 보이는 설명
    const isSelected = index === state.selectedSlot;                      // 고른 칸인지
    slot.classList.toggle('is-selected', isSelected);                     // 고른 칸에만 빨간 테두리를 붙입니다.
    slot.setAttribute('aria-current', isSelected ? 'true' : 'false');     // 화면 읽기 프로그램에도 알려 줍니다.
  });
}

/**
 * 인벤토리 칸을 고르고 화면 표시(빨간 테두리)와 블록 이름을 맞춘다.
 * @param {number} slotIndex - 고를 칸 번호 (0~8)
 */
export function selectInventorySlot(slotIndex) {
  const slotCount = CONFIG.HOTBAR_SIZE;                               // [NEW] 칸 수입니다.
  state.selectedSlot = (slotIndex + slotCount) % slotCount;           // 범위를 넘으면 반대쪽 끝으로 돌아갑니다. (휠로 돌릴 때)
  renderHotbar();                                                     // [NEW] 테두리를 옮깁니다.
  selectedBlockName.textContent = slotElements[state.selectedSlot].dataset.label; // 고른 블록 이름을 보여 주고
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

/**
 * [NEW] 고른 칸의 블록 번호 (빈 칸이면 null)
 */
export function getSelectedBlockId() {
  const item = state.hotbar[state.selectedSlot];                      // [NEW] 고른 칸
  return item ? item.id : null;                                       // [NEW]
}

/**
 * [NEW] 고른 칸에서 블록 하나를 쓴다. (무한 모드면 줄지 않음)
 */
export function useSelectedItem() {
  if (CONFIG.CREATIVE_MODE) return;                                   // [NEW] 무한 모드면 그대로
  const item = state.hotbar[state.selectedSlot];                      // [NEW] 고른 칸
  if (!item) return;                                                  // [NEW] 빈 칸이면 끝
  item.count -= 1;                                                    // [NEW] 하나 줄이고
  if (item.count <= 0) state.hotbar[state.selectedSlot] = null;       // [NEW] 다 쓰면 칸을 비웁니다.
  renderHotbar();                                                     // [NEW] 다시 그리고
  scheduleSave();                                                     // [NEW] 저장을 예약합니다.
}

/**
 * [NEW] 블록 하나를 인벤토리에 넣는다. 같은 블록 칸이 있으면 거기에 쌓고, 없으면 빈 칸(고른 칸 먼저)에 넣는다.
 * @returns {boolean} 넣었으면 true (꽉 차서 못 넣으면 false)
 */
export function addItem(blockId) {
  if (CONFIG.CREATIVE_MODE) return true;                              // [NEW] 무한 모드면 모을 필요가 없습니다.
  const sameSlot = state.hotbar.find((item) => item && item.id === blockId && item.count < CONFIG.STACK_SIZE); // [NEW] 같은 블록이 덜 찬 칸
  if (sameSlot) sameSlot.count += 1;                                  // [NEW] 있으면 하나 더 쌓고
  else {                                                              // [NEW] 없으면
    const order = [state.selectedSlot, ...state.hotbar.keys()];       // [NEW] 고른 칸부터 빈 칸을 찾습니다.
    const emptyIndex = order.find((index) => state.hotbar[index] === null); // [NEW] 처음 빈 칸
    if (emptyIndex === undefined) return false;                       // [NEW] 빈 칸이 없으면 못 넣습니다.
    state.hotbar[emptyIndex] = { id: blockId, count: 1 };             // [NEW] 새로 넣습니다.
  }
  renderHotbar();                                                     // [NEW] 다시 그리고
  scheduleSave();                                                     // [NEW] 저장을 예약합니다.
  return true;                                                        // [NEW] 넣었습니다.
}
