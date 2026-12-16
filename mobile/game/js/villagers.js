/**
 * villagers.js  새 파일
 * 역할: 마을 주민: 직업별 모습, 에메랄드 거래 목록과 거래 창, 마을에 주민 세우기를 맡는다.
 * 사용처: item-use.js가 주민을 우클릭할 때 거래 창을 열고, mob-types.js·main.js가 주민을 세우고 그린다.
 */
import * as THREE from 'three';                                    // 3D 라이브러리
import { CONFIG } from './config.js';                              // 설정값
import { state } from './state.js';                                // 게임 상태
import { mobs } from './mobs.js'; // 몬스터·동물(mobs.js)에서 가져옵니다.
import { spawnMob } from './mob-spawning.js'; // 몹 만들기·없애기(mob-spawning.js)에서 가져옵니다.
import { createBuilder } from './mob-looks.js'; // 몹 모습(mob-looks.js)에서 가져옵니다.
import { getVillagesNear, getVillagerSpots } from './structures.js'; // 마을 자리
import { chunks, findSurfaceY, toChunkCoords } from './world.js';  // 청크와 땅 높이
import { getIdByKey, getItemName } from './items.js'; // 물건(items.js)에서 가져옵니다.
import { countItem, removeItem, addItem, drawSlotIcon } from './inventory.js'; // 가방
import { spawnDrop } from './drops.js';                            // 떨어진 물건
import { spawnXpOrbs } from './survival.js';                       // 경험치 구슬
import { completeGoal } from './journal.js';                       // 모험 일지
import { playEffect } from './audio.js'; // 소리(audio.js)에서 가져옵니다.
import { tradeTitle, tradeInfo, tradeList, showMessage } from './ui.js'; // 거래 창

// 직업: 이름, 옷·앞치마·모자 색, 거래 [주는 것, 개수, 받는 것, 개수]
export const JOBS = { // 직업마다 이름·옷 색·거래 목록
  farmer: { name: '농부', robe: 0x8a6a3a, apron: 0x5f8c3c, hat: 0xe0c060, trades: [['wheat', 16, 'emerald', 1], ['rawMeat', 10, 'emerald', 1], ['emerald', 1, 'bread', 6], ['emerald', 1, 'apple', 5], ['emerald', 1, 'sapling', 4], ['emerald', 6, 'goldenApple', 1]] }, // 농사
  smith: { name: '대장장이', robe: 0x4a4a54, apron: 0x7a4a2a, hat: 0x2e2e36, trades: [['coal', 16, 'emerald', 1], ['ironIngot', 5, 'emerald', 1], ['emerald', 4, 'ironSword', 1], ['emerald', 3, 'shield', 1], ['emerald', 7, 'ironChestplate', 1], ['emerald', 14, 'diamondPickaxe', 1]] }, // 무기·갑옷
  fisher: { name: '어부', robe: 0x3a6a8a, apron: 0xd8d0b8, hat: 0x2c5070, trades: [['rawFish', 8, 'emerald', 1], ['string', 12, 'emerald', 1], ['emerald', 2, 'fishingRod', 1], ['emerald', 1, 'cookedFish', 6], ['emerald', 3, 'bucket', 1]] }, // 낚시
  brewer: { name: '물약장수', robe: 0x6a4a9a, apron: 0xb89ae0, hat: 0x4a2e78, trades: [['mushroom', 10, 'emerald', 1], ['emerald', 1, 'bottle', 4], ['emerald', 1, 'lapis', 4], ['emerald', 3, 'potionHeal', 1], ['emerald', 4, 'potionNight', 1], ['emerald', 4, 'potionSpeed', 1], ['emerald', 10, 'brewingStand', 1]] }, // 물약
  explorer: { name: '탐험가', robe: 0x9a5a3a, apron: 0x3a3a44, hat: 0x6a4020, trades: [['starShard', 1, 'emerald', 3], ['quartz', 12, 'emerald', 1], ['emerald', 3, 'treasureMap', 1], ['emerald', 1, 'arrow', 12], ['emerald', 1, 'torch', 12], ['emerald', 5, 'voidPearl', 1]] }, // 모험 물건
};
const JOB_KEYS = Object.keys(JOBS);                                // 직업 이름들
let checkTimer = 0;                                                // 마을을 살필 때까지 남은 시간
let trader = null;                                                 // 지금 거래하는 주민

