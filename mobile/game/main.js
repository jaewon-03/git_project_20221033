/**
 * main.js
 * 역할: 게임의 시작점. 3D 화면 준비, 입력 처리, 메인 루프(입력 → 갱신 → 그리기)를 담당한다.
 * 사용처: index.html 에서 <script type="module" src="main.js"> 로 불러온다.
 * 의존: Three.js 0.170.0 (index.html의 importmap이 CDN 주소를 알려 준다)
 * NOTE: ES 모듈이라 파일을 더블클릭해서 열면 동작하지 않는다. VS Code Live Server로 연다.
 */

// ===== 1. 라이브러리 불러오기 =====
import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.

// ===== 2. 설정 (값은 여기서만 바꾼다) =====
const CONFIG = {
  PLAYER_SPEED: 5,          // 초당 이동하는 블록 수 (걷는 느낌이 나도록 맞춘 값)
  MOUSE_SENSITIVITY: 0.0022, // 마우스 1픽셀당 돌아가는 각도(라디안). 크면 시야가 빨리 돈다
  EYE_HEIGHT: 1.6,          // 발바닥에서 눈까지 높이(블록). 사람 키 1.8블록 기준
  GROUND_SIZE: 200,         // 평지 한 변의 길이(블록)
  SKY_COLOR: 0x8ecbff,      // 하늘색 (맑은 낮 하늘)
  GROUND_COLOR: 0x5fa83a,   // 평지 초록색
  MAX_DT: 0.1,              // 한 프레임 최대 시간(초). 탭을 오래 비웠다 돌아와도 순간이동하지 않게 막는다
};

// ===== 3. 게임 상태 (바뀌는 값은 여기에 모은다) =====
const state = {
  isPlaying: false,                       // 게임이 진행 중인지 (마우스가 잠겼는지)
  isPointerFallback: false,               // 마우스 잠금을 못 써서 잠금 없이 하는 중인지
  yaw: 0,                                 // 좌우로 돌아간 각도(라디안)
  pitch: 0,                               // 위아래로 숙인 각도(라디안)
  position: new THREE.Vector3(0, 0, 0),   // 플레이어 발 위치 (x 좌우, y 높이, z 앞뒤)
  pressedKeys: new Set(),                 // 지금 눌려 있는 키 목록
};

// ===== 4. 화면 준비 =====
const container = document.getElementById('game-container'); // 3D 화면을 넣을 상자입니다.
const startScreen = document.getElementById('start-screen');   // 시작 안내 화면입니다.

const scene = new THREE.Scene();                         // 3D 물체를 모아 두는 무대입니다.
scene.background = new THREE.Color(CONFIG.SKY_COLOR);    // 무대 배경을 하늘색으로 칠합니다.

// 원근 카메라: 시야각 75도, 화면 비율, 가까운/먼 그리기 한계
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.rotation.order = 'YXZ'; // NOTE: 좌우(Y)를 먼저, 위아래(X)를 나중에 돌려야 시야가 비스듬히 기울지 않는다

const renderer = new THREE.WebGLRenderer({ antialias: true });  // 그림을 그려 주는 도구입니다. 계단 현상을 줄입니다.
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));   // 고해상도 화면 대응 (2배까지만: 너무 크면 느려짐)
renderer.setSize(window.innerWidth, window.innerHeight);       // 창 크기만큼 그립니다.
container.appendChild(renderer.domElement);                     // 그림판(canvas)을 화면에 붙입니다.

// 빛: 하늘·땅에서 오는 은은한 빛 + 해처럼 한 방향에서 오는 빛
const skyLight = new THREE.HemisphereLight(0xffffff, 0x5a6b4a, 0.9); // 위는 흰빛, 아래는 풀빛이 섞인 반사광입니다.
scene.add(skyLight);                                                 // 무대에 넣습니다.
const sunLight = new THREE.DirectionalLight(0xffffff, 1.0);          // 햇빛처럼 한 방향에서 오는 빛입니다.
sunLight.position.set(50, 100, 30);                                  // 오른쪽 위에서 비춥니다.
scene.add(sunLight);                                                 // 무대에 넣습니다.

// ===== 5. 땅 (Part 1: 초록 평지) =====
/**
 * 초록색 평지를 만들어 무대에 넣는다.
 */
