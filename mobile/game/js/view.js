/**
 * view.js
 * 역할: 카메라를 맞춘다. 1인칭(눈) / 3인칭 뒤에서 / 3인칭 앞에서 세 가지 시점을 F5(또는 V)로 바꾸고,
 *       3인칭 카메라가 벽을 뚫지 않게 막는다. 걸음 흔들림·달리기·활 당기기 시야각도 여기서 맞춘다.
 * 사용처: main.js가 매 프레임 updateCamera(dt)를 부르고, input.js가 cycleViewMode()를 부른다.
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { camera } from './scene.js'; // 3D 무대(scene.js)에서 가져옵니다.
import { isSolid } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다.
import { getBlock } from './world.js'; // 세계 데이터(world.js)에서 가져옵니다.
import { crosshair, showMessage } from './ui.js'; // 화면 요소(ui.js)에서 가져옵니다.

const VIEW_NAMES = ['1인칭 시점', '3인칭 시점 (뒤에서)', '3인칭 시점 (앞에서)']; // 시점 이름 (알림에 씀)
const lookEuler = new THREE.Euler(0, 0, 0, 'YXZ');      // 바라보는 각도 계산용 (계속 다시 씀)
const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)'); // [NEW] 기기의 '움직임 줄이기' 설정
const eye = new THREE.Vector3();                        // 눈 위치 (계속 다시 씀)

/**
 * 플레이어 눈 위치를 구한다. (발 + 눈 높이)
 * @param {THREE.Vector3} [target] - 결과를 담을 벡터 (없으면 새로 만듦)
 */
export function getEyePosition(target = new THREE.Vector3()) {
  return target.set(state.position.x, state.position.y + CONFIG.EYE_HEIGHT, state.position.z); //
}

/**
 * 플레이어가 바라보는 방향(길이 1)을 구한다. 3인칭에서도 조준·화살은 이 방향으로 한다.
 * @param {THREE.Vector3} [target] - 결과를 담을 벡터
 */
export function getLookDirection(target = new THREE.Vector3()) {
  lookEuler.set(state.pitch, state.yaw, 0);                           // 위아래·좌우 각도
  return target.set(0, 0, -1).applyEuler(lookEuler);                  // 앞(-z)을 그만큼 돌립니다.
}

/**
 * 시점을 다음 것으로 바꾼다. (1인칭 → 3인칭 뒤 → 3인칭 앞 → 1인칭)
 */
export function cycleViewMode() {
  state.viewMode = (state.viewMode + 1) % VIEW_NAMES.length;          // 다음 시점
  crosshair.classList.toggle('is-hidden', state.viewMode === 2);      // 앞에서 보는 시점은 조준점이 의미 없으므로 숨김
  showMessage(`${VIEW_NAMES[state.viewMode]} (F5 또는 V)`);           // 알려 줍니다.
}

/**
 * 눈에서 정한 방향으로 카메라를 물리되, 블록에 막히면 그 앞에서 멈춘다. (카메라가 벽 속으로 들어가지 않게)
 * @param {THREE.Vector3} direction - 카메라를 보낼 방향 (길이 1)
 * @returns {number} 실제로 물릴 수 있는 거리
 */
function findClearDistance(direction) {
  const STEP = 0.1;                                                   // 0.1칸씩 확인
  const MARGIN = 0.3;                                                 // 벽에서 이만큼 떨어뜨림
  for (let distance = STEP; distance <= CONFIG.THIRD_PERSON_DISTANCE; distance += STEP) { // 가까운 곳부터
    const x = Math.floor(eye.x + direction.x * distance);            // 확인할 칸
    const y = Math.floor(eye.y + direction.y * distance);            //
    const z = Math.floor(eye.z + direction.z * distance);            //
    if (isSolid(getBlock(x, y, z))) return Math.max(0.2, distance - MARGIN); // 막혔으면 그 앞까지만
  }
  return CONFIG.THIRD_PERSON_DISTANCE;                                // 안 막혔으면 정한 거리
}

