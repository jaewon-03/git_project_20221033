/**
 * drops.js  새 파일
 * 역할: 블록을 부수거나 몬스터·동물을 쓰러뜨리면 땅에 떨어지는 물건을 만든다.
 *       떨어진 물건은 빙글빙글 돌며 떠 있고, 가까이 가면 끌려와서 인벤토리에 들어간다.
 * 사용처: breaking.js(블록 부수기), mob-damage.js(쓰러뜨림), crafting.js(가방이 꽉 찼을 때)
 * PERF: 모양(geometry)은 번호마다 한 번만 만들어 같이 쓴다. 물건이 사라질 때는 무대에서만 뺀다. (모양·재질은 계속 다시 씀)
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { scene } from './scene.js'; // 3D 무대(scene.js)에서 가져옵니다.
import { isSolid, isLava, getBlockHeight } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다.
import { getBlock } from './world.js'; // 세계 데이터(world.js)에서 가져옵니다.
import { itemBlockMaterial, buildBlockGeometry } from './mesher.js'; // 블록 모양(mesher.js)에서 가져옵니다.
import { ITEM_TYPES, isItem } from './items.js'; // 물건(items.js)에서 가져옵니다.
import { buildItemGeometry, toolMaterial, enchantedMaterial } from './item-models.js'; // 물건 입체 모양(item-models.js)에서 가져옵니다.
import { addItem } from './inventory.js'; // 인벤토리(inventory.js)에서 가져옵니다.
import { playEffect } from './audio.js'; // 소리(audio.js)에서 가져옵니다.

export const drops = [];                  // 지금 땅에 떨어져 있는 물건 목록
const blockGeometryCache = new Map();     // 블록 번호 → 작은 블록 모양 (한 번만 만듦)
const beforePosition = new THREE.Vector3(); // 움직이기 전 위치를 담는 벡터 (매 프레임 새로 만들지 않게)

/**
 * 물건을 땅에 떨어뜨린다.
 * @param {object} item - id: 블록·물건 번호, count: 개수, durability: 도구의 남은 내구도, enchants: 걸린 마법
 * @param {number} x - 떨어뜨릴 곳 x (블록 가운데면 +0.5)
 * @param {number} y - 높이
 * @param {number} z - 앞뒤
 * @param {object} [options] - { velocity: 던지는 속도(THREE.Vector3), pickupDelay: 다시 주울 수 있을 때까지 시간(초) }
 */
export function spawnDrop({ id, count, durability, enchants }, x, y, z, options = {}) {
  if (count <= 0) return;                                            // 개수가 없으면 끝
  if (drops.length >= CONFIG.DROP_LIMIT) removeDrop(0);             // 너무 많으면 가장 오래된 것부터 지웁니다.
  let mesh;                                                          // 보이는 모양
  if (isItem(id)) {                                                  // 물건이면 픽셀 입체
    mesh = new THREE.Mesh(buildItemGeometry(id), enchants ? enchantedMaterial : toolMaterial);      // 무기·재료는 납작한 픽셀 모양
    mesh.scale.setScalar(0.42);                                      // 작게
  } else {                                                           // 블록이면 작은 블록
    if (!blockGeometryCache.has(id)) blockGeometryCache.set(id, buildBlockGeometry(id)); // 처음 보는 블록이면 모양을 만들고
    mesh = new THREE.Mesh(blockGeometryCache.get(id), itemBlockMaterial); // 그 모양을 씁니다.
    mesh.scale.setScalar(0.26);                                      // 4분의 1 크기
  }
  mesh.position.set(x, y, z);                                        // 떨어뜨린 곳
  scene.add(mesh);                                                   // 무대에 넣습니다.
  const angle = Math.random() * Math.PI * 2;                         // 아무 방향으로
  drops.push({                                                       // 목록에 넣습니다.
    id, count, durability, enchants, mesh,                                     // 무엇을 몇 개
    velocity: options.velocity ? options.velocity.clone() : new THREE.Vector3(Math.cos(angle) * 1.5, 4, Math.sin(angle) * 1.5), // 살짝 튀어 오르며 흩어집니다. 던지면 그 속도로
    age: 0, spin: Math.random() * Math.PI * 2,                       // 생긴 지 지난 시간, 도는 각도
    pickupDelay: options.pickupDelay ?? CONFIG.DROP_DELAY, dimension: state.dimension,                         // 이 시간이 지나야 주울 수 있음 (Q로 버린 것은 길게)
  });
}

/** 목록의 index번 물건을 지운다. */
function removeDrop(index) {
  scene.remove(drops[index].mesh);                                   // 무대에서 빼고
  drops.splice(index, 1);                                            // 목록에서 지웁니다.
}

/** 그 점 아래 블록 윗면 높이 (점이 블록 안에 있으면 그 블록 윗면) */
function getFloorBelow(position) {
  const x = Math.floor(position.x);                                  // 칸 x
  const z = Math.floor(position.z);                                  // 칸 z
  const y = Math.floor(position.y);                                  // 칸 y
  const blockId = getBlock(x, y, z);                                 // 지금 칸
  if (isSolid(blockId)) return y + getBlockHeight(blockId);          // 블록 안이면 그 윗면
  return -Infinity;                                                  // 아니면 아직 바닥이 아님
}

/**
 * 플레이어 쪽으로 끌려오고, 아주 가까우면 주워진다.
 * @returns {boolean} 다 주워져서 없애야 하면 true
 */
