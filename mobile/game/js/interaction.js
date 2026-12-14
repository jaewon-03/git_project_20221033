/**
 * interaction.js
 * 역할: 화면 가운데로 조준한 블록·좀비를 찾고, 꾹 눌러 캐기(금 가는 효과)·블록 놓기·좀비 때리기를 한다.
 * 사용처: 다른 js 파일이 import 해서 쓴다. (시작은 main.js)
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { scene } from './scene.js'; // 3D 무대(scene.js)에서 가져옵니다.
import { BLOCK_TYPES, BLOCK_ID, getDropId, isReplaceable } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다.
import { chunks, getBlock, setBlock, fillWaterAround, toBlockKey } from './world.js'; // 세계 데이터(world.js)에서 가져옵니다.
import { spawnBreakParticles } from './particles.js'; // 부서지는 조각(particles.js)에서 가져옵니다.
import { getSelectedBlockId, getSelectedItemId, useSelectedItem, addItem } from './inventory.js'; // 인벤토리(inventory.js)에서 가져옵니다.
import { ITEM_TYPES, isTool } from './items.js'; // [NEW] 무기·도구(items.js)에서 가져옵니다.
import { shootArrow } from './arrows.js'; // [NEW] 화살(arrows.js)에서 가져옵니다.
import { getEyePosition, getLookDirection } from './view.js'; // [NEW] 시점(view.js)에서 가져옵니다.
import { zombies, hitZombie } from './zombies.js'; // 좀비(zombies.js)에서 가져옵니다.
import { swingHand } from './hand.js'; // 손(hand.js)에서 가져옵니다.
import { playBlockSound, playEffect } from './audio.js'; // 소리(audio.js)에서 가져옵니다.
import { showMessage } from './ui.js'; // 화면 요소(ui.js)에서 가져옵니다.

// Raycaster: 눈에서 바라보는 방향으로 보이지 않는 광선을 쏴서 처음 맞는 면을 찾습니다. [NEW] 3인칭에서도 캐릭터 눈 기준 (카메라 기준이면 카메라와 캐릭터 사이 블록을 고르게 됨)
export const raycaster = new THREE.Raycaster();                     // 광선을 쏘는 도구입니다.
const rayOrigin = new THREE.Vector3();                              // [NEW] 광선 출발점 (눈, 계속 다시 씀)
const rayDirection = new THREE.Vector3();                           // [NEW] 광선 방향 (계속 다시 씀)
export const targetOutline = new THREE.LineSegments(                // 조준한 블록에 그리는 검은 테두리입니다.
  new THREE.EdgesGeometry(new THREE.BoxGeometry(1.004, 1.004, 1.004)), // 블록보다 아주 조금 크게 해서 면에 묻히지 않게 합니다.
  new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.6 }) // 반투명 검은 선입니다.
);
targetOutline.visible = false;                               // 처음엔 숨깁니다.
scene.add(targetOutline);                                    // 무대에 넣습니다.

// ----- 금 가는 효과: 캐는 정도에 따라 6단계 금 그림을 블록 위에 덮습니다 -----
const CRACK_STAGES = 6;                                      // 단계 수
const crackTextures = [];                                    // 단계별 그림
for (let stage = 0; stage < CRACK_STAGES; stage++) {         // 단계마다
  const canvas = document.createElement('canvas');           // 16×16 그림판
  canvas.width = 16;                                         //
  canvas.height = 16;                                        //
  const ctx = canvas.getContext('2d');                       //
  ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';                     // 검은 금
  let seed = 7;                                              // 단계가 올라가도 같은 금이 이어서 자라게 같은 씨앗
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; // 간단한 무작위
  const lines = 2 + stage * 2;                               // 단계가 높을수록 금 줄이 많고
  for (let line = 0; line < lines; line++) {                 // 줄마다
    let x = 8; let y = 8;                                    // 가운데에서 시작해
    const length = 3 + stage;                                // 길게 뻗습니다.
    for (let step = 0; step < length; step++) {              // 한 칸씩
      x += Math.round(random() * 2 - 1); y += Math.round(random() * 2 - 1); // 아무 쪽으로
      ctx.fillRect(Math.max(0, Math.min(15, x)), Math.max(0, Math.min(15, y)), 1, 1); // 점을 찍습니다.
    }
  }
  const texture = new THREE.CanvasTexture(canvas);           // 텍스처로
  texture.magFilter = THREE.NearestFilter;                   // 픽셀 또렷하게
  texture.minFilter = THREE.NearestFilter;                   //
  crackTextures.push(texture);                               // 목록에 넣습니다.
}
const crackMesh = new THREE.Mesh(                            // 금 그림을 덮을 상자
  new THREE.BoxGeometry(1.002, 1.002, 1.002),                // 블록보다 아주 조금 크게
  new THREE.MeshBasicMaterial({ map: crackTextures[0], transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }) // 블록 면 위에 겹쳐 그리기
);
crackMesh.visible = false;                                   // 캐는 중에만 보입니다.
scene.add(crackMesh);                                        // 무대에 넣습니다.

/**
 * 화면 가운데로 광선을 쏴서 조준한 블록과 맞은 면 방향을 찾는다.
 * @returns {{x:number, y:number, z:number, normal:THREE.Vector3, distance:number}|null} 조준한 블록 (없으면 null)
 */
