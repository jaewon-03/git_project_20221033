/**
 * warp.js
 * 역할: 크리에이티브의 '이동·보스' 탭. 단추를 누르면 다른 세계로 바로 이동하거나 보스를 불러낸다.
 * 사용처: creative.js(탭), item-use.js(보스 소환 알)
 */

import { state } from './state.js'; // 현재 상태(state.js)에서 가져옵니다.
import { warpTo, getWorldLabel } from './travel.js'; // 이동(travel.js)에서 가져옵니다.
import { getBoss, getBossWords } from './boss-info.js'; // 보스 정보(boss-info.js)에서 가져옵니다.
import { summonBoss, dismissBoss } from './boss.js'; // 보스(boss.js)에서 가져옵니다.
import { restoreCrystals } from './boss-crystals.js'; // 회복 수정(boss-crystals.js)에서 가져옵니다.
import { showMessage, warpPanel } from './ui.js'; // 화면 요소(ui.js)에서 가져옵니다.

// 단추 목록: [그림, 이름, 설명, 누르면 할 일]
const PLACES = [
  ['🌳', '지상 세계', '떠났던 자리로 돌아가기', () => warpTo('over')], // 지상
  ['🏠', '시작 자리', '처음 시작한 곳', () => warpTo('home')],  // 시작 자리
  ['🏘️', '마을', '주민과 에메랄드로 거래하는 곳', () => warpTo('village')], // 마을
  ['🗝️', '지하 유적', '보물 상자와 몬스터 소환석', () => warpTo('dungeon')], // 유적
  ['✨', '별의 제단', '공허의 섬으로 가는 문이 있는 곳', () => warpTo('altar')], // 제단
  ['🔥', '지옥', '용암 바다와 도깨비', () => warpTo('hell')],   // 지옥
  ['🌌', '공허의 섬', '공허 용이 지키는 하늘 섬', () => warpTo('void')], // 공허
  ['🏝️', '공허의 바깥 섬', '공허 가오리가 사는 작은 섬', () => warpTo('outer')], // 바깥 섬
];

/**
 * 보스가 없으면 부르고, 있으면 돌려보낸다. 불렀으면 true
 * @param {string} kind - 'dragon' 공허 용 | 'manta' 공허 가오리
 */
export function toggleBoss(kind) {
  const boss = getBoss(kind);                                   // 지금 있는 보스
  const words = getBossWords(kind);                             // '공허 용을', '공허 용이'
  if (boss) {                                                   // 있으면 없앰
    dismissBoss(boss);                                          // 보스를 돌려보냄
    showMessage(`${words.object} 돌려보냈어요`);                      // 돌려보냈다고 알림
    return false;                                               // 아니라고 알려 줌
  }
  const made = summonBoss(kind);                                // 불러냄
  if (made.isGuardian) restoreCrystals();                       // 공허의 섬이면 회복 수정도 되살려 보스전을 처음부터
  showMessage(`${words.subject} 나타났어요!`);              // 안내 (크리에이티브면 boss.js의 싸우는 방법 안내로 바뀜)
  return true;                                                  // 부름
}

/** 단추 하나를 만든다 */
function createButton([icon, title, detail, action], onDone) {
  const button = document.createElement('button');             // 누를 단추
  button.type = 'button';                                       // 보통 단추
  button.className = 'recipe warp-button';                      // 제작법 단추와 같은 모양
  const iconBox = document.createElement('span');              // 그림 자리
  iconBox.className = 'warp-icon';                              // 큰 그림 글자
  iconBox.textContent = icon;                                   // 그림
  const text = document.createElement('span');                 // 글자 묶음
  text.className = 'recipe-text';                               // 두 줄 모양
  const name = document.createElement('strong');               // 이름
  name.textContent = title;                                     // 넣기
  const small = document.createElement('small');               // 설명
  small.textContent = detail;                                   // 넣기
  text.append(name, small);                                     // 묶고
  button.append(iconBox, text);                                 // 단추에 넣음
  button.addEventListener('click', () => {                      // 화면을 닫고 이동
    onDone();                                                   // 화면을 닫고
    action();                                                   // 그곳으로 이동
  });
  return button;                                                // 돌려줌
}

/**
 * 이동·보스 단추를 다시 그린다.
 * @param {() => void} onDone - 단추를 누르면 먼저 부를 함수 (가방 화면 닫기)
 */
export function renderWarpPanel(onDone) {
  const bossButtons = [['dragon', '🐉', '공허 용'], ['manta', '🌊', '공허 가오리']].map(([kind, icon, name]) => (getBoss(kind) // 보스마다 있을 때와 없을 때가 다름
    ? [icon, `${name} 돌려보내기`, '지금 있는 보스를 없애요', () => toggleBoss(kind)] // 있을 때
    : [icon, `${name} 부르기`, '지금 있는 곳 하늘에 나타나요', () => toggleBoss(kind)])); // 없을 때
  const here = document.createElement('p');                    // 지금 있는 곳
  here.className = 'station-info';                              // 노란 안내 글 모양
  here.textContent = `지금 있는 곳: ${getWorldLabel()}`;          // 글자
  warpPanel.replaceChildren(here, ...[...PLACES, ...bossButtons].map((entry) => createButton(entry, onDone))); // 모두 새로 넣음
  warpPanel.querySelector('button').disabled = state.dimension === 'over'; // 이미 지상이면 '지상 세계'는 누를 일이 없음
}
