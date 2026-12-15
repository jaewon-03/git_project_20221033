/**
 * crafting.js  [NEW] 새 파일
 * 역할: E 키로 여는 가방·만들기 화면. 가방 36칸 정리(집기·놓기·나누기)와 만들기 표(제작법)를 맡는다.
 *       작업대·화로가 가까이 있어야 쓸 수 있는 제작법이 있고, 화로는 연료(석탄·나무)를 쓴다.
 * 사용처: input.js(E 키·작업대 우클릭), main.js(처음 연결)
 * NOTE: 제작법은 이 게임에 맞게 직접 정했다. 모양을 맞춰 놓는 대신 재료만 있으면 버튼 하나로 만든다(쉬운 방식).
 */

import { CONFIG } from './config.js'; // [NEW] 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // [NEW] 게임 상태(state.js)에서 가져옵니다.
import { inventoryScreen, bagGrid, bagHotbar, recipeList, stationInfo, cursorItem, showMessage } from './ui.js'; // [NEW] 화면 요소(ui.js)에서 가져옵니다.
import { BLOCK_ID } from './blocks.js'; // [NEW] 블록 종류(blocks.js)에서 가져옵니다.
import { getBlock } from './world.js'; // [NEW] 세계 데이터(world.js)에서 가져옵니다.
import { getIdByKey, getItemName, getStackLimit } from './items.js'; // [NEW] 물건(items.js)에서 가져옵니다.
import { createSlotElement, paintSlot, drawSlotIcon, renderHotbar, addItem, countItem, removeItem } from './inventory.js'; // [NEW] 인벤토리(inventory.js)에서 가져옵니다.
import { scheduleSave } from './storage.js'; // [NEW] 저장(storage.js)에서 가져옵니다.
import { spawnDrop } from './drops.js'; // [NEW] 떨어진 물건(drops.js)에서 가져옵니다.
import { setPlaying, handleStartClick } from './input.js'; // [NEW] 입력(input.js)에서 가져옵니다.
import { playEffect } from './audio.js'; // [NEW] 소리(audio.js)에서 가져옵니다.

