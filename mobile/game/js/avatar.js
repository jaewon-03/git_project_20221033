/**
 * avatar.js
 * 역할: [NEW] 3인칭 시점에서 보이는 내 캐릭터(상자 몇 개로 만든 사람)를 만들고, 걷기·고개·팔 휘두르기·활 당기기 동작과 손에 든 물건을 맞춘다.
 * 사용처: main.js가 매 프레임 updateAvatar(dt)를 부른다. 1인칭일 때는 숨긴다.
 * NOTE: 다른 게임 캐릭터를 따라 하지 않고 색과 모양을 직접 정했다. (주황 점퍼·회색 바지·갈색 머리, CONFIG.AVATAR_COLORS)
 */

import * as THREE from 'three'; // [NEW] Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // [NEW] 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // [NEW] 게임 상태(state.js)에서 가져옵니다.
import { scene } from './scene.js'; // [NEW] 3D 무대(scene.js)에서 가져옵니다.
import { blockMaterial, buildBlockGeometry } from './mesher.js'; // [NEW] 블록 모양(mesher.js)에서 가져옵니다.
import { ITEM_TYPES, isTool, buildItemGeometry, toolMaterial } from './items.js'; // [NEW] 무기·도구(items.js)에서 가져옵니다.
import { getSelectedItemId } from './inventory.js'; // [NEW] 인벤토리(inventory.js)에서 가져옵니다.
import { getSwingAmount } from './hand.js'; // [NEW] 1인칭 손(hand.js)과 같은 휘두르기 값을 씁니다.

const colors = CONFIG.AVATAR_COLORS;                                         // [NEW] 캐릭터 색
const material = (color) => new THREE.MeshLambertMaterial({ color });        // [NEW] 색으로 재질을 만드는 짧은 함수
const MATERIALS = {                                                          // [NEW] 부분별 재질 (캐릭터가 하나라 한 번만 만듦)
  skin: material(colors.skin), hair: material(colors.hair), jacket: material(colors.jacket), // [NEW] 피부·머리·점퍼
  jacketDark: material(colors.jacketDark), pants: material(colors.pants), shoes: material(colors.shoes), // [NEW] 점퍼 선·바지·신발
  eyeWhite: material(0xf4f4f4), pupil: material(0x2a2a35),                   // [NEW] 눈 흰자·눈동자
};

/** [NEW] 상자 하나를 만들어 부모에 붙인다. */
function addBox(parent, width, height, depth, materialName, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), MATERIALS[materialName]); // [NEW] 상자
  mesh.position.set(x, y, z);                                                // [NEW] 위치
  parent.add(mesh);                                                          // [NEW] 붙이고
  return mesh;                                                               // [NEW] 돌려줍니다.
}

/** [NEW] 위쪽 끝(어깨·엉덩이)을 축으로 흔들리는 팔다리 묶음을 만든다. */
function createPivot(parent, x, y) {
  const pivot = new THREE.Group();                                           // [NEW] 축
  pivot.position.set(x, y, 0);                                               // [NEW] 축 위치
  parent.add(pivot);                                                         // [NEW] 붙이고
  return pivot;                                                              // [NEW] 돌려줍니다.
}

// ----- [NEW] 캐릭터 만들기 (발 위치가 원점, 얼굴이 +z 쪽) -----
const avatar = new THREE.Group();                                            // [NEW] 캐릭터 전체
const legs = [-0.13, 0.13].map((x) => {                                      // [NEW] 왼다리·오른다리
  const pivot = createPivot(avatar, x, 0.75);                                // [NEW] 엉덩이 축
  addBox(pivot, 0.24, 0.66, 0.24, 'pants', 0, -0.33, 0);                     // [NEW] 바지
  addBox(pivot, 0.26, 0.1, 0.3, 'shoes', 0, -0.7, 0.02);                     // [NEW] 신발 (앞으로 살짝 나옴)
  return pivot;                                                              // [NEW]
});
addBox(avatar, 0.5, 0.72, 0.28, 'jacket', 0, 1.11, 0);                       // [NEW] 몸통 (점퍼)
addBox(avatar, 0.04, 0.6, 0.01, 'jacketDark', 0, 1.13, 0.145);               // [NEW] 지퍼 선
addBox(avatar, 0.5, 0.06, 0.29, 'pants', 0, 0.78, 0);                        // [NEW] 허리띠
const neck = createPivot(avatar, 0, 1.47);                                   // [NEW] 고개를 숙이고 드는 축 (목)
addBox(neck, 0.46, 0.46, 0.46, 'skin', 0, 0.23, 0);                          // [NEW] 머리
addBox(neck, 0.5, 0.12, 0.5, 'hair', 0, 0.48, 0);                            // [NEW] 머리카락 위
addBox(neck, 0.5, 0.36, 0.1, 'hair', 0, 0.32, -0.21);                        // [NEW] 머리카락 뒤
[-0.1, 0.1].forEach((x) => {                                                 // [NEW] 두 눈
  addBox(neck, 0.1, 0.07, 0.02, 'eyeWhite', x, 0.24, 0.235);                 // [NEW] 흰자
  addBox(neck, 0.05, 0.07, 0.02, 'pupil', x + (x > 0 ? -0.025 : 0.025), 0.24, 0.24); // [NEW] 눈동자 (가운데 쪽)
});
const arms = [0.37, -0.37].map((x) => {                                      // [NEW] 왼팔(+x)·오른팔(-x). 얼굴이 +z라 오른쪽이 -x
  const pivot = createPivot(avatar, x, 1.42);                                // [NEW] 어깨 축
  addBox(pivot, 0.2, 0.56, 0.2, 'jacket', 0, -0.28, 0);                      // [NEW] 소매
  addBox(pivot, 0.2, 0.14, 0.2, 'skin', 0, -0.63, 0);                        // [NEW] 손
  return pivot;                                                              // [NEW]
});
const rightArm = arms[1];                                                    // [NEW] 물건을 드는 오른팔
const heldBlock = new THREE.Mesh(new THREE.BufferGeometry(), blockMaterial); // [NEW] 손에 든 블록
heldBlock.scale.setScalar(0.24);                                             // [NEW] 작게
heldBlock.position.set(0, -0.7, 0.12);                                       // [NEW] 손 앞에
rightArm.add(heldBlock);                                                     // [NEW] 오른손에 붙입니다.
const heldTool = new THREE.Mesh(new THREE.BufferGeometry(), toolMaterial);   // [NEW] 손에 든 무기·도구
heldTool.scale.setScalar(0.6);                                               // [NEW] 크기
rightArm.add(heldTool);                                                      // [NEW] 오른손에 붙입니다.
// [NEW] 물건 종류마다 쥐는 자세. 그림이 옆을 보게 세우고(y -90도), 검·곡괭이는 날 끝이 앞쪽 위(30도)로, 활은 똑바로 세웁니다.
const AVATAR_TOOL_POSES = {
  sword: { position: [0, -0.45, 0.31], rotation: [Math.PI / 12, -Math.PI / 2, 0] },   // [NEW] 손잡이가 손에 오게
  pickaxe: { position: [0, -0.45, 0.31], rotation: [Math.PI / 12, -Math.PI / 2, 0] }, // [NEW] 곡괭이도 같은 자세
  bow: { position: [0, -0.63, 0.1], rotation: [0, -Math.PI / 2, Math.PI / 4] },      // [NEW] 활은 세워서 손에
};
avatar.visible = false;                                                      // [NEW] 1인칭으로 시작하므로 숨깁니다.
scene.add(avatar);                                                           // [NEW] 무대에 넣습니다.
let shownItemId = undefined;                                                 // [NEW] 지금 들고 있는 번호
const blockGeometryCache = new Map();                                        // [NEW] 블록 번호 → 모양

