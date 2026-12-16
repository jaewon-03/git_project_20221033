/**
 * avatar.js
 * 역할: 3인칭 시점에서 보이는 내 캐릭터(상자 몇 개로 만든 사람)를 만들고, 걷기·고개·팔 휘두르기·활 당기기 동작과 손에 든 물건을 맞춘다.
 * 사용처: main.js가 매 프레임 updateAvatar(dt)를 부른다. 1인칭일 때는 숨긴다.
 * NOTE: 다른 게임 캐릭터를 따라 하지 않고 색과 모양을 직접 정했다. (주황 점퍼·회색 바지·갈색 머리, CONFIG.AVATAR_COLORS)
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { scene } from './scene.js'; // 3D 무대(scene.js)에서 가져옵니다.
import { itemBlockMaterial, buildBlockGeometry } from './mesher.js'; // 블록 모양(mesher.js)에서 가져옵니다.
import { ITEM_TYPES, isItem, getTierColors } from './items.js'; // 물건(items.js)에서 가져옵니다.
import { buildItemGeometry, toolMaterial, enchantedMaterial } from './item-models.js'; // 물건 입체 모양(item-models.js)에서 가져옵니다.
import { getSelectedItemId } from './inventory.js'; // 인벤토리(inventory.js)에서 가져옵니다.
import { getSwingAmount } from './hand.js'; // 1인칭 손(hand.js)과 같은 휘두르기 값을 씁니다.
import { useEntityLight, playerLight } from './light-shader.js'; // 빛 재질(light-shader.js)에서 가져옵니다.
import { angleDifference, smoothTo } from './math-utils.js'; // 공통 계산(math-utils.js)에서 가져옵니다.

const colors = CONFIG.AVATAR_COLORS;                                         // 캐릭터 색
const material = (color) => {                                                // 빛을 받는 단색 재질
  const made = new THREE.MeshLambertMaterial({ color });                      // 색을 정하고
  useEntityLight(made, playerLight);                                           // 플레이어 자리의 빛을 받게 합니다.
  return made;                                                                 // 재질을 돌려줍니다.
};
const MATERIALS = {                                                          // 부분별 재질 (캐릭터가 하나라 한 번만 만듦)
  skin: material(colors.skin), hair: material(colors.hair), jacket: material(colors.jacket), // 피부·머리·점퍼
  jacketDark: material(colors.jacketDark), pants: material(colors.pants), shoes: material(colors.shoes), // 점퍼 선·바지·신발
  eyeWhite: material(0xf4f4f4), pupil: material(0x2a2a35),                   // 눈 흰자·눈동자
};

/** 상자 하나를 만들어 부모에 붙인다. size는 [가로, 높이, 앞뒤], at은 놓을 자리 [x, y, z] */
function addBox(parent, materialName, { size, at }) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), MATERIALS[materialName]); // 상자
  mesh.position.set(...at);                                                // 위치
  parent.add(mesh);                                                          // 붙이고
  return mesh;                                                               // 돌려줍니다.
}

/** 위쪽 끝(어깨·엉덩이)을 축으로 흔들리는 팔다리 묶음을 만든다. */
function createPivot(parent, x, y) {
  const pivot = new THREE.Group();                                           // 축
  pivot.position.set(x, y, 0);                                               // 축 위치
  parent.add(pivot);                                                         // 붙이고
  return pivot;                                                              // 돌려줍니다.
}

