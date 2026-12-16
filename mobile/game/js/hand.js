/**
 * hand.js
 * 역할: 1인칭 화면 오른쪽 아래에 '팔과 손에 든 물건'(블록·무기·도구)을 그린다. 걸으면 흔들리고, 캐거나 때리면 휘두르고, 활은 당긴다.
 * 사용처: main.js가 매 프레임 updateHand(dt)와 renderHand()를 부르고, interaction.js가 swingHand()를 부른다.
 * NOTE: 손은 따로 만든 작은 무대(handScene)에 두고 세계를 다 그린 뒤 위에 덧그린다. 그래야 벽에 가까이 붙어도 손이 벽에 파묻히지 않는다.
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { renderer, skyLight } from './scene.js'; // 3D 무대(scene.js)에서 가져옵니다.
import { itemBlockMaterial, buildBlockGeometry } from './mesher.js'; // 청크 그리기(mesher.js)에서 가져옵니다.
import { isBoomerangOut } from './weapons.js'; // 던진 부메랑은 손에서 안 보이게
import { getSelectedItemId } from './inventory.js'; // 인벤토리(inventory.js)에서 가져옵니다. 무기도 들 수 있게
import { ITEM_TYPES, ITEM_ID, isItem } from './items.js'; // 물건(items.js)에서 가져옵니다.
import { buildItemGeometry, toolMaterial, enchantedMaterial, updateEnchantGlow } from './item-models.js'; // 물건 입체 모양(item-models.js)에서 가져옵니다.
import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다. (3인칭 캐릭터와 같은 팔 색)
import { useEntityLight, playerLight } from './light-shader.js'; // 빛 재질(light-shader.js)에서 가져옵니다.
import { angleDifference, smoothTo } from './math-utils.js'; // 공통 계산(math-utils.js)에서 가져옵니다.

const handScene = new THREE.Scene();                                       // 손만 있는 작은 무대
const handCamera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.01, 10); // 손을 찍는 카메라 (세계 카메라와 따로)
const handLight = new THREE.HemisphereLight(0xffffff, 0x777777, 1);       // 손을 비추는 빛 (세계 밝기를 따라감)
const handSun = new THREE.DirectionalLight(0xffffff, 0.6);                 // 면마다 밝기 차이를 주는 빛
handSun.position.set(-1, 2, 1);                                            // 왼쪽 위 앞에서 비춤
handScene.add(handLight, handSun);                                         // 무대에 넣습니다.
const holder = new THREE.Group();                                          // 손 위치·흔들림을 담당하는 묶음 (원점 = 주먹)
handScene.add(holder);                                                     // 손 무대에 올림
// 팔: 소매(웃옷 색) + 손(살색). 주먹이 원점에 오고 팔은 카메라 쪽(+z)·아래로 뻗습니다.
const arm = new THREE.Group();                                             // 팔 묶음
const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.62), new THREE.MeshLambertMaterial({ color: CONFIG.AVATAR_COLORS.jacket })); // 소매
sleeve.position.z = 0.47;                                                  // 손 뒤쪽으로
const fist = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.2), new THREE.MeshLambertMaterial({ color: CONFIG.AVATAR_COLORS.skin })); // 손(주먹)
fist.position.z = 0.06;                                                    // 원점 근처
arm.add(sleeve, fist);                                                     // 묶고
[sleeve, fist].forEach((part) => useEntityLight(part.material, playerLight)); // 팔도 플레이어 자리의 빛만큼만 밝음
arm.rotation.set(0.35, 0.25, 0);                                           // 비스듬히 (팔꿈치가 오른쪽 아래)
holder.add(arm);                                                           // 손 묶음에 넣습니다.
const blockMesh = new THREE.Mesh(new THREE.BufferGeometry(), itemBlockMaterial); // 손에 든 블록 (모양은 블록이 바뀔 때 만듦)
blockMesh.scale.setScalar(0.3);                                            // 작게
blockMesh.position.set(-0.06, 0.16, -0.08);                                // 주먹 위에 올려 쥔 것처럼
blockMesh.rotation.set(0.1, Math.PI / 4 + 0.2, 0);                         // 모서리가 앞을 보게 돌려 입체감을 줍니다.
const toolMesh = new THREE.Mesh(new THREE.BufferGeometry(), toolMaterial); // 손에 든 무기·도구 (픽셀 입체)
toolMesh.scale.setScalar(0.62);                                            // 크기
holder.add(blockMesh, toolMesh);                                           // 묶음에 넣습니다.
const guardMesh = new THREE.Mesh(buildItemGeometry(ITEM_ID.shield), toolMaterial); // 막을 때 앞에 드는 방패
guardMesh.scale.setScalar(0.78);                               // 크게
guardMesh.visible = false;                                     // 막을 때만
handScene.add(guardMesh);                                      // 손과 따로 움직임
let guard = 0;                                                 // 방패를 든 정도 (0~1)
// 물건 종류마다 쥐는 자세 (위치·회전). 그림의 손잡이(왼쪽 아래)가 주먹에 오게 맞췄습니다.
const TOOL_POSES = {
  sword: { position: [0.05, 0.2, -0.12], rotation: [0.15, -1.35, 0.15] },  // 칼날이 앞쪽 위로
  pickaxe: { position: [0.05, 0.2, -0.12], rotation: [0.15, -1.35, 0.15] }, // 곡괭이도 같은 자세
  bow: { position: [-0.08, 0.16, -0.12], rotation: [0, -1.25, 0.55] },     // 활은 세워서 옆으로
  shield: { position: [-0.02, 0.12, -0.1], rotation: [0.1, -0.5, 0.1] }, // 방패: 앞면이 보이게
  potion: { position: [0.02, 0.18, -0.1], rotation: [0, -0.4, 0.1] }, // 물약
};
const REST_POSITION = new THREE.Vector3(0.6, -0.48, -0.9);                 // 손이 쉬는 자리 (오른쪽 아래 앞)
const geometryCache = new Map();                                           // 블록 번호 → 모양 (한 번 만든 것은 다시 씀)
let shownItemId = undefined;                                               // 지금 손에 든 번호 (바뀌면 꺼냈다 넣는 효과)
let swingTime = 1;                                                         // 휘두르기 진행 (0 시작 → 1 끝)
let equipTime = 1;                                                         // 바꿔 드는 효과 진행 (0 시작 → 1 끝)
const smooth = { swayX: 0, swayY: 0, draw: 0, eat: 0, lastYaw: null, lastPitch: 0 }; // 부드럽게 따라가는 값 (시야를 돌릴 때 손이 늦게 따라오는 관성·활·먹기)

/**
 * 손을 한 번 휘두른다. (캐기·놓기·때리기)
 */
