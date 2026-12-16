/**
 * creative.js
 * 역할: 크리에이티브 모드를 켜고 끄고, E 화면에 모든 블록·물건을 골라 담는 목록을 그린다.
 *       물건 무한, 바로 부수기, 날기, 다치지 않기는 각 파일이 state.isCreative를 보고 정한다.
 * 사용처: input.js(G 키·모드 버튼), crafting.js(가방 화면), storage.js(저장한 모드 되돌리기), main.js
 */

import { state } from './state.js'; // 현재 상태(state.js)에서 가져옵니다.
import { renderDifficulty } from './difficulty.js'; // 난이도 설명
import { BLOCK_TYPES, BLOCK_ID } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다.
import { ITEM_TYPES, isItem, getItemName } from './items.js'; // 물건(items.js)에서 가져옵니다.
import { createSlotElement, drawSlotIcon, renderHotbar } from './inventory.js'; // 칸 그림(inventory.js)에서 가져옵니다.
import { savePlayer } from './storage.js'; // 저장(storage.js)에서 가져옵니다.
import { playEffect } from './audio.js'; // 소리(audio.js)에서 가져옵니다.
import { getBoss, getBossWords } from './boss-info.js'; // 보스 정보(boss-info.js)에서 가져옵니다.
import { renderWarpPanel } from './warp.js'; // 이동·보스 탭(warp.js)에서 가져옵니다.
import { showMessage, modeButton, paletteTabs, paletteGrid, paletteHelp, warpPanel, creativeSection } from './ui.js'; // 화면 요소(ui.js)에서 가져옵니다.

// 손에 들 수 없는 블록 (물·용암은 양동이로, 문·사다리·밀은 물건으로 놓음)
const HIDDEN_BLOCKS = new Set(['air', 'water', 'lava', 'farmland', 'wheat0', 'wheat1', 'wheat2', 'wheat3', 'hellPortalX', 'hellPortalZ', 'starPortal']);
// 자연에서 나는 블록 (나머지 블록은 '건축' 탭)
const NATURE_BLOCKS = new Set(['grass', 'dirt', 'stone', 'deepStone', 'wood', 'snow', 'sand', 'leaves', 'tallGrass', 'flowerRed', 'flowerYellow', 'mushroom', 'sapling', 'bedrock', 'hellRock', 'glowRock', 'mireSand', 'basalt', 'obsidian', 'voidStone', 'mossBrick', 'spawner', 'hotStone', 'emberMoss', 'emberShroom', 'voidFlower']); // '자연·광석' 탭에 넣을 블록
const TOOL_KINDS = new Set(['sword', 'pickaxe', 'axe', 'shovel', 'hoe', 'bow', 'armor', 'lighter', 'bucket', 'compass', 'ammo', 'pearl', 'eye', 'rod', 'shield', 'staff', 'boomerang', 'potion']); // 도구 탭에 넣을 종류

/** 블록·물건이 들어갈 탭 이름. 목록에 없으면 null */
function getTab(id) {
  const type = isItem(id) ? ITEM_TYPES[id] : BLOCK_TYPES[id];   // 종류
  if (!isItem(id)) {                                            // 블록
    if (HIDDEN_BLOCKS.has(type.key) || type.door || type.gate || type.key.startsWith('ladder')) return null; // 못 드는 블록
    return NATURE_BLOCKS.has(type.key) || type.key.endsWith('Ore') ? 'nature' : 'build'; // 자연 또는 건축
  }
  if (type.kind === 'egg') return 'egg';                        // 소환 알
  return TOOL_KINDS.has(type.kind) ? 'tool' : 'material';       // 도구 또는 재료·음식
}

const TABS = [['build', '건축'], ['nature', '자연·광석'], ['tool', '도구·갑옷'], ['material', '재료·음식'], ['egg', '소환 알'], ['warp', '🌀 이동·보스']]; // 탭 순서와 이름
let activeTab = 'build';                                        // 지금 탭
let lastItemTab = 'build';                                      // 마지막으로 본 물건 탭 (이동한 뒤에는 이 탭으로 돌아옴)
let closeScreen = () => {};                                     // 가방 화면을 닫는 함수 (crafting.js가 넣어 줌)

/** 탭에 들어갈 번호 목록 */
export function getPaletteIds(tab) {
  const ids = [...BLOCK_TYPES.keys(), ...Object.keys(ITEM_TYPES).map(Number)]; // 모든 블록과 물건
  return ids.filter((id) => getTab(id) === tab);                // 그 탭 것만
}

/**
 * 고르는 목록을 만든다.
 * @param {(event: MouseEvent, id: number) => void} onPick - 칸을 눌렀을 때 부를 함수 (crafting.js)
 * @param {() => void} onClose - 가방 화면을 닫고 게임으로 돌아가는 함수 (crafting.js)
 */
