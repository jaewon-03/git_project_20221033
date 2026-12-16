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
import { isValidItemId, getStackLimit, isTool, getMaxDurability, isArmor, ITEM_TYPES, ENCHANTMENTS } from './items.js'; // 물건(items.js)에서 가져옵니다.
import { chunks, worldChanges, growingBlocks, toBlockKey, removeChunk, updateChunks } from './world.js'; // 월드(world.js)에서 가져옵니다.
import { changeWorld } from './travel.js'; // 세계 이동(travel.js)에서 가져옵니다.
import { applyMode } from './creative.js'; // 크리에이티브 모드(creative.js)에서 가져옵니다.
import { spawnBossIfNeeded } from './boss.js'; // 보스(boss.js)에서 가져옵니다.
import { isBodyBlocked } from './physics.js'; // 물리(physics.js)에서 가져옵니다.
import { placePlayerAtSpawn } from './player.js'; // 플레이어(player.js)에서 가져옵니다.
import { chestContents, saveChests } from './chests.js'; // 상자(chests.js)에서 가져옵니다.
import { fillStartItems, renderHotbar, addStartTools, addStartExtras, makeStack } from './inventory.js'; // 인벤토리(inventory.js)에서 가져옵니다.
import { readEffects, clearEffects } from './effects.js'; // 물약 효과
import { saveAnimals, forgetAnimals } from './animals.js'; // 기르는 동물
import { resetJournal } from './journal.js'; // 모험 일지

// 세계 전체가 아니라 "사람이 바꾼 블록"만 저장합니다. 나머지는 시드로 언제든 똑같이 다시 만들 수 있기 때문입니다.
let saveTimer = null; // 저장 예약 타이머 번호입니다.
// 세계마다 바꾼 블록을 따로 저장하는 이름 (지상은 예전 이름 그대로라 옛날 저장도 열림)
const WORLD_KEYS = { over: CONFIG.STORAGE_KEY, hell: CONFIG.STORAGE_KEY.replace(':v1', 'Hell:v1'), void: CONFIG.STORAGE_KEY.replace(':v1', 'Void:v1') };

/** 저장 예약이 남아 있는지 (창을 닫을 때 바로 저장하려고) */
export function hasPendingSave() {
  return saveTimer !== null;                                    // 예약이 있으면 true
}

/**
 * 바꾼 블록을 localStorage에 저장한다. 모양: [[x, y, z, 블록번호], ...]
 */
export function saveChangedBlocks() {
  clearTimeout(saveTimer);                                      // 남은 예약을 취소하고
  saveTimer = null;                                             // 예약이 끝났습니다.
  try {                                                         // 저장 공간이 꽉 찼을 수도 있어서
    Object.entries(worldChanges).forEach(([name, changes]) => { // 세계마다
      const list = [];                                          // [x, y, z, 블록 번호] 목록
      changes.forEach((blockId, key) => list.push([...key.split(',').map(Number), blockId])); // 바꾼 블록을 모아
      if (list.length === 0) localStorage.removeItem(WORLD_KEYS[name]); // 없으면 지우고
      else localStorage.setItem(WORLD_KEYS[name], JSON.stringify(list)); // 있으면 저장
    });
  } catch (error) {                                             // 저장에 실패하면
    console.warn('블록을 저장하지 못했어요:', error);            // 이유만 남깁니다.
  }
}

/** 칸 하나를 저장용 [번호, 개수, 내구도]로 바꾼다. (빈 칸은 null) */
export function stackToSave(item) {
  if (!item) return null;                                                   // 빈 칸
  const saved = [item.id, item.count, item.durability ?? 0];                 // 번호·개수·내구도
  if (item.enchants) saved.push(item.enchants);                              // 걸린 마법 (있을 때만 네 번째에)
  return saved;                                                              // 읽은 값
}

/** 저장된 마법 중에서 이 물건에 걸 수 있는 올바른 것만 골라 돌려준다. (망가진 저장을 그대로 믿지 않음) */
function readEnchants(id, saved) {
  if (!isTool(id) || !saved || typeof saved !== 'object') return undefined;  // 도구·갑옷이 아니거나 마법이 없음
  const valid = Object.entries(saved).filter(([key, level]) => Object.hasOwn(ENCHANTMENTS, key) // 있는 마법이고
    && ENCHANTMENTS[key].fits(ITEM_TYPES[id]) && Number.isInteger(level) && level >= 1 && level <= ENCHANTMENTS[key].max); // 맞는 물건·단계만
  return Object.fromEntries(valid);                                          // 올바른 것만 묶어서
}

/** 저장된 [번호, 개수, 내구도]를 확인해 칸으로 되돌린다. 이상한 값이면 null (빈 칸) */
export function stackFromSave(item) {
  if (!Array.isArray(item) || !item.slice(0, 3).every(Number.isInteger)) return null; // 앞 세 칸은 정수여야 합니다.
  const [id, count, durability] = item;                         // 번호와 개수 내구도
  const isValid = isValidItemId(id) && count > 0 && count <= getStackLimit(id, CONFIG.STACK_SIZE); // 범위 확인
  if (!isValid) return null;                                    // 틀리면 빈 칸
  const isWorn = isTool(id) && durability > 0 && durability <= getMaxDurability(id); // 올바른 내구도인지
  return makeStack(id, count, { durability: isWorn ? durability : undefined, enchants: readEnchants(id, item[3]) }); // 마법까지 되살립니다.
}