/**
 * 카메라를 시점에 맞춘다. 1인칭은 눈 위치(+걸음 흔들림), 3인칭은 캐릭터 뒤나 앞. 달리면 시야가 넓어지고 활을 당기면 좁아진다.
 * @param {number} dt - 흐른 시간(초)
 */
export function updateCamera(dt = 0) {
  getEyePosition(eye);                                                // 눈 위치
  state.landingDip *= Math.exp(-dt * 9);                              // 착지할 때 내려앉은 화면이 부드럽게 돌아옴
  state.hurtTilt *= Math.exp(-dt * 7);                                // 맞아서 기운 화면도 부드럽게 돌아옴
  eye.y -= state.landingDip;                                          // 착지 반동만큼 눈이 살짝 내려감 (3인칭도)
  if (state.viewMode === 0) {                                         // 1인칭이면
    const bob = Math.abs(Math.cos(state.bobPhase)) * CONFIG.HEAD_BOB * state.bobAmount; // 걸음마다 위아래로 살짝
    const sway = Math.sin(state.bobPhase) * CONFIG.HEAD_BOB * 0.5 * state.bobAmount;    // 좌우로 살짝
    camera.position.set(eye.x + Math.cos(state.yaw) * sway, eye.y + bob, eye.z - Math.sin(state.yaw) * sway); // 눈 위치 + 흔들림
    camera.rotation.set(state.pitch, state.yaw, state.hurtTilt * 0.12 + Math.sin(state.bobPhase) * 0.006 * state.bobAmount, 'YXZ'); // 위아래(x축), 좌우(y축) 회전을 적용합니다. 맞으면 살짝 기울고, 걸을 때 아주 조금 좌우로 기욺
  } else {                                                            // 3인칭이면
    const look = getLookDirection();                                  // 바라보는 방향
    const behind = state.viewMode === 1;                              // 뒤에서 보는지
    const direction = behind ? look.clone().negate() : look;          // 카메라를 보낼 방향 (뒤 또는 앞)
    camera.position.copy(eye).addScaledVector(direction, findClearDistance(direction)); // 벽에 막히지 않는 거리만큼
    if (behind) camera.rotation.set(state.pitch, state.yaw, 0);       // 뒤에서는 같은 방향을 봅니다. (조준점이 그대로 맞음)
    else camera.rotation.set(-state.pitch, state.yaw + Math.PI, 0);   // 앞에서는 캐릭터 얼굴을 마주 봅니다.
  }
  if (state.shake > 0.001) {                                   // [NEW] 폭발 뒤에는 화면이 잠깐 흔들립니다.
    state.shake *= Math.exp(-dt * 6);                          // [NEW] 빠르게 잦아듦
    const amount = REDUCED_MOTION.matches ? 0 : state.shake;   // [NEW] '움직임 줄이기' 설정이면 흔들지 않음
    camera.position.x += (Math.random() - 0.5) * amount;       // [NEW] 좌우
    camera.position.y += (Math.random() - 0.5) * amount;       // [NEW] 위아래
    camera.rotation.z += (Math.random() - 0.5) * amount * 0.12; // [NEW] 기울기
  }
  let targetFov = CONFIG.FOV;                                         // 기본 시야각
  if (state.isSprinting && state.isPlaying) targetFov = CONFIG.SPRINT_FOV; // 달리면 시야가 넓어집니다.
  if (state.isDrawingBow) targetFov = CONFIG.FOV + (CONFIG.BOW_ZOOM_FOV - CONFIG.FOV) * state.bowCharge; // 활을 당길수록 좁아집니다. (확대)
  if (Math.abs(camera.fov - targetFov) > 0.01) {                      // 아직 다르면
    camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 8);     // 부드럽게 맞추고
    camera.updateProjectionMatrix();                                  // 다시 계산합니다.
  }
}