function createGround() {
  const geometry = new THREE.PlaneGeometry(CONFIG.GROUND_SIZE, CONFIG.GROUND_SIZE); // 네모난 판 모양입니다.
  const material = new THREE.MeshLambertMaterial({ color: CONFIG.GROUND_COLOR });  // 빛을 받는 초록 재질입니다.
  const ground = new THREE.Mesh(geometry, material);                               // 모양 + 재질 = 물체입니다.
  ground.rotation.x = -Math.PI / 2; // 판은 처음에 서 있으므로 90도 눕혀서 바닥으로 만듭니다.
  scene.add(ground);                // 무대에 넣습니다.
}

// ===== 6. 입력 처리 =====
/**
 * 화면을 클릭하면 마우스를 잠가(포인터 잠금) 게임을 시작한다.
 */
function handleStartClick() {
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
function startWithoutPointerLock(error) {
  console.warn('마우스 잠금을 쓸 수 없어 잠금 없이 시작합니다:', error); // 조용히 삼키지 않고 이유를 남깁니다.
  state.isPointerFallback = true; // 잠금 없이 하는 중이라고 기억합니다.
  setPlaying(true);               // 게임을 시작합니다.
}

/**
 * 게임 진행/멈춤을 바꾸고 안내 화면을 맞춘다.
 * @param {boolean} isPlaying - 진행하면 true
 */
function setPlaying(isPlaying) {
  state.isPlaying = isPlaying;                                  // 진행 상태를 저장합니다.
  startScreen.classList.toggle('is-hidden', isPlaying);        // 게임 중에는 안내 화면을 숨깁니다.
  if (!isPlaying) state.pressedKeys.clear();                    // 멈추면 눌린 키를 잊어서 혼자 걸어가지 않게 합니다.
}

/**
 * 마우스 잠금이 켜지거나 풀릴 때 게임 시작/멈춤을 바꾼다.
 */
function handlePointerLockChange() {
  state.isPointerFallback = false;                                // 잠금이 실제로 바뀌었으니 정상 방식입니다.
  setPlaying(document.pointerLockElement === renderer.domElement); // 우리 화면이 잠겼으면 게임 중입니다.
}

/**
 * 마우스 움직임만큼 시야를 돌린다.
 * @param {MouseEvent} event - 마우스 이동 이벤트 (movementX/Y = 이번에 움직인 픽셀)
 */
function handleMouseMove(event) {
  if (!state.isPlaying) return;                                  // 게임 중이 아니면 무시합니다.
  state.yaw -= event.movementX * CONFIG.MOUSE_SENSITIVITY;       // 오른쪽으로 움직이면 오른쪽으로 돕니다.
  state.pitch -= event.movementY * CONFIG.MOUSE_SENSITIVITY;     // 위로 움직이면 위를 봅니다.
  const PITCH_LIMIT = Math.PI / 2 - 0.01;                        // 바로 위·아래(90도)에서 살짝 모자라게 막습니다. (뒤집힘 방지)
  state.pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, state.pitch)); // 범위를 넘지 않게 자릅니다.
}

/**
 * 키를 누르면 목록에 넣는다.
 * @param {KeyboardEvent} event - 키보드 이벤트
 */
function handleKeyDown(event) {
  if (event.code === 'Escape' && state.isPointerFallback) setPlaying(false); // 잠금 없이 하는 중이면 Esc로 직접 멈춥니다.
  state.pressedKeys.add(event.code); // event.code는 자판 위치 이름입니다. (한/영 상태와 상관없이 'KeyW')
}

/**
 * 키를 떼면 목록에서 뺀다.
 * @param {KeyboardEvent} event - 키보드 이벤트
 */
function handleKeyUp(event) {
  state.pressedKeys.delete(event.code); // 뗀 키를 지웁니다.
}

/**
 * 창 크기가 바뀌면 카메라 비율과 그림판 크기를 맞춘다.
 */
function handleResize() {
  camera.aspect = window.innerWidth / window.innerHeight; // 새 화면 비율입니다.
  camera.updateProjectionMatrix();                        // 비율을 바꾼 뒤에는 꼭 다시 계산해야 합니다.
  renderer.setSize(window.innerWidth, window.innerHeight); // 그림판 크기도 맞춥니다.
}