export function createPalette(onPick, onClose) {
  closeScreen = onClose;                                        // 이동 단추가 씀
  TABS.forEach(([tab, label]) => {                              // 탭마다
    const button = document.createElement('button');            // 탭 단추
    button.type = 'button';                                     // 보통 단추
    button.className = 'palette-tab';                           // 모양
    button.textContent = label;                                 // 이름
    button.dataset.tab = tab;                                   // 어느 탭인지
    button.addEventListener('click', () => {                    // 누르면 바꿈
      selectTab(tab);                                           // 그 탭을 고르고
      paletteGrid.scrollTop = 0;                                // 맨 위부터 보이게
      renderPalette();                                          // 물건 목록을 다시 그림
      playEffect('click');                                      // 딸깍 소리
    });
    paletteTabs.appendChild(button);                            // 화면에 넣음
  });
  paletteGrid.addEventListener('mousedown', (event) => {        // 목록을 누르면
    const slot = event.target.closest('.inventory-slot');       // 누른 칸
    onPick(event, slot ? Number(slot.dataset.id) : null);       // 물건 번호를 알려 줌 (빈 곳이면 null)
  });
}

/** 탭을 고른다 */
function selectTab(tab) {
  activeTab = tab;                                              // 바꾸고
  if (tab !== 'warp') lastItemTab = tab;                        // 물건 탭이면 기억
}

/** 다음에 열 때 이동·보스 탭이 먼저 보이게 한다 (T 키) */
export function showWarpTab() {
  selectTab('warp');                                            // 이동 탭
}

/** 지금 탭의 목록을 그린다 */
export function renderPalette() {
  [...paletteTabs.children].forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.tab === activeTab))); // 고른 탭 표시
  const isWarp = activeTab === 'warp';                          // 이동·보스 탭인지
  paletteGrid.classList.toggle('is-hidden', isWarp);            // 물건 칸은 숨기고
  paletteHelp.classList.toggle('is-hidden', isWarp);            // 물건 설명도
  warpPanel.classList.toggle('is-hidden', !isWarp);             // 이동 단추를 보임
  if (isWarp) {                                                 // 누르면 닫고 물건 탭으로 되돌림
    renderWarpPanel(() => {                                     // 이동 단추들을 그리고, 누르면
      closeScreen();                                            // 화면을 닫음
      selectTab(lastItemTab);                                   // 보던 물건 탭으로
    });
    return;                                                     // 여기서 끝
  }
  if (paletteGrid.dataset.tab === activeTab) return;            // 이미 그렸으면 끝 (PERF)
  paletteGrid.dataset.tab = activeTab;                          // 그린 탭을 기억
  paletteGrid.innerHTML = '';                                   // 비우고
  getPaletteIds(activeTab).forEach((id) => {                    // 하나씩
    const slot = createSlotElement(40);                         // 칸
    slot.dataset.id = String(id);                               // 번호
    slot.title = getItemName(id);                               // 이름 (마우스를 올리면)
    const icon = slot.querySelector('.slot-icon');              // 그림판
    drawSlotIcon(icon.getContext('2d'), id, icon.width);        // 그림
    paletteGrid.appendChild(slot);                              // 넣음
  });
}

/** 모드에 맞춰 화면(막대·단추·가방)을 바꾼다 */
export function applyMode() {
  document.body.classList.toggle('is-creative', state.isCreative); // 체력·배고픔 막대 숨기기는 CSS가 맡음
  creativeSection.classList.toggle('is-hidden', !state.isCreative); // 물건 목록
  modeButton.textContent = state.isCreative ? '🛠️ 크리에이티브 모드 · 눌러서 서바이벌로' : '⚔️ 서바이벌 모드 · 눌러서 크리에이티브로'; // 단추 글
  modeButton.setAttribute('aria-pressed', String(state.isCreative)); // 켜짐 상태
  renderDifficulty();                                           // 난이도 설명도 모드에 맞게
}

/** 크리에이티브 ↔ 서바이벌 */
export function toggleCreative() {
  state.isCreative = !state.isCreative;                         // 바꾸고
  state.isFlying = false;                                       // 날기는 끔
  state.fallStartY = state.position.y;                          // 바꾼 순간 높이에서 떨어진 것으로
  state.isSafeLanding = !state.isCreative && !state.isOnGround; // 날다가 서바이벌로 바꾸면 첫 착지는 안전
  applyMode();                                                  // 화면에 반영
  renderHotbar();                                               // 아래 칸도
  savePlayer();                                                 // 기억
  playEffect('levelUp');                                        // 소리
  const boss = getBoss();                                       // 가까이 있는 보스
  if (state.isCreative) showMessage('크리에이티브 모드 · E로 물건 고르기 · Space 두 번 날기'); // 안내
  else if (boss) showMessage(`⚔️ 서바이벌 모드 · ${getBossWords(boss.kind).subject} 덤벼요!${boss.isGuardian ? '\n기둥 위 회복 수정을 먼저 깨요' : ''}`, 4); // 보스가 있으면 싸움 시작
  else showMessage('서바이벌 모드');                              // 보통 안내
}

/** 가운데 클릭: 조준한 블록을 손에 든다 (크리에이티브) */
export function getPickId(blockId) {
  const type = BLOCK_TYPES[blockId];                            // 블록
  const itemKey = type.door ? 'door' : type.gate ? 'fenceGate' : type.key.startsWith('ladder') ? 'ladder' : type.key.startsWith('wheat') ? 'seeds' : null; // 물건으로 놓는 블록
  if (itemKey) return Number(Object.keys(ITEM_TYPES).find((id) => ITEM_TYPES[id].key === itemKey)); // 그 물건
  return HIDDEN_BLOCKS.has(type.key) || blockId === BLOCK_ID.air ? null : blockId; // 블록 그대로
}
