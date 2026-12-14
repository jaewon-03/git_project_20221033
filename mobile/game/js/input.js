/**
 * input.js
 * 역할: 마우스·키보드·창 크기 이벤트를 받아 게임에 전한다.
 * 사용처: 다른 js 파일이 import 해서 쓴다. (시작은 main.js)
 */

import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { startScreen, gameOverScreen } from './ui.js'; // 화면 요소(ui.js)에서 가져옵니다.
import { camera, renderer } from './scene.js'; // 3D 무대(scene.js)에서 가져옵니다.
import { breakTargetBlock, placeBlockAtTarget } from './interaction.js'; // 블록 조준(interaction.js)에서 가져옵니다.
import { saveTimer, saveChangedBlocks, handleResetKey } from './storage.js'; // 저장(storage.js)에서 가져옵니다.
import { selectInventorySlot, handleWheel } from './inventory.js'; // 인벤토리(inventory.js)에서 가져옵니다.
import { restartGame } from './health.js'; // 체력(health.js)에서 가져옵니다.

/**
 * 마우스 버튼을 누르면 부수기(좌클릭) 또는 놓기(우클릭)를 한다.
 * @param {MouseEvent} event - 마우스 이벤트 (button 0 = 왼쪽, 2 = 오른쪽)
 */
export function handleMouseDown(event) {
  if (!state.isPlaying) return;                                 // 게임 중이 아니면 무시합니다.
  if (event.button === 0) breakTargetBlock();                   // 왼쪽 버튼: 부수기
  if (event.button === 2) placeBlockAtTarget();                 // 오른쪽 버튼: 놓기
}

/**
 * 화면을 클릭하면 마우스를 잠가(포인터 잠금) 게임을 시작한다.
 */
export function handleStartClick() {
  try {
    const request = renderer.domElement.requestPointerLock(); // 마우스 커서를 숨기고 움직임만 받습니다.
    if (request && request.catch) request.catch(startWithoutPointerLock); // 최신 브라우저는 실패를 약속(Promise)으로 알려 줍니다.
  } catch (error) {
    startWithoutPointerLock(error); // 옛 브라우저는 바로 오류를 던질 수 있습니다.
  }
}

/**
 * 마우스 잠금을 못 쓰는 환경(일부 내장 브라우저 등)에서도 게임을 시작한다.
 * 이때는 커서가 보이고, 마우스를 움직인 만큼 시야가 돈다. Esc로 멈춘다.
 * @param {Error} error - 잠금 실패 이유
 */
export function startWithoutPointerLock(error) {
  console.warn('마우스 잠금을 쓸 수 없어 잠금 없이 시작합니다:', error); // 조용히 삼키지 않고 이유를 남깁니다.
  state.isPointerFallback = true; // 잠금 없이 하는 중이라고 기억합니다.
  setPlaying(true);               // 게임을 시작합니다.
}

/**
 * 게임 진행/멈춤을 바꾸고 안내 화면을 맞춘다.
 * @param {boolean} isPlaying - 진행하면 true
 */
export function setPlaying(isPlaying) {
  state.isPlaying = isPlaying;                                  // 진행 상태를 저장합니다.
  startScreen.classList.toggle('is-hidden', isPlaying || state.isGameOver); // 게임 중에는 안내 화면을 숨깁니다. 게임 오버 때도 숨깁니다. (게임 오버 화면이 대신 나옴)
  if (!isPlaying) state.pressedKeys.clear();                    // 멈추면 눌린 키를 잊어서 혼자 걸어가지 않게 합니다.
}

/**
 * 마우스 잠금이 켜지거나 풀릴 때 게임 시작/멈춤을 바꾼다.
 */
export function handlePointerLockChange() {
  state.isPointerFallback = false;                                // 잠금이 실제로 바뀌었으니 정상 방식입니다.
  setPlaying(document.pointerLockElement === renderer.domElement); // 우리 화면이 잠겼으면 게임 중입니다.
}

/**
 * 마우스 움직임만큼 시야를 돌린다.
 * @param {MouseEvent} event - 마우스 이동 이벤트 (movementX/Y = 이번에 움직인 픽셀)
 */
