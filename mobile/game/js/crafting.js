/**
 * crafting.js  새 파일
 * 역할: E 키로 여는 가방·만들기 화면. 가방 36칸 정리(집기·놓기·나누기)와 만들기 표(제작법)를 맡는다.
 *       작업대·화로가 가까이 있어야 쓸 수 있는 제작법이 있고, 화로는 연료(석탄·나무)를 쓴다.
 * 사용처: input.js(E 키·작업대 우클릭), main.js(처음 연결)
 * NOTE: 제작법은 이 게임에 맞게 직접 정했다. 모양을 맞춰 놓는 대신 재료만 있으면 버튼 하나로 만든다(쉬운 방식).
 */

import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { inventoryScreen, bagGrid, bagHotbar, recipeList, stationInfo, cursorItem, showMessage, chestSection, chestGrid, armorGrid, enchantSection, enchantSlotBox, enchantOptions, tradeSection, tradeList } from './ui.js'; // [NEW] 화면 요소(ui.js)에서 가져옵니다.
import { BLOCK_ID, BLOCK_TYPES } from './blocks.js'; // [NEW] 블록 종류(blocks.js)에서 가져옵니다.
import { getBlock } from './world.js'; // 세계 데이터(world.js)에서 가져옵니다.
import { getIdByKey, getItemName, getStackLimit, isArmor, isItem, ITEM_TYPES, ARMOR_SLOT_NAMES } from './items.js'; // [NEW] 물건(items.js)에서 가져옵니다.
import { createSlotElement, paintSlot, drawSlotIcon, renderHotbar, addItem, countItem, removeItem, makeStack } from './inventory.js'; // 인벤토리(inventory.js)에서 가져옵니다.
import { scheduleSave } from './storage.js'; // 저장(storage.js)에서 가져옵니다.
import { spawnDrop } from './drops.js'; // 떨어진 물건(drops.js)에서 가져옵니다.
import { setPlaying, handleStartClick } from './input.js'; // 입력(input.js)에서 가져옵니다.
import { playEffect } from './audio.js'; // 소리(audio.js)에서 가져옵니다.
import { getChestSlots } from './chests.js'; // 상자(chests.js)에서 가져옵니다.
import { enchantSlots, isEnchantable, renderEnchantOptions, enchantItem } from './enchanting.js'; // 마법부여(enchanting.js)에서 가져옵니다.
import { createPalette, renderPalette } from './creative.js'; // 크리에이티브 물건 목록(creative.js)에서 가져옵니다.
import { endTrade, renderTrades, handleTradeClick } from './villagers.js'; // [NEW] 주민과 거래
import { noticeItem } from './journal.js'; // [NEW] 모험 일지

