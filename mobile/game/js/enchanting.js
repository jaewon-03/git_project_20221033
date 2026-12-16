/**
 * enchanting.js
 * 역할: 마법부여대 화면 (물건 한 칸 + 선택지 세 개). 경험치 레벨을 써서 도구·무기·갑옷에 마법을 건다.
 * 사용처: crafting.js(가방 화면 안에서 같이 열림)
 * NOTE: 선택지는 state.enchantSeed로 정해져서, 물건을 뺐다 다시 넣어도 바뀌지 않는다. 마법을 한 번 걸면 새로 바뀐다.
 */

import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { enchantOptions, enchantInfo } from './ui.js'; // 화면 요소(ui.js)에서 가져옵니다.
import { countItem, removeItem } from './inventory.js'; // 인벤토리(inventory.js)에서 가져옵니다. (청금석)
import { ENCHANTMENTS, ITEM_TYPES, ITEM_ID, isTool } from './items.js'; // 물건(items.js)에서 가져옵니다.
import { getLevelInfo, spendLevels } from './survival.js'; // 경험치 레벨(survival.js)에서 가져옵니다.
import { playEffect } from './audio.js'; // 소리(audio.js)에서 가져옵니다.
import { completeGoal } from './journal.js'; // 모험 일지

export const enchantSlots = [null]; // 마법을 걸 물건이 놓이는 칸 하나 (가방 칸과 같은 방식으로 다루려고 배열)

/** 마법을 걸 수 있는 물건인지 (도구·무기·활·갑옷) */
export function isEnchantable(stack) {
  return isTool(stack.id);                                       // 내구도가 있는 물건이면 모두 가능
}

/** 번호(seed)가 같으면 늘 같은 순서로 나오는 무작위 수(0~1)를 만든다. */
function createRandom(seed) {
  let value = (seed * 48271) % 2147483647 || 1;                  // 처음 값 (0이면 안 되므로 1)
  return () => {                                                 // 부를 때마다 다음 수
    value = (value * 16807) % 2147483647;                        // 다음 수를 만듦
    return value / 2147483647;                                   // 0~1로 바꿔 돌려줌
  };
}

/**
 * 칸에 놓인 물건에 걸 수 있는 선택지 세 개를 만든다.
 * @returns {{enchants: object, cost: number, minLevel: number}[]} 선택지. 걸 수 없으면 빈 목록
 */
export function getEnchantOffers() {
  const stack = enchantSlots[0];                                 // 놓인 물건
  if (!stack || stack.enchants) return [];                       // 없거나 이미 마법이 걸렸으면 없음
  const keys = Object.keys(ENCHANTMENTS).filter((key) => ENCHANTMENTS[key].fits(ITEM_TYPES[stack.id])); // 이 물건에 맞는 마법
  const random = createRandom(state.enchantSeed * 1000 + stack.id); // 물건마다 다르지만 늘 같은 무작위
  return CONFIG.ENCHANT_COSTS.map((cost, tier) => {              // 세 단계마다
    const pool = [...keys];                                      // 뽑을 마법들
    const enchants = {};                                         // 이 선택지가 주는 마법
    const amount = tier === 2 ? Math.min(2, pool.length) : 1;    // 가장 비싼 선택지는 두 가지
    for (let i = 0; i < amount; i++) {                           // 정한 수만큼
      const [key] = pool.splice(Math.floor(random() * pool.length), 1); // 하나 뽑고 목록에서 뺌
      enchants[key] = Math.min(ENCHANTMENTS[key].max, Math.max(1, tier + 1 - i)); // 비쌀수록 높은 단계
    }
    return { enchants, cost, minLevel: CONFIG.ENCHANT_MIN_LEVELS[tier] }; // 선택지 하나
  });
}

/** 마법부여 선택지 버튼을 다시 그린다. */
export function renderEnchantOptions() {
  const stack = enchantSlots[0];                                 // 놓인 물건
  const { level } = getLevelInfo();                              // 지금 레벨
  const guide = !stack ? '도구·무기·활·갑옷을 칸에 놓아요' : stack.enchants ? '이미 마법이 걸려 있어요' : '마법을 하나 골라요'; // 상황에 맞는 안내
  enchantInfo.textContent = `내 레벨 ${level} · ${guide}`;       // 안내 글
  enchantOptions.innerHTML = '';                                 // 모두 지우고
  getEnchantOffers().forEach((offer, index) => {                 // 선택지마다
    const hasLapis = countItem(ITEM_ID.lapis) >= index + 1;             // 청금석이 충분한지 (1·2·3개)
    const isReady = hasLapis && (state.isCreative || level >= offer.minLevel); // 레벨과 청금석이 모두 되는지
    const item = document.createElement('li');                   // 목록 한 줄
    const button = document.createElement('button');             // 누를 버튼
    button.type = 'button';                                      // 폼을 보내지 않는 단추
    button.className = 'recipe enchant-option';                  // 제작법 버튼과 같은 모양
    button.dataset.index = String(index);                        // 몇 번째인지
    button.disabled = !isReady;                                  // 레벨이 모자라면 못 누름
    const badge = document.createElement('span');                // 값(레벨) 표시
    badge.className = 'enchant-cost';                            // 필요한 레벨을 적는 동그라미
    badge.textContent = String(offer.cost);                      // 필요한 레벨
    const text = document.createElement('span');                 // 글자 부분
    text.className = 'recipe-text';                              // 설명 글 모양
    const name = document.createElement('strong');               // 마법 이름들
    name.textContent = Object.entries(offer.enchants).map(([key, power]) => `${ENCHANTMENTS[key].name} ${power}`).join(' + '); // 예: 날카로움 2
    const detail = document.createElement('small');              // 값 설명
    detail.textContent = `레벨 ${offer.cost} · 청금석 ${index + 1}개${level < offer.minLevel && !state.isCreative ? ` (${offer.minLevel}레벨부터)` : hasLapis ? '' : ' (청금석 부족)'}`; // 모자라면 필요한 레벨
    text.append(name, detail);                                   // 넣기
    button.append(badge, text);                                  // 레벨과 설명을 넣음
    item.appendChild(button);                                    // 줄에 단추를 넣고
    enchantOptions.appendChild(item);                            // 목록에 넣음
  });
}

/**
 * 고른 선택지의 마법을 물건에 건다.
 * @param {number} index - 선택지 번호(0~2)
 * @returns {boolean} 걸었으면 true
 */
export function enchantItem(index) {
  const offer = getEnchantOffers()[index];                       // 고른 선택지
  if (!offer || countItem(ITEM_ID.lapis) < index + 1) return false; // 고를 것이 없거나 청금석이 모자람
  if (!state.isCreative) {                                       // 보통 때는
    if (getLevelInfo().level < offer.minLevel) return false;     // 레벨 확인
    spendLevels(offer.cost);                                     // 레벨을 씀
  }
  removeItem(ITEM_ID.lapis, index + 1);                          // 레벨까지 확인한 다음 청금석을 씀
  enchantSlots[0].enchants = offer.enchants;                     // 물건에 마법을 붙임
  state.enchantSeed = 1 + Math.floor(Math.random() * 1000000);   // 다음 선택지를 새로 정함
  playEffect('enchant');                                         // 맑은 소리
  completeGoal('enchant');                                       // 모험 일지
  return true;                                                   // 성공
}
