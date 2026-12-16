/**
 * input.js
 * 역할: 마우스·키보드·창 크기 이벤트를 받아 게임에 전한다.
 * 사용처: 다른 js 파일이 import 해서 쓴다. (시작은 main.js)
 */

import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { startScreen, startHint, gameOverScreen, modeButton, journalClose, showMessage } from './ui.js'; // 화면 요소(ui.js)에서 가져옵니다.
import { camera, renderer, clock } from './scene.js'; // 3D 무대(scene.js)에서 가져옵니다.
import { handlePrimaryPress, handleSecondaryPress, handlePickPress } from './interaction.js'; // 마우스 동작(interaction.js)에서 가져옵니다.
import { toggleCreative, showWarpTab } from './creative.js'; // 크리에이티브 모드(creative.js)에서 가져옵니다.
import { hasPendingSave, saveGame, savePlayer, handleResetKey } from './storage.js'; // 저장(storage.js)에서 가져옵니다.
import { handleForwardTap, handleSpaceTap } from './player.js'; // 플레이어(player.js)에서 가져옵니다.
import { cycleViewMode } from './view.js'; // 시점(view.js)에서 가져옵니다.
import { unlockAudio, toggleMute } from './synth.js'; // 소리 만들기(synth.js)에서 가져옵니다.
import { toggleMusic } from './music.js'; // 배경 음악(music.js)에서 가져옵니다.
import { saveSettings } from './storage.js'; // 설정 저장(storage.js)에서 가져옵니다.
import { openInventory, closeInventory, handleInventoryKey } from './crafting.js'; // 가방·만들기(crafting.js)에서 가져옵니다.
import { openJournal, closeJournal } from './journal.js'; // 모험 일지
import { toggleDebug } from './debug.js'; // 정보 화면(debug.js)에서 가져옵니다.
import { selectInventorySlot, handleWheel } from './inventory.js'; // 인벤토리(inventory.js)에서 가져옵니다.
import { restartGame } from './health.js'; // 체력(health.js)에서 가져옵니다.
import { dropSelectedItem } from './survival.js'; // Q로 버리기(survival.js)에서 가져옵니다.

/**
 * 마우스 버튼을 누르면 캐기·때리기(좌클릭) 또는 놓기(우클릭)를 시작한다. 꾹 누르고 있는 동안 계속된다.
 * @param {MouseEvent} event - 마우스 이벤트 (button 0 = 왼쪽, 2 = 오른쪽)
 */
export function handleMouseDown(event) {
  if (!state.isPlaying) return;                                 // 게임 중이 아니면 무시합니다.
  if (event.button === 0) {                                     // 왼쪽 버튼: 캐기(꾹)·때리기
    state.isBreakHeld = true;                                   // 누르고 있다고 기억
    handlePrimaryPress();                                       // 캐기·때리기 시작
  }
  if (event.button === 1) {                                     // 가운데 버튼이면 조준한 블록 고르기 (크리에이티브)
    event.preventDefault();                                     // 브라우저의 자동 스크롤을 막음
    handlePickPress();                                          // 조준한 블록을 손에 듦
  }
  if (event.button === 2) {                                     // 오른쪽 버튼: 놓기 꾹 누르면 계속
    state.isPlaceHeld = true;                                   // 누르고 있다고 기억
    handleSecondaryPress();                                     // 놓기·쓰기 시작
  }
}

/**
 * 마우스 버튼을 떼면 캐기·놓기를 멈춘다.
 * @param {MouseEvent} event - 마우스 이벤트
 */
export function handleMouseUp(event) {
  if (event.button === 0) state.isBreakHeld = false;            // 왼쪽을 떼면 캐기 멈춤
  if (event.button === 2) state.isPlaceHeld = false;            // 오른쪽을 떼면 놓기 멈춤
}

/**
 * 화면을 클릭하면 마우스를 잠가(포인터 잠금) 게임을 시작한다.
 */
