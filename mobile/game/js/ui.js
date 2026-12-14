/**
 * ui.js
 * 역할: HTML 요소(체력바, 인벤토리, 안내 글 등)를 찾아 두고, 위쪽 안내 글을 띄운다.
 * 사용처: 다른 js 파일이 import 해서 쓴다. (시작은 main.js)
 */

import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.

export const container = document.getElementById('game-container'); // 3D 화면을 넣을 상자입니다.
export const startScreen = document.getElementById('start-screen');   // 시작 안내 화면입니다.
export const healthBar = document.getElementById('health-bar');       // 왼쪽 위 체력바 전체입니다. (HTML id와 철자를 맞춤)
export const healthFill = document.getElementById('health-fill');     // 체력만큼 채워지는 빨간 막대입니다.
export const healthText = document.getElementById('health-text');     // 체력 숫자입니다.
export const damageFlash = document.getElementById('damage-flash');   // 맞을 때 화면 가장자리가 붉게 번쩍이는 판입니다.
export const gameOverScreen = document.getElementById('game-over-screen'); // 게임 오버 안내 화면입니다.
export const gameOverDetail = document.getElementById('game-over-detail'); // 버틴 시간을 보여 주는 글입니다.
export const inventoryBar = document.getElementById('inventory-bar'); // 아래쪽 인벤토리 줄입니다. (HTML id와 철자를 맞춤)
export const inventorySlots = inventoryBar.querySelectorAll('.inventory-slot'); // 인벤토리 칸 4개입니다.
export const gameMessage = document.getElementById('game-message');    // 화면 위쪽에 잠깐 뜨는 안내 글입니다.
export let messageTimer = null;                                       // 안내 글을 숨기는 타이머 번호입니다. (새 글이 오면 취소)

/**
 * 화면 위쪽에 안내 글을 잠깐 보여 준다.
 * @param {string} text - 보여 줄 글
 */
export function showMessage(text) {
  gameMessage.textContent = text;                              // 글을 바꾸고
  gameMessage.classList.add('is-showing');                     // 보이게 합니다.
  clearTimeout(messageTimer);                                  // 앞 글의 숨기기 예약은 취소합니다.
  messageTimer = setTimeout(() => gameMessage.classList.remove('is-showing'), CONFIG.MESSAGE_SECONDS * 1000); // 정한 시간 뒤에 숨깁니다.
}
export const selectedBlockName = document.getElementById('selected-block-name'); // 고른 블록 이름을 잠깐 보여 주는 글자입니다.
