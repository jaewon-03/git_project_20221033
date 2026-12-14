/**
 * interaction.js
 * 역할: 화면 가운데 조준점으로 블록을 조준하고, 부수기·놓기를 한다.
 * 사용처: 다른 js 파일이 import 해서 쓴다. (시작은 main.js)
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { scene, camera } from './scene.js'; // 3D 무대(scene.js)에서 가져옵니다.
import { BLOCK_ID } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다.
import { chunks, getBlock, setBlock } from './world.js'; // 세계 데이터(world.js)에서 가져옵니다.
import { spawnBreakParticles } from './particles.js'; // 부서지는 조각(particles.js)에서 가져옵니다.

// Raycaster: 화면 가운데(조준점)에서 앞으로 보이지 않는 광선을 쏴서 처음 맞는 면을 찾습니다.
export const raycaster = new THREE.Raycaster();                     // 광선을 쏘는 도구입니다.
raycaster.far = CONFIG.REACH_DISTANCE;                       // 이 거리보다 먼 블록은 맞지 않습니다.
export const SCREEN_CENTER = new THREE.Vector2(0, 0);               // 화면 가운데 (-1~1 좌표에서 0, 0)
export const targetOutline = new THREE.LineSegments(                // 조준한 블록에 그리는 검은 테두리입니다.
  new THREE.EdgesGeometry(new THREE.BoxGeometry(1.004, 1.004, 1.004)), // 블록보다 아주 조금 크게 해서 면에 묻히지 않게 합니다.
  new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.6 }) // 반투명 검은 선입니다.
);
targetOutline.visible = false;                               // 처음엔 숨깁니다.
scene.add(targetOutline);                                    // 무대에 넣습니다.

/**
 * 화면 가운데로 광선을 쏴서 조준한 블록과 맞은 면 방향을 찾는다.
 * @returns {{x:number, y:number, z:number, normal:THREE.Vector3}|null} 조준한 블록 (없으면 null)
 */
export function findTargetBlock() {
  raycaster.setFromCamera(SCREEN_CENTER, camera);               // 카메라 위치에서 화면 가운데 방향으로 광선을 맞춥니다.
  const meshes = [];                                            // 광선이 맞을 수 있는 물체 목록입니다.
  chunks.forEach((chunk) => { if (chunk.mesh) meshes.push(chunk.mesh); }); // 청크 그림만 모읍니다.
  const hit = raycaster.intersectObjects(meshes, false)[0];     // 가장 가까이 맞은 것 하나입니다.
  if (!hit) return null;                                        // 아무것도 안 맞으면 없음입니다.
  const normal = hit.face.normal.clone();                       // 맞은 면이 바라보는 방향입니다. (예: 윗면이면 0,1,0)
  // NOTE: 맞은 점은 면 위에 있으므로, 면 방향 반대로 반 칸 들어가면 맞은 블록 안쪽이 됩니다.
  const inside = hit.point.clone().addScaledVector(normal, -0.5); // 맞은 블록 안쪽 점입니다.
  return { x: Math.floor(inside.x), y: Math.floor(inside.y), z: Math.floor(inside.z), normal }; // 블록 좌표(정수)로 바꿉니다.
}

/**
 * 블록 자리가 플레이어 몸과 겹치는지 확인한다. (내 몸 안에 블록을 놓아 끼이지 않게)
 * @returns {boolean} 겹치면 true
 */
export function isInsidePlayer(x, y, z) {
  const half = CONFIG.PLAYER_WIDTH / 2;                         // 몸 폭의 절반입니다.
  const position = state.position;                              // 플레이어 발 위치입니다.
  const overlapX = x < position.x + half && x + 1 > position.x - half;             // 좌우로 겹치는지
  const overlapY = y < position.y + CONFIG.PLAYER_HEIGHT && y + 1 > position.y;    // 위아래로 겹치는지
  const overlapZ = z < position.z + half && z + 1 > position.z - half;             // 앞뒤로 겹치는지
  return overlapX && overlapY && overlapZ;                      // 세 방향 모두 겹쳐야 겹친 것입니다.
}

/**
 * 조준한 블록을 부순다. (좌클릭)
 */
export function breakTargetBlock() {
  const target = state.target;                                  // 지금 조준한 블록입니다.
  if (!target) return;                                          // 조준한 블록이 없으면 아무것도 안 합니다.
  const brokenId = getBlock(target.x, target.y, target.z);      // 부수기 전에 무슨 블록이었는지 기억합니다. (조각 색)
  if (!setBlock(target.x, target.y, target.z, BLOCK_ID.air)) return; // 공기로 바꿔 지웁니다. 못 바꿨으면 조각도 안 튑니다.
  spawnBreakParticles(target.x, target.y, target.z, brokenId);  // 부순 자리에서 조각을 튀게 합니다.
}

/**
 * 조준한 면의 바깥쪽 칸에 블록을 놓는다. (우클릭)
 */
export function placeBlockAtTarget() {
  const target = state.target;                                  // 지금 조준한 블록입니다.
  if (!target) return;                                          // 조준한 블록이 없으면 아무것도 안 합니다.
  const x = target.x + target.normal.x;                         // 맞은 면 방향으로 한 칸 바깥입니다.
  const y = target.y + target.normal.y;                         // (윗면이면 한 칸 위)
  const z = target.z + target.normal.z;                         // (옆면이면 그 옆 칸)
  if (getBlock(x, y, z) !== BLOCK_ID.air) return;               // 이미 블록이 있으면 놓지 않습니다.
  if (isInsidePlayer(x, y, z)) return;                          // 내 몸과 겹치면 놓지 않습니다.
  setBlock(x, y, z, BLOCK_ID[state.selectedBlock]);             // 고른 종류의 블록을 놓습니다.
}

/**
 * 조준한 블록을 찾아 테두리를 옮긴다. (매 프레임)
 */
export function updateTarget() {
  state.target = state.isPlaying ? findTargetBlock() : null;    // 게임 중일 때만 조준합니다.
  targetOutline.visible = state.target !== null;                // 조준한 블록이 있을 때만 테두리를 보입니다.
  if (state.target) targetOutline.position.set(state.target.x + 0.5, state.target.y + 0.5, state.target.z + 0.5); // 블록 가운데로 옮깁니다.
}