// [NEW] 제작법: result [이름, 개수], needs [[이름, 개수], ...], station 'craftingTable'(작업대) | 'furnace'(화로) | 없음(맨손)
export const RECIPES = [
  { result: ['planks', 4], needs: [['wood', 1]] },                                        // [NEW] 나무 → 판자 4
  { result: ['stick', 4], needs: [['planks', 2]] },                                       // [NEW] 판자 2 → 막대기 4
  { result: ['craftingTable', 1], needs: [['planks', 4]] },                               // [NEW] 작업대
  { result: ['torch', 4], needs: [['coal', 1], ['stick', 1]] },                           // [NEW] 횃불 4
  { result: ['woodSword', 1], needs: [['planks', 2], ['stick', 1]], station: 'craftingTable' },   // [NEW] 나무 도구
  { result: ['woodPickaxe', 1], needs: [['planks', 3], ['stick', 2]], station: 'craftingTable' }, // [NEW] 나무 곡괭이
  { result: ['woodAxe', 1], needs: [['planks', 3], ['stick', 2]], station: 'craftingTable' },     // [NEW] 나무 도끼
  { result: ['woodShovel', 1], needs: [['planks', 1], ['stick', 2]], station: 'craftingTable' },  // [NEW] 나무 삽
  { result: ['stoneSword', 1], needs: [['stone', 2], ['stick', 1]], station: 'craftingTable' },   // [NEW] 돌 도구
  { result: ['stonePickaxe', 1], needs: [['stone', 3], ['stick', 2]], station: 'craftingTable' }, // [NEW] 돌 곡괭이
  { result: ['stoneAxe', 1], needs: [['stone', 3], ['stick', 2]], station: 'craftingTable' },     // [NEW] 돌 도끼
  { result: ['stoneShovel', 1], needs: [['stone', 1], ['stick', 2]], station: 'craftingTable' },  // [NEW] 돌 삽
  { result: ['ironSword', 1], needs: [['ironIngot', 2], ['stick', 1]], station: 'craftingTable' },   // [NEW] 철 도구
  { result: ['ironPickaxe', 1], needs: [['ironIngot', 3], ['stick', 2]], station: 'craftingTable' }, // [NEW] 철 곡괭이
  { result: ['ironAxe', 1], needs: [['ironIngot', 3], ['stick', 2]], station: 'craftingTable' },     // [NEW] 철 도끼
  { result: ['ironShovel', 1], needs: [['ironIngot', 1], ['stick', 2]], station: 'craftingTable' },  // [NEW] 철 삽
  { result: ['bow', 1], needs: [['stick', 3], ['string', 3]], station: 'craftingTable' },  // [NEW] 활
  { result: ['arrow', 4], needs: [['stick', 1], ['feather', 1], ['stone', 1]], station: 'craftingTable' }, // [NEW] 화살 4 (돌 촉)
  { result: ['furnace', 1], needs: [['stone', 8]], station: 'craftingTable' },            // [NEW] 화로
  { result: ['bed', 1], needs: [['planks', 3], ['wool', 3]], station: 'craftingTable' },  // [NEW] 침대
  { result: ['glass', 1], needs: [['sand', 1]], station: 'furnace' },                     // [NEW] 모래를 녹여 유리
  { result: ['ironIngot', 1], needs: [['ironOre', 1]], station: 'furnace' },              // [NEW] 철 광석을 녹여 철 주괴
  { result: ['cookedMeat', 1], needs: [['rawMeat', 1]], station: 'furnace' },             // [NEW] 고기 굽기
  { result: ['brick', 1], needs: [['dirt', 1]], station: 'furnace' },                     // [NEW] 흙을 구워 벽돌
  { result: ['coal', 1], needs: [['wood', 1]], station: 'furnace' },                      // [NEW] 나무를 구워 숯(석탄)
];
const FUEL_VALUES = [['coal', 8], ['wood', 2], ['planks', 1]];  // [NEW] 화로 연료: 하나로 몇 번 구울 수 있는지 (앞에서부터 씀)
const STATION_NAMES = { craftingTable: '작업대', furnace: '화로' }; // [NEW] 작업 장소 이름

const BAG_ICON = 40;          // [NEW] 가방 칸 그림 크기(픽셀)
const bagSlots = [];          // [NEW] 가방 화면 칸 요소 36개 (번호 = 인벤토리 칸 번호)
let cursorStack = null;       // [NEW] 마우스로 집어 든 물건 (없으면 null)
let hoveredIndex = null;      // [NEW] 마우스를 올린 칸 번호 (숫자키로 아래 칸과 바꾸기)
let cursorSlot = null;        // [NEW] 집은 물건을 그리는 칸 요소 (마우스를 따라다님)

/**
 * [NEW] 가방 화면 칸을 만들고 마우스 이벤트를 연결한다. (처음 한 번)
 */
export function createInventoryScreen() {
  for (let index = 0; index < CONFIG.INVENTORY_SIZE; index++) {   // [NEW] 36칸
    const slot = createSlotElement(BAG_ICON);                      // [NEW] 칸 하나
    slot.dataset.index = String(index);                            // [NEW] 몇 번 칸인지
    (index < CONFIG.HOTBAR_SIZE ? bagHotbar : bagGrid).appendChild(slot); // [NEW] 0~8은 아래 줄, 나머지는 가방
    bagSlots.push(slot);                                           // [NEW] 목록에 넣습니다.
    slot.addEventListener('mousedown', (event) => handleSlotClick(event, index)); // [NEW] 누르면 집기·놓기
    slot.addEventListener('mouseenter', () => { hoveredIndex = index; }); // [NEW] 올린 칸 기억
    slot.addEventListener('mouseleave', () => { hoveredIndex = null; }); // [NEW] 마우스가 칸을 벗어나면 잊습니다.
  }
  cursorSlot = createSlotElement(BAG_ICON);                        // [NEW] 집은 물건용 칸 (칸과 같은 모양)
  cursorItem.appendChild(cursorSlot);                              // [NEW] 따라다니는 상자에 넣습니다.
  inventoryScreen.addEventListener('mousemove', moveCursorItem);   // [NEW] 집은 물건이 마우스를 따라다닙니다.
  recipeList.addEventListener('click', handleRecipeClick);         // [NEW] 제작법 버튼
}