function pullDrop(drop, chest, dt) {
  const position = drop.mesh.position;                                // 지금 위치
  const distance = position.distanceTo(chest);                        // 플레이어까지 거리
  position.lerp(chest, Math.min(1, dt * 8));                     // 플레이어 쪽으로 끌려옵니다.
  if (distance < CONFIG.DROP_PICKUP_DISTANCE * 0.5) {            // 아주 가까우면 줍습니다.
    const left = addItem(drop.id, drop.count, drop);  // 인벤토리에 넣고
    if (left < drop.count) playEffect('pickup');                 // 하나라도 들어갔으면 '뽁'
    if (left === 0) return true;                 // 다 들어가면 사라집니다.
    drop.count = left;                                           // 가방이 꽉 차면 남은 만큼 그대로 둡니다.
    drop.age = 0;                                                // (바로 다시 끌려오지 않게 잠깐 쉼)
  }
  return false;                                                       // 아직 남아 있음
}

/**
 * 물건을 중력에 맞춰 떨어뜨린다. 벽은 뚫지 못한다.
 * @returns {boolean} 용암에 타서 없애야 하면 true
 */
function moveDrop(drop, dt) {
  const position = drop.mesh.position;                                // 지금 위치
  drop.velocity.y -= CONFIG.GRAVITY * dt;                        // 중력
  const before = beforePosition.copy(position);                  // 움직이기 전 위치 (벽에 부딪히면 되돌림, PERF: 같은 벡터를 다시 씀)
  position.addScaledVector(drop.velocity, dt);                   // 움직이고
  const sideId = getBlock(Math.floor(position.x), Math.floor(before.y), Math.floor(position.z)); // 옆으로 들어간 칸 (움직이기 전 높이)
  if (isSolid(sideId) && before.y - Math.floor(before.y) < getBlockHeight(sideId) - 0.01) { // 그 칸이 벽이면 (블록 윗면 위는 괜찮음)
    position.x = before.x;                                           // 옆으로는 되돌리고
    position.z = before.z;                                           // 앞뒤도 되돌림
    drop.velocity.x = 0;                                             // 멈춰서 던진 물건이 벽을 뚫지 않게
    drop.velocity.z = 0;                                             // 앞뒤로도 멈춤
  }
  const isFireproof = isItem(drop.id) && ITEM_TYPES[drop.id].fireproof; // 타지 않는 물건인지 (흑강)
  if (isLava(getBlock(Math.floor(position.x), Math.floor(position.y), Math.floor(position.z))) && !isFireproof) { // 용암에 빠진 물건은 타 버림
    playEffect('fizz', 0.6);                                         // 치익 타는 소리
    return true;                                                     // 그렇다고 알려 줌
  }
  const floor = getFloorBelow(position);                     // 바닥 높이
  if (position.y < floor + 0.15) {                               // 닿았으면
    position.y = floor + 0.15;                                   // 바닥 위에 멈추고
    drop.velocity.set(0, 0, 0);                                  // 더 움직이지 않습니다.
  }
  drop.velocity.x *= Math.max(0, 1 - dt * 3);                    // 옆으로 튀는 힘은 금방 줄어듭니다.
  drop.velocity.z *= Math.max(0, 1 - dt * 3);                    // 바닥에서 미끄러지다 멈춥니다. (z 방향)
  return false;                                                       // 아직 남아 있음
}

/**
 * 떨어진 물건을 움직이고, 가까우면 줍는다. (매 프레임)
 * @param {number} dt - 흐른 시간(초)
 */
export function updateDrops(dt) {
  if (!state.isPlaying) return;                                      // 멈춘 동안에는 그대로
  const chest = state.position.clone().setY(state.position.y + 0.9); // 플레이어 가슴 높이 (끌려오는 곳)
  for (let i = drops.length - 1; i >= 0; i--) {                      // 뒤에서부터 (지우면서 돌아도 안전)
    const drop = drops[i];                                           // 물건 하나
    drop.age += dt;                                               // 나이
    drop.mesh.visible = drop.dimension === state.dimension;      // 다른 세계에 있는 물건은 안 보이고
    if (!drop.mesh.visible) {                                        // 움직이지 않음 (돌아오면 그대로 있음)
      if (drop.age > CONFIG.DROP_LIFETIME) removeDrop(i);            // 안 보여도 오래되면 사라짐
      continue;                                                      // 다음으로 넘어감
    }
    if (drop.age > CONFIG.DROP_LIFETIME) {                           // 오래되면 사라집니다.
      removeDrop(i);                                                 // 목록에서 뺌
      continue;                                                      // 다음으로 넘어감
    }
    const position = drop.mesh.position;                             // 지금 위치
    const canPull = drop.age > drop.pickupDelay && position.distanceTo(chest) < CONFIG.DROP_MAGNET_DISTANCE && !state.isGameOver; // 조금 지난 뒤 가까우면 끌려옴
    const isGone = canPull ? pullDrop(drop, chest, dt) : moveDrop(drop, dt); // 끌려오거나, 멀면 혼자 떨어집니다.
    if (isGone) {                                                    // 주웠거나 타 버렸으면 없앰
      removeDrop(i);                                                 // 목록에서 뺌
      continue;                                                      // 다음으로 넘어감
    }
    drop.spin += dt * 1.6;                                           // 천천히 돌고
    drop.mesh.rotation.y = drop.spin;                                // 빙글빙글 돕니다.
    drop.mesh.position.y += Math.sin(drop.age * 3) * 0.002;          // 살짝 위아래로 떠 있는 느낌
    if (position.y < CONFIG.FALL_LIMIT_Y) removeDrop(i);             // 세계 밖으로 떨어지면 지웁니다.
  }
}
