/**
 * inventory.js
 * 역할: 인벤토리 36칸(아래 9칸 + 가방 27칸)을 관리하고, 칸 고르기·물건 넣기·꺼내 쓰기·칸 그림(입체 아이콘)을 맡는다.
 *       도구 내구도(닳기), 개수 세기·빼기(만들기·화살에 씀), 가방 칸 추가
 * 사용처: 다른 js 파일이 import 해서 쓴다. (시작은 main.js, 가방 화면은 crafting.js)
 */

import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { inventoryBar, selectedBlockName, showMessage } from './ui.js'; // 화면 요소(ui.js)에서 가져옵니다. 안내 글
import { BLOCK_TYPES, BLOCK_ID, atlasCanvas, TILE_INDEX, TILE_SIZE_PX, getBlockShape } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다. 모양
import { scheduleSave } from './storage.js'; // 저장(storage.js)에서 가져옵니다.
import { ITEM_ID, ITEM_TYPES, isItem, isTool, getItemName, getStackLimit, getMaxDurability, getIdByKey, getStackLabel, getEnchantLevel } from './items.js'; // 물건(items.js)에서 가져옵니다.
import { drawItemIcon } from './item-sprites.js'; // 물건 그림(item-sprites.js)에서 가져옵니다.
import { playEffect } from './audio.js'; // 소리(audio.js)에서 가져옵니다.
import { noticeItem } from './journal.js'; // 모험 일지

const ICON_SIZE = 48;          // 칸 그림 그림판 크기(픽셀)
let slotElements = [];         // 칸 HTML 요소 목록 (createHotbar가 채움)

/**
 * 칸에 넣을 물건 묶음을 만든다. 도구면 내구도를 붙인다.
 * @param {number} id - 블록·물건 번호
 * @param {number} count - 개수
 * @param {object} [details] - durability: 남은 내구도 (없으면 새 것), enchants: 걸린 마법
 */
export function makeStack(id, count, { durability, enchants } = {}) {
  const stack = { id, count };                                            // 번호와 개수
  if (isTool(id)) stack.durability = durability ?? getMaxDurability(id);  // 도구는 내구도도 (없으면 새 것)
  if (enchants && Object.keys(enchants).length > 0) stack.enchants = { ...enchants }; // 걸린 마법도 같이 담습니다.
  return stack;                                                           // 결과를 돌려줍니다.
}

/**
 * 처음 가진 블록으로 인벤토리를 채운다. (CONFIG.START_ITEMS)
 */
export function fillStartItems() {
  state.slots = Array.from({ length: CONFIG.INVENTORY_SIZE }, () => null); // 칸을 비우고 36칸
  CONFIG.START_ITEMS.forEach(([key, count], index) => {                  // 정한 순서대로
    if (index < CONFIG.HOTBAR_SIZE) state.slots[index] = makeStack(BLOCK_ID[key], count); // 칸에 넣습니다.
  });
  addStartTools();                                                       // 남은 칸에 무기·도구를 넣습니다.
  addStartExtras();                                                      // 가방에 화살·횃불·사과를 넣습니다.
  state.furnaceFuel = 0;                                                 // 화로 연료도 비웁니다.
}

/**
 * 처음 무기·도구(CONFIG.START_TOOLS)가 없으면 빈 칸에 넣는다.
 */
export function addStartTools() {
  CONFIG.START_TOOLS.forEach((key) => {                                   // 정한 순서대로
    const id = ITEM_ID[key];                                              // 물건 번호
    if (state.slots.some((item) => item && item.id === id)) return;       // 이미 있으면 건너뜁니다. slots
    const emptyIndex = state.slots.indexOf(null);                         // 처음 빈 칸
    if (emptyIndex !== -1) state.slots[emptyIndex] = makeStack(id, 1);    // 있으면 넣습니다. 새 내구도
  });
}

/**
 * 처음 가진 화살·횃불·사과(CONFIG.START_EXTRAS)를 가방 칸에 넣는다.
 */