/** [NEW] 가방 화면을 연다. (E 키 또는 작업대·화로 우클릭) */
export function openInventory() {
  if (!state.isPlaying || state.isGameOver) return;                // [NEW] 게임 중일 때만
  state.isInventoryOpen = true;                                    // [NEW] 열렸다고 기억 (setPlaying이 일시정지 화면을 띄우지 않게 먼저)
  inventoryScreen.classList.remove('is-hidden');                   // [NEW] 보입니다.
  renderInventoryScreen();                                         // [NEW] 칸과 제작법을 그립니다.
  if (document.pointerLockElement) document.exitPointerLock();     // [NEW] 마우스 잠금을 풀어 칸을 누를 수 있게 (잠금이 풀리면 게임이 멈춤)
  else setPlaying(false);                                          // [NEW] 잠금 없이 하는 중이면 직접 멈춥니다.
  playEffect('click');                                             // [NEW] '딸깍'
}

/**
 * [NEW] 가방 화면을 닫고 게임으로 돌아간다.
 * @param {boolean} [resume=true] - 바로 이어서 할지. Esc로 닫으면 false (브라우저가 Esc 뒤 바로 마우스 잠금을 막아서 일시정지 화면을 보임)
 */
export function closeInventory(resume = true) {
  if (cursorStack) {                                               // [NEW] 집은 물건이 있으면
    const left = addItem(cursorStack.id, cursorStack.count, cursorStack.durability); // [NEW] 가방에 되돌리고
    if (left > 0) dropNearPlayer(cursorStack.id, left, cursorStack.durability); // [NEW] 자리가 없으면 발밑에 떨어뜨립니다.
    cursorStack = null;                                            // [NEW] 비웁니다.
  }
  state.isInventoryOpen = false;                                   // [NEW] 닫혔다고 기억
  inventoryScreen.classList.add('is-hidden');                      // [NEW] 숨깁니다.
  renderHotbar();                                                  // [NEW] 아래 칸을 맞추고
  scheduleSave();                                                  // [NEW] 저장을 예약합니다.
  if (resume) handleStartClick();                                  // [NEW] 다시 마우스를 잠그고 게임을 이어 갑니다.
  else setPlaying(false);                                          // [NEW] 아니면 일시정지 화면 (클릭하면 이어서)
}

/** [NEW] 플레이어 발밑에 물건을 떨어뜨린다. */
function dropNearPlayer(id, count, durability) {
  spawnDrop(id, count, state.position.x, state.position.y + 1, state.position.z, durability); // [NEW] 가슴 높이에서 떨어뜨림
}

/** [NEW] 가방 칸·제작법·집은 물건을 모두 다시 그린다. */
export function renderInventoryScreen() {
  bagSlots.forEach((slot, index) => paintSlot(slot, state.slots[index])); // [NEW] 칸마다 그림·개수
  paintCursor();                                                   // [NEW] 집은 물건
  renderRecipes();                                                 // [NEW] 제작법 목록
  renderHotbar();                                                  // [NEW] 아래 칸도 같이
}

// ----- [NEW] 칸 누르기: 집기·놓기·바꾸기·나누기 -----