/** 주민의 몸을 만든다. 긴 옷과 모자, 직업 색의 앞치마. */
export function buildVillager({ job = JOB_KEYS[Math.floor(Math.random() * JOB_KEYS.length)] } = {}) {
  const builder = createBuilder();                                 // 상자 붙이는 도구
  const { group, materials, light, box, pivot } = builder;         // 자주 쓰는 것
  const look = JOBS[job];                                          // 직업 색
  const robe = builder.material(look.robe);                        // 옷
  const skin = builder.material([0xe0b088, 0xc98a5a, 0x9a6a44][Math.floor(Math.random() * 3)]); // 피부색은 여러 가지
  const body = pivot(group, 0, 0, 0);                              // 몸
  box(body, [0.56, 0.62, 0.36], robe, 0, 1.05, 0);                 // 윗몸
  box(body, [0.62, 0.5, 0.42], robe, 0, 0.52, 0);                  // 긴 옷자락
  box(body, [0.4, 0.82, 0.04], look.apron, 0, 0.82, 0.215);        // 앞치마
  box(body, [0.6, 0.07, 0.4], 0x3a2a1c, 0, 0.77, 0);               // 허리띠
  const legs = [-0.13, 0.13].map((x) => {                          // 다리 두 개
    const leg = pivot(group, x, 0.36, 0);                          // 다리 축
    box(leg, [0.2, 0.36, 0.24], 0x3a2e28, 0, -0.18, 0.02);         // 장화
    return leg;                                                    // 움직이려고
  });
  const arms = [-0.36, 0.36].map((x) => {                          // 팔 두 개
    const arm = pivot(group, x, 1.3, 0);                           // 어깨 축
    box(arm, [0.18, 0.46, 0.22], robe, 0, -0.2, 0);                // 소매
    box(arm, [0.16, 0.16, 0.18], skin, 0, -0.5, 0);                // 손
    return arm;                                                    // 움직이려고
  });
  const head = pivot(group, 0, 1.38, 0);                           // 목 축
  box(head, [0.44, 0.44, 0.42], skin, 0, 0.22, 0);                 // 머리
  box(head, [0.07, 0.08, 0.02], 0x2a2a2a, -0.1, 0.25, 0.215);      // 눈
  box(head, [0.07, 0.08, 0.02], 0x2a2a2a, 0.1, 0.25, 0.215);       // 눈
  box(head, [0.14, 0.03, 0.02], 0xa05a4a, 0, 0.1, 0.215);          // 입
  box(head, [0.48, 0.14, 0.46], look.hat, 0, 0.46, 0);             // 모자
  box(head, [0.66, 0.05, 0.64], look.hat, 0, 0.4, 0);              // 모자챙
  return { group, materials, light, legs, arms, head, job };       // 몸과 직업
}

/** 가까운 마을에 주민이 없으면 집 앞마다 한 명씩 세운다. (게임 루프에서 부름) */
export function updateVillagers(dt) {
  if (!state.isPlaying || state.dimension !== 'over') return;      // 지상에서만
  checkTimer -= dt;                                                // 시간이 감
  if (checkTimer > 0) return;                                      // 아직
  checkTimer = CONFIG.VILLAGER_CHECK_SECONDS;                                                // 1.5초마다
  getVillagesNear(state.position.x, state.position.z, CONFIG.VILLAGER_SEARCH_DISTANCE).forEach((village) => { // 가까운 마을마다
    const here = Math.hypot(village.x - state.position.x, village.z - state.position.z); // 마을까지 거리
    if (here < CONFIG.VILLAGE_RADIUS) completeGoal('village');     // 마을에 들어옴
    if (here > CONFIG.VILLAGER_SPAWN_DISTANCE || mobs.some((mob) => mob.villageKey === village.key)) return; // 멀거나 이미 있음
    if (!chunks.get(toChunkCoords(village.x, village.z).key)?.isMeshed) return; // 땅이 아직 안 만들어짐
    getVillagerSpots(village).forEach((spot, i) => {               // 집 앞 자리마다
      const villager = spawnMob('villager', spot.x + 0.5, findSurfaceY(spot.x, spot.z), spot.z + 0.5, { job: JOB_KEYS[i] }); // 직업을 차례로
      Object.assign(villager, { villageKey: village.key, home: { x: spot.x + 0.5, z: spot.z + 0.5 } }); // 돌아올 집
    });
  });
}

/** 집에서 멀어진 주민이 돌아갈 방향 (가까우면 null) */
export function getWayHome(mob) {
  if (!mob.home) return null;                                      // 집이 없으면 자유롭게
  const way = new THREE.Vector3(mob.home.x - mob.position.x, 0, mob.home.z - mob.position.z); // 집 쪽
  return way.length() > CONFIG.VILLAGER_HOME_DISTANCE ? way.normalize() : null;                // 9칸 넘게 멀면 집으로
}