// 제작법: result [이름, 개수], needs [[이름, 개수], ...], station 'craftingTable'(작업대) | 'furnace'(화로) | 없음(맨손)
export const RECIPES = [
  { result: ['planks', 4], needs: [['wood', 1]] },                                        // 나무 → 판자 4
  { result: ['stick', 4], needs: [['planks', 2]] },                                       // 판자 2 → 막대기 4
  { result: ['craftingTable', 1], needs: [['planks', 4]] },                               // 작업대
  { result: ['torch', 4], needs: [['coal', 1], ['stick', 1]] },                           // 횃불 4
  { result: ['woodSword', 1], needs: [['planks', 2], ['stick', 1]], station: 'craftingTable' },   // 나무 도구
  { result: ['woodPickaxe', 1], needs: [['planks', 3], ['stick', 2]], station: 'craftingTable' }, // 나무 곡괭이
  { result: ['woodAxe', 1], needs: [['planks', 3], ['stick', 2]], station: 'craftingTable' },     // 나무 도끼
  { result: ['woodShovel', 1], needs: [['planks', 1], ['stick', 2]], station: 'craftingTable' },  // 나무 삽
  { result: ['stoneSword', 1], needs: [['stone', 2], ['stick', 1]], station: 'craftingTable' },   // 돌 도구
  { result: ['stonePickaxe', 1], needs: [['stone', 3], ['stick', 2]], station: 'craftingTable' }, // 돌 곡괭이
  { result: ['stoneAxe', 1], needs: [['stone', 3], ['stick', 2]], station: 'craftingTable' },     // 돌 도끼
  { result: ['stoneShovel', 1], needs: [['stone', 1], ['stick', 2]], station: 'craftingTable' },  // 돌 삽
  { result: ['ironSword', 1], needs: [['ironIngot', 2], ['stick', 1]], station: 'craftingTable' },   // 철 도구
  { result: ['ironPickaxe', 1], needs: [['ironIngot', 3], ['stick', 2]], station: 'craftingTable' }, // 철 곡괭이
  { result: ['ironAxe', 1], needs: [['ironIngot', 3], ['stick', 2]], station: 'craftingTable' },     // 철 도끼
  { result: ['ironShovel', 1], needs: [['ironIngot', 1], ['stick', 2]], station: 'craftingTable' },  // 철 삽
  { result: ['bow', 1], needs: [['stick', 3], ['string', 3]], station: 'craftingTable' },  // 활
  { result: ['arrow', 4], needs: [['stick', 1], ['feather', 1], ['stone', 1]], station: 'craftingTable' }, // 화살 4 (돌 촉)
  { result: ['furnace', 1], needs: [['stone', 8]], station: 'craftingTable' },            // 화로
  { result: ['bed', 1], needs: [['planks', 3], ['wool', 3]], station: 'craftingTable' },  // 침대
  { result: ['glass', 1], needs: [['sand', 1]], station: 'furnace' },                     // 모래를 녹여 유리
  { result: ['ironIngot', 1], needs: [['ironOre', 1]], station: 'furnace' },              // 철 광석을 녹여 철 주괴
  { result: ['goldIngot', 1], needs: [['goldOre', 1]], station: 'furnace' }, // 금 광석 → 금 주괴
  { result: ['cookedMeat', 1], needs: [['rawMeat', 1]], station: 'furnace' },             // 고기 굽기
  { result: ['brick', 1], needs: [['dirt', 1]], station: 'furnace' },                     // 흙을 구워 벽돌
  { result: ['cookedFish', 1], needs: [['rawFish', 1]], station: 'furnace' }, // [NEW] 구운 생선
  { result: ['coal', 1], needs: [['wood', 1]], station: 'furnace' }, // 나무 → 숯
  { result: ['copperIngot', 1], needs: [['copperOre', 1]], station: 'furnace' }, // 구리 광석 → 주괴
  { result: ['goldIngot', 1], needs: [['hellGoldOre', 1]], station: 'furnace' }, // 지옥 금 광석도
  { result: ['alloyScrap', 1], needs: [['ancientOre', 1]], station: 'furnace' }, // 고대 광석 → 고대 조각
  { result: ['hellBrick', 1], needs: [['hellRock', 1]], station: 'furnace' }, // 지옥암 → 지옥 벽돌
  { result: ['alloyIngot', 1], needs: [['alloyScrap', 4], ['goldIngot', 4]], station: 'craftingTable' }, // 고대 조각과 금을 섞은 흑강
  { result: ['bucket', 1], needs: [['ironIngot', 3]], station: 'craftingTable' }, // 양동이
  { result: ['lighter', 1], needs: [['ironIngot', 1], ['coal', 1]], station: 'craftingTable' }, // 점화석 (지옥문 열기)
  { result: ['compass', 1], needs: [['ironIngot', 4], ['redDust', 1]], station: 'craftingTable' }, // 나침반
  { result: ['flamePowder', 2], needs: [['flameRod', 1]] }, // 화염 막대를 빻음
  { result: ['starEye', 1], needs: [['voidPearl', 1], ['flamePowder', 1]] }, // 별의 눈
  { result: ['glowRock', 1], needs: [['glowDust', 4]] }, // 빛 가루를 뭉침
  { result: ['crystalLamp', 1], needs: [['glowRock', 1], ['quartz', 2], ['redDust', 2]], station: 'craftingTable' }, // 수정 등
  { result: ['voidBrick', 4], needs: [['voidStone', 4]], station: 'craftingTable' }, // 공허 벽돌
  { result: ['hotStone', 1], needs: [['emberJelly', 4]], station: 'craftingTable' }, // 뜨거운 돌
  { result: ['quartzBlock', 1], needs: [['quartz', 4]] }, // 석영 블록
  { result: ['goldIngot', 1], needs: [['goldNugget', 9]] }, // 금 조각 모으기
  { result: ['goldNugget', 9], needs: [['goldIngot', 1]] }, // 금 조각으로 나누기
  ...[['coalBlock', 'coal'], ['copperBlock', 'copperIngot'], ['ironBlock', 'ironIngot'], ['goldBlock', 'goldIngot'], ['diamondBlock', 'diamond'], ['emeraldBlock', 'emerald'], ['lapisBlock', 'lapis'], ['redBlock', 'redDust'], ['alloyBlock', 'alloyIngot']].flatMap(([block, material]) => [ // 보관 블록
    { result: [block, 1], needs: [[material, 9]], station: 'craftingTable' }, // 9개를 뭉침
    { result: [material, 9], needs: [[block, 1]] },             // 다시 나눔
  ]),
  { result: ['copperSword', 1], needs: [['copperIngot', 2], ['stick', 1]], station: 'craftingTable' }, // 구리 도구
  { result: ['copperPickaxe', 1], needs: [['copperIngot', 3], ['stick', 2]], station: 'craftingTable' }, // 곡괭이
  { result: ['copperAxe', 1], needs: [['copperIngot', 3], ['stick', 2]], station: 'craftingTable' }, // 도끼
  { result: ['copperShovel', 1], needs: [['copperIngot', 1], ['stick', 2]], station: 'craftingTable' }, // 삽
  { result: ['copperHoe', 1], needs: [['copperIngot', 2], ['stick', 2]], station: 'craftingTable' }, // 괭이
  ...['Sword', 'Pickaxe', 'Axe', 'Shovel', 'Helmet', 'Chestplate', 'Leggings', 'Boots'].map((part) => ( // 흑강: 다이아몬드 장비를 강화 (걸린 마법은 그대로)
    { result: [`alloy${part}`, 1], needs: [[`diamond${part}`, 1], ['alloyIngot', 1]], station: 'craftingTable', upgrades: `diamond${part}` })), // 부위마다
  { result: ['fishingRod', 1], needs: [['stick', 3], ['string', 2]], station: 'craftingTable' }, // [NEW] 낚싯대
  { result: ['shield', 1], needs: [['planks', 6], ['ironIngot', 1]], station: 'craftingTable' }, // [NEW] 방패
  { result: ['bottle', 3], needs: [['glass', 3]], station: 'craftingTable' }, // [NEW] 빈 병
  { result: ['brewingStand', 1], needs: [['flameRod', 1], ['stone', 3]], station: 'craftingTable' }, // [NEW] 물약 솥 (마을에서도 삼)
  { result: ['hayBlock', 1], needs: [['wheat', 9]], station: 'craftingTable' }, // [NEW] 밀짚 더미
  { result: ['wheat', 9], needs: [['hayBlock', 1]] },            // [NEW] 다시 밀로
  { result: ['starSword', 1], needs: [['starShard', 5], ['diamond', 1], ['stick', 1]], station: 'craftingTable' }, // [NEW] 별빛 검
  { result: ['potionSpeed', 1], needs: [['bottle', 1], ['redDust', 2], ['wheat', 1]], station: 'brewingStand' }, // [NEW] 빠름 물약
  { result: ['potionStrength', 1], needs: [['bottle', 1], ['flamePowder', 1], ['blastPowder', 1]], station: 'brewingStand' }, // [NEW] 힘 물약
  { result: ['potionHeal', 1], needs: [['bottle', 1], ['apple', 1], ['goldNugget', 3]], station: 'brewingStand' }, // [NEW] 회복 물약
  { result: ['potionNight', 1], needs: [['bottle', 1], ['lapis', 1], ['mushroom', 1]], station: 'brewingStand' }, // [NEW] 밤눈 물약
  { result: ['potionFire', 1], needs: [['bottle', 1], ['emberJelly', 1]], station: 'brewingStand' }, // [NEW] 불막이 물약
  { result: ['potionBreath', 1], needs: [['bottle', 1], ['rawFish', 1], ['lapis', 1]], station: 'brewingStand' }, // [NEW] 물숨 물약
  { result: ['chest', 1], needs: [['planks', 8]], station: 'craftingTable' },             // 상자 (27칸 보관)
  { result: ['door', 3], needs: [['planks', 6]], station: 'craftingTable' },              // 나무 문 3개
  { result: ['ladder', 3], needs: [['stick', 7]], station: 'craftingTable' },             // 사다리 3개
  { result: ['fence', 3], needs: [['planks', 4], ['stick', 2]], station: 'craftingTable' }, // 울타리
  { result: ['fenceGate', 1], needs: [['planks', 2], ['stick', 4]], station: 'craftingTable' }, // 울타리 문
  { result: ['enchantingTable', 1], needs: [['diamond', 2], ['brick', 4], ['leather', 1]], station: 'craftingTable' }, // 마법부여대
  { result: ['blastBlock', 1], needs: [['blastPowder', 5], ['sand', 4]], station: 'craftingTable' }, // 폭약
  { result: ['goldenApple', 1], needs: [['apple', 1], ['goldIngot', 4]], station: 'craftingTable' }, // 황금 사과
  { result: ['goldSword', 1], needs: [['goldIngot', 2], ['stick', 1]], station: 'craftingTable' }, // 금 도구
  { result: ['goldPickaxe', 1], needs: [['goldIngot', 3], ['stick', 2]], station: 'craftingTable' }, //
  { result: ['goldAxe', 1], needs: [['goldIngot', 3], ['stick', 2]], station: 'craftingTable' }, //
  { result: ['goldShovel', 1], needs: [['goldIngot', 1], ['stick', 2]], station: 'craftingTable' }, //
  { result: ['goldHoe', 1], needs: [['goldIngot', 2], ['stick', 2]], station: 'craftingTable' }, //
  { result: ['bread', 1], needs: [['wheat', 3]], station: 'craftingTable' },              // 밀 3개 → 빵
  { result: ['woodHoe', 1], needs: [['planks', 2], ['stick', 2]], station: 'craftingTable' },    // 괭이 (흙을 농지로)
  { result: ['stoneHoe', 1], needs: [['stone', 2], ['stick', 2]], station: 'craftingTable' },    // 돌 괭이
  { result: ['ironHoe', 1], needs: [['ironIngot', 2], ['stick', 2]], station: 'craftingTable' }, // 철 괭이
  { result: ['diamondSword', 1], needs: [['diamond', 2], ['stick', 1]], station: 'craftingTable' },   // 다이아몬드 도구
  { result: ['diamondPickaxe', 1], needs: [['diamond', 3], ['stick', 2]], station: 'craftingTable' }, // 다이아몬드 곡괭이
  { result: ['diamondAxe', 1], needs: [['diamond', 3], ['stick', 2]], station: 'craftingTable' },     // 다이아몬드 도끼
  { result: ['diamondShovel', 1], needs: [['diamond', 1], ['stick', 2]], station: 'craftingTable' },  // 다이아몬드 삽
  ...[['leather', 'leather'], ['copper', 'copperIngot'], ['iron', 'ironIngot'], ['gold', 'goldIngot'], ['diamond', 'diamond']].flatMap(([prefix, material]) => [ // 갑옷 3등급 × 4종
    { result: [`${prefix}Helmet`, 1], needs: [[material, 5]], station: 'craftingTable' },     // 투구·모자 (재료 5)
    { result: [`${prefix}Chestplate`, 1], needs: [[material, 8]], station: 'craftingTable' }, // 갑옷·옷 (재료 8)
    { result: [`${prefix}Leggings`, 1], needs: [[material, 7]], station: 'craftingTable' },   // 바지 (재료 7)
    { result: [`${prefix}Boots`, 1], needs: [[material, 4]], station: 'craftingTable' },      // 신발·장화 (재료 4)
  ]),
];
const FUEL_VALUES = [['coal', 8], ['wood', 2], ['planks', 1], ['flameRod', 12], ['coalBlock', 80]]; // 화로 연료와 구울 수 있는 횟수
const STATION_NAMES = { craftingTable: '작업대', furnace: '화로', brewingStand: '물약 솥' }; // [NEW] 작업 장소 이름