export function addStartExtras() {
  CONFIG.START_EXTRAS.forEach(([key, count]) => {                         // 정한 순서대로
    const id = getIdByKey(key);                                           // 이름 → 번호 (횃불은 블록, 화살·사과는 물건)
    const emptyIndex = state.slots.findIndex((item, index) => index >= CONFIG.HOTBAR_SIZE && item === null); // 가방의 빈 칸
    if (id !== null && emptyIndex !== -1) state.slots[emptyIndex] = makeStack(id, count); // 넣습니다.
  });
}

/**
 * 아래쪽 9칸 HTML을 만든다.
 */
export function createHotbar() {
  inventoryBar.innerHTML = '';                                            // 예전 칸을 비웁니다.
  slotElements = [];                                                      // 목록도 비웁니다.
  for (let i = 0; i < CONFIG.HOTBAR_SIZE; i++) {                          // 9칸
    const slot = createSlotElement(ICON_SIZE);                            // 칸 하나 (가방 화면과 같은 함수)
    const number = document.createElement('span');                        // 숫자키 표시
    number.className = 'slot-number';                                     // 번호 글자 모양
    number.textContent = String(i + 1);                                   // 1~9
    slot.appendChild(number);                                             // 칸에 붙이고
    inventoryBar.appendChild(slot);                                       // 줄에 붙입니다.
    slotElements.push(slot);                                              // 목록에 넣습니다.
  }
  renderHotbar();                                                         // 그림과 개수를 그립니다.
}

/**
 * 칸 하나(그림판·개수·내구도 막대)를 만든다. 아래 칸과 가방 화면이 같이 쓴다.
 * @param {number} iconSize - 그림판 크기(픽셀)
 */
export function createSlotElement(iconSize) {
  const slot = document.createElement('li');                              // 칸
  slot.className = 'inventory-slot';                                      // 칸 모양
  const icon = document.createElement('canvas');                          // 입체 블록 그림판
  icon.className = 'slot-icon';                                           // 아이콘 클래스
  icon.width = iconSize;                                                  // 아이콘 너비
  icon.height = iconSize;                                                 // 아이콘 높이
  const count = document.createElement('span');                           // 개수 표시
  count.className = 'slot-count';                                         // 개수 글자 클래스
  const wear = document.createElement('span');                            // 내구도 막대 (도구만 보임)
  wear.className = 'slot-durability';                                     // 닳은 정도 막대 클래스
  wear.appendChild(document.createElement('span'));                       // 안쪽 색 막대
  slot.append(icon, count, wear);                                         // 칸에 넣습니다.
  return slot;                                                            // 결과를 돌려줍니다.
}

/**
 * 칸 요소에 물건 그림·개수·내구도를 그린다. 아래 칸과 가방 화면이 같이 쓴다.
 * @param {HTMLElement} slot - createSlotElement로 만든 칸
 * @param {object|null} item - 칸 안 물건
 */
export function paintSlot(slot, item) {
  const icon = slot.querySelector('.slot-icon');                          // 그림판
  const ctx = icon.getContext('2d');                                      // 그리는 도구
  if (item) {                                                           // 물건이 있으면 그리고, 없으면 비웁니다.
    drawSlotIcon(ctx, item.id, icon.width);                             // 물건 그림을 그림
  } else {                                                              // 아니면
    ctx.clearRect(0, 0, icon.width, icon.height);                       // 빈 칸은 깨끗이 지움
  }
  slot.querySelector('.slot-count').textContent = item && item.count > 1 ? String(item.count) : ''; // 2개 이상이면 개수 (무한 모드면 숨김)
  const wear = slot.querySelector('.slot-durability');                    // 내구도 막대
  const max = item ? getMaxDurability(item.id) : undefined;               // 처음 내구도
  const ratio = max ? item.durability / max : 1;                          // 남은 비율
  wear.classList.toggle('is-shown', Boolean(max) && ratio < 1);           // 닳은 도구만 막대를 보입니다.
  wear.firstChild.style.width = `${Math.round(ratio * 100)}%`;            // 남은 만큼 길이
  wear.firstChild.style.background = `hsl(${Math.round(ratio * 120)}, 85%, 50%)`; // 많으면 초록 → 적으면 빨강
  slot.classList.toggle('is-enchanted', Boolean(item && item.enchants)); // 마법이 걸린 물건은 보라색으로 반짝임
  slot.dataset.label = item ? getStackLabel(item) : '빈 칸'; // 이름과 마법 (마우스를 올리면 나오는 설명)
  slot.title = item ? slot.dataset.label : ''; // 마우스를 올리면 이름이 보임
}