/**
 * [NEW] 칸을 눌렀을 때. 왼쪽: 집기·놓기·합치기·바꾸기 / 오른쪽: 반 집기·하나 놓기 / Shift+왼쪽: 아래 칸 ↔ 가방 옮기기
 */
function handleSlotClick(event, index) {
  event.preventDefault();                                          // [NEW] 글자 선택 같은 기본 동작을 막습니다.
  const slots = state.slots;                                       // [NEW] 인벤토리 칸
  const item = slots[index];                                       // [NEW] 누른 칸의 물건
  if (event.button === 0 && event.shiftKey && item) quickMove(index); // [NEW] Shift: 반대쪽으로 바로 옮기기
  else if (event.button === 0) {                                   // [NEW] 왼쪽 버튼
    if (!cursorStack) { cursorStack = item; slots[index] = null; } // [NEW] 손이 비었으면 통째로 집기
    else if (!item) { slots[index] = cursorStack; cursorStack = null; } // [NEW] 빈 칸이면 내려놓기
    else if (item.id === cursorStack.id && item.count < getStackLimit(item.id, CONFIG.STACK_SIZE)) { // [NEW] 같은 물건이면 합치기
      const moved = Math.min(getStackLimit(item.id, CONFIG.STACK_SIZE) - item.count, cursorStack.count); // [NEW] 들어갈 만큼
      item.count += moved;                                         // [NEW] 칸 수를 늘리고
      cursorStack.count -= moved;                                  // [NEW] 손에 든 수를 줄입니다.
      if (cursorStack.count <= 0) cursorStack = null;              // [NEW] 다 들어가면 손이 빔
    } else { slots[index] = cursorStack; cursorStack = item; }     // [NEW] 다른 물건이면 서로 바꾸기
  } else if (event.button === 2) {                                 // [NEW] 오른쪽 버튼
    if (!cursorStack && item) {                                    // [NEW] 손이 비었으면 반을 집기
      const half = Math.ceil(item.count / 2);                      // [NEW] 반 (홀수면 하나 더)
      cursorStack = { ...item, count: half };                      // [NEW] 집고
      item.count -= half;                                          // [NEW] 칸에서 빼기
      if (item.count <= 0) slots[index] = null;                    // [NEW] 다 집었으면 칸을 비웁니다.
    } else if (cursorStack && (!item || (item.id === cursorStack.id && item.count < getStackLimit(item.id, CONFIG.STACK_SIZE)))) { // [NEW] 하나만 놓을 수 있으면
      if (item) item.count += 1;                                   // [NEW] 같은 물건 칸에 하나
      else slots[index] = { ...cursorStack, count: 1 };            // [NEW] 빈 칸에 하나
      cursorStack.count -= 1;                                      // [NEW] 손에 든 수를 하나 줄이고
      if (cursorStack.count <= 0) cursorStack = null;              // [NEW] 다 내려놓았으면 손을 비웁니다.
    }
  }
  playEffect('click');                                             // [NEW] '딸깍'
  moveCursorItem(event);                                           // [NEW] 집은 물건을 마우스 자리로
  renderInventoryScreen();                                         // [NEW] 다시 그리기 (제작법도 재료가 바뀜)
  scheduleSave();                                                  // [NEW] 저장 예약
}