const BAG_ICON = 40;          // 가방 칸 그림 크기(픽셀)
const bagSlots = [];          // 가방 화면 칸 요소 36개 (번호 = 인벤토리 칸 번호)
const armorSlots = [];        // 갑옷 칸 요소 4개 (0 머리, 1 몸, 2 다리, 3 발)
const chestSlotElements = []; // 상자 칸 요소 27개
const enchantSlotElements = []; // 마법부여 칸 (1개)
let isEnchantOpen = false; // 마법부여대를 열었는지
let isTradeOpen = false; // [NEW] 주민과 거래하는 중인지
let openChestKey = null;      // 지금 연 상자 좌표 키 (상자를 안 열었으면 null)
let cursorStack = null;       // 마우스로 집어 든 물건 (없으면 null)
let hovered = null;           // 마우스를 올린 칸 { area, index } (숫자키로 아래 칸과 바꾸기) 가방·상자 구분
let cursorSlot = null;        // 집은 물건을 그리는 칸 요소 (마우스를 따라다님)

/**
 * 가방 화면 칸을 만들고 마우스 이벤트를 연결한다. (처음 한 번)
 */
export function createInventoryScreen() {
  createPalette(handlePaletteClick, () => closeInventory(true));                            // 크리에이티브 물건 목록
  const makeSlot = (area, index, parent, list) => {                 // 칸 하나를 만들고 이벤트를 다는 함수 (가방·갑옷·상자 같이 씀)
    const slot = createSlotElement(BAG_ICON);                      // 칸 하나
    slot.dataset.index = String(index);                            // 몇 번 칸인지
    parent.appendChild(slot);                                      // 정한 자리에 붙이고
    list.push(slot);                                               // 목록에 넣습니다.
    slot.addEventListener('mousedown', (event) => handleSlotClick(event, area, index)); // 누르면 집기·놓기 어느 칸 묶음인지도
    slot.addEventListener('mouseenter', () => { hovered = { area, index }; }); // 올린 칸 기억
    slot.addEventListener('mouseleave', () => { hovered = null; });  // 마우스가 칸을 벗어나면 잊습니다.
    return slot;                                                   // 만든 칸
  };
  for (let index = 0; index < CONFIG.INVENTORY_SIZE; index++) makeSlot('bag', index, index < CONFIG.HOTBAR_SIZE ? bagHotbar : bagGrid, bagSlots); // 36칸 (0~8은 아래 줄, 나머지는 가방)
  ARMOR_SLOT_NAMES.forEach((label, index) => { makeSlot('armor', index, armorGrid, armorSlots).dataset.label = label; }); // 갑옷 4칸 (빈 칸에 '머리' 같은 글자)
  for (let index = 0; index < CONFIG.CHEST_SIZE; index++) makeSlot('chest', index, chestGrid, chestSlotElements); // 상자 27칸
  makeSlot('enchant', 0, enchantSlotBox, enchantSlotElements);               // 마법부여 칸 하나
  cursorSlot = createSlotElement(BAG_ICON);                        // 집은 물건용 칸 (칸과 같은 모양)
  cursorItem.appendChild(cursorSlot);                              // 따라다니는 상자에 넣습니다.
  inventoryScreen.addEventListener('mousemove', moveCursorItem);   // 집은 물건이 마우스를 따라다닙니다.
  recipeList.addEventListener('click', handleRecipeClick);         // 제작법 버튼
  enchantOptions.addEventListener('click', handleEnchantClick);              // 마법 선택지를 누르면
  tradeList.addEventListener('click', (event) => { if (handleTradeClick(event)) { renderInventoryScreen(); scheduleSave(); } }); // [NEW] 거래하기
}

