/**
 * difficulty.js  새 파일
 * 역할: 난이도(쉬움·보통·어려움)를 고르고, 다른 파일에 지금 난이도의 배율을 알려 준다.
 * 배율 값은 config.js의 DIFFICULTY에 있다. 게임 중에 바꿔도 바로 적용된다.
 * 사용처: main.js가 setUpDifficulty()로 시작하고, health.js·mob-damage.js·mob-spawning.js·boss.js·spawners.js가 getRules()로 배율을 묻는다.
 */
import { CONFIG } from './config.js';                              // 설정값
import { state } from './state.js';                                // 게임 상태
import { difficultyBox, difficultyNote, showMessage } from './ui.js'; // 화면
import { saveSettings } from './storage.js';                       // 설정 저장
import { playEffect } from './audio.js';                           // 소리

/** 지금 난이도의 배율을 돌려준다. */
export function getRules() {
  return CONFIG.DIFFICULTY[state.difficulty] || CONFIG.DIFFICULTY.normal; // 모르는 값이면 보통
}

/** 고른 단추와 설명을 화면에 맞춘다. */
export function renderDifficulty() {
  difficultyBox.querySelectorAll('button').forEach((button) => {   // 단추마다
    button.setAttribute('aria-pressed', String(button.dataset.difficulty === state.difficulty)); // 고른 것만 켜짐
  });
  difficultyNote.textContent = state.isCreative ? '크리에이티브에서는 다치지 않아요 · 서바이벌로 바꾸면 적용돼요' : getRules().note; // 설명
}

/** 난이도를 바꾸고 기억한다. */
export function setDifficulty(key) {
  if (!CONFIG.DIFFICULTY[key]) return;                             // 없는 난이도
  state.difficulty = key;                                          // 바꿈
  renderDifficulty();                                              // 화면
  saveSettings();                                                  // 기억
  playEffect('pickup', 0.8);                                       // 톡
  showMessage(`난이도: ${getRules().name}`);                        // 안내
}

/** 난이도 단추를 연결한다. (시작할 때 한 번) */
export function setUpDifficulty() {
  difficultyBox.addEventListener('click', (event) => {             // 단추 묶음을 누르면
    event.stopPropagation();                                       // 게임이 시작되지 않게
    const button = event.target.closest('button');                 // 누른 단추
    if (!button) return;                                           // 단추 사이를 눌렀음
    setDifficulty(button.dataset.difficulty);                      // 바꿈
    button.blur();                                                 // 키보드가 게임으로 가게
  });
  renderDifficulty();                                              // 처음 모습
}
