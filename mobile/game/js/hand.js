/**
 * hand.js
 * 역할: [NEW] 화면 오른쪽 아래에 '손에 든 블록'(빈 칸이면 팔)을 그린다. 걸으면 흔들리고, 캐거나 놓으면 휘두른다.
 * 사용처: main.js가 매 프레임 updateHand(dt)와 renderHand()를 부르고, interaction.js가 swingHand()를 부른다.
 * NOTE: 손은 따로 만든 작은 무대(handScene)에 두고 세계를 다 그린 뒤 위에 덧그린다. 그래야 벽에 가까이 붙어도 손이 벽에 파묻히지 않는다.
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { renderer, skyLight } from './scene.js'; // 3D 무대(scene.js)에서 가져옵니다.
import { blockMaterial, buildBlockGeometry } from './mesher.js'; // 청크 그리기(mesher.js)에서 가져옵니다.
import { getSelectedBlockId } from './inventory.js'; // 인벤토리(inventory.js)에서 가져옵니다.

const handScene = new THREE.Scene();                                       // [NEW] 손만 있는 작은 무대
const handCamera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.01, 10); // [NEW] 손을 찍는 카메라 (세계 카메라와 따로)
const handLight = new THREE.HemisphereLight(0xffffff, 0x777777, 1);       // [NEW] 손을 비추는 빛 (세계 밝기를 따라감)
const handSun = new THREE.DirectionalLight(0xffffff, 0.6);                 // [NEW] 면마다 밝기 차이를 주는 빛
handSun.position.set(-1, 2, 1);                                            // [NEW] 왼쪽 위 앞에서 비춤
handScene.add(handLight, handSun);                                         // [NEW] 무대에 넣습니다.
const holder = new THREE.Group();                                          // [NEW] 손 위치·흔들림을 담당하는 묶음
handScene.add(holder);                                                     // [NEW]
const armMesh = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.9), new THREE.MeshLambertMaterial({ color: 0xd9a27a })); // [NEW] 빈손일 때 보이는 팔 (직접 정한 살색)
armMesh.position.set(0.05, -0.05, 0.25);                                   // [NEW] 화면 안쪽으로 뻗게
armMesh.rotation.set(0.15, -0.35, 0.1);                                    // [NEW] 비스듬히
const blockMesh = new THREE.Mesh(new THREE.BufferGeometry(), blockMaterial); // [NEW] 손에 든 블록 (모양은 블록이 바뀔 때 만듦)
blockMesh.scale.setScalar(0.32);                                           // [NEW] 작게
blockMesh.rotation.set(0.12, Math.PI / 4 + 0.15, 0);                       // [NEW] 모서리가 앞을 보게 돌려 입체감을 줍니다.
holder.add(armMesh, blockMesh);                                            // [NEW] 묶음에 넣습니다.
const REST_POSITION = new THREE.Vector3(0.62, -0.5, -0.95);                // [NEW] 손이 쉬는 자리 (오른쪽 아래 앞)
const geometryCache = new Map();                                           // [NEW] 블록 번호 → 모양 (한 번 만든 것은 다시 씀)
let shownBlockId = undefined;                                              // [NEW] 지금 손에 든 블록 번호 (바뀌면 꺼냈다 넣는 효과)
let swingTime = 1;                                                         // [NEW] 휘두르기 진행 (0 시작 → 1 끝)
let equipTime = 1;                                                         // [NEW] 바꿔 드는 효과 진행 (0 시작 → 1 끝)

/**
 * [NEW] 손을 한 번 휘두른다. (캐기·놓기·때리기)
 */
export function swingHand() {
  if (swingTime > 0.5) swingTime = 0;                                      // [NEW] 반쯤 지났으면 처음부터 다시 휘두릅니다.
}

/**
 * [NEW] 손 모양과 움직임을 맞춘다. (매 프레임)
 * @param {number} dt - 흐른 시간(초)
 */
export function updateHand(dt) {
  const blockId = getSelectedBlockId();                                    // [NEW] 지금 고른 블록
  if (blockId !== shownBlockId) {                                          // [NEW] 바뀌었으면
    shownBlockId = blockId;                                                // [NEW] 기억하고
    equipTime = 0;                                                         // [NEW] 내렸다 올리는 효과를 시작합니다.
    if (blockId !== null) {                                                // [NEW] 블록을 들었으면
      if (!geometryCache.has(blockId)) geometryCache.set(blockId, buildBlockGeometry(blockId)); // [NEW] 처음 보는 블록이면 모양을 만들고
      blockMesh.geometry = geometryCache.get(blockId);                     // [NEW] 그 모양을 씁니다.
    }
    blockMesh.visible = blockId !== null;                                  // [NEW] 블록이 있으면 블록,
    armMesh.visible = blockId === null;                                    // [NEW] 없으면 팔을 보입니다.
  }
  swingTime = Math.min(1, swingTime + dt / 0.28);                          // [NEW] 휘두르기는 0.28초
  equipTime = Math.min(1, equipTime + dt / 0.2);                           // [NEW] 바꿔 들기는 0.2초
  const swing = Math.sin(swingTime * Math.PI);                             // [NEW] 0 → 1 → 0으로 갔다 오는 값
  const bobX = Math.sin(state.bobPhase) * 0.035 * state.bobAmount;         // [NEW] 걸을 때 좌우 흔들림
  const bobY = -Math.abs(Math.cos(state.bobPhase)) * 0.04 * state.bobAmount; // [NEW] 걸을 때 위아래 흔들림
  const halfWidth = Math.tan(THREE.MathUtils.degToRad(handCamera.fov / 2)) * -REST_POSITION.z * handCamera.aspect; // [NEW] 손 깊이에서 화면 가로 절반 길이
  holder.position.copy(REST_POSITION);                                     // [NEW] 쉬는 자리에서
  holder.position.x = Math.min(REST_POSITION.x, halfWidth * 0.6);          // [NEW] 좁은 화면에서도 손이 화면 밖으로 나가지 않게
  holder.position.x += bobX - swing * 0.18;                                // [NEW] 흔들림 + 휘두를 때 안쪽으로
  holder.position.y += bobY - swing * 0.12 - (1 - equipTime) * 0.5;        // [NEW] 휘두를 때 아래로, 바꿔 들 때 화면 밖에서 올라옴
  holder.position.z += -swing * 0.15;                                      // [NEW] 휘두를 때 앞으로
  holder.rotation.set(-swing * 0.9, swing * 0.4, swing * 0.3);             // [NEW] 휘두를 때 앞으로 숙임
  handLight.intensity = 0.25 + skyLight.intensity;                         // [NEW] 밤에는 손도 어둡게
  if (handCamera.aspect !== window.innerWidth / window.innerHeight) {      // [NEW] 창 비율이 바뀌었으면
    handCamera.aspect = window.innerWidth / window.innerHeight;           // [NEW] 맞추고
    handCamera.updateProjectionMatrix();                                   // [NEW] 다시 계산합니다.
  }
}

/**
 * [NEW] 세계를 그린 다음 손을 덧그린다. (깊이만 지우고 그려서 손이 항상 앞에 보임)
 */
export function renderHand() {
  if (!state.isPlaying) return;                                            // [NEW] 멈춤 화면에서는 손을 그리지 않습니다.
  renderer.clearDepth();                                                   // [NEW] 세계의 깊이 정보를 지우고
  renderer.render(handScene, handCamera);                                  // [NEW] 손을 그립니다.
}