/**
 * 가방 화면을 연다. (E 키 또는 작업대·화로 우클릭) 상자를 우클릭하면 상자 칸도 함께
 * @param {string|null} [chestKey=null] - 연 상자 좌표 키 (상자가 아니면 null)
 */
export function openInventory(chestKey = null, openEnchant = false, openTrade = false) { // [NEW] openEnchant: 마법부여대를 열 때 true
  if (!state.isPlaying || state.isGameOver) return;                // 게임 중일 때만
  openChestKey = typeof chestKey === 'string' ? chestKey : null;   // 상자 키 (이벤트 객체가 들어와도 무시)
  chestSection.classList.toggle('is-hidden', !openChestKey);       // 상자를 열었을 때만 상자 칸을 보이고
  inventoryScreen.querySelector('.inventory-panel').classList.toggle('is-chest', Boolean(openChestKey)); // 상자일 때는 만들기 부분을 숨김
  isEnchantOpen = openEnchant === true;                                       // 마법부여대인지 기억
  enchantSection.classList.toggle('is-hidden', !isEnchantOpen);               // 마법부여 칸 보이기·숨기기
  inventoryScreen.querySelector('.inventory-panel').classList.toggle('is-enchant', isEnchantOpen); // 만들기는 숨김
  isTradeOpen = openTrade === true;                             // [NEW] 거래 창인지
  tradeSection.classList.toggle('is-hidden', !isTradeOpen);     // [NEW] 거래할 때만 보임
  inventoryScreen.querySelector('.inventory-panel').classList.toggle('is-trade', isTradeOpen); // [NEW] 만들기 대신 거래
  if (openChestKey) playEffect('chestOpen');                       // 상자 뚜껑 여는 소리
  state.isInventoryOpen = true;                                    // 열렸다고 기억 (setPlaying이 일시정지 화면을 띄우지 않게 먼저)
  inventoryScreen.classList.remove('is-hidden');                   // 보입니다.
  renderInventoryScreen();                                         // 칸과 제작법을 그립니다.
  if (document.pointerLockElement) document.exitPointerLock();     // 마우스 잠금을 풀어 칸을 누를 수 있게 (잠금이 풀리면 게임이 멈춤)
  else setPlaying(false);                                          // 잠금 없이 하는 중이면 직접 멈춥니다.
  playEffect('click');                                             // '딸깍'
}