// ----- 캐릭터 만들기 (발 위치가 원점, 얼굴이 +z 쪽) -----
const avatar = new THREE.Group();                                            // 캐릭터 전체
const legs = [-0.13, 0.13].map((x) => {                                      // 왼다리·오른다리
  const pivot = createPivot(avatar, x, 0.75);                                // 엉덩이 축
  addBox(pivot, 'pants', { size: [0.24, 0.66, 0.24], at: [0, -0.33, 0] });                     // 바지
  addBox(pivot, 'shoes', { size: [0.26, 0.1, 0.3], at: [0, -0.7, 0.02] });                     // 신발 (앞으로 살짝 나옴)
  return pivot;                                                              // 만든 관절을 돌려줌
});
addBox(avatar, 'jacket', { size: [0.5, 0.72, 0.28], at: [0, 1.11, 0] });                       // 몸통 (점퍼)
addBox(avatar, 'jacketDark', { size: [0.04, 0.6, 0.01], at: [0, 1.13, 0.145] });               // 지퍼 선
addBox(avatar, 'pants', { size: [0.5, 0.06, 0.29], at: [0, 0.78, 0] });                        // 허리띠
const neck = createPivot(avatar, 0, 1.47);                                   // 고개를 숙이고 드는 축 (목)
addBox(neck, 'skin', { size: [0.46, 0.46, 0.46], at: [0, 0.23, 0] });                          // 머리
addBox(neck, 'hair', { size: [0.5, 0.12, 0.5], at: [0, 0.48, 0] });                            // 머리카락 위
addBox(neck, 'hair', { size: [0.5, 0.36, 0.1], at: [0, 0.32, -0.21] });                        // 머리카락 뒤
[-0.1, 0.1].forEach((x) => {                                                 // 두 눈
  addBox(neck, 'eyeWhite', { size: [0.1, 0.07, 0.02], at: [x, 0.24, 0.235] });                 // 흰자
  addBox(neck, 'pupil', { size: [0.05, 0.07, 0.02], at: [x + (x > 0 ? -0.025 : 0.025), 0.24, 0.24] }); // 눈동자 (가운데 쪽)
});
const arms = [0.37, -0.37].map((x) => {                                      // 왼팔(+x)·오른팔(-x). 얼굴이 +z라 오른쪽이 -x
  const pivot = createPivot(avatar, x, 1.42);                                // 어깨 축
  addBox(pivot, 'jacket', { size: [0.2, 0.56, 0.2], at: [0, -0.28, 0] });                      // 소매
  addBox(pivot, 'skin', { size: [0.2, 0.14, 0.2], at: [0, -0.63, 0] });                        // 손
  return pivot;                                                              // 만든 관절을 돌려줌
});
const rightArm = arms[1];                                                    // 물건을 드는 오른팔
const heldBlock = new THREE.Mesh(new THREE.BufferGeometry(), itemBlockMaterial); // 손에 든 블록
heldBlock.scale.setScalar(0.24);                                             // 작게
heldBlock.position.set(0, -0.7, 0.12);                                       // 손 앞에
rightArm.add(heldBlock);                                                     // 오른손에 붙입니다.
const heldTool = new THREE.Mesh(new THREE.BufferGeometry(), toolMaterial);   // 손에 든 무기·도구
heldTool.scale.setScalar(0.6);                                               // 크기
rightArm.add(heldTool);                                                      // 오른손에 붙입니다.
// 물건 종류마다 쥐는 자세. 그림이 옆을 보게 세우고(y -90도), 검·곡괭이는 날 끝이 앞쪽 위(30도)로, 활은 똑바로 세웁니다.
const AVATAR_TOOL_POSES = {
  sword: { position: [0, -0.45, 0.31], rotation: [Math.PI / 12, -Math.PI / 2, 0] },   // 손잡이가 손에 오게
  pickaxe: { position: [0, -0.45, 0.31], rotation: [Math.PI / 12, -Math.PI / 2, 0] }, // 곡괭이도 같은 자세
  bow: { position: [0, -0.63, 0.1], rotation: [0, -Math.PI / 2, Math.PI / 4] },      // 활은 세워서 손에
};
// ===== 입은 갑옷 (state.armor에 맞춰 보였다 숨김) =====
// 칸(0 투구·1 갑옷·2 바지·3 신발)마다 재질 두 개(밝은색·어두운색)와 상자들을 미리 만들어 둡니다.
const armorPieces = [0, 1, 2, 3].map(() => ({ light: material(0xffffff), dark: material(0xffffff), meshes: [], shownId: null })); // 부위 4곳마다 재질 둘과 상자 목록
/** 갑옷 상자 하나를 만들어 몸에 붙인다. tone은 'light'(밝은 판) 또는 'dark'(테두리) */
function addArmorBox(slot, parent, { size, tone, at }) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), armorPieces[slot][tone]); // 상자
  mesh.position.set(...at);                                     // 위치
  mesh.visible = false;                                           // 입기 전에는 숨김
  parent.add(mesh);                                               // 몸 부분에 붙여 같이 움직이게 함
  armorPieces[slot].meshes.push(mesh);                            // 목록에 넣음
}
addArmorBox(0, neck, { size: [0.56, 0.2, 0.56], tone: 'light', at: [0, 0.49, 0] });     // 투구 윗부분
addArmorBox(0, neck, { size: [0.56, 0.3, 0.14], tone: 'light', at: [0, 0.26, -0.215] }); // 투구 뒤
[-0.255, 0.255].forEach((x) => addArmorBox(0, neck, { size: [0.06, 0.3, 0.42], tone: 'dark', at: [x, 0.26, -0.05] })); // 투구 양옆
addArmorBox(1, avatar, { size: [0.56, 0.62, 0.36], tone: 'light', at: [0, 1.17, 0] });  // 갑옷 몸통
addArmorBox(1, avatar, { size: [0.34, 0.06, 0.38], tone: 'dark', at: [0, 1.3, 0] });    // 가슴 테두리
addArmorBox(1, avatar, { size: [0.58, 0.07, 0.38], tone: 'dark', at: [0, 0.89, 0] });   // 허리 테두리
arms.forEach((pivot) => addArmorBox(1, pivot, { size: [0.27, 0.26, 0.27], tone: 'light', at: [0, -0.07, 0] })); // 어깨 보호대
addArmorBox(2, avatar, { size: [0.54, 0.12, 0.33], tone: 'dark', at: [0, 0.79, 0] });   // 바지 허리띠
legs.forEach((pivot) => addArmorBox(2, pivot, { size: [0.255, 0.48, 0.28], tone: 'light', at: [0, -0.25, 0] })); // 바지 다리
legs.forEach((pivot) => addArmorBox(3, pivot, { size: [0.275, 0.22, 0.33], tone: 'light', at: [0, -0.64, 0.015] })); // 신발
legs.forEach((pivot) => addArmorBox(3, pivot, { size: [0.285, 0.05, 0.34], tone: 'dark', at: [0, -0.53, 0.015] })); // 신발 목 테두리