/** [NEW] 아래 칸(0~8)의 물건은 가방으로, 가방 물건은 아래 칸으로 옮긴다. */
function quickMove(index) {
  const item = state.slots[index];                                 // [NEW] 옮길 물건
  const toHotbar = index >= CONFIG.HOTBAR_SIZE;                    // [NEW] 가방 → 아래 칸인지
  const start = toHotbar ? 0 : CONFIG.HOTBAR_SIZE;                 // [NEW] 받을 쪽 첫 칸
  const end = toHotbar ? CONFIG.HOTBAR_SIZE : CONFIG.INVENTORY_SIZE; // [NEW] 받을 쪽 끝
  const limit = getStackLimit(item.id, CONFIG.STACK_SIZE);         // [NEW] 한 칸에 쌓이는 수
  for (let i = start; i < end && item.count > 0; i++) {            // [NEW] 같은 물건 칸에 먼저 합치고
    const other = state.slots[i];                                  // [NEW] 다른 칸
    if (!other || other.id !== item.id || other.count >= limit) continue; // [NEW] 같은 물건이 아니거나 가득 찼으면 건너뜁니다.
    const moved = Math.min(limit - other.count, item.count);       // [NEW] 옮길 수 있는 수
    other.count += moved;                                          // [NEW] 그 칸은 늘고
    item.count -= moved;                                           // [NEW] 이 칸은 줄어듭니다.
  }
  const empty = state.slots.findIndex((other, i) => i >= start && i < end && other === null); // [NEW] 남으면 빈 칸에
  if (item.count > 0 && empty !== -1) { state.slots[empty] = item; state.slots[index] = null; } // [NEW] 통째로 옮기기
  else if (item.count <= 0) state.slots[index] = null;             // [NEW] 다 합쳐졌으면 빈 칸
}

/**
 * [NEW] 가방 화면에서 숫자키를 누르면 마우스를 올린 칸과 그 번호의 아래 칸을 바꾼다.
 * @returns {boolean} 처리했으면 true
 */
export function handleInventoryKey(event) {
  const slotNumber = Number(event.code.replace('Digit', ''));      // [NEW] 'Digit3' → 3
  if (hoveredIndex === null || !(slotNumber >= 1 && slotNumber <= CONFIG.HOTBAR_SIZE)) return false; // [NEW] 칸 위가 아니거나 숫자키가 아니면 안 함
  const target = slotNumber - 1;                                   // [NEW] 아래 칸 번호
  [state.slots[hoveredIndex], state.slots[target]] = [state.slots[target], state.slots[hoveredIndex]]; // [NEW] 서로 바꿉니다.
  renderInventoryScreen();                                         // [NEW] 다시 그리고
  scheduleSave();                                                  // [NEW] 저장 예약
  return true;                                                     // [NEW] 됐다고 알려 줍니다.
}

/** [NEW] 집은 물건 그림을 마우스 옆으로 옮긴다. */
function moveCursorItem(event) {
  cursorItem.style.left = `${event.clientX - BAG_ICON / 2}px`;     // [NEW] 마우스 가운데에
  cursorItem.style.top = `${event.clientY - BAG_ICON / 2}px`;      // [NEW] 마우스를 따라 세로 위치
}

/** [NEW] 집은 물건 그림을 그린다. (없으면 숨김) */
function paintCursor() {
  cursorItem.classList.toggle('is-hidden', !cursorStack);          // [NEW] 집은 게 없으면 숨김
  if (cursorStack) paintSlot(cursorSlot, cursorStack);             // [NEW] 칸과 같은 방식으로 그림
}

// ----- [NEW] 만들기 -----

/** [NEW] 플레이어 둘레(CONFIG.STATION_DISTANCE)에 작업대·화로가 있는지 찾는다. */
export function findNearbyStations() {
  const found = { craftingTable: false, furnace: false };          // [NEW] 처음엔 없음
  const r = CONFIG.STATION_DISTANCE;                               // [NEW] 찾는 거리
  const px = Math.floor(state.position.x);                         // [NEW] 플레이어 칸
  const py = Math.floor(state.position.y);                         // [NEW] 플레이어 발 높이
  const pz = Math.floor(state.position.z);                         // [NEW] 플레이어 z 칸
  for (let dy = -r; dy <= r; dy++) {                               // [NEW] 둘레 칸을 모두 봅니다. (9×9×9, 열 때만 하므로 괜찮음)
    for (let dz = -r; dz <= r; dz++) {                             // [NEW] 하나씩 돌며
      for (let dx = -r; dx <= r; dx++) {                           // [NEW] 하나씩 돌며
        const blockId = getBlock(px + dx, py + dy, pz + dz);       // [NEW] 그 칸의 블록
        if (blockId === BLOCK_ID.craftingTable) found.craftingTable = true; // [NEW] 작업대
        if (blockId === BLOCK_ID.furnace) found.furnace = true;    // [NEW] 화로
      }
    }
  }
  return found;                                                    // [NEW] 결과를 돌려줍니다.
}