/**
 * 가방 화면을 닫고 게임으로 돌아간다.
 * @param {boolean} [resume=true] - 바로 이어서 할지. Esc로 닫으면 false (브라우저가 Esc 뒤 바로 마우스 잠금을 막아서 일시정지 화면을 보임)
 */
export function closeInventory(resume = true) {
  [cursorStack, enchantSlots[0]].forEach((stack) => {                          // 집고 있던 물건과 마법부여 칸에 둔 물건은
    if (!stack) return;                                                       // 없으면 넘어감
    const left = addItem(stack.id, stack.count, stack.durability, stack.enchants); // 가방에 돌려놓고
    if (left > 0) dropNearPlayer(stack.id, left, stack.durability, stack.enchants); // 자리가 없으면 발밑에 떨어뜨림
  });
  cursorStack = null;                                                         // 손을 비움
  enchantSlots[0] = null;                                                     // 칸도 비움
  isEnchantOpen = false;                                                      //
  isTradeOpen = false; endTrade();                              // [NEW] 거래 끝
  if (!state.isCreative) state.slots.forEach((item) => { if (item) noticeItem((isItem(item.id) ? ITEM_TYPES : BLOCK_TYPES)[item.id].key); }); // [NEW] 상자에서 꺼낸 물건도 일지에
  if (openChestKey) playEffect('chestClose');                      // 상자 닫는 소리
  openChestKey = null;                                             // 상자를 닫습니다.
  state.isInventoryOpen = false;                                   // 닫혔다고 기억
  inventoryScreen.classList.add('is-hidden');                      // 숨깁니다.
  renderHotbar();                                                  // 아래 칸을 맞추고
  scheduleSave();                                                  // 저장을 예약합니다.
  if (resume) handleStartClick();                                  // 다시 마우스를 잠그고 게임을 이어 갑니다.
  else setPlaying(false);                                          // 아니면 일시정지 화면 (클릭하면 이어서)
}

/** 플레이어 발밑에 물건을 떨어뜨린다. */
function dropNearPlayer(id, count, durability, enchants) {
  spawnDrop(id, count, state.position.x, state.position.y + 1, state.position.z, durability, { enchants }); // 가슴 높이에서 떨어뜨림
}

/** 가방 칸·제작법·집은 물건을 모두 다시 그린다. */
export function renderInventoryScreen() {
  bagSlots.forEach((slot, index) => paintSlot(slot, state.slots[index])); // 칸마다 그림·개수
  armorSlots.forEach((slot, index) => {                            // 갑옷 칸마다
    paintSlot(slot, state.armor[index]);                           // 그림
    if (!state.armor[index]) slot.dataset.label = ARMOR_SLOT_NAMES[index];    // 빈 칸에는 '머리·몸·다리·발' 글자
    slot.classList.toggle('has-item', Boolean(state.armor[index])); // 입었으면 '머리' 같은 글자를 숨김
  });
  if (openChestKey) chestSlotElements.forEach((slot, index) => paintSlot(slot, getChestSlots(openChestKey)[index])); // 상자 칸
  if (isEnchantOpen) { paintSlot(enchantSlotElements[0], enchantSlots[0]); renderEnchantOptions(); } // 마법부여 칸과 선택지
  if (isTradeOpen) renderTrades();                              // [NEW] 거래 목록
  paintCursor();                                                   // 집은 물건
  if (state.isCreative) renderPalette();                        // 크리에이티브면 물건 목록을
  else renderRecipes();                                         // 아니면 만들기 목록을 그립니다.
  renderHotbar();                                                  // 아래 칸도 같이
}

// ----- 칸 누르기: 집기·놓기·바꾸기·나누기 -----

/** 칸 묶음 이름으로 실제 칸 목록을 돌려준다. (가방 36 / 갑옷 4 / 연 상자 27) */
function getAreaSlots(area) {
  if (area === 'armor') return state.armor;                        // 갑옷 칸
  if (area === 'chest') return getChestSlots(openChestKey);        // 연 상자 칸
  if (area === 'enchant') return enchantSlots;                                // 마법부여 칸
  return state.slots;                                              // 가방 칸
}

/** 이 칸에 그 물건을 놓을 수 있는지 (갑옷 칸에는 맞는 갑옷만) */
function canPutInto(area, index, stack) {
  if (area === 'enchant') return isEnchantable(stack);                        // 도구·갑옷만
  if (area !== 'armor') return true;                                          // 가방·상자는 아무거나
  return isArmor(stack.id) && ITEM_TYPES[stack.id].armorSlot === index; // 갑옷 칸은 부위가 맞는 갑옷만
}

/**
 * 크리에이티브 물건 목록을 눌렀을 때. 클릭은 한 묶음 집기, 우클릭은 하나, Shift+클릭은 가방에 넣기.
 * 물건을 든 채로 누르면 든 것을 버린다.
 */
function handlePaletteClick(event, id) {
  event.preventDefault();                                       // 브라우저 기본 동작을 막음
  const limit = id === null ? 0 : getStackLimit(id, CONFIG.STACK_SIZE); // 한 묶음 수
  if (cursorStack) cursorStack = cursorStack.id === id && event.button === 2 && cursorStack.count < limit ? { ...cursorStack, count: cursorStack.count + 1 } : null; // 같은 것 우클릭은 하나 더, 아니면 버림
  else if (id !== null && event.shiftKey) addItem(id, limit);   // 가방에 바로
  else if (id !== null) cursorStack = makeStack(id, event.button === 2 ? 1 : limit); // 집기
  playEffect('click');                                          // 딸깍
  moveCursorItem(event);                                        // 마우스 자리에
  renderInventoryScreen();                                      // 다시 그림
  scheduleSave();                                               // 저장 예약
}