export function swingHand() {
  if (swingTime > 0.5) swingTime = 0;                                      // 반쯤 지났으면 처음부터 다시 휘두릅니다.
}

/**
 * 지금 휘두르는 정도 (0~1~0). 3인칭 캐릭터 팔도 같은 값으로 움직입니다.
 */
export function getSwingAmount() {
  return Math.sin(swingTime * Math.PI);                                    // 0 → 1 → 0
}

/**
 * 손에 든 물건 모양을 바꾼다.
 */
function equipItem(itemId) {
  blockMesh.visible = itemId !== null && !isItem(itemId);                  // 블록이면 블록 모양 isItem: 재료·음식도 픽셀 입체
  toolMesh.visible = itemId !== null && isItem(itemId);                    // 무기·도구면 픽셀 입체
  if (blockMesh.visible) {                                                 // 블록이면
    if (!geometryCache.has(itemId)) geometryCache.set(itemId, buildBlockGeometry(itemId)); // 처음 보는 블록이면 모양을 만들고
    blockMesh.geometry = geometryCache.get(itemId);                        // 그 모양을 씁니다.
  }
  if (toolMesh.visible) {                                                  // 무기·도구면
    const pose = TOOL_POSES[ITEM_TYPES[itemId].kind] || TOOL_POSES.sword;  // 쥐는 자세 도끼·삽·재료·음식은 검과 같은 자세
    toolMesh.geometry = buildItemGeometry(itemId);                         // 모양 (items.js가 한 번만 만듦)
    toolMesh.position.fromArray(pose.position);                            // 위치
    toolMesh.rotation.fromArray(pose.rotation);                            // 회전
  }
}