export function findTargetBlock() {
  raycaster.set(getEyePosition(rayOrigin), getLookDirection(rayDirection)); // 눈에서 바라보는 방향으로 광선을 맞춥니다. [NEW]
  raycaster.far = CONFIG.REACH_DISTANCE;                        // 이 거리보다 먼 블록은 맞지 않습니다.
  const meshes = [];                                            // 광선이 맞을 수 있는 물체 목록입니다.
  chunks.forEach((chunk) => { if (chunk.mesh) meshes.push(chunk.mesh); }); // 청크 땅 그림만 모읍니다. 물 그림은 빼서 물 너머 블록을 캘 수 있게
  const hit = raycaster.intersectObjects(meshes, false)[0];     // 가장 가까이 맞은 것 하나입니다.
  if (!hit) return null;                                        // 아무것도 안 맞으면 없음입니다.
  const normal = hit.face.normal.clone();                       // 맞은 면이 바라보는 방향입니다. (예: 윗면이면 0,1,0)
  // NOTE: 맞은 점은 면 위에 있으므로, 면 방향 반대로 반 칸 들어가면 맞은 블록 안쪽이 됩니다.
  const inside = hit.point.clone().addScaledVector(normal, -0.5); // 맞은 블록 안쪽 점입니다.
  return { x: Math.floor(inside.x), y: Math.floor(inside.y), z: Math.floor(inside.z), normal, distance: hit.distance }; // 블록 좌표(정수)로 바꿉니다.
}

/**
 * 조준한 좀비를 찾는다. (때릴 수 있는 거리 안, 살아 있는 좀비만)
 * @returns {{zombie:object, distance:number}|null}
 */
