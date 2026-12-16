/**
 * chests.js
 * 역할: 상자 블록 안에 넣어 둔 물건(상자마다 27칸)을 기억하고 저장·불러오기 한다.
 * 사용처: crafting.js(상자 화면), interaction.js(상자 부수면 쏟기), storage.js(저장), main.js(처음 불러오기)
 * NOTE: 상자 좌표 키("x,y,z") → 27칸 목록. 빈 상자는 저장하지 않는다. 저장 키는 CONFIG.CHEST_STORAGE_KEY
 */

import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 현재 상태(state.js)에서 가져옵니다.
import { getLootKind, rollLoot } from './structures.js';           // [NEW] 마을·유적 상자의 보물
import { makeStack } from './inventory.js';                        // [NEW] 물건 묶음 만들기
import { getIdByKey } from './items.js';                           // [NEW] 이름으로 번호 찾기
import { stackToSave, stackFromSave } from './storage.js'; // 칸을 저장 모양으로 바꾸는 함수(storage.js)에서 가져옵니다.

export const chestContents = new Map(); // 상자 좌표 키 → 27칸 목록 (물건 또는 null)
/** 좌표 키에 세계 이름을 붙인다. 지상은 예전 저장과 같게 그대로 둔다 ("hell:1,2,3") */
function toChestKey(blockKey) {
  return state.dimension === 'over' ? blockKey : `${state.dimension}:${blockKey}`; // 같은 좌표라도 세계마다 다른 상자
}

/** [NEW] 처음 여는 상자의 27칸을 만든다. 마을·유적 상자면 보물을 흩어 놓는다. */
function fillNewChest(blockKey) {
  const slots = Array(CONFIG.CHEST_SIZE).fill(null);               // [NEW] 빈 칸
  const kind = getLootKind(blockKey);                              // [NEW] 보물 상자인가
  if (!kind) return slots;                                         // [NEW] 아니면 빈 상자
  rollLoot(kind).forEach(([itemKey, count]) => {                   // [NEW] 보물마다
    let index = Math.floor(Math.random() * slots.length);          // [NEW] 아무 칸이나
    while (slots[index]) index = (index + 1) % slots.length;       // [NEW] 차 있으면 다음 칸
    slots[index] = makeStack(getIdByKey(itemKey), count);          // [NEW] 넣기
  });
  return slots;                                                    // [NEW] 완성
}

/**
 * 그 자리 상자의 27칸을 돌려준다. 처음 여는 상자면 빈 칸 27개를 만든다.
 * @param {string} key - 상자 좌표 키 "x,y,z"
 */
export function getChestSlots(blockKey) {
  const key = toChestKey(blockKey);                             // 세계를 붙인 키
  if (!chestContents.has(key)) chestContents.set(key, fillNewChest(blockKey)); // [NEW] 처음 열면 새로 채움 (내가 놓은 상자는 빈 칸)
  return chestContents.get(key);                                // 그 상자의 칸 목록
}

/**
 * 상자를 부쉈을 때 안의 물건을 모두 꺼내 목록으로 돌려주고 상자 기억을 지운다.
 * @returns {object[]} 꺼낸 물건들 (빈 칸은 빼고)
 */
export function takeAllFromChest(blockKey) {
  const key = toChestKey(blockKey);                             // 세계를 붙인 키
  const slots = getChestSlots(blockKey);                           // [NEW] 안 열어 본 보물 상자도 채워서
  if (getLootKind(blockKey)) chestContents.set(key, Array(CONFIG.CHEST_SIZE).fill(null)); // [NEW] 보물 상자는 '비었음'을 기억 (같은 자리에서 또 나오지 않게)
  else chestContents.delete(key);                                  // [NEW] 내 상자는 지움
  return slots.filter(Boolean);                                 // 물건이 든 칸만
}

/** 모든 상자 안 물건을 저장한다. 모양: { "x,y,z": [[번호, 개수, 내구도] 또는 null, ...] } */
export function saveChests() {
  const data = {};                                              // 저장할 내용
  chestContents.forEach((slots, key) => {                       // 상자마다
    if (slots.some(Boolean)) data[key] = slots.map(stackToSave);   // [NEW] 물건이 있는 상자만
    else if (!key.includes(':') && getLootKind(key, 'over')) data[key] = []; // [NEW] 다 꺼낸 보물 상자는 빈 채로 기억
  });
  try {                                                         // 저장이 막혀도 게임은 계속
    if (Object.keys(data).length === 0) localStorage.removeItem(CONFIG.CHEST_STORAGE_KEY); // 빈 상자뿐이면 저장 칸을 비움
    else localStorage.setItem(CONFIG.CHEST_STORAGE_KEY, JSON.stringify(data)); // 글자(JSON)로 바꿔 저장
  } catch (error) {                                             // 실패하면
    console.warn('상자를 저장하지 못했어요:', error);              // 이유만 남깁니다.
  }
}

/** 저장된 상자 안 물건을 불러온다. 망가진 값은 빈 칸으로 바꿔 게임이 멈추지 않게 한다. */
export function loadChests() {
  chestContents.clear();                                        // 먼저 비우고
  try {                                                         // 망가진 값이면 catch로
    const saved = JSON.parse(localStorage.getItem(CONFIG.CHEST_STORAGE_KEY) || '{}'); // 없으면 빈 묶음
    Object.entries(saved).forEach(([key, list]) => {            // 상자마다
      if (!/^((hell|void):)?-?\d+,-?\d+,-?\d+$/.test(key) || !Array.isArray(list)) return; // 모양이 다르면 건너뜀 (다른 세계 상자는 앞에 이름이 붙음)
      chestContents.set(key, Array.from({ length: CONFIG.CHEST_SIZE }, (_, index) => stackFromSave(list[index]))); // 칸마다 확인해서 넣음
    });
  } catch (error) {                                             // 읽기에 실패하면
    console.warn('저장된 상자를 불러오지 못했어요:', error);       // 이유만 남깁니다.
  }
}