/**
 * 인벤토리를 저장한다. 모양: { slots: [[번호, 개수, 내구도] 또는 null, ...], fuel, armor: 갑옷 4칸, xp: 경험치 }
 */
export function saveInventory() {
  const list = state.slots.map(stackToSave);                    // 칸마다 [번호, 개수] 내구도도 함수로
  try {                                                         // 저장이 막혀도 게임은 계속
    localStorage.setItem(CONFIG.INVENTORY_STORAGE_KEY, JSON.stringify({ slots: list, fuel: state.furnaceFuel, armor: state.armor.map(stackToSave), xp: state.xp, seed: state.enchantSeed })); // 글자로 바꿔 저장 화로 연료도 함께 갑옷·경험치도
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
    state.enchantSeed = !isOldSave && Number.isInteger(saved.seed) && saved.seed > 0 ? saved.seed : 1; // 마법부여 선택지 번호
    addStartTools();                                            // 무기가 생기기 전 저장이면 빈 칸에 무기·도구를 넣어 줍니다.
    if (isOldSave) addStartExtras();                            // 예전 저장이면 화살·횃불·사과도 넣어 줍니다. (활을 쓸 수 있게)
    return true;                                                // 불러왔습니다.
  } catch (error) {                                             // 읽기에 실패하면
    console.warn('저장된 인벤토리를 불러오지 못해 처음 블록으로 시작해요:', error); // 이유만 남깁니다.
    fillStartItems();                                           // 처음 블록으로
    return false;                                               // 저장하지 못함
  }
}

/** 소리·음악 켜고 끈 설정을 저장한다. */
export function saveSettings() {
  try {                                                         // 저장이 막혀도 게임은 계속
    localStorage.setItem(CONFIG.SETTINGS_STORAGE_KEY, JSON.stringify({ isMuted: state.isMuted, isMusicOn: state.isMusicOn, difficulty: state.difficulty })); // 난이도도 같이 · 켜고 끈 설정을 글자로 저장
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
    if (saved && Object.hasOwn(CONFIG.DIFFICULTY, saved.difficulty)) state.difficulty = saved.difficulty; // 있는 난이도일 때만
  } catch (error) {                                             // 읽기에 실패하면
    console.warn('설정을 불러오지 못해 기본값으로 시작해요:', error); // 이유만 남깁니다.
  }
}

/** 플레이어의 세계·자리·체력·모드를 저장한다 */
export function savePlayer() {
  saveAnimals();                                                // 기르는 동물도 같이
  const { x, y, z } = state.position;                           // 자리
  const round = (value) => Math.round(value * 100) / 100;       // 소수 둘째 자리까지
  const data = {                                                // 저장할 값
    dimension: state.isGameOver ? 'over' : state.dimension,     // 세계
    position: state.isGameOver ? null : [round(x), round(y), round(z)], // 자리 (쓰러졌으면 시작 자리로)
    look: [round(state.yaw), round(state.pitch)],               // 보는 방향
    health: state.isGameOver ? CONFIG.MAX_HEALTH : Math.ceil(state.health), // 체력
    hunger: round(state.hunger), time: round(state.timeOfDay),  // 배고픔과 시각
    isCreative: state.isCreative, isFlying: state.isFlying,     // 모드
    spawnPoint: state.spawnPoint, isBossDefeated: state.isBossDefeated, isMantaDefeated: state.isMantaDefeated, effects: state.isGameOver ? {} : state.effects, // 침대 자리와 보스
  };
  try {                                                         // 저장 공간이 꽉 찼을 수도 있어서
    localStorage.setItem(CONFIG.PLAYER_STORAGE_KEY, JSON.stringify(data)); // 저장
  } catch (error) {                                             // 못 하면
    console.warn('플레이어를 저장하지 못했어요:', error);         // 알리기만
  }
}

/** 값이 min~max 사이의 숫자면 그대로, 아니면 기본값 */
function readNumber(value, { min, max, fallback }) {
  return Number.isFinite(value) && value >= min && value <= max ? value : fallback; // 이상한 값은 버림
}