/**
 * 칸 그림판에 블록이나 물건 그림을 그린다.
 * @param {CanvasRenderingContext2D} ctx - 그림판 도구
 * @param {number} itemId - 번호
 * @param {number} size - 그림판 크기(픽셀) 가방 화면은 크기가 달라서 받음
 */
export function drawSlotIcon(ctx, itemId, size = ICON_SIZE) {
  if (isItem(itemId)) drawItemIcon(ctx, itemId, size);                    // 무기·도구 그림 재료·음식도
  else if (getBlockShape(itemId) === 'cross') drawFlatTile(ctx, BLOCK_TYPES[itemId].faces.side, size); // 풀·꽃·횃불은 납작한 그림
  else if (getBlockShape(itemId) === 'fence') drawFenceIcon(ctx, size); // 울타리는 기둥과 가로대 그림 (판자 블록과 헷갈리지 않게)
  else drawBlockIcon(ctx, itemId, size);                  // 나머지 블록은 입체 그림
}

/** 울타리 아이콘: 판자 그림을 잘라 기둥 두 개와 가로대 두 줄을 그린다. */
function drawFenceIcon(ctx, size) {
  ctx.clearRect(0, 0, size, size);                        // 지우고
  ctx.imageSmoothingEnabled = false;                      // 픽셀을 또렷하게
  const tileX = TILE_INDEX.planks * TILE_SIZE_PX;         // 판자 그림 위치
  const unit = size / 16;                                 // 16칸으로 나눈 한 칸
  [[0, 5, 16, 2], [0, 10, 16, 2], [2, 2, 3, 13], [11, 2, 3, 13]].forEach(([x, y, w, h]) => { // 가로대 두 줄, 기둥 두 개
    ctx.drawImage(atlasCanvas, tileX + (x / 16) * TILE_SIZE_PX, (y / 16) * TILE_SIZE_PX, (w / 16) * TILE_SIZE_PX, (h / 16) * TILE_SIZE_PX, x * unit, y * unit, w * unit, h * unit); // 같은 자리 그림을 잘라 씀
  });
}

/**
 * 텍스처 한 칸을 납작하게 그대로 그린다. (풀·꽃·횃불 아이콘)
 */
function drawFlatTile(ctx, tileName, size) {
  ctx.clearRect(0, 0, size, size);                                        // 비우고
  ctx.imageSmoothingEnabled = false;                                      // 픽셀을 또렷하게
  ctx.drawImage(atlasCanvas, TILE_INDEX[tileName] * TILE_SIZE_PX, 0, TILE_SIZE_PX, TILE_SIZE_PX, 2, 2, size - 4, size - 4); // 칸 하나를 크게
}

/**
 * 블록을 비스듬한 정육면체(윗면 + 옆면 두 개)로 그린다.
 */