/** 고른 칸이 바뀌었으면 손에 든 모양을 바꾸고, 휘두르기·바꿔 들기 시간을 흘린다. */
function updateHeldTool(itemId, dt) {
  if (itemId !== shownItemId) {                                            // 바뀌었으면
    shownItemId = itemId;                                                  // 기억하고
    equipTime = 0;                                                         // 내렸다 올리는 효과를 시작합니다.
    equipItem(itemId);                                                     // 모양을 바꿉니다.
  }
  const held = state.slots[state.selectedSlot];                           // 든 물건
  toolMesh.material = held && held.enchants ? enchantedMaterial : toolMaterial; // 마법이 걸렸으면 보라색으로 반짝임
  updateEnchantGlow(dt);                                                  // 반짝임 물결
  swingTime = Math.min(1, swingTime + dt / 0.28);                          // 휘두르기는 0.28초
  equipTime = Math.min(1, equipTime + dt / 0.22);                          // 바꿔 들기는 0.22초
}

/** 시야를 돌리는 빠르기만큼 손이 늦게 따라오게 하고, 활·먹기 자세를 부드럽게 섞는다. */
function updateHandSmooth(dt) {
  if (smooth.lastYaw === null) smooth.lastYaw = state.yaw;                 // 처음 한 번은 지금 각도로
  const yawSpeed = angleDifference(smooth.lastYaw, state.yaw) / Math.max(dt, 0.001); // 시야를 좌우로 돌리는 빠르기
  const pitchSpeed = (state.pitch - smooth.lastPitch) / Math.max(dt, 0.001); // 위아래로 돌리는 빠르기
  smooth.lastYaw = state.yaw;                                              // 이번 각도 기억
  smooth.lastPitch = state.pitch;                                          // (위아래도)
  smooth.swayX = smoothTo(smooth.swayX, Math.max(-0.08, Math.min(0.08, yawSpeed * 0.012)), 10 * dt); // 돌리는 반대쪽으로 손이 살짝 남았다 따라옴
  smooth.swayY = smoothTo(smooth.swayY, Math.max(-0.06, Math.min(0.06, -pitchSpeed * 0.01)), 10 * dt); // 위아래도
  smooth.draw = smoothTo(smooth.draw, state.bowCharge, 16 * dt);            // 활 당기기 자세 (놓을 때 툭 사라지지 않게)
  smooth.eat = smoothTo(smooth.eat, state.isEating ? Math.min(1, state.eatProgress * 5) : 0, 12 * dt); // 먹기 자세
}

/**
 * 걸음 흔들림·휘두르기·활·먹기·관성을 모두 더해 손의 위치와 각도를 정한다.
 * @param {number} bobX - 좌우 걸음 흔들림
 * @param {number} bobY - 위아래 걸음 흔들림
 */