// 활공 날개: 등에 붙은 두 장. 걸을 때는 접고, 활공하면 펼칩니다.
const wingMaterial = new THREE.MeshLambertMaterial({ color: 0x9a88d8, side: THREE.DoubleSide }); // 연보라 날개
useEntityLight(wingMaterial, playerLight);                      // 자리의 빛을 받음
const wings = [-1, 1].map((side) => {                           // 왼쪽·오른쪽
  const pivot = new THREE.Group();                              // 어깨뼈 관절
  pivot.position.set(side * 0.08, 1.42, -0.17);                 // 등 위쪽
  [[0.34, 0.5, 0.17, -0.22], [0.26, 0.42, 0.42, -0.34], [0.16, 0.3, 0.6, -0.4]].forEach(([width, height, x, y]) => { // 깃 세 장
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.04), wingMaterial); // 얇은 판
    mesh.position.set(side * x, y, 0);                          // 바깥으로 갈수록 작게
    pivot.add(mesh);                                            // 붙임
  });
  avatar.add(pivot);                                            // 몸에 붙임
  return { side, pivot };                                       // 접고 펼 때 씀
});
let wingSpread = 0;                                             // 펼친 정도 (0 접음 ~ 1 폄)

/** 날개를 입었을 때만 보이고, 활공하면 펼친다 */
function updateWings(dt) {
  const isWorn = Boolean(state.armor[1] && ITEM_TYPES[state.armor[1].id].glides); // 입었는지
  wingSpread = smoothTo(wingSpread, state.isGliding ? 1 : 0, 8 * dt); // 부드럽게
  wings.forEach(({ side, pivot }) => {                          // 두 장
    pivot.visible = isWorn;                                     // 입었을 때만
    pivot.rotation.set(0.12, side * (1 - wingSpread) * 0.95, side * (wingSpread * 0.75 - 0.35)); // 접으면 등에 붙고, 펴면 옆으로
  });
  avatar.rotation.x = wingSpread * 1.05;                        // 활공할 때는 몸을 앞으로 눕힘
}

/** 입은 갑옷이 바뀌었으면 색을 바꾸고 보이거나 숨긴다. 마법이 걸렸으면 보라색이 돈다. */
function updateArmorLook() {
  armorPieces.forEach((piece, slot) => {                          // 네 칸마다
    const worn = state.armor[slot];                               // 입은 갑옷
    const lookId = worn ? `${worn.id}${worn.enchants ? '*' : ''}` : null; // 모양을 정하는 값 (종류와 마법 여부)
    if (lookId === piece.shownId) return;                         // 그대로면 할 일 없음
    piece.shownId = lookId;                                       // 새 값을 기억
    const isWings = Boolean(worn && ITEM_TYPES[worn.id].glides); // 날개는 갑옷 상자 대신 updateWings가 보여 줌
    piece.meshes.forEach((mesh) => { mesh.visible = worn !== null && !isWings; }); // 입었으면 보임
    if (!worn) return;                                            // 벗었으면 끝
    const tones = getTierColors(worn.id);                         // 재질 색
    ['light', 'dark'].forEach((tone) => {                         // 두 색 모두
      piece[tone].color.set(tones[tone]);                         // 색 바꾸기
      piece[tone].emissive.set(worn.enchants ? 0x2a1060 : 0x000000); // 마법 갑옷은 은은한 보라색
    });
  });
}
avatar.visible = false;                                                      // 1인칭으로 시작하므로 숨깁니다.
scene.add(avatar);                                                           // 무대에 넣습니다.
let shownItemId = undefined;                                                 // 지금 들고 있는 번호
const blockGeometryCache = new Map();                                        // 블록 번호 → 모양
const motion = { bodyYaw: 0, headYaw: 0, air: 0, climb: 0, swim: 0, aim: 0, time: 0, lastY: 0 }; // 부드럽게 움직이는 값들 (몸 방향·머리·공중·사다리·수영·활 자세·시간)
const HEAD_TURN_LIMIT = 0.85;                                                // 몸은 그대로 두고 머리만 돌 수 있는 각도 (약 50도)

