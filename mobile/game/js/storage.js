/**
 * storage.js
 * 역할: 바꾼 블록을 localStorage에 저장·불러오고, R 두 번으로 초기화한다.
 * 사용처: 다른 js 파일이 import 해서 쓴다. (시작은 main.js)
 */

import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { showMessage } from './ui.js'; // 화면 요소(ui.js)에서 가져옵니다.
import { clock } from './scene.js'; // 3D 무대(scene.js)에서 가져옵니다.
import { BLOCK_TYPES } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다.
import { isValidItemId, getStackLimit, isTool, getMaxDurability, isArmor, ITEM_TYPES, ENCHANTMENTS } from './items.js'; // [NEW] 무기·도구(items.js)에서 가져옵니다.
import { chunks, changedBlocks, growingBlocks, toBlockKey, removeChunk, updateChunks } from './world.js'; // [NEW] 세계 데이터(world.js)에서 가져옵니다. chunks가 빠져 있던 것을 고침 횃불 목록
import { placePlayerAtSpawn } from './player.js'; // 플레이어(player.js)에서 가져옵니다.
import { chestContents, saveChests } from './chests.js'; // 상자(chests.js)에서 가져옵니다.
import { fillStartItems, renderHotbar, addStartTools, addStartExtras, makeStack } from './inventory.js'; // 인벤토리(inventory.js)에서 가져옵니다.

// 세계 전체가 아니라 "사람이 바꾼 블록"만 저장합니다. 나머지는 시드로 언제든 똑같이 다시 만들 수 있기 때문입니다.
let saveTimer = null; // 저장 예약 타이머 번호입니다.

/** 저장 예약이 남아 있는지 (창을 닫을 때 바로 저장하려고) */
export function hasPendingSave() {
  return saveTimer !== null;                                    //
}

/**
 * 바꾼 블록을 localStorage에 저장한다. 모양: [[x, y, z, 블록번호], ...]
 */
export function saveChangedBlocks() {
  clearTimeout(saveTimer);                                      // 남은 예약을 취소하고
  saveTimer = null;                                             // 예약이 끝났습니다.
  const list = [];                                              // 저장할 목록입니다.
  changedBlocks.forEach((blockId, key) => list.push([...key.split(',').map(Number), blockId])); // "x,y,z" → [x, y, z, 번호]
  try {                                                         // 저장 공간이 꽉 찼거나 막혀 있어도 게임은 계속되게 합니다.
    if (list.length === 0) localStorage.removeItem(CONFIG.STORAGE_KEY);     // 바꾼 게 없으면 저장 칸을 비웁니다.
    else localStorage.setItem(CONFIG.STORAGE_KEY, JSON.stringify(list));    // 글자(JSON)로 바꿔 저장합니다.
  } catch (error) {                                             // 저장에 실패하면
    console.warn('블록을 저장하지 못했어요:', error);            // 이유만 남깁니다.
  }
}

/** 칸 하나를 저장용 [번호, 개수, 내구도]로 바꾼다. (빈 칸은 null) */
export function stackToSave(item) {
  if (!item) return null;                                                   // [NEW] 빈 칸
  const saved = [item.id, item.count, item.durability ?? 0];                 // [NEW] 번호·개수·내구도
  if (item.enchants) saved.push(item.enchants);                              // [NEW] 걸린 마법 (있을 때만 네 번째에)
  return saved;                                                              // [NEW]
}

/** [NEW] 저장된 마법 중에서 이 물건에 걸 수 있는 올바른 것만 골라 돌려준다. (망가진 저장을 그대로 믿지 않음) */
function readEnchants(id, saved) {
  if (!isTool(id) || !saved || typeof saved !== 'object') return undefined;  // [NEW] 도구·갑옷이 아니거나 마법이 없음
  const valid = Object.entries(saved).filter(([key, level]) => Object.hasOwn(ENCHANTMENTS, key) // [NEW] 있는 마법이고
    && ENCHANTMENTS[key].fits(ITEM_TYPES[id]) && Number.isInteger(level) && level >= 1 && level <= ENCHANTMENTS[key].max); // [NEW] 맞는 물건·단계만
  return Object.fromEntries(valid);                                          // [NEW]
}

/** 저장된 [번호, 개수, 내구도]를 확인해 칸으로 되돌린다. 이상한 값이면 null (빈 칸) */
export function stackFromSave(item) {
  if (!Array.isArray(item) || !item.slice(0, 3).every(Number.isInteger)) return null; // [NEW] 앞 세 칸은 정수여야 합니다.
  const [id, count, durability] = item;                         // 번호와 개수 내구도
  const isValid = isValidItemId(id) && count > 0 && count <= getStackLimit(id, CONFIG.STACK_SIZE); // 범위 확인
  if (!isValid) return null;                                    // 틀리면 빈 칸
  const isWorn = isTool(id) && durability > 0 && durability <= getMaxDurability(id); // 올바른 내구도인지
  return makeStack(id, count, isWorn ? durability : undefined, readEnchants(id, item[3])); // [NEW] 마법까지 되살립니다.
}