startScreen.addEventListener('click', handleStartClick);                  // 안내 화면을 누르면 시작합니다.
document.addEventListener('pointerlockchange', handlePointerLockChange);  // 잠금 상태가 바뀌면 알려 줍니다.
document.addEventListener('mousemove', handleMouseMove);                  // 마우스 움직임을 받습니다.
document.addEventListener('keydown', handleKeyDown);                      // 키 누름을 받습니다.
document.addEventListener('keyup', handleKeyUp);                          // 키 뗌을 받습니다.
window.addEventListener('resize', handleResize);                          // 창 크기 변경을 받습니다.

// ===== 7. 갱신 (매 프레임 상태를 바꾼다) =====
/**
 * WASD 입력으로 이번 프레임에 움직일 방향(길이 1 이하)을 구한다.
 * @returns {THREE.Vector3} 바라보는 방향 기준으로 돌린 수평 이동 방향
 */
function getMoveDirection() {
  const direction = new THREE.Vector3(0, 0, 0);           // 처음엔 움직이지 않습니다.
  if (state.pressedKeys.has('KeyW')) direction.z -= 1;    // W: 앞 (Three.js에서 앞은 -z)
  if (state.pressedKeys.has('KeyS')) direction.z += 1;    // S: 뒤
  if (state.pressedKeys.has('KeyA')) direction.x -= 1;    // A: 왼쪽
  if (state.pressedKeys.has('KeyD')) direction.x += 1;    // D: 오른쪽
  if (direction.lengthSq() > 0) direction.normalize();    // 대각선이 더 빠르지 않게 길이를 1로 맞춥니다.
  direction.applyAxisAngle(new THREE.Vector3(0, 1, 0), state.yaw); // 내가 바라보는 쪽으로 돌립니다.
  return direction;                                        // 이동 방향을 돌려줍니다.
}

/**
 * 플레이어 위치와 카메라를 갱신한다.
 * @param {number} dt - 지난 프레임부터 흐른 시간(초)
 */
function updatePlayer(dt) {
  if (!state.isPlaying) return;                            // 멈춘 동안에는 움직이지 않습니다.
  const direction = getMoveDirection();                    // 이번 프레임 이동 방향입니다.
  state.position.addScaledVector(direction, CONFIG.PLAYER_SPEED * dt); // 속도 × 시간만큼 움직입니다. (dt를 곱해 컴퓨터 성능과 무관)
}

/**
 * 카메라를 플레이어 눈 위치와 시야 각도에 맞춘다.
 */
function updateCamera() {
  camera.position.set(state.position.x, state.position.y + CONFIG.EYE_HEIGHT, state.position.z); // 발 위치 + 눈 높이입니다.
  camera.rotation.set(state.pitch, state.yaw, 0); // 위아래(x축), 좌우(y축) 회전을 적용합니다.
}

// ===== 8. 게임 루프 (입력 → 갱신 → 그리기) =====
const clock = new THREE.Clock(); // 프레임 사이 시간을 재는 시계입니다.

/**
 * 매 프레임 불리는 메인 루프. 입력은 이벤트로 이미 받아 두었으므로 갱신 → 그리기 순서로 진행한다.
 */
function gameLoop() {
  const dt = Math.min(clock.getDelta(), CONFIG.MAX_DT); // 지난 프레임부터 흐른 시간(초)입니다. 너무 크면 자릅니다.
  updatePlayer(dt);                                     // 갱신: 플레이어를 움직입니다.
  updateCamera();                                       // 갱신: 카메라를 맞춥니다.
  renderer.render(scene, camera);                       // 그리기: 무대를 카메라로 찍어 화면에 그립니다.
}

// ===== 9. 시작 =====
createGround();                         // 평지를 만듭니다.
renderer.setAnimationLoop(gameLoop);    // 화면이 다시 그려질 때마다(보통 1초에 60번) gameLoop를 부릅니다.
window.game = { state, CONFIG };        // NOTE: F12 콘솔에서 game.state 로 지금 상태를 들여다보는 용도입니다. (모듈 안 변수는 원래 콘솔에서 안 보임)