/**
 * 칸을 눌렀을 때. 왼쪽: 집기·놓기·합치기·바꾸기 / 오른쪽: 반 집기·하나 놓기 / Shift+왼쪽: 아래 칸 ↔ 가방 옮기기
 * area: 'bag' 가방 / 'armor' 갑옷 / 'chest' 상자
 */
function handleSlotClick(event, area, index) {
  event.preventDefault();                                          // 글자 선택 같은 기본 동작을 막습니다.
  const slots = getAreaSlots(area);                                // 누른 칸 묶음 가방·갑옷·상자
  const item = slots[index];                                       // 누른 칸의 물건
  if (cursorStack && !canPutInto(area, index, cursorStack)) { showMessage(area === 'enchant' ? '도구·무기·활·갑옷만 넣을 수 있어요' : '그 칸에는 맞는 갑옷만 넣을 수 있어요'); return; } // 갑옷 칸 확인
  if (event.button === 0 && event.shiftKey && item) quickMove(area, index); // Shift: 반대쪽으로 바로 옮기기 묶음까지
  else if (event.button === 0) {                                   // 왼쪽 버튼
    if (!cursorStack) { cursorStack = item; slots[index] = null; } // 손이 비었으면 통째로 집기
    else if (!item) { slots[index] = cursorStack; cursorStack = null; } // 빈 칸이면 내려놓기
    else if (item.id === cursorStack.id && item.count < getStackLimit(item.id, CONFIG.STACK_SIZE)) { // 같은 물건이면 합치기
      const moved = Math.min(getStackLimit(item.id, CONFIG.STACK_SIZE) - item.count, cursorStack.count); // 들어갈 만큼
      item.count += moved;                                         // 칸 수를 늘리고
      cursorStack.count -= moved;                                  // 손에 든 수를 줄입니다.
      if (cursorStack.count <= 0) cursorStack = null;              // 다 들어가면 손이 빔
    } else { slots[index] = cursorStack; cursorStack = item; }     // 다른 물건이면 서로 바꾸기
  } else if (event.button === 2) {                                 // 오른쪽 버튼
    if (!cursorStack && item) {                                    // 손이 비었으면 반을 집기
      const half = Math.ceil(item.count / 2);                      // 반 (홀수면 하나 더)
      cursorStack = { ...item, count: half };                      // 집고
      item.count -= half;                                          // 칸에서 빼기
      if (item.count <= 0) slots[index] = null;                    // 다 집었으면 칸을 비웁니다.
    } else if (cursorStack && (!item || (item.id === cursorStack.id && item.count < getStackLimit(item.id, CONFIG.STACK_SIZE)))) { // 하나만 놓을 수 있으면
      if (item) item.count += 1;                                   // 같은 물건 칸에 하나
      else slots[index] = { ...cursorStack, count: 1 };            // 빈 칸에 하나
      cursorStack.count -= 1;                                      // 손에 든 수를 하나 줄이고
      if (cursorStack.count <= 0) cursorStack = null;              // 다 내려놓았으면 손을 비웁니다.
    }
  }
  playEffect('click');                                             // '딸깍'
  moveCursorItem(event);                                           // 집은 물건을 마우스 자리로
  renderInventoryScreen();                                         // 다시 그리기 (제작법도 재료가 바뀜)
  scheduleSave();                                                  // 저장 예약
}

/**
 * Shift+클릭으로 바로 옮긴다. 아래 칸(0~8) ↔ 가방 상자를 열었으면 가방 ↔ 상자, 갑옷은 입기·벗기
 * @param {string} area - 누른 칸 묶음
 * @param {number} index - 누른 칸 번호
 */
function quickMove(area, index) {
  const from = getAreaSlots(area);                                 // 옮길 물건이 있는 묶음
  const item = from[index];                                        // 옮길 물건
  if (area === 'bag' && isEnchantOpen && isEnchantable(item) && !enchantSlots[0]) { // 마법부여대를 열었으면 Shift+클릭으로 바로 올림
    enchantSlots[0] = item;                                                   //
    from[index] = null;                                                       //
    return;                                                                   //
  }
  if (area === 'bag' && isArmor(item.id) && !openChestKey && !state.armor[ITEM_TYPES[item.id].armorSlot]) { // 빈 부위의 갑옷이면
    state.armor[ITEM_TYPES[item.id].armorSlot] = item;             // 바로 입고
    from[index] = null;                                            // 가방 칸을 비웁니다.
    playEffect('armorEquip');                                      // 철컥
    return;                                                        // 끝
  }
  let target = { slots: state.slots, start: 0, end: CONFIG.INVENTORY_SIZE }; // 기본: 가방 전체로 (갑옷·상자에서 꺼낼 때)
  if (area === 'bag' && openChestKey) target = { slots: getChestSlots(openChestKey), start: 0, end: CONFIG.CHEST_SIZE }; // 상자를 열었으면 가방 → 상자
  else if (area === 'bag') {                                       // 상자가 없으면 아래 칸 ↔ 가방
    const toHotbar = index >= CONFIG.HOTBAR_SIZE;                  // 가방 → 아래 칸인지
    target = { slots: state.slots, start: toHotbar ? 0 : CONFIG.HOTBAR_SIZE, end: toHotbar ? CONFIG.HOTBAR_SIZE : CONFIG.INVENTORY_SIZE }; // 받을 쪽 범위
  }
  const limit = getStackLimit(item.id, CONFIG.STACK_SIZE);         // 한 칸에 쌓이는 수
  for (let i = target.start; i < target.end && item.count > 0; i++) { // 같은 물건 칸에 먼저 합치고
    const other = target.slots[i];                                 // 다른 칸
    if (!other || other === item || other.id !== item.id || other.count >= limit) continue; // 같은 물건이 아니거나 가득 찼으면 건너뜁니다.
    const moved = Math.min(limit - other.count, item.count);       // 옮길 수 있는 수
    other.count += moved;                                          // 그 칸은 늘고
    item.count -= moved;                                           // 이 칸은 줄어듭니다.
  }
  const empty = target.slots.findIndex((other, i) => i >= target.start && i < target.end && other === null); // 남으면 빈 칸에
  if (item.count > 0 && empty !== -1) { target.slots[empty] = item; from[index] = null; } // 통째로 옮기기
  else if (item.count <= 0) from[index] = null;                    // 다 합쳐졌으면 빈 칸
}