function drawBlockIcon(ctx, blockId, size) {
  ctx.clearRect(0, 0, size, size);                                        // 비우고
  ctx.imageSmoothingEnabled = false;                                      // 픽셀을 또렷하게
  const faces = BLOCK_TYPES[blockId].faces;                               // 면 그림 이름들
  const side = size / 2 - 2;                                                 // 정육면체 한 변 길이(픽셀) 크기에 맞춤
  const cx = size / 2;                                                    // 가운데 x
  const top = 2;                                                          // 맨 위 y
  const drawFace = (tileName, a, b, c, d, e, f, shade) => {               // 면 하나: 변환 행렬(a~f)로 기울여 그리고 어둡게
    ctx.save();                                                           // 설정 저장
    ctx.setTransform(a, b, c, d, e, f);                                   // 비스듬히 기울입니다.
    ctx.drawImage(atlasCanvas, TILE_INDEX[tileName] * TILE_SIZE_PX, 0, TILE_SIZE_PX, TILE_SIZE_PX, 0, 0, 1, 1); // 16px 칸을 1×1에 그림
    if (shade < 1) {                                                    // 옆면은 어둡게
      ctx.fillStyle = `rgba(0, 0, 0, ${1 - shade})`;                    // 어두운 정도만큼 검은색
      ctx.fillRect(0, 0, 1, 1);                                         // 면 전체에 덧칠
    }
    ctx.restore();                                                        // 설정 되돌림
  };
  const slope = side / 2;                                                        // 비스듬한 면의 세로 기울기
  drawFace(faces.top, side, slope, -side, slope, cx, top, 1);                           // 윗면 (마름모)
  drawFace(faces.front || faces.side, side, slope, 0, side, cx - side, top + slope, 0.72); // 왼쪽 면 화로는 앞면 그림
  drawFace(faces.side, side, -slope, 0, side, cx, top + side, 0.86);                   // 오른쪽 면
}

/**
 * 아래 9칸의 그림·개수·고른 칸 테두리를 다시 그린다.
 */
export function renderHotbar() {
  slotElements.forEach((slot, index) => {                                 // 칸마다
    paintSlot(slot, state.slots[index]);                                  // 그림·개수·내구도 (가방 화면과 같은 함수)
    slot.title = `${index + 1}번: ${slot.dataset.label}`;                 // 마우스를 올리면 보이는 설명
    const isSelected = index === state.selectedSlot;                      // 고른 칸인지
    slot.classList.toggle('is-selected', isSelected);                     // 고른 칸에만 빨간 테두리를 붙입니다.
    slot.setAttribute('aria-current', isSelected ? 'true' : 'false');     // 화면 읽기 프로그램에도 알려 줍니다.
  });
}

/**
 * 칸을 고른다. (숫자키·휠)
 * @param {number} slotIndex - 칸 번호 (0부터)
 */
export function selectInventorySlot(slotIndex) {
  const slotCount = CONFIG.HOTBAR_SIZE;                               // 칸 수입니다.
  state.selectedSlot = (slotIndex + slotCount) % slotCount;           // 범위를 넘으면 반대쪽 끝으로 돌아갑니다. (휠로 돌릴 때)
  state.isEating = false;                                             // 칸을 바꾸면 먹기를 멈춥니다.
  renderHotbar();                                                     // 테두리를 옮깁니다.
  selectedBlockName.textContent = slotElements[state.selectedSlot].dataset.label; // 고른 블록 이름을 보여 주고
  selectedBlockName.classList.remove('is-showing');                   // 효과를 처음부터 다시 시작하려고 뺐다가
  void selectedBlockName.offsetWidth;                                 // (브라우저에 한 번 그리게 해서 애니메이션을 다시 켭니다)
  selectedBlockName.classList.add('is-showing');                      // 다시 붙입니다. → 잠깐 보였다가 사라짐
}

/** 마우스 휠로 칸을 바꾼다. */
export function handleWheel(event) {
  if (!state.isPlaying) return;                                       // 게임 중일 때만
  selectInventorySlot(state.selectedSlot + (event.deltaY > 0 ? 1 : -1)); // 아래로 굴리면 다음 칸, 위로 굴리면 이전 칸
}

/** 고른 칸이 놓을 수 있는 블록이면 그 번호, 아니면 null */
export function getSelectedBlockId() {
  const item = state.slots[state.selectedSlot];                       // 고른 칸 slots
  return item && !isItem(item.id) ? item.id : null;                   // 무기·도구는 놓을 수 없으므로 null 재료·음식도
}