export function findTargetZombie() {
  raycaster.set(getEyePosition(rayOrigin), getLookDirection(rayDirection)); // 같은 광선을 [NEW] 눈 기준으로
  raycaster.far = CONFIG.ATTACK_REACH;                          // 때릴 수 있는 거리까지만
  const alive = zombies.filter((zombie) => zombie.group.visible); // 쓰러지지 않은 좀비만
  const hit = raycaster.intersectObjects(alive.map((zombie) => zombie.group), true)[0]; // 몸 부분까지 모두 확인합니다.
  if (!hit) return null;                                        // 안 맞으면 없음
  const zombie = alive.find((candidate) => candidate.group === hit.object.parent || candidate.group === hit.object.parent?.parent); // 맞은 몸 부분의 주인(팔·다리는 한 단계 더 안쪽)
  return zombie ? { zombie, distance: hit.distance } : null;    //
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
 * 조준한 블록을 다 캐서 부순다. 얻은 블록은 인벤토리에 들어가고, 물가였다면 물이 흘러든다.
 */
export function breakTargetBlock() {
  const target = state.target;                                  // 지금 조준한 블록입니다.
  if (!target) return;                                          // 조준한 블록이 없으면 아무것도 안 합니다.
  const brokenId = getBlock(target.x, target.y, target.z);      // 부수기 전에 무슨 블록이었는지 기억합니다. (조각 색)
  if (!setBlock(target.x, target.y, target.z, BLOCK_ID.air)) return; // 공기로 바꿔 지웁니다. 못 바꿨으면 조각도 안 튑니다.
  spawnBreakParticles(target.x, target.y, target.z, brokenId);  // 부순 자리에서 조각을 튀게 합니다.
  playBlockSound(BLOCK_TYPES[brokenId].sound, 'break');         // 부서지는 소리
  const dropId = getDropId(brokenId);                           // 얻는 블록 (잔디 → 흙, 나뭇잎·유리 → 없음)
  if (dropId !== null) {                                        // 얻는 것이 있으면
    if (addItem(dropId)) playEffect('pickup');                  // 인벤토리에 넣고 '뽁'
    else showMessage('인벤토리가 가득 찼어요');                   // 꽉 찼으면 알려 줍니다.
  }
  fillWaterAround(target.x, target.y, target.z);                // 옆에 물이 있으면 흘러듭니다.
  state.breaking.key = '';                                      // 캐기를 끝냅니다.
  state.breaking.progress = 0;                                  //
}

/**
 * 조준한 면의 바깥쪽 칸에 고른 블록을 놓는다. (우클릭)
 * @returns {boolean} 놓았으면 true
 */
export function placeBlockAtTarget() {
  const target = state.target;                                  // 지금 조준한 블록입니다.
  const blockId = getSelectedBlockId();                         // 고른 칸의 블록 (빈 칸이면 null)
  if (!target || blockId === null) return false;                // 조준한 블록이 없거나 빈 칸이면 아무것도 안 합니다.
  const x = target.x + target.normal.x;                         // 맞은 면 방향으로 한 칸 바깥입니다.
  const y = target.y + target.normal.y;                         // (윗면이면 한 칸 위)
  const z = target.z + target.normal.z;                         // (옆면이면 그 옆 칸)
  if (!isReplaceable(getBlock(x, y, z))) return false;          // 이미 블록이 있으면 놓지 않습니다. 물 자리에는 놓을 수 있습니다.
  if (isInsidePlayer(x, y, z)) return false;                    // 내 몸과 겹치면 놓지 않습니다.
  if (!setBlock(x, y, z, blockId)) return false;                // 고른 종류의 블록을 놓습니다.
  useSelectedItem();                                            // 인벤토리에서 하나 줄입니다.
  playBlockSound(BLOCK_TYPES[blockId].sound, 'place');          // 놓는 소리
  swingHand();                                                  // 손을 휘두릅니다.
  return true;                                                  // 놓았습니다.
}

/**
 * 왼쪽 버튼을 누른 순간: 좀비를 조준했으면 때리고, 무한 모드면 블록을 바로 부순다. (아니면 꾹 눌러 캐기)
 */
export function handlePrimaryPress() {
  swingHand();                                                  // 손을 휘두릅니다.
  if (state.targetZombie) {                                     // 좀비를 조준했으면
    if (state.attackCooldown <= 0) {                            // 다시 때릴 수 있을 때만
      const itemId = getSelectedItemId();                       // [NEW] 든 물건
      const damage = itemId !== null && isTool(itemId) ? ITEM_TYPES[itemId].damage : CONFIG.PLAYER_ATTACK_DAMAGE; // [NEW] 무기면 무기 공격력, 아니면 맨손
      hitZombie(state.targetZombie, damage);                    // 때리고 [NEW] 무기 공격력으로
      state.attackCooldown = CONFIG.ATTACK_COOLDOWN;            // 잠깐 쉽니다.
    }
    return;                                                     // 블록은 캐지 않습니다.
  }
  if (!state.target) { playEffect('swing'); return; }           // 허공이면 '슉' 소리만
  if (CONFIG.CREATIVE_MODE) breakTargetBlock();                 // 무한 모드면 바로 부숩니다.
}

/**
 * 오른쪽 버튼을 누른 순간: 블록을 하나 놓고, 꾹 누르면 일정 간격으로 계속 놓는다.
 */
export function handleSecondaryPress() {
  const itemId = getSelectedItemId();                           // [NEW] 든 물건
  if (itemId !== null && isTool(itemId)) {                      // [NEW] 무기·도구를 들었으면 블록을 놓지 않고
    if (ITEM_TYPES[itemId].kind === 'bow') { state.isDrawingBow = true; state.bowCharge = 0; playEffect('bowDraw'); } // [NEW] 활이면 당기기 시작
    return;                                                     // [NEW]
  }
  placeBlockAtTarget();                                         // 바로 하나 놓고
  state.placeCooldown = CONFIG.PLACE_REPEAT_SECONDS;            // 다음은 조금 뒤에
}

/**
 * 꾹 누르고 있는 동안 캐기 진행·금 그림·계속 놓기를 처리한다. (매 프레임)
 * @param {number} dt - 흐른 시간(초)
 */
export function updateActions(dt) {
  state.attackCooldown = Math.max(0, state.attackCooldown - dt); // 때리기 쉬는 시간이 줄고
  const target = state.target;                                  // 조준한 블록
  const canDig = state.isPlaying && state.isBreakHeld && target && !state.targetZombie && !CONFIG.CREATIVE_MODE; // 캐는 중인지
  if (!canDig) {                                                // 캐지 않으면
    state.breaking.key = '';                                    // 진행을 버립니다. (손을 떼면 처음부터)
    state.breaking.progress = 0;                                //
  } else {                                                      // 캐는 중이면
    const key = toBlockKey(target.x, target.y, target.z);       // 캐는 블록
    if (key !== state.breaking.key) {                           // 다른 블록으로 바꿨으면
      state.breaking.key = key;                                 // 처음부터
      state.breaking.progress = 0;                              //
      state.breaking.soundTimer = 0;                            //
    }
    const type = BLOCK_TYPES[getBlock(target.x, target.y, target.z)]; // 블록 종류
    const heldId = getSelectedItemId();                         // [NEW] 든 물건
    const held = heldId !== null && isTool(heldId) ? ITEM_TYPES[heldId] : null; // [NEW] 무기·도구 정보
    const toolBonus = held && type.tool === held.kind ? held.mineSpeed : 1; // [NEW] 맞는 도구(돌에는 곡괭이)면 빨리 캡니다.
    const speed = (state.isInWater ? 0.5 : 1) * toolBonus;      // 물속에서는 캐는 속도가 절반입니다. [NEW] 도구 배수
    state.breaking.progress += (dt * speed) / (type.hardness || 0.5); // 단단할수록 천천히 찹니다.
    state.breaking.soundTimer -= dt;                            // 톡톡 소리 간격
    if (state.breaking.soundTimer <= 0) {                       // 때가 되면
      playBlockSound(type.sound, 'dig');                        // 톡 소리를 내고
      swingHand();                                              // 손을 휘두릅니다.
      state.breaking.soundTimer = 0.25;                         // 0.25초마다
    }
    if (state.breaking.progress >= 1) breakTargetBlock();       // 다 차면 부서집니다.
  }
  const showCrack = state.breaking.progress > 0 && target;      // 캐는 중이면 금 그림을 보입니다.
  crackMesh.visible = Boolean(showCrack);                       //
  if (showCrack) {                                              //
    const stage = Math.min(CRACK_STAGES - 1, Math.floor(state.breaking.progress * CRACK_STAGES)); // 진행에 맞는 단계
    crackMesh.material.map = crackTextures[stage];              // 그 단계 그림으로
    crackMesh.position.set(target.x + 0.5, target.y + 0.5, target.z + 0.5); // 블록 가운데에
  }
  updateBow(dt);                                                // [NEW] 활 당기기·쏘기
  state.placeCooldown -= dt;                                    // 계속 놓기 간격
  if (state.isPlaying && state.isPlaceHeld && state.placeCooldown <= 0) { // 오른쪽을 꾹 누르고 있고 때가 되면
    placeBlockAtTarget();                                       // 하나 더 놓고
    state.placeCooldown = CONFIG.PLACE_REPEAT_SECONDS;          // 다시 기다립니다.
  }
}

/**
 * [NEW] 활: 우클릭을 누르고 있는 동안 당기고(최대 1초), 떼면 당긴 만큼 세게 화살을 쏜다.
 * @param {number} dt - 흐른 시간(초)
 */
function updateBow(dt) {
  if (!state.isDrawingBow) return;                              // [NEW] 당기는 중이 아니면 끝
  const itemId = getSelectedItemId();                           // [NEW] 든 물건
  const stillBow = state.isPlaying && itemId !== null && isTool(itemId) && ITEM_TYPES[itemId].kind === 'bow'; // [NEW] 아직 활을 들고 있는지
  if (stillBow && state.isPlaceHeld) {                          // [NEW] 계속 누르고 있으면
    state.bowCharge = Math.min(1, state.bowCharge + dt / CONFIG.BOW_FULL_CHARGE_SECONDS); // [NEW] 더 당깁니다.
    return;                                                     // [NEW]
  }
  if (stillBow && state.bowCharge >= CONFIG.BOW_MIN_CHARGE) {   // [NEW] 손을 뗐고 충분히 당겼으면
    shootArrow(getEyePosition(), getLookDirection(), state.bowCharge); // [NEW] 바라보는 방향으로 쏩니다.
    swingHand();                                                // [NEW] 손이 튕기는 느낌
  }
  state.isDrawingBow = false;                                   // [NEW] 당기기 끝
  state.bowCharge = 0;                                          // [NEW]
}

/**
 * 조준한 블록·좀비를 찾아 테두리를 옮긴다. (매 프레임)
 */
export function updateTarget() {
  state.target = state.isPlaying ? findTargetBlock() : null;    // 게임 중일 때만 조준합니다.
  const zombieHit = state.isPlaying ? findTargetZombie() : null; // 좀비도 찾고
  state.targetZombie = zombieHit && (!state.target || zombieHit.distance < state.target.distance) ? zombieHit.zombie : null; // 블록보다 가까울 때만 좀비를 조준합니다.
  targetOutline.visible = state.target !== null && !state.targetZombie; // 조준한 블록이 있을 때만 테두리를 보입니다.
  if (state.target) targetOutline.position.set(state.target.x + 0.5, state.target.y + 0.5, state.target.z + 0.5); // 블록 가운데로 옮깁니다.
}