/**
 * 가방 화면에서 숫자키를 누르면 마우스를 올린 칸과 그 번호의 아래 칸을 바꾼다.
 * @returns {boolean} 처리했으면 true
 */
export function handleInventoryKey(event) {
  const slotNumber = Number(event.code.replace('Digit', ''));      // 'Digit3' → 3
  if (!hovered || hovered.area === 'armor' || hovered.area === 'enchant' || !(slotNumber >= 1 && slotNumber <= CONFIG.HOTBAR_SIZE)) return false; // 칸 위가 아니거나 숫자키가 아니면 안 함 갑옷 칸은 제외
  const target = slotNumber - 1;                                   // 아래 칸 번호
  const from = getAreaSlots(hovered.area);                         // 올린 칸 묶음 (가방 또는 상자)
  [from[hovered.index], state.slots[target]] = [state.slots[target], from[hovered.index]]; // 서로 바꿉니다.
  renderInventoryScreen();                                         // 다시 그리고
  scheduleSave();                                                  // 저장 예약
  return true;                                                     // 됐다고 알려 줍니다.
}

/** 집은 물건 그림을 마우스 옆으로 옮긴다. */
function moveCursorItem(event) {
  cursorItem.style.left = `${event.clientX - BAG_ICON / 2}px`;     // 마우스 가운데에
  cursorItem.style.top = `${event.clientY - BAG_ICON / 2}px`;      // 마우스를 따라 세로 위치
}

/** 집은 물건 그림을 그린다. (없으면 숨김) */
function paintCursor() {
  cursorItem.classList.toggle('is-hidden', !cursorStack);          // 집은 게 없으면 숨김
  if (cursorStack) paintSlot(cursorSlot, cursorStack);             // 칸과 같은 방식으로 그림
}

// ----- 만들기 -----

/** 플레이어 둘레(CONFIG.STATION_DISTANCE)에 작업대·화로가 있는지 찾는다. */
export function findNearbyStations() {
  const found = { craftingTable: false, furnace: false, brewingStand: false };          // [NEW] 처음엔 없음
  const r = CONFIG.STATION_DISTANCE;                               // 찾는 거리
  const px = Math.floor(state.position.x);                         // 플레이어 칸
  const py = Math.floor(state.position.y);                         // 플레이어 발 높이
  const pz = Math.floor(state.position.z);                         // 플레이어 z 칸
  for (let dy = -r; dy <= r; dy++) {                               // 둘레 칸을 모두 봅니다. (9×9×9, 열 때만 하므로 괜찮음)
    for (let dz = -r; dz <= r; dz++) {                             // 하나씩 돌며
      for (let dx = -r; dx <= r; dx++) {                           // 하나씩 돌며
        const blockId = getBlock(px + dx, py + dy, pz + dz);       // 그 칸의 블록
        if (blockId === BLOCK_ID.craftingTable) found.craftingTable = true; // 작업대
        if (blockId === BLOCK_ID.furnace) found.furnace = true;    // 화로
        if (blockId === BLOCK_ID.brewingStand) found.brewingStand = true; // [NEW] 물약 솥
      }
    }
  }
  return found;                                                    // 결과를 돌려줍니다.
}

/** 제작법 재료 중 그 물건이 몇 개 필요한지 */
function getNeededCount(recipe, key) {
  const need = recipe.needs.find(([needKey]) => needKey === key);  // 이 재료가 몇 개 필요한지 찾습니다.
  return need ? need[1] : 0;                                       // 결과를 돌려줍니다.
}

/** 화로 연료로 쓸 물건 (재료로 쓸 몫은 빼고 남는 것 중에서). 연료가 남아 있으면 null이어도 됨 */
function findFuel(recipe) {
  return FUEL_VALUES.find(([key]) => countItem(getIdByKey(key)) > getNeededCount(recipe, key)) || null; // 앞에서부터 남는 연료
}

/** 지금 만들 수 있는지와 못 만드는 이유 */
function checkRecipe(recipe, stations) {
  if (recipe.station && !stations[recipe.station]) return { ok: false, reason: `${STATION_NAMES[recipe.station]} 근처에서` }; // 장소가 없으면
  const lacking = recipe.needs.some(([key, count]) => countItem(getIdByKey(key)) < count); // 모자란 재료가 있는지
  if (lacking) return { ok: false, reason: '재료 부족' };          // 모자라면 못 만든다고 알려 줍니다.
  if (recipe.station === 'furnace' && state.furnaceFuel < 1 && !findFuel(recipe) && !state.isCreative) return { ok: false, reason: '연료 부족' }; // 화로는 연료도
  return { ok: true, reason: '' };                                 // 만들 수 있음
}

