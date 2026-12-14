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
import { changedBlocks, toBlockKey, removeChunk, updateChunks } from './world.js'; // 세계 데이터(world.js)에서 가져옵니다.
import { placePlayerAtSpawn } from './player.js'; // 플레이어(player.js)에서 가져옵니다.

// 세계 전체가 아니라 "사람이 바꾼 블록"만 저장합니다. 나머지는 시드로 언제든 똑같이 다시 만들 수 있기 때문입니다.
export let saveTimer = null; // 저장 예약 타이머 번호입니다.

/**
 * 바꾼 블록을 localStorage에 저장한다. 모양: [[x, y, z, 블록번호], ...]
 */
export function saveChangedBlocks() {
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

/**
 * 저장을 조금 뒤로 예약한다. 연달아 블록을 바꾸면 마지막에 한 번만 저장된다.
 */
export function scheduleSave() {
  clearTimeout(saveTimer);                                      // 앞 예약은 취소하고
  saveTimer = setTimeout(saveChangedBlocks, CONFIG.SAVE_DELAY * 1000); // 새로 예약합니다.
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
  saveChangedBlocks();                                          // 저장 칸도 비웁니다.
  [...chunks.values()].forEach(removeChunk);                    // 지금 청크를 모두 정리합니다. (복사본으로 돌려야 지우면서 돌아도 안전)
  placePlayerAtSpawn();                                         // 시작 위치로 돌아갑니다.
  updateChunks(9);                                              // 주변 청크를 원래 지형으로 다시 만듭니다.
  showMessage('세계를 처음 상태로 되돌렸어요');                  // 알려 줍니다.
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
  showMessage('R을 한 번 더 누르면 바꾼 블록이 모두 사라져요');   // 한 번 더 누르라고 알려 줍니다.
}