/**
 * [NEW] 캐릭터 위치·방향·동작을 맞춘다. (매 프레임, 3인칭일 때만 보임)
 * @param {number} dt - 흐른 시간(초)
 */
export function updateAvatar(dt) {
  avatar.visible = state.viewMode !== 0;                                     // [NEW] 3인칭일 때만 보입니다.
  if (!avatar.visible) return;                                               // [NEW] 1인칭이면 계산하지 않습니다. (PERF)
  avatar.position.copy(state.position);                                      // [NEW] 발 위치
  avatar.rotation.y = state.yaw + Math.PI;                                   // [NEW] 바라보는 쪽으로 (모델 앞이 +z, 플레이어 앞은 -z)
  neck.rotation.x = -state.pitch;                                            // [NEW] 위를 보면 고개를 듭니다.
  const walk = Math.sin(state.bobPhase) * 0.7 * state.bobAmount;             // [NEW] 걸음 흔들림 (걸을 때만)
  legs[0].rotation.x = walk;                                                 // [NEW] 왼다리
  legs[1].rotation.x = -walk;                                                // [NEW] 오른다리는 반대로
  arms[0].rotation.x = -walk * 0.8;                                          // [NEW] 왼팔은 오른다리와 같은 쪽으로
  arms[0].rotation.z = 0;                                                    // [NEW]
  rightArm.rotation.x = walk * 0.8 - getSwingAmount() * 1.6;                 // [NEW] 오른팔: 걷기 + 휘두르면 앞으로 크게
  rightArm.rotation.z = 0;                                                   // [NEW]
  if (state.isDrawingBow) {                                                  // [NEW] 활을 당기는 중이면
    const aim = -Math.PI / 2 - state.pitch;                                  // [NEW] 바라보는 높이로 두 팔을 앞으로 뻗습니다.
    rightArm.rotation.x = aim;                                               // [NEW] 오른팔 (활)
    arms[0].rotation.x = aim;                                                // [NEW] 왼팔 (시위를 당김)
    arms[0].rotation.z = -0.5 * state.bowCharge;                             // [NEW] 당길수록 안쪽으로
  }
  const itemId = getSelectedItemId();                                        // [NEW] 고른 칸
  if (itemId === shownItemId) return;                                        // [NEW] 그대로면 끝
  shownItemId = itemId;                                                      // [NEW] 바뀌었으면 기억하고
  heldBlock.visible = itemId !== null && !isTool(itemId);                    // [NEW] 블록이면 블록을
  heldTool.visible = itemId !== null && isTool(itemId);                      // [NEW] 무기·도구면 그 모양을 보입니다.
  if (heldBlock.visible) {                                                   // [NEW] 블록 모양
    if (!blockGeometryCache.has(itemId)) blockGeometryCache.set(itemId, buildBlockGeometry(itemId)); // [NEW] 처음이면 만들고
    heldBlock.geometry = blockGeometryCache.get(itemId);                     // [NEW] 씁니다.
  }
  if (heldTool.visible) heldTool.geometry = buildItemGeometry(itemId);       // [NEW] 무기·도구 모양
  if (!heldTool.visible) return;                                             // [NEW] 무기가 아니면 끝
  const pose = AVATAR_TOOL_POSES[ITEM_TYPES[itemId].kind];                   // [NEW] 쥐는 자세
  heldTool.position.fromArray(pose.position);                                // [NEW] 위치
  heldTool.rotation.fromArray(pose.rotation);                                // [NEW] 회전
}