/** 지금 거래하는 주민인지 (거래하는 동안 서 있게) */
export function isTrading(mob) {
  return trader === mob;                                           // 같은 주민인가
}

/** 거래를 시작한다. 맞은 지 얼마 안 된 주민은 거래하지 않는다. */
export function startTrade(mob, now) {
  if (now < mob.fleeUntil) {                                       // 방금 때렸음
    showMessage('놀란 주민이 거래하지 않으려고 해요');                            // 왜 거래가 안 되는지 알림
    return false;                                                  // 아니라고 알려 줌
  }
  trader = mob;                                                    // 이 주민과
  renderTrades();                                                  // 목록을 그림
  playEffect('villagerHum');                                       // 인사
  return true;                                                     // 시작함
}

/** 거래를 끝낸다. */
export function endTrade() {
  trader = null;                                                   // 놓아 줌
}

/** 거래 목록을 다시 그린다. */
export function renderTrades() {
  if (!trader) return;                                             // 거래 중이 아님
  const job = JOBS[trader.job];                                    // 직업
  tradeTitle.textContent = `${job.name}의 가게`;                  // 제목
  const emeralds = countItem(getIdByKey('emerald'));               // 가진 에메랄드
  tradeInfo.textContent = `가진 에메랄드 ${Number.isFinite(emeralds) ? `${emeralds}개` : '무제한'}`; // 안내
  tradeList.replaceChildren(...job.trades.map((trade, index) => createTradeButton(trade, index))); // 버튼들
}

/** 거래 버튼 하나를 만든다. */
function createTradeButton([giveKey, giveCount, getKey, getCount], index) {
  const item = document.createElement('li');                       // 목록 한 줄
  const button = document.createElement('button');                 // 누르는 버튼
  button.type = 'button';                                          // 양식 전송이 아님
  button.className = 'recipe trade';                               // 제작법 버튼과 같은 모양
  button.dataset.index = String(index);                            // 몇 번째 거래인지
  button.disabled = countItem(getIdByKey(giveKey)) < giveCount;    // 모자라면 못 누름
  const part = (key, count) => {                                   // 그림과 이름 한 묶음
    const box = document.createElement('span');                    // 묶음
    box.className = 'trade-part';                                  // 모양
    const icon = document.createElement('canvas');                 // 그림판
    icon.width = 32;                                               // 크기
    icon.height = 32;                                              // 세로 크기
    drawSlotIcon(icon.getContext('2d'), getIdByKey(key), 32);      // 물건 그림
    const text = document.createElement('small');                  // 글자
    text.textContent = `${getItemName(getIdByKey(key))} ${count}`; // 이름과 개수
    box.append(icon, text);                                        // 붙이기
    return box;                                                    // 완성
  };
  const arrow = document.createElement('span');                    // 화살표
  arrow.className = 'trade-arrow';                                 // 모양
  arrow.textContent = '→';                                         // 주고 → 받기
  button.append(part(giveKey, giveCount), arrow, part(getKey, getCount)); // 순서대로
  item.appendChild(button);                                        // 줄에 넣기
  return item;                                                     // 완성
}

/**
 * 거래 버튼을 눌렀을 때 물건을 바꾼다.
 * @param {MouseEvent} event - 클릭 (Shift면 되는 만큼 여러 번)
 * @returns {boolean} 거래했으면 true
 */
export function handleTradeClick(event) {
  const button = event.target.closest('.trade');                   // 누른 버튼
  if (!button || button.disabled || !trader) return false;         // 버튼이 아니거나 못 누름
  const [giveKey, giveCount, getKey, getCount] = JOBS[trader.job].trades[Number(button.dataset.index)]; // 거래 내용
  const times = event.shiftKey ? 16 : 1;                           // Shift면 16번까지
  let made = 0;                                                    // 바꾼 횟수
  while (made < times && countItem(getIdByKey(giveKey)) >= giveCount) { // 되는 만큼
    removeItem(getIdByKey(giveKey), giveCount);                    // 주고
    const left = addItem(getIdByKey(getKey), getCount);            // 받고
    if (left > 0) spawnDrop({ id: getIdByKey(getKey), count: left }, state.position.x, state.position.y + 1, state.position.z); // 가방이 차면 발밑에
    made += 1;                                                     // 한 번
  }
  if (made === 0) return false;                                    // 못 바꿈
  spawnXpOrbs(made, trader.position.x, trader.position.y + 1, trader.position.z); // 경험치 조금
  completeGoal('trade');                                           // 첫 거래
  playEffect('trade');                                             // 짤랑
  return true;                                                     // 바꿈
}
