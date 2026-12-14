/**
 * player.js
 * 역할: 플레이어 이동(WASD·점프·중력)과 카메라 위치를 맡는다.
 * 사용처: 다른 js 파일이 import 해서 쓴다. (시작은 main.js)
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { camera } from './scene.js'; // 3D 무대(scene.js)에서 가져옵니다.
import { getTerrainHeight } from './terrain.js'; // 지형 생성(terrain.js)에서 가져옵니다.
import { moveBodyWithPhysics } from './physics.js'; // 물리(physics.js)에서 가져옵니다.

/**
 * 시작 위치를 가운데 땅 위로 정한다.
 */
export function placePlayerAtSpawn() {
  state.position.set(0.5, getTerrainHeight(0, 0) + 1 + CONFIG.SPAWN_DROP, 0.5); // (0, 0) 블록 가운데, 땅보다 조금 위에서 떨어지며 시작합니다.
  state.velocityY = 0;                                                         // 떨어지던 속도를 없앱니다.
}

/**
 * WASD 입력으로 이번 프레임에 움직일 방향(길이 1 이하)을 구한다.
 * @returns {THREE.Vector3} 바라보는 방향 기준으로 돌린 수평 이동 방향
 */
export function getMoveDirection() {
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
 * 플레이어 위치를 갱신한다. (이동·점프·중력·충돌)
 * @param {number} dt - 지난 프레임부터 흐른 시간(초)
 */
export function updatePlayer(dt) {
  if (!state.isPlaying) return;                            // 멈춘 동안에는 움직이지 않습니다.
  state.surviveTime += dt;                                 // 버틴 시간을 셉니다.
  if (state.pressedKeys.has('Space') && state.isOnGround) state.velocityY = CONFIG.JUMP_POWER; // 땅에 있을 때만 점프합니다. (공중에서는 다시 못 뜀)
  const move = getMoveDirection().multiplyScalar(CONFIG.PLAYER_SPEED * dt); // 속도 × 시간 = 이번 프레임 수평 이동 거리입니다.
  const body = { position: state.position, velocityY: state.velocityY, isOnGround: state.isOnGround, width: CONFIG.PLAYER_WIDTH, height: CONFIG.PLAYER_HEIGHT }; // 물리 계산용 몸 정보입니다.
  moveBodyWithPhysics(body, move, dt);                     // 중력과 충돌을 적용해 움직입니다.
  state.velocityY = body.velocityY;                        // 계산한 속도를 저장합니다.
  state.isOnGround = body.isOnGround;                      // 땅에 닿았는지 저장합니다.
  if (state.position.y < CONFIG.FALL_LIMIT_Y) placePlayerAtSpawn(); // 세계 밖으로 떨어지면 시작 위치로 돌아갑니다.
}

/**
 * 카메라를 플레이어 눈 위치와 시야 각도에 맞춘다.
 */
export function updateCamera() {
  camera.position.set(state.position.x, state.position.y + CONFIG.EYE_HEIGHT, state.position.z); // 발 위치 + 눈 높이입니다.
  camera.rotation.set(state.pitch, state.yaw, 0); // 위아래(x축), 좌우(y축) 회전을 적용합니다.
}