/**
 * 인벤토리를 저장한다. 모양: { slots: [[번호, 개수, 내구도] 또는 null, ...], fuel, armor: 갑옷 4칸, xp: 경험치 }
 */
export function saveInventory() {
  const list = state.slots.map(stackToSave);                    // 칸마다 [번호, 개수] 내구도도 함수로
  try {                                                         // 저장이 막혀도 게임은 계속
    localStorage.setItem(CONFIG.INVENTORY_STORAGE_KEY, JSON.stringify({ slots: list, fuel: state.furnaceFuel, armor: state.armor.map(stackToSave), xp: state.xp, seed: state.enchantSeed })); // [NEW] 글자로 바꿔 저장 화로 연료도 함께 갑옷·경험치도
  } catch (error) {                                             // 실패하면
    console.warn('인벤토리를 저장하지 못했어요:', error);         // 이유만 남깁니다.
  }
}

/**
 * 저장해 둔 인벤토리를 불러온다. 없거나 망가졌으면 처음 블록으로 채운다.
 * @returns {boolean} 불러왔으면 true
 */
export function loadInventory() {
  fillStartItems();                                             // 먼저 처음 블록으로 채워 두고
  try {                                                         // 망가진 값이면 catch로
    const saved = JSON.parse(localStorage.getItem(CONFIG.INVENTORY_STORAGE_KEY) || 'null'); // 없으면 null
    const isOldSave = Array.isArray(saved);                     // 예전 저장(9칸 목록)인지
    const list = isOldSave ? saved : saved && saved.slots;      // 칸 목록 (새 저장은 { slots, fuel })
    if (!Array.isArray(list) || list.length > CONFIG.INVENTORY_SIZE) return false; // 모양이 다르면 처음 블록 그대로 9칸·36칸 모두 받음
    state.slots = Array.from({ length: CONFIG.INVENTORY_SIZE }, (_, index) => stackFromSave(list[index])); // 36칸을 만들며 칸마다 확인합니다. 함수로 (예전 저장이면 9번째부터 빈 칸)
    state.furnaceFuel = !isOldSave && Number.isInteger(saved.fuel) && saved.fuel >= 0 ? saved.fuel : 0; // 화로 연료
    const armorList = !isOldSave && Array.isArray(saved.armor) ? saved.armor : []; // 저장된 갑옷 (없으면 빈 목록)
    state.armor = [0, 1, 2, 3].map((slot) => {                  // 갑옷 4칸
      const item = stackFromSave(armorList[slot]);              // 확인해서 되돌리고
      return item && isArmor(item.id) && ITEM_TYPES[item.id].armorSlot === slot ? item : null; // 그 칸에 맞는 갑옷만
    });
    state.xp = !isOldSave && Number.isInteger(saved.xp) && saved.xp >= 0 ? saved.xp : 0; // 경험치
    state.enchantSeed = !isOldSave && Number.isInteger(saved.seed) && saved.seed > 0 ? saved.seed : 1; // [NEW] 마법부여 선택지 번호
    addStartTools();                                            // 무기가 생기기 전 저장이면 빈 칸에 무기·도구를 넣어 줍니다.
    if (isOldSave) addStartExtras();                            // 예전 저장이면 화살·횃불·사과도 넣어 줍니다. (활을 쓸 수 있게)
    return true;                                                // 불러왔습니다.
  } catch (error) {                                             // 읽기에 실패하면
    console.warn('저장된 인벤토리를 불러오지 못해 처음 블록으로 시작해요:', error); // 이유만 남깁니다.
    fillStartItems();                                           // 처음 블록으로
    return false;                                               //
  }
}

/** 소리·음악 켜고 끈 설정을 저장한다. */
export function saveSettings() {
  try {                                                         // 저장이 막혀도 게임은 계속
    localStorage.setItem(CONFIG.SETTINGS_STORAGE_KEY, JSON.stringify({ isMuted: state.isMuted, isMusicOn: state.isMusicOn })); // 켜고 끈 설정을 글자로 저장
  } catch (error) {                                             // 실패하면
    console.warn('설정을 저장하지 못했어요:', error);              // 이유만 남깁니다.
  }
}

/** 저장된 소리·음악 설정을 불러온다. (없거나 망가졌으면 기본: 모두 켬) */
export function loadSettings() {
  try {                                                         // 저장이 망가져도 게임은 계속
    const saved = JSON.parse(localStorage.getItem(CONFIG.SETTINGS_STORAGE_KEY) || 'null'); // 없으면 null
    if (saved && typeof saved.isMuted === 'boolean') state.isMuted = saved.isMuted; // 참·거짓일 때만
    if (saved && typeof saved.isMusicOn === 'boolean') state.isMusicOn = saved.isMusicOn; // 참·거짓일 때만
  } catch (error) {                                             // 읽기에 실패하면
    console.warn('설정을 불러오지 못해 기본값으로 시작해요:', error); // 이유만 남깁니다.
  }
}