/** [NEW] 제작법 재료 중 그 물건이 몇 개 필요한지 */
function getNeededCount(recipe, key) {
  const need = recipe.needs.find(([needKey]) => needKey === key);  // [NEW] 이 재료가 몇 개 필요한지 찾습니다.
  return need ? need[1] : 0;                                       // [NEW] 결과를 돌려줍니다.
}

/** [NEW] 화로 연료로 쓸 물건 (재료로 쓸 몫은 빼고 남는 것 중에서). 연료가 남아 있으면 null이어도 됨 */
function findFuel(recipe) {
  return FUEL_VALUES.find(([key]) => countItem(getIdByKey(key)) > getNeededCount(recipe, key)) || null; // [NEW] 앞에서부터 남는 연료
}

/** [NEW] 지금 만들 수 있는지와 못 만드는 이유 */
function checkRecipe(recipe, stations) {
  if (recipe.station && !stations[recipe.station]) return { ok: false, reason: `${STATION_NAMES[recipe.station]} 근처에서` }; // [NEW] 장소가 없으면
  const lacking = recipe.needs.some(([key, count]) => countItem(getIdByKey(key)) < count); // [NEW] 모자란 재료가 있는지
  if (lacking) return { ok: false, reason: '재료 부족' };          // [NEW] 모자라면 못 만든다고 알려 줍니다.
  if (recipe.station === 'furnace' && state.furnaceFuel < 1 && !findFuel(recipe) && !CONFIG.CREATIVE_MODE) return { ok: false, reason: '연료 부족' }; // [NEW] 화로는 연료도
  return { ok: true, reason: '' };                                 // [NEW] 만들 수 있음
}

/** [NEW] 제작법 목록을 그린다. 만들 수 있는 것을 위로. */
function renderRecipes() {
  const stations = findNearbyStations();                           // [NEW] 가까운 작업 장소
  stationInfo.textContent = `작업대 ${stations.craftingTable ? '✔' : '✖'} · 화로 ${stations.furnace ? '✔' : '✖'} · 화로 연료 ${state.furnaceFuel}번`; // [NEW] 위쪽 안내
  const rows = RECIPES.map((recipe, index) => ({ recipe, index, check: checkRecipe(recipe, stations) })); // [NEW] 제작법마다 확인
  rows.sort((a, b) => Number(b.check.ok) - Number(a.check.ok));     // [NEW] 만들 수 있는 것을 위로 (순서는 그대로 유지)
  recipeList.innerHTML = '';                                       // [NEW] 비우고
  rows.forEach(({ recipe, index, check }) => {                     // [NEW] 줄마다
    const [key, count] = recipe.result;                            // [NEW] 결과
    const id = getIdByKey(key);                                    // [NEW] 결과 번호
    const item = document.createElement('li');                     // [NEW] 줄
    const button = document.createElement('button');               // [NEW] 누르는 버튼
    button.type = 'button';                                        // [NEW] 그냥 버튼 (제출 아님)
    button.className = 'recipe';                                   // [NEW] 버튼 모양 클래스
    button.dataset.index = String(index);                          // [NEW] 몇 번 제작법인지
    button.disabled = !check.ok;                                   // [NEW] 못 만들면 흐리게
    const icon = document.createElement('canvas');                 // [NEW] 결과 그림
    icon.width = 32;                                               // [NEW] 아이콘 너비
    icon.height = 32;                                              // [NEW] 아이콘 높이
    drawSlotIcon(icon.getContext('2d'), id, 32);                   // [NEW] 만들 물건 그림을 그립니다.
    const text = document.createElement('span');                   // [NEW] 글자 묶음
    text.className = 'recipe-text';                                // [NEW] 글자 묶음 클래스
    const name = document.createElement('strong');                 // [NEW] 이름 ×개수
    name.textContent = `${getItemName(id)}${count > 1 ? ` ×${count}` : ''}`; // [NEW] 글자를 넣습니다.
    const needs = document.createElement('small');                 // [NEW] 재료
    needs.textContent = recipe.needs.map(([needKey, needCount]) => `${getItemName(getIdByKey(needKey))} ${needCount}`).join(' · ') // [NEW] "판자 3 · 막대기 2"
      + (recipe.station ? ` · ${STATION_NAMES[recipe.station]}` : '') + (check.ok ? '' : ` (${check.reason})`); // [NEW] 장소와 못 만드는 이유
    text.append(name, needs);                                      // [NEW] 화면 요소에 붙입니다.
    button.append(icon, text);                                     // [NEW] 화면 요소에 붙입니다.
    item.appendChild(button);                                      // [NEW] 화면 요소에 붙입니다.
    recipeList.appendChild(item);                                  // [NEW] 화면 요소에 붙입니다.
  });
}