/** 제작법 목록을 그린다. 만들 수 있는 것을 위로. */
function renderRecipes() {
  const stations = findNearbyStations();                           // 가까운 작업 장소
  stationInfo.textContent = `작업대 ${stations.craftingTable ? '✔' : '✖'} · 화로 ${stations.furnace ? '✔' : '✖'} · 물약 솥 ${stations.brewingStand ? '✔' : '✖'} · 화로 연료 ${state.furnaceFuel}번`; // [NEW] 위쪽 안내
  const rows = RECIPES.map((recipe, index) => ({ recipe, index, check: checkRecipe(recipe, stations) })); // 제작법마다 확인
  rows.sort((a, b) => Number(b.check.ok) - Number(a.check.ok));     // 만들 수 있는 것을 위로 (순서는 그대로 유지)
  recipeList.innerHTML = '';                                       // 비우고
  rows.forEach(({ recipe, index, check }) => {                     // 줄마다
    const [key, count] = recipe.result;                            // 결과
    const id = getIdByKey(key);                                    // 결과 번호
    const item = document.createElement('li');                     // 줄
    const button = document.createElement('button');               // 누르는 버튼
    button.type = 'button';                                        // 그냥 버튼 (제출 아님)
    button.className = 'recipe';                                   // 버튼 모양 클래스
    button.dataset.index = String(index);                          // 몇 번 제작법인지
    button.disabled = !check.ok;                                   // 못 만들면 흐리게
    const icon = document.createElement('canvas');                 // 결과 그림
    icon.width = 32;                                               // 아이콘 너비
    icon.height = 32;                                              // 아이콘 높이
    drawSlotIcon(icon.getContext('2d'), id, 32);                   // 만들 물건 그림을 그립니다.
    const text = document.createElement('span');                   // 글자 묶음
    text.className = 'recipe-text';                                // 글자 묶음 클래스
    const name = document.createElement('strong');                 // 이름 ×개수
    name.textContent = `${getItemName(id)}${count > 1 ? ` ×${count}` : ''}`; // 글자를 넣습니다.
    const needs = document.createElement('small');                 // 재료
    needs.textContent = recipe.needs.map(([needKey, needCount]) => `${getItemName(getIdByKey(needKey))} ${needCount}`).join(' · ') // "판자 3 · 막대기 2"
      + (recipe.station ? ` · ${STATION_NAMES[recipe.station]}` : '') + (check.ok ? '' : ` (${check.reason})`); // 장소와 못 만드는 이유
    text.append(name, needs);                                      // 화면 요소에 붙입니다.
    button.append(icon, text);                                     // 화면 요소에 붙입니다.
    item.appendChild(button);                                      // 화면 요소에 붙입니다.
    recipeList.appendChild(item);                                  // 화면 요소에 붙입니다.
  });
}

/** 제작법 버튼을 눌렀을 때: 한 번 만든다. Shift를 누르면 재료가 되는 만큼 여러 번(최대 64번). */
function handleRecipeClick(event) {
  const button = event.target.closest('.recipe');                  // 누른 버튼
  if (!button || button.disabled) return;                          // 못 만들면 끝
  const recipe = RECIPES[Number(button.dataset.index)];            // 그 제작법
  const times = event.shiftKey ? 64 : 1;                           // 몇 번 만들지
  let made = 0;                                                    // 실제로 만든 횟수
  for (let i = 0; i < times; i++) {                                // 하나씩 돌며
    if (!checkRecipe(recipe, findNearbyStations()).ok) break;      // 재료가 떨어지면 멈춤
    craftOnce(recipe);                                             // 하나 만들기
    made += 1;                                                     // 만든 횟수를 셉니다.
  }
  if (made > 0) playEffect(recipe.station === 'furnace' ? 'smelt' : 'craft'); // 만드는 소리
  renderInventoryScreen();                                         // 다시 그리기
}

/** 마법 선택지를 눌렀을 때 */
function handleEnchantClick(event) {
  const button = event.target.closest('.enchant-option');        // 누른 버튼
  if (!button || button.disabled) return;                        // 못 누르는 버튼이면 끝
  if (enchantItem(Number(button.dataset.index))) renderInventoryScreen(); // 마법을 걸고 화면을 다시 그립니다.
}

/** 제작법을 한 번 실행한다. (재료 빼기 → 연료 쓰기 → 결과 넣기) */
export function craftOnce(recipe) {
  const base = recipe.upgrades ? state.slots.find((item) => item && item.id === getIdByKey(recipe.upgrades)) : null; // 강화할 장비
  const keptEnchants = base && base.enchants ? { ...base.enchants } : undefined; // 걸려 있던 마법은 남김
  if (base) { state.slots[state.slots.indexOf(base)] = null; removeItem(getIdByKey('alloyIngot'), 1); } // 그 장비와 흑강 하나를 쓰고
  else recipe.needs.forEach(([key, count]) => removeItem(getIdByKey(key), count)); // 보통은 재료를 모두 뺌
  if (recipe.station === 'furnace' && !state.isCreative) {     // 화로면 연료를 씁니다.
    if (state.furnaceFuel < 1) {                                   // 남은 연료가 없으면
      const [fuelKey, value] = findFuel({ needs: [] });             // 연료 하나를 넣고 (재료는 이미 뺐음)
      removeItem(getIdByKey(fuelKey), 1);                          // 연료 하나를 씁니다.
      state.furnaceFuel += value;                                  // 그만큼 구울 수 있음
    }
    state.furnaceFuel -= 1;                                        // 한 번 굽고
  }
  const [key, count] = recipe.result;                              // 결과
  const id = getIdByKey(key);                                      // 결과 물건 번호
  const left = addItem(id, count, undefined, keptEnchants);     // 가방에 넣습니다.
  if (left > 0) { dropNearPlayer(id, left, undefined, keptEnchants); showMessage('가방이 꽉 차서 발밑에 떨어뜨렸어요'); } // 자리가 없으면 발밑에
  scheduleSave();                                                  // 저장 예약
}