/**
 * 블록과 인벤토리를 함께 저장한다. 상자 안 물건도
 */
export function saveGame() {
  saveChangedBlocks();                                          // 바꾼 블록
  saveInventory();                                              // 인벤토리
  saveChests();                                                 // 상자 안 물건
}

/**
 * 저장을 조금 뒤로 예약한다. 연달아 블록을 바꾸면 마지막에 한 번만 저장된다.
 */
export function scheduleSave() {
  clearTimeout(saveTimer);                                      // 앞 예약은 취소하고
  saveTimer = setTimeout(saveGame, CONFIG.SAVE_DELAY * 1000);   // 새로 예약합니다. 인벤토리도 같이
}

/**
 * 저장해 둔 바꾼 블록을 불러온다. 망가진 값이 있어도 게임이 멈추지 않게 확인하며 읽는다.
 * @returns {number} 불러온 블록 수
 */
export function loadChangedBlocks() {
  try {                                                         // JSON이 깨졌거나 저장소를 못 쓰면 catch로 갑니다.
    const saved = JSON.parse(localStorage.getItem(CONFIG.STORAGE_KEY) || '[]'); // 없으면 빈 목록입니다.
    if (!Array.isArray(saved)) return 0;                        // 목록 모양이 아니면 무시합니다.
    saved.forEach((item) => {                                   // 하나씩 확인하며 넣습니다.
      if (!Array.isArray(item) || item.length !== 4 || !item.every(Number.isInteger)) return; // 정수 4개가 아니면 건너뜁니다.
      const [x, y, z, blockId] = item;                          // 좌표와 블록 번호입니다.
      if (y < 0 || y >= CONFIG.WORLD_HEIGHT || blockId < 0 || blockId >= BLOCK_TYPES.length) return; // 범위를 벗어난 값은 건너뜁니다.
      changedBlocks.set(toBlockKey(x, y, z), blockId);          // 바꾼 블록 목록에 넣습니다.
    });
  } catch (error) {                                             // 읽기에 실패하면
    console.warn('저장된 블록을 불러오지 못해 새 세계로 시작해요:', error); // 이유만 남기고 새로 시작합니다.
    changedBlocks.clear();                                      // 반쯤 읽은 값은 비웁니다.
  }
  return changedBlocks.size;                                    // 불러온 수를 알려 줍니다.
}

/**
 * 세계를 처음 상태로 되돌린다. (R 두 번) 바꾼 블록과 저장을 지우고 청크를 새로 만든다.
 */
export function resetWorld() {
  clearTimeout(saveTimer);                                      // 남은 저장 예약을 취소합니다.
  changedBlocks.clear();                                        // 바꾼 블록을 모두 잊고
  chestContents.clear();                                        // 상자 안 물건도 잊고
  growingBlocks.clear();                                        // 자라는 묘목·밀도 잊고
  state.armor = [null, null, null, null];                       // 갑옷도 벗고
  state.xp = 0;                                                 // 경험치도 처음으로
  state.spawnPoint = null;                                      // 침대로 정한 다시 태어날 곳도 처음으로
  fillStartItems();                                             // 인벤토리도 처음 블록으로 되돌리고
  renderHotbar();                                               // 칸을 다시 그린 뒤
  saveGame();                                                   // 저장 칸도 비웁니다. 인벤토리도 함께
  [...chunks.values()].forEach(removeChunk);                    // 지금 청크를 모두 정리합니다. (복사본으로 돌려야 지우면서 돌아도 안전)
  placePlayerAtSpawn();                                         // 시작 위치로 돌아갑니다.
  updateChunks(9);                                              // 주변 청크를 원래 지형으로 다시 만듭니다.
  showMessage('세계와 인벤토리를 처음 상태로 되돌렸어요');                  // 알려 줍니다.
}

/**
 * R을 누르면 한 번은 확인 안내만, 정한 시간 안에 한 번 더 누르면 초기화한다.
 */
export function handleResetKey() {
  const now = clock.elapsedTime;                                // 게임 시작 후 지난 시간(초)입니다.
  if (now - state.resetAskedAt <= CONFIG.RESET_CONFIRM_SECONDS) { // 조금 전에 한 번 눌렀으면
    state.resetAskedAt = -Infinity;                             // 확인 상태를 풀고
    resetWorld();                                               // 초기화합니다.
    return;                                                     //
  }
  state.resetAskedAt = now;                                     // 처음 누른 시각을 기억하고
  showMessage('R을 한 번 더 누르면 바꾼 블록과 인벤토리가 처음으로 돌아가요');   // 한 번 더 누르라고 알려 줍니다.
}