function placeHand(bobX, bobY) {
  const swing = getSwingAmount();                                          // 0 → 1 → 0으로 갔다 오는 값
  const swingFast = Math.sin(Math.sqrt(swingTime) * Math.PI);              // 처음에 빨리 나갔다 천천히 돌아오는 값 (휘두르는 손맛)
  const equipEase = 1 - (1 - equipTime) ** 3;                              // 바꿔 들 때 빨리 올라오다 끝에서 천천히 멈춤
  const draw = smooth.draw;                                                // 활을 당긴 정도 (0~1) 부드럽게
  const eat = smooth.eat;                                                  // 먹는 중이면 입 쪽으로 가져오는 정도 (0~1) 부드럽게
  const chew = state.isEating ? Math.sin(state.eatProgress * 40) * 0.03 : 0; // 씹을 때 들썩임
  const halfWidth = Math.tan(THREE.MathUtils.degToRad(handCamera.fov / 2)) * -REST_POSITION.z * handCamera.aspect; // 손 깊이에서 화면 가로 절반 길이
  holder.position.copy(REST_POSITION);                                     // 쉬는 자리에서
  holder.position.x = Math.min(REST_POSITION.x, halfWidth * 0.6);          // 좁은 화면에서도 손이 화면 밖으로 나가지 않게
  holder.position.x += bobX - swingFast * 0.2 - (draw + eat * 0.8) * holder.position.x * 0.7 + smooth.swayX; // 흔들림 + 휘두를 때 안쪽으로 활을 당기면 가운데로 먹을 때도 시야 관성
  holder.position.y += bobY - swing * 0.14 + swingFast * 0.04 - (1 - equipEase) * 0.55 + draw * 0.12 + eat * 0.2 + chew + smooth.swayY - state.landingDip * 0.5; // 휘두를 때 아래로, 바꿔 들 때 화면 밖에서 올라옴 활은 눈높이로 먹을 때 입 쪽으로 관성·착지 반동
  holder.position.z += -swingFast * 0.16 + draw * 0.12;                    // 휘두를 때 앞으로 활을 당기면 몸 쪽으로 빠르게 나갔다 천천히
  holder.rotation.set(-swing * 0.9 - smooth.swayY * 2, swingFast * 0.45 + draw * 0.35 + smooth.swayX * 2, swingFast * 0.3); // 휘두를 때 앞으로 숙임 활을 당기면 안쪽으로 돌림 관성만큼 살짝 기울어짐
}

/** 방패로 막는 동안 방패를 왼쪽 앞으로 들어 올린다. */
function updateGuard({ bobX, bobY, itemId }, dt) {
  guard = smoothTo(guard, state.isBlocking ? 1 : 0, 16 * dt);    // 방패를 올리고 내림
  guardMesh.visible = guard > 0.03;                             // 막을 때만 보임
  guardMesh.position.set(-0.3 + bobX, -1 + guard * 0.6 + bobY, -0.85); // 아래에서 왼쪽 앞으로 올라옴
  guardMesh.rotation.set(0.05, 0.35, 0.02);                     // 살짝 비스듬히
  toolMesh.visible = itemId !== null && isItem(itemId) && !(itemId === ITEM_ID.waveBoomerang && isBoomerangOut()) && !(itemId === ITEM_ID.shield && guard > 0.03); // 던졌거나 앞에 들었으면 손에서 숨김
}

/**
 * 손 모양과 움직임을 맞춘다. (매 프레임)
 * @param {number} dt - 흐른 시간(초)
 */
export function updateHand(dt) {
  const itemId = getSelectedItemId();                                      // 지금 고른 칸 (블록·무기·빈 칸)
  updateHeldTool(itemId, dt);                                             // 든 물건 모양
  updateHandSmooth(dt);                                                   // 관성과 자세
  const bobX = Math.sin(state.bobPhase) * 0.035 * state.bobAmount;         // 걸을 때 좌우 흔들림
  const bobY = -Math.abs(Math.cos(state.bobPhase)) * 0.04 * state.bobAmount; // 걸을 때 위아래 흔들림
  placeHand(bobX, bobY);                                                  // 손 자리
  updateGuard({ bobX, bobY, itemId }, dt);                                // 방패
  handLight.intensity = 0.25 + skyLight.intensity;                         // 밤에는 손도 어둡게
  if (handCamera.aspect !== window.innerWidth / window.innerHeight) {      // 창 비율이 바뀌었으면
    handCamera.aspect = window.innerWidth / window.innerHeight;           // 맞추고
    handCamera.updateProjectionMatrix();                                   // 다시 계산합니다.
  }
}

/**
 * 세계를 그린 다음 손을 덧그린다. (깊이만 지우고 그려서 손이 항상 앞에 보임)
 */
export function renderHand() {
  if (!state.isPlaying || state.viewMode !== 0) return;                    // 멈춤 화면에서는 손을 그리지 않습니다. 3인칭이면 손 대신 캐릭터가 보입니다.
  renderer.clearDepth();                                                   // 세계의 깊이 정보를 지우고
  renderer.render(handScene, handCamera);                                  // 손을 그립니다.
}