export function handleMouseMove(event) {
  if (!state.isPlaying) return;                                  // 게임 중이 아니면 무시합니다.
  state.yaw -= event.movementX * CONFIG.MOUSE_SENSITIVITY;       // 오른쪽으로 움직이면 오른쪽으로 돕니다.
  state.pitch -= event.movementY * CONFIG.MOUSE_SENSITIVITY;     // 위로 움직이면 위를 봅니다.
  const PITCH_LIMIT = Math.PI / 2 - 0.01;                        // 바로 위·아래(90도)에서 살짝 모자라게 막습니다. (뒤집힘 방지)
  state.pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, state.pitch)); // 범위를 넘지 않게 자릅니다.
}

/**
 * 키를 누르면 목록에 넣고, 숫자키·R 같은 한 번 누름 키를 처리한다.
 * @param {KeyboardEvent} event - 키보드 이벤트
 */
export function handleKeyDown(event) {
  if (state.isGameOver) {                                       // 게임 오버 화면에서는
    if (event.code === 'Enter') restartGame();                  // Enter로도 다시 시작할 수 있고
    return;                                                     // 다른 키는 무시합니다.
  }
  if (event.code === 'Escape' && state.isPointerFallback) setPlaying(false); // 잠금 없이 하는 중이면 Esc로 직접 멈춥니다.
  state.pressedKeys.add(event.code); // event.code는 자판 위치 이름입니다. (한/영 상태와 상관없이 'KeyW')
  const slotNumber = Number(event.code.replace('Digit', ''));   // 'Digit1' → 1 (숫자키가 아니면 NaN)
  if (slotNumber >= 1 && slotNumber <= CONFIG.INVENTORY_BLOCKS.length) selectInventorySlot(slotNumber - 1); // 숫자키 1~4로 칸을 고릅니다.
  if (event.code === 'KeyR' && state.isPlaying && !event.repeat) handleResetKey(); // R: 초기화 (두 번 눌러야 함, 꾹 눌러 반복되는 건 무시)
}

/**
 * 키를 떼면 목록에서 뺀다.
 * @param {KeyboardEvent} event - 키보드 이벤트
 */
export function handleKeyUp(event) {
  state.pressedKeys.delete(event.code); // 뗀 키를 지웁니다.
}

/**
 * 창 크기가 바뀌면 카메라 비율과 그림판 크기를 맞춘다.
 */
export function handleResize() {
  camera.aspect = window.innerWidth / window.innerHeight; // 새 화면 비율입니다.
  camera.updateProjectionMatrix();                        // 비율을 바꾼 뒤에는 꼭 다시 계산해야 합니다.
  renderer.setSize(window.innerWidth, window.innerHeight); // 그림판 크기도 맞춥니다.
}

/**
 * 키보드·마우스·창 이벤트를 한꺼번에 연결한다. (main.js가 시작할 때 한 번 부른다)
 */
export function registerInputEvents() {
  startScreen.addEventListener('click', handleStartClick);                  // 안내 화면을 누르면 시작합니다.
  gameOverScreen.addEventListener('click', restartGame);                    // 게임 오버 화면을 누르면 다시 시작합니다.
  document.addEventListener('mousedown', handleMouseDown);                  // 마우스 버튼(부수기·놓기)을 받습니다.
  document.addEventListener('contextmenu', (event) => event.preventDefault()); // 우클릭해도 브라우저 메뉴가 뜨지 않게 막습니다.
  document.addEventListener('pointerlockchange', handlePointerLockChange);  // 잠금 상태가 바뀌면 알려 줍니다.
  document.addEventListener('mousemove', handleMouseMove);                  // 마우스 움직임을 받습니다.
  document.addEventListener('keydown', handleKeyDown);                      // 키 누름을 받습니다.
  document.addEventListener('keyup', handleKeyUp);                          // 키 뗌을 받습니다.
  document.addEventListener('wheel', handleWheel);                          // 마우스 휠로 칸을 바꿉니다.
  window.addEventListener('resize', handleResize);                          // 창 크기 변경을 받습니다.
  window.addEventListener('pagehide', () => { if (saveTimer) saveChangedBlocks(); }); // 저장 예약이 남은 채로 창을 닫아도 바로 저장합니다.
}