/** 저장한 자리에서 이어 하게 한다. 저장이 없거나 자리가 막혔으면 시작 자리 그대로 */
export function loadPlayer() {
  let saved = null;                                             // 저장한 값
  try {                                                         // 저장이 깨졌을 수도 있음
    saved = JSON.parse(localStorage.getItem(CONFIG.PLAYER_STORAGE_KEY) || 'null'); // 읽기
  } catch (error) {                                             // 못 읽으면
    console.warn('플레이어를 불러오지 못해 시작 자리에서 시작해요:', error); // 이유를 남기고 시작 자리에서
  }
  if (saved && typeof saved === 'object') {                     // 있으면
    state.isCreative = saved.isCreative === true;               // 모드
    state.isBossDefeated = saved.isBossDefeated === true;       // 보스
    state.isMantaDefeated = saved.isMantaDefeated === true;     // 바깥 섬 보스
    readEffects(saved.effects);                                 // 물약 효과
    state.health = readNumber(saved.health, { min: 1, max: CONFIG.MAX_HEALTH, fallback: CONFIG.MAX_HEALTH }); // 체력
    state.hunger = readNumber(saved.hunger, { min: 0, max: CONFIG.MAX_HUNGER, fallback: CONFIG.MAX_HUNGER }); // 배고픔
    state.timeOfDay = readNumber(saved.time, { min: 0, max: 1, fallback: state.timeOfDay }); // 시각
    const spawn = saved.spawnPoint;                             // 침대 자리
    if (spawn && Number.isInteger(spawn.x) && Number.isInteger(spawn.z)) state.spawnPoint = { x: spawn.x, z: spawn.z }; // 맞으면 씀
    const look = Array.isArray(saved.look) ? saved.look : [];   // 보는 방향
    state.yaw = readNumber(look[0], { min: -1e6, max: 1e6, fallback: state.yaw });      // 좌우
    state.pitch = readNumber(look[1], { min: -1.57, max: 1.57, fallback: 0 });          // 위아래
  }
  applyMode();                                                  // 모드에 맞게 화면을 바꿈
  placePlayerAtSpawn();                                         // 우선 시작 자리
  const position = saved && Array.isArray(saved.position) && saved.position.length === 3 && saved.position.every(Number.isFinite) ? saved.position : null; // 저장한 자리
  if (!position || !Object.hasOwn(worldChanges, saved.dimension)) { // 없으면 시작 자리에서
    updateChunks(9);                                            // 둘레 땅을 미리 만듦
    return;                                                     // 여기서 끝
  }
  changeWorld(saved.dimension, Math.floor(position[0]), Math.floor(position[2])); // 그 세계로
  state.position.set(...position);                              // 그 자리에
  state.fallStartY = state.position.y;                          // 떨어진 높이를 처음으로
  state.needsPortalExit = true;                                 // 문 안에서 저장했어도 바로 이동하지 않게
  state.isFlying = state.isCreative && saved.isFlying === true; // 날던 중이면 그대로
  if (position[1] < CONFIG.WORLD_BOTTOM_Y || isBodyBlocked(state.position, CONFIG.PLAYER_WIDTH, CONFIG.PLAYER_HEIGHT)) { // [NEW] 세계 밖이거나 막혔으면 시작 자리로
    placePlayerAtSpawn();                                       // 시작 자리로 돌려보냄
    updateChunks(9);                                            // 둘레 땅을 미리 만듦
    return;                                                     // 여기서 끝
  }
  spawnBossIfNeeded();                                          // 공허의 섬이면 보스도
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
  let total = 0;                                                // 불러온 수
  Object.entries(worldChanges).forEach(([name, changes]) => {   // 세계마다
    try {                                                       // 저장 내용이 깨졌을 수도 있어서
      const saved = JSON.parse(localStorage.getItem(WORLD_KEYS[name]) || '[]'); // 읽고
      if (!Array.isArray(saved)) return;                        // 모양이 다르면 건너뜀
      saved.forEach((item) => {                                 // 하나씩
        if (!Array.isArray(item) || item.length !== 4 || !item.every(Number.isInteger)) return; // 이상한 값은 건너뜀
        const [x, y, z, blockId] = item;                        // 좌표와 블록 번호
        if (y < CONFIG.WORLD_BOTTOM_Y || y >= CONFIG.WORLD_HEIGHT || blockId < 0 || blockId >= BLOCK_TYPES.length) return; // 범위를 벗어나면 건너뜀
        changes.set(toBlockKey(x, y, z), blockId);              // 기억
      });
    } catch (error) {                                           // 못 읽으면
      console.warn('저장된 블록을 불러오지 못해 새 세계로 시작해요:', error); // 알리고
      changes.clear();                                          // 그 세계는 처음부터
    }
    total += changes.size;                                      // 더함
  });
  return total;                                                 // 모두 몇 개인지
}

/**
 * 세계를 처음 상태로 되돌린다. (R 두 번) 바꾼 블록과 저장을 지우고 청크를 새로 만든다.
 */
export function resetWorld() {
  clearTimeout(saveTimer);                                      // 남은 저장 예약을 취소합니다.
  Object.values(worldChanges).forEach((changes) => changes.clear()); // 세 세계의 바꾼 블록을 모두 지우고
  state.isBossDefeated = false;                                 // 보스도 다시 나타나게
  state.isMantaDefeated = false;                                // 가오리도
  clearEffects();                                               // 물약 효과
  forgetAnimals();                                              // 기르던 동물
  resetJournal();                                               // 모험 일지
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
  savePlayer();                                                 // 자리도 새로 저장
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
    return;                                                     // 여기서 끝
  }
  state.resetAskedAt = now;                                     // 처음 누른 시각을 기억하고
  showMessage('R을 한 번 더 누르면 바꾼 블록과 인벤토리가 처음으로 돌아가요');   // 한 번 더 누르라고 알려 줍니다.
}
