/**
 * ui.js
 * 역할: HTML 요소(체력바, 인벤토리, 안내 글 등)를 찾아 두고, 위쪽 안내 글을 띄운다.
 * 사용처: 다른 js 파일이 import 해서 쓴다. (시작은 main.js)
 * NOTE: 변수 이름은 HTML id(케밥 표기)를 카멜 표기로 바꾼 것과 같다. 예: id="health-bar" → healthBar
 */

import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.

export const container = document.getElementById('game-container'); // 3D 화면을 넣을 상자입니다.
export const crosshair = document.getElementById('crosshair');       // 화면 가운데 조준점입니다. (3인칭 앞 시점에서는 숨김)
export const startScreen = document.getElementById('start-screen');   // 시작·멈춤 안내 화면입니다.
export const startHint = document.getElementById('start-hint');       // 시작 화면의 안내 글('클릭하면 시작')입니다.
export const healthBar = document.getElementById('health-bar');       // 왼쪽 위 체력바 전체입니다.
export const healthFill = document.getElementById('health-fill');     // 체력만큼 채워지는 빨간 막대입니다.
export const healthText = document.getElementById('health-text');     // 체력 숫자입니다.
export const damageFlash = document.getElementById('damage-flash');   // 맞을 때 화면 가장자리가 붉게 번쩍이는 판입니다.
export const gameOverScreen = document.getElementById('game-over-screen'); // 게임 오버 안내 화면입니다.
export const gameOverDetail = document.getElementById('game-over-detail'); // 버틴 시간을 보여 주는 글입니다.
export const gameOverReason = document.getElementById('game-over-reason'); // 끝난 이유(좀비·떨어짐)를 보여 주는 글입니다.
export const inventoryBar = document.getElementById('inventory-bar'); // 아래쪽 인벤토리 줄입니다. (칸은 inventory.js가 만든다)
export const gameMessage = document.getElementById('game-message');    // 화면 위쪽에 잠깐 뜨는 안내 글입니다.
export const selectedBlockName = document.getElementById('selected-block-name'); // 고른 블록 이름을 잠깐 보여 주는 글자입니다.
export const debugInfo = document.getElementById('debug-info');       // F3 정보 화면(좌표·FPS 등)입니다.
export const underwaterTint = document.getElementById('underwater-tint'); // 물속에서 화면을 파랗게 덮는 판입니다.
export const timeIndicator = document.getElementById('time-indicator'); // 오른쪽 위 시계(☀️/🌙 + 시각)입니다.
export const hungerBar = document.getElementById('hunger-bar');       // 배고픔 막대 전체입니다.
export const hungerFill = document.getElementById('hunger-fill');     // 배부른 만큼 채워지는 막대입니다.
export const hungerText = document.getElementById('hunger-text');     // 배고픔 숫자입니다.
export const sleepFade = document.getElementById('sleep-fade');       // 잘 때 까맣게 덮는 판입니다.
export const statusRow = document.getElementById('status-row');     // 갑옷·숨 표시 묶음
export const armorChip = document.getElementById('armor-chip');     // 갑옷 표시
export const armorText = document.getElementById('armor-text');     // 갑옷 숫자
export const airChip = document.getElementById('air-chip');         // 숨 표시
export const airBubbles = document.getElementById('air-bubbles');   // 숨 방울
export const xpBar = document.getElementById('xp-bar');             // 경험치 막대
export const xpFill = document.getElementById('xp-fill');           // 경험치 막대 채움
export const xpLevel = document.getElementById('xp-level');         // 레벨 숫자
export const chestSection = document.getElementById('chest-section'); // 가방 화면의 상자 부분
export const chestGrid = document.getElementById('chest-grid');     // 상자 27칸 목록
export const armorGrid = document.getElementById('armor-grid');     // 갑옷 4칸 목록
export const craftSection = document.getElementById('craft-section'); // 만들기 부분 (상자를 열면 숨김)
export const lightningFlash = document.getElementById('lightning-flash'); // 번개가 칠 때 하얗게 번쩍이는 판입니다.
export const enchantSection = document.getElementById('enchant-section'); // 마법부여 칸 묶음
export const enchantSlotBox = document.getElementById('enchant-slot'); // 물건을 놓는 칸 자리
export const enchantInfo = document.getElementById('enchant-info'); // 레벨·안내 글
export const enchantOptions = document.getElementById('enchant-options'); // 선택지 세 개
export const inventoryScreen = document.getElementById('inventory-screen'); // 가방·만들기 화면입니다.
export const bagGrid = document.getElementById('bag-grid');           // 가방 27칸 목록입니다.
export const bagHotbar = document.getElementById('bag-hotbar');       // 가방 화면의 아래 9칸 목록입니다.
export const recipeList = document.getElementById('recipe-list');     // 제작법 버튼 목록입니다.
export const stationInfo = document.getElementById('station-info');   // 작업대·화로 안내 글입니다.
export const difficultyBox = document.getElementById('difficulty-box'); // [NEW] 난이도 단추 묶음
export const difficultyNote = document.getElementById('difficulty-note'); // [NEW] 난이도 설명 글
export const modeButton = document.getElementById('mode-button'); // 크리에이티브 ↔ 서바이벌 단추
export const creativeSection = document.getElementById('creative-section'); // 크리에이티브 물건 목록 구역
export const paletteTabs = document.getElementById('palette-tabs'); // 목록 탭
export const paletteGrid = document.getElementById('palette-grid'); // 목록 칸들
export const paletteHelp = document.getElementById('palette-help'); // 물건 목록 사용법
export const warpPanel = document.getElementById('warp-panel'); // 이동·보스 단추들
export const portalOverlay = document.getElementById('portal-overlay'); // 문 안에서 물드는 화면
export const burnOverlay = document.getElementById('burn-overlay'); // 몸에 불이 붙은 표시
export const lavaTint = document.getElementById('lava-tint');   // 용암 속 화면
export const bossBar = document.getElementById('boss-bar');     // 보스 체력 막대
export const bossName = document.getElementById('boss-name');   // 보스 이름 글자
export const bossFill = document.getElementById('boss-fill');   // 보스 막대 속
export const compassChip = document.getElementById('compass-chip'); // 나침반 표시
export const compassNeedle = document.getElementById('compass-needle'); // 나침반 바늘
export const compassText = document.getElementById('compass-text'); // 시작 자리까지 거리
export const cursorItem = document.getElementById('cursor-item');     // 집은 물건이 마우스를 따라다니는 자리입니다.
export const effectChip = document.getElementById('effect-chip'); // [NEW] 물약 효과와 남은 시간
export const meteorChip = document.getElementById('meteor-chip'); // [NEW] 유성이 떨어진 쪽
export const tradeSection = document.getElementById('trade-section'); // [NEW] 주민과 거래하는 부분
export const tradeTitle = document.getElementById('trade-title'); // [NEW] 누구의 가게인지
export const tradeInfo = document.getElementById('trade-info'); // [NEW] 가진 에메랄드
export const tradeList = document.getElementById('trade-list'); // [NEW] 거래 단추들
export const journalScreen = document.getElementById('journal-screen'); // [NEW] 모험 일지 화면
export const journalList = document.getElementById('journal-list'); // [NEW] 목표 목록
export const journalCount = document.getElementById('journal-count'); // [NEW] 몇 개 이뤘는지
export const journalFill = document.getElementById('journal-fill'); // [NEW] 이룬 만큼 차는 막대
export const journalClose = document.getElementById('journal-close'); // [NEW] 닫기 단추
export const journalToast = document.getElementById('journal-toast'); // [NEW] 목표를 이뤘을 때 알림
let messageTimer = null;                                       // 안내 글을 숨기는 타이머 번호입니다. (새 글이 오면 취소)

/**
 * 화면 위쪽에 안내 글을 잠깐 보여 준다.
 * @param {string} text - 보여 줄 글 (\n이면 줄을 바꿈)
 * @param {number} [seconds] - 보여 줄 시간(초)
 */
export function showMessage(text, seconds = CONFIG.MESSAGE_SECONDS) { // 긴 안내는 오래 보여 줌
  gameMessage.textContent = text;                              // 글을 바꾸고
  gameMessage.classList.add('is-showing');                     // 보이게 합니다.
  clearTimeout(messageTimer);                                  // 앞 글의 숨기기 예약은 취소합니다.
  messageTimer = setTimeout(() => gameMessage.classList.remove('is-showing'), seconds * 1000); // 정한 시간 뒤에 숨깁니다.
}