/** 몸이 머리를 늦게 따라 돌게 한다. 목은 일정 각도까지만 돌아간다. */
function turnAvatar(dt) {
  const lookYaw = state.yaw + Math.PI;                                       // 머리가 보는 쪽 (모델 앞이 +z, 플레이어 앞은 -z)
  const isMoving = state.bobAmount > 0.15 || state.isDrawingBow || getSwingAmount() > 0.05; // 걷거나 조준·휘두르는 중이면 몸도 바로 따라 돎
  let turn = angleDifference(motion.bodyYaw, lookYaw);                       // 몸과 머리 방향 차이
  if (Math.abs(turn) > HEAD_TURN_LIMIT) motion.bodyYaw += turn - Math.sign(turn) * HEAD_TURN_LIMIT; // 머리가 너무 돌면 몸이 끌려옴 (목이 꺾이지 않게)
  turn = angleDifference(motion.bodyYaw, lookYaw);                           // 다시 계산
  motion.bodyYaw += turn * (1 - Math.exp(-(isMoving ? 12 : 2.5) * dt));      // 걸을 땐 빨리, 서 있을 땐 천천히 몸이 머리를 따라옴
  avatar.rotation.order = 'YXZ';                                             // 몸 방향을 먼저 돌린 뒤 앞으로 눕힘 (활공)
  avatar.rotation.y = motion.bodyYaw;                                        // 바라보는 쪽으로 몸은 부드럽게 늦게 돎
  motion.headYaw = angleDifference(motion.bodyYaw, lookYaw);                 // 남은 각도만큼 머리만 돎
  neck.rotation.set(-state.pitch, motion.headYaw, 0, 'YXZ');                 // 위를 보면 고개를 듭니다. 좌우도 머리만
}

/** 공중·사다리·헤엄·활 자세가 얼마나 섞일지 부드럽게 바꾼다. */
function updatePoseAmounts(dt) {
  const isAirborne = !state.isOnGround && !state.isInWater && !state.isOnLadder; // 떠 있는지 (점프·낙하)
  motion.air = smoothTo(motion.air, isAirborne ? 1 : 0, 8 * dt);              // 공중 자세 정도
  motion.climb = smoothTo(motion.climb, state.isOnLadder && !state.isOnGround ? 1 : 0, 8 * dt); // 사다리 자세 정도
  motion.swim = smoothTo(motion.swim, state.isInWater && !state.isOnGround ? 1 : 0, 5 * dt); // 헤엄 자세 정도
  motion.aim = smoothTo(motion.aim, state.isDrawingBow ? 1 : 0, 14 * dt);     // 활 겨누는 자세 정도 (팔이 툭 올라가지 않게)
}

/** 팔다리를 걷기·헤엄·사다리·휘두르기에 맞춰 움직인다. */
function moveLimbs() {
  const climbPhase = state.position.y * 5;                                   // 오른 높이만큼 팔다리가 번갈아 움직임
  const walk = Math.sin(state.bobPhase) * 0.7 * state.bobAmount * (1 - motion.climb); // 걸음 흔들림 (걸을 때만) 사다리에서는 멈춤
  const kick = Math.sin(motion.time * 9) * 0.35 * motion.swim;               // 물속에서 발차기
  const ladderStep = Math.sin(climbPhase) * 0.5 * motion.climb;              // 사다리 오르는 팔다리
  const breathe = Math.sin(motion.time * 1.7) * 0.035;                       // 서 있을 때 팔이 살짝 흔들림 (숨쉬기)
  legs[0].rotation.x = walk + kick + ladderStep - motion.air * 0.25;         // 왼다리 발차기·사다리, 공중에서는 살짝 앞으로
  legs[1].rotation.x = -walk - kick - ladderStep + motion.air * 0.15;        // 오른다리는 반대로
  arms[0].rotation.x = -walk * 0.8 + breathe - ladderStep * 2.2 - motion.climb * 1.6; // 왼팔은 오른다리와 같은 쪽으로 숨쉬기·사다리 잡기
  arms[0].rotation.z = 0.06 + breathe * 0.6 + motion.air * 0.35 + motion.swim * 0.4; // 팔이 몸에서 살짝 떨어지고, 공중·물에서는 벌어짐
  rightArm.rotation.x = walk * 0.8 - breathe + ladderStep * 2.2 - motion.climb * 1.6 - getSwingAmount() * 1.6; // 오른팔: 걷기 + 휘두르면 앞으로 크게 숨쉬기·사다리
  rightArm.rotation.z = -0.06 - breathe * 0.6 - motion.air * 0.35 - motion.swim * 0.4; // 반대쪽으로 벌어짐
}