/** [NEW] 제작법 버튼을 눌렀을 때: 한 번 만든다. Shift를 누르면 재료가 되는 만큼 여러 번(최대 64번). */
function handleRecipeClick(event) {
  const button = event.target.closest('.recipe');                  // [NEW] 누른 버튼
  if (!button || button.disabled) return;                          // [NEW] 못 만들면 끝
  const recipe = RECIPES[Number(button.dataset.index)];            // [NEW] 그 제작법
  const times = event.shiftKey ? 64 : 1;                           // [NEW] 몇 번 만들지
  let made = 0;                                                    // [NEW] 실제로 만든 횟수
  for (let i = 0; i < times; i++) {                                // [NEW] 하나씩 돌며
    if (!checkRecipe(recipe, findNearbyStations()).ok) break;      // [NEW] 재료가 떨어지면 멈춤
    craftOnce(recipe);                                             // [NEW] 하나 만들기
    made += 1;                                                     // [NEW] 만든 횟수를 셉니다.
  }
  if (made > 0) playEffect(recipe.station === 'furnace' ? 'smelt' : 'craft'); // [NEW] 만드는 소리
  renderInventoryScreen();                                         // [NEW] 다시 그리기
}

/** [NEW] 제작법을 한 번 실행한다. (재료 빼기 → 연료 쓰기 → 결과 넣기) */
export function craftOnce(recipe) {
  recipe.needs.forEach(([key, count]) => removeItem(getIdByKey(key), count)); // [NEW] 재료를 빼고
  if (recipe.station === 'furnace' && !CONFIG.CREATIVE_MODE) {     // [NEW] 화로면 연료를 씁니다.
    if (state.furnaceFuel < 1) {                                   // [NEW] 남은 연료가 없으면
      const [fuelKey, value] = findFuel({ needs: [] });             // [NEW] 연료 하나를 넣고 (재료는 이미 뺐음)
      removeItem(getIdByKey(fuelKey), 1);                          // [NEW] 연료 하나를 씁니다.
      state.furnaceFuel += value;                                  // [NEW] 그만큼 구울 수 있음
    }
    state.furnaceFuel -= 1;                                        // [NEW] 한 번 굽고
  }
  const [key, count] = recipe.result;                              // [NEW] 결과
  const id = getIdByKey(key);                                      // [NEW] 결과 물건 번호
  const left = addItem(id, count);                                 // [NEW] 가방에 넣고
  if (left > 0) { dropNearPlayer(id, left); showMessage('가방이 꽉 차서 발밑에 떨어뜨렸어요'); } // [NEW] 자리가 없으면 발밑에
  scheduleSave();                                                  // [NEW] 저장 예약
}