/** 고른 칸의 번호 (빈 칸이면 null) */
export function getSelectedItemId() {
  const item = state.slots[state.selectedSlot];                       // 고른 칸
  return item ? item.id : null;                                       // 빈 칸이면 null
}

/** 고른 칸에서 하나를 쓴다. (블록을 놓거나 음식을 먹을 때) */
export function useSelectedItem() {
  if (state.isCreative) return;                                   // 무한 모드면 그대로
  const item = state.slots[state.selectedSlot];                       // 고른 칸
  if (!item) return;                                                  // 빈 칸이면 끝
  item.count -= 1;                                                    // 하나 줄이고
  if (item.count <= 0) state.slots[state.selectedSlot] = null;        // 다 쓰면 칸을 비웁니다.
  renderHotbar();                                                     // 다시 그리고
  scheduleSave();                                                     // 저장을 예약합니다.
}

/**
 * 고른 칸의 도구를 닳게 한다. 다 닳으면 부서진다.
 * @param {number} amount - 닳는 양 (보통 1)
 */
export function wearSelectedTool(amount = 1) {
  const item = state.slots[state.selectedSlot];                       // 고른 칸
  if (state.isCreative || !item || !isTool(item.id)) return;      // 도구가 아니면 끝
  if (Math.random() < 1 - 1 / (getEnchantLevel(item, 'unbreaking') + 1)) return; // 튼튼함: 1단계면 절반, 2단계면 3번에 2번은 안 닳음
  item.durability -= amount;                                          // 닳고
  if (item.durability <= 0) {                                         // 다 닳았으면
    state.slots[state.selectedSlot] = null;                           // 사라지고
    playEffect('toolBreak');                                          // '쨍' 부서지는 소리
    showMessage(`${getItemName(item.id)}이(가) 부서졌어요`);            // 알려 줍니다.
  }
  renderHotbar();                                                     // 막대를 다시 그리고
  scheduleSave();                                                     // 저장을 예약합니다.
}

// 물건을 넣을 때 칸을 보는 순서: 아래 칸(0~8)을 먼저, 그다음 가방(9~35)
function getFillOrder() {
  return [...state.slots.keys()];                                     // 0부터 차례대로
}

/**
 * 인벤토리에 물건을 넣는다. 같은 물건이 덜 찬 칸에 먼저 쌓고, 남으면 빈 칸에 넣는다.
 * @param {number} id - 블록·물건 번호
 * @param {number} [count=1] - 넣을 개수
 * @param {object} [details] - durability: 도구의 남은 내구도, enchants: 걸린 마법
 * @returns {number} 자리가 없어 못 넣은 개수 (0이면 모두 넣음)
 */
export function addItem(id, count = 1, details = {}) {
  if (!state.isCreative) noticeItem(isItem(id) ? ITEM_TYPES[id].key : BLOCK_TYPES[id].key); // 모험 일지: 얻은 물건
  const limit = getStackLimit(id, CONFIG.STACK_SIZE);                 // 한 칸에 쌓이는 수 (도구는 1)
  let left = count;                                                   // 아직 못 넣은 개수
  for (const index of getFillOrder()) {                               // 같은 물건이 덜 찬 칸에 먼저
    const item = state.slots[index];                                  // 이 칸의 물건
    if (left <= 0) break;                                             // 다 넣었으면 끝
    if (!item || item.id !== id || item.count >= limit) continue;     // 같은 물건이 아니거나 꽉 찼으면 건너뜀
    const moved = Math.min(limit - item.count, left);                 // 들어갈 만큼
    item.count += moved;                                              // 쌓고
    left -= moved;                                                    // 남은 수를 줄입니다.
  }
  for (const index of getFillOrder()) {                               // 그래도 남으면 빈 칸에
    if (left <= 0) break;                                             // 다 넣었으면 멈춥니다.
    if (state.slots[index] !== null) continue;                        // 빈 칸만
    const moved = Math.min(limit, left);                              // 한 칸에 들어갈 만큼
    state.slots[index] = makeStack(id, moved, details);            // 새로 넣고
    left -= moved;                                                    // 넣은 만큼 남은 수가 줄어듭니다.
  }
  if (left < count) {                                                   // 하나라도 넣었으면 다시 그리고 저장
    renderHotbar();                                                     // 아래 칸들을 다시 그림
    scheduleSave();                                                     // 저장을 예약
  }
  return left;                                                        // 못 넣은 개수
}