/** 활을 당길 때 두 팔을 겨누는 자세로 섞는다. */
function aimArms() {
  if (motion.aim > 0.001) {                                                  // 활을 당기는 중이면 자세가 부드럽게 섞임
    const aim = -Math.PI / 2 - state.pitch;                                  // 바라보는 높이로 두 팔을 앞으로 뻗습니다.
    rightArm.rotation.x += (aim - rightArm.rotation.x) * motion.aim;         // 오른팔 (활) 섞는 정도만큼
    arms[0].rotation.x += (aim - arms[0].rotation.x) * motion.aim;           // 왼팔 (시위를 당김)
    arms[0].rotation.z += (-0.5 * state.bowCharge - arms[0].rotation.z) * motion.aim; // 당길수록 안쪽으로
    rightArm.rotation.y = motion.headYaw * motion.aim;                       // 머리가 돈 만큼 팔도 같은 쪽을 겨눔
    arms[0].rotation.y = motion.headYaw * motion.aim;                        // 왼팔도
  } else {                                                                   // 활이 아니면
    rightArm.rotation.y = 0;                                                 // 팔 비틀림 없음
    arms[0].rotation.y = 0;                                                  // (왼팔도)
  }
}

/** 손에 든 물건이 바뀌었으면 알맞은 모양과 쥐는 자세로 바꾼다. */
function updateHeldItem() {
  const held = state.slots[state.selectedSlot];                  // 든 물건
  heldTool.material = held && held.enchants ? enchantedMaterial : toolMaterial; // 마법이 걸렸으면 반짝임
  const itemId = getSelectedItemId();                                        // 고른 칸
  if (itemId === shownItemId) return;                                        // 그대로면 끝
  shownItemId = itemId;                                                      // 바뀌었으면 기억하고
  heldBlock.visible = itemId !== null && !isItem(itemId);                    // 블록이면 블록을 isItem: 재료·음식도 물건 모양
  heldTool.visible = itemId !== null && isItem(itemId);                      // 무기·도구면 그 모양을 보입니다.
  if (heldBlock.visible) {                                                   // 블록 모양
    if (!blockGeometryCache.has(itemId)) blockGeometryCache.set(itemId, buildBlockGeometry(itemId)); // 처음이면 만들고
    heldBlock.geometry = blockGeometryCache.get(itemId);                     // 씁니다.
  }
  if (heldTool.visible) heldTool.geometry = buildItemGeometry(itemId);       // 무기·도구 모양
  if (!heldTool.visible) return;                                             // 무기가 아니면 끝
  const pose = AVATAR_TOOL_POSES[ITEM_TYPES[itemId].kind === 'bow' ? 'bow' : 'sword']; // 쥐는 자세 활이 아니면 모두 검처럼 쥠
  heldTool.position.fromArray(pose.position);                                // 위치
  heldTool.rotation.fromArray(pose.rotation);                                // 회전
}

/**
 * 캐릭터 위치·방향·동작을 맞춘다. (매 프레임, 3인칭일 때만 보임)
 * @param {number} dt - 흐른 시간(초)
 */
export function updateAvatar(dt) {
  avatar.visible = state.viewMode !== 0;                                     // 3인칭일 때만 보입니다.
  if (!avatar.visible) return;                                               // 1인칭이면 계산하지 않습니다. (PERF)
  avatar.position.copy(state.position);                                      // 발 위치
  motion.time += dt;                                                         // 숨쉬기 동작 시간
  turnAvatar(dt);                                                            // 몸과 머리 방향
  updatePoseAmounts(dt);                                                     // 자세 섞는 정도
  moveLimbs();                                                               // 팔다리
  aimArms();                                                                 // 활 겨누기
  updateArmorLook();                                             // 입은 갑옷을 보여 줍니다.
  updateWings(dt);                                               // 활공 날개
  updateHeldItem();                                                          // 든 물건
}