export function handleStartClick() {
  unlockAudio();                    // 클릭한 순간에 소리를 켭니다. (브라우저 규칙)
  try { // 브라우저가 막을 수 있으므로 실패에 대비
    const request = renderer.domElement.requestPointerLock(); // 마우스 커서를 숨기고 움직임만 받습니다.
    if (request && request.catch) request.catch(startWithoutPointerLock); // 최신 브라우저는 실패를 약속(Promise)으로 알려 줍니다.
  } catch (error) { // 실패하면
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
  if (isPlaying) state.hasStarted = true;                        // 한 번 시작했다고 기억합니다.
  startScreen.classList.toggle('is-hidden', isPlaying || state.isGameOver || state.isInventoryOpen || state.isJournalOpen); // 게임 중에는 안내 화면을 숨깁니다. 게임 오버 때도 숨깁니다. (게임 오버 화면이 대신 나옴) 가방 화면일 때도
  startScreen.classList.toggle('is-paused', !isPlaying && state.hasStarted); // 한 번 시작한 뒤 멈추면 '일시정지' 화면으로 보입니다.
  startHint.textContent = state.hasStarted ? '화면을 클릭하면 이어서 해요' : '화면을 클릭하면 시작해요'; // 안내 글도 맞춥니다.
  if (!isPlaying) {                                             // 멈추면
    state.pressedKeys.clear();                                  // 눌린 키를 잊어서 혼자 걸어가지 않게 합니다.
    state.isBreakHeld = false;                                  // 누르던 마우스 버튼도 잊습니다.
    state.isPlaceHeld = false;                                  // 놓기를 멈춤
    state.isDoubleTapSprint = false;                            // 달리기도 끕니다.
    state.isEating = false;                                     // 먹기도 멈춥니다.
    state.isDrawingBow = false;                                 // 활 당기기도 멈춥니다.
    state.bowCharge = 0;                                        // 당긴 힘도 0으로
  }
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

/** 가방이나 일지를 보는 중에 누른 키를 처리한다. 처리했으면 true */
function handleScreenKey(event) {
  if (state.isInventoryOpen) {                                  // 가방 화면이 열려 있으면
    if ((event.code === 'KeyE' || event.code === 'KeyT') && !event.repeat) closeInventory(true); // E·T: 닫고 바로 이어서
    else if (event.code === 'Escape') closeInventory(false);    // Esc: 닫고 일시정지 화면
    else handleInventoryKey(event);                             // 숫자키: 칸 바꾸기
    return true;                                                   // 다른 키는 받지 않습니다.
  }
  if (state.isJournalOpen) {                                     // 일지를 보는 중
    if (event.code === 'KeyJ' && !event.repeat) closeJournal(true); // J로 닫고 이어 하기
    else if (event.code === 'Escape') closeJournal(false);       // Esc면 멈춤 화면
    return true;                                                    // 다른 키는 안 씀
  }
  return false;                                                 // 열린 화면이 없음
}

/** 한 번 누르면 되는 글자 키(시점·소리·가방·일지 등)를 처리한다. */
function handleShortcutKey(code) {
  if (code === 'KeyR') handleResetKey(); // R: 초기화 (두 번 눌러야 함, 꾹 눌러 반복되는 건 무시)
  if (code === 'F5' || code === 'KeyV') cycleViewMode(); // F5 또는 V: 1인칭 → 3인칭(뒤) → 3인칭(앞)
  if (code === 'KeyM') {                 // M: 소리 끄기·켜기 설정 저장
    showMessage(toggleMute() ? '소리를 껐어요 (M)' : '소리를 켰어요 (M)');  // 바뀐 상태를 알림
    saveSettings();                                             // 설정을 저장
  }
  if (code === 'KeyB') showMessage(toggleMusic() ? '음악을 켰어요 (B)' : '음악을 껐어요 (B)'); // B: 배경 음악 끄기·켜기
  if (code === 'KeyG') toggleCreative();              // 크리에이티브 ↔ 서바이벌
  if (code === 'KeyT') {                  // T: 다른 세계로 이동·보스 부르기
    if (state.isCreative) {                                     // 이동 탭을 바로 엶
      showWarpTab();                                            // 이동 탭으로 바꾸고
      openInventory();                                          // 화면을 엶
    } else showMessage('이동 메뉴는 크리에이티브 모드(G)에서 쓸 수 있어요');        // 서바이벌에서는 문으로
  }
  if (code === 'KeyE') openInventory();  // E: 가방·만들기 화면
  if (code === 'KeyJ') openJournal();     // 모험 일지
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
  if (handleScreenKey(event)) return;                           // 가방·일지를 보는 중이면 여기까지
  if (event.code === 'Escape' && state.isPointerFallback) setPlaying(false); // 잠금 없이 하는 중이면 Esc로 직접 멈춥니다.
  if (event.code === 'F3') {                                    // F3: 정보 화면 (브라우저 찾기 창이 뜨지 않게 막음)
    event.preventDefault();                                     // 브라우저의 자동 스크롤을 막음
    toggleDebug();                                              // 정보 화면을 켜거나 끔
    return;                                                     // 여기서 끝
  }
  if (event.code === 'F5') event.preventDefault();             // F5: 페이지 새로 고침을 막고 시점 바꾸기로 씁니다.
  if (!state.isPlaying) return;                                 // 멈춘 동안에는 다른 키를 받지 않습니다.
  if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault(); // 스페이스·화살표로 페이지가 움직이지 않게
  if (event.code === 'KeyW' && !event.repeat) handleForwardTap(clock.elapsedTime); // W 두 번 누름(달리기) 확인
  if (event.code === 'Space' && !event.repeat) handleSpaceTap(clock.elapsedTime); // Space 두 번 날기·활공
  state.pressedKeys.add(event.code); // event.code는 자판 위치 이름입니다. (한/영 상태와 상관없이 'KeyW')
  const slotNumber = Number(event.code.replace('Digit', ''));   // 'Digit1' → 1 (숫자키가 아니면 NaN)
  if (slotNumber >= 1 && slotNumber <= CONFIG.HOTBAR_SIZE) selectInventorySlot(slotNumber - 1); // 숫자키 1~9로 칸을 고릅니다. 9칸
  if (!event.repeat) handleShortcutKey(event.code);             // 한 번 누름 키 (꾹 눌러 반복되는 건 무시)
  if (event.code === 'KeyQ') dropSelectedItem();                // Q: 든 물건 하나 버리기 (꾹 누르면 계속)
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
  modeButton.addEventListener('click', (event) => {             // 모드 단추 (게임은 시작하지 않음)
    event.stopPropagation();                                    // 화면 클릭으로 게임이 시작되지 않게
    toggleCreative();                                           // 모드를 바꿈
    modeButton.blur();                                          // 스페이스로 다시 눌리지 않게
  });
  gameOverScreen.addEventListener('click', restartGame);                    // 게임 오버 화면을 누르면 다시 시작합니다.
  journalClose.addEventListener('click', () => closeJournal(true)); // 일지 닫기 단추
  document.addEventListener('mousedown', handleMouseDown);                  // 마우스 버튼(부수기·놓기)을 받습니다.
  document.addEventListener('mouseup', handleMouseUp);                      // 마우스 버튼 뗌을 받습니다. (꾹 누르기 끝)
  document.addEventListener('contextmenu', (event) => event.preventDefault()); // 우클릭해도 브라우저 메뉴가 뜨지 않게 막습니다.
  document.addEventListener('pointerlockchange', handlePointerLockChange);  // 잠금 상태가 바뀌면 알려 줍니다.
  document.addEventListener('mousemove', handleMouseMove);                  // 마우스 움직임을 받습니다.
  document.addEventListener('keydown', handleKeyDown);                      // 키 누름을 받습니다.
  document.addEventListener('keyup', handleKeyUp);                          // 키 뗌을 받습니다.
  document.addEventListener('wheel', handleWheel);                          // 마우스 휠로 칸을 바꿉니다.
  window.addEventListener('resize', handleResize);                          // 창 크기 변경을 받습니다.
  window.addEventListener('pagehide', () => {                   // 가방을 연 채 창을 닫아도 집고 있던 물건이 사라지지 않게 먼저 돌려놓고 저장
    if (state.isInventoryOpen) closeInventory(false);           // 가방을 닫아 물건을 돌려놓음
    if (state.isJournalOpen) closeJournal(false);               // 일지도 닫음
    if (hasPendingSave()) saveGame();                           // 밀린 저장을 바로 함
    savePlayer();                                               // 자리와 체력을 저장
  });
  window.addEventListener('blur', () => {                       // 다른 창으로 가면 눌린 키를 잊습니다. (돌아왔을 때 혼자 걷지 않게)
    state.pressedKeys.clear();                                  // 눌린 키를 모두 지움
    state.isBreakHeld = false;                                  // 캐기를 멈춤
    state.isPlaceHeld = false;                                  // 놓기를 멈춤
  });
}