/** 인벤토리 전체에 그 물건이 몇 개 있는지 센다. */
export function countItem(id) {
  if (state.isCreative) return Infinity;                          // 무한 모드면 언제나 충분
  return state.slots.reduce((sum, item) => sum + (item && item.id === id ? item.count : 0), 0); // 같은 물건 개수를 모두 더함
}

/**
 * 인벤토리에서 물건을 뺀다. 가방 뒤쪽 칸부터 뺀다. (고른 칸이 먼저 비지 않게)
 * @returns {boolean} 다 뺐으면 true (모자라면 아무것도 빼지 않고 false)
 */
export function removeItem(id, count) {
  if (state.isCreative) return true;                              // 무한 모드면 빼지 않음
  if (countItem(id) < count) return false;                            // 모자라면 그대로
  let left = count;                                                   // 더 빼야 하는 수
  for (let index = state.slots.length - 1; index >= 0 && left > 0; index--) { // 뒤 칸부터
    const item = state.slots[index];                                  // 이 칸의 물건
    if (!item || item.id !== id) continue;                            // 같은 물건만
    const taken = Math.min(item.count, left);                         // 이 칸에서 뺄 수
    item.count -= taken;                                              // 칸에서 빼고
    left -= taken;                                                    // 뺄 수가 줄어듭니다.
    if (item.count <= 0) state.slots[index] = null;                   // 다 빠지면 빈 칸
  }
  renderHotbar();                                                     // 다시 그리고
  scheduleSave();                                                     // 저장을 예약합니다.
  return true;                                                        // 됐다고 알려 줍니다.
}

/**
 * 이 물건을 손에 든다. 아래 칸에 있으면 그 칸을 고르고, 없으면 빈 칸(없으면 지금 칸)에 담는다. (크리에이티브 가운데 클릭)
 */
export function holdItem(id) {
  const existing = state.slots.findIndex((item, index) => index < CONFIG.HOTBAR_SIZE && item && item.id === id); // 이미 있는 칸
  if (existing !== -1) {                                                // 있으면 고르기만
    selectInventorySlot(existing);                                      // 그 칸을 고름
    return;                                                             // 여기서 끝
  }
  const empty = state.slots.findIndex((item, index) => index < CONFIG.HOTBAR_SIZE && item === null); // 빈 칸
  const index = state.slots[state.selectedSlot] === null || empty === -1 ? state.selectedSlot : empty; // 담을 칸
  state.slots[index] = makeStack(id, getStackLimit(id, CONFIG.STACK_SIZE)); // 가득 담음
  selectInventorySlot(index);                                   // 고르고
  scheduleSave();                                               // 저장 예약
}

/** 든 물건 하나를 다른 물건으로 바꾼다 (빈 양동이 → 물 양동이). 여러 개면 하나만 바뀌고 가방에 넣는다 */
export function swapSelectedItem(id) {
  if (state.isCreative) return 0;                               // 크리에이티브는 그대로
  const item = state.slots[state.selectedSlot];                 // 든 칸
  if (item && item.count > 1) {                                         // 하나 줄이고 가방에 (못 넣은 수를 돌려줌)
    item.count -= 1;                                                    // 손에서 하나 빼고
    const left = addItem(id, 1);                                        // 가방에 넣음
    renderHotbar();                                                     // 아래 칸들을 다시 그림
    scheduleSave();                                                     // 저장을 예약
    return left;                                                        // 못 넣은 수를 알려 줌
  }
  state.slots[state.selectedSlot] = makeStack(id, 1);           // 하나면 그 자리에서 바꿈
  renderHotbar();                                               // 다시 그림
  scheduleSave();                                               // 저장 예약
  return 0;                                                     // 다 넣음
}
