/**
 * drops.js  [NEW] 새 파일
 * 역할: 블록을 부수거나 몬스터·동물을 쓰러뜨리면 땅에 떨어지는 물건을 만든다.
 *       떨어진 물건은 빙글빙글 돌며 떠 있고, 가까이 가면 끌려와서 인벤토리에 들어간다.
 * 사용처: interaction.js(블록 부수기), mobs.js(쓰러뜨림), crafting.js(가방이 꽉 찼을 때)
 * PERF: 모양(geometry)은 번호마다 한 번만 만들어 같이 쓴다. 물건이 사라질 때는 무대에서만 뺀다. (모양·재질은 계속 다시 씀)
 */

import * as THREE from 'three'; // [NEW] Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // [NEW] 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // [NEW] 게임 상태(state.js)에서 가져옵니다.
import { scene } from './scene.js'; // [NEW] 3D 무대(scene.js)에서 가져옵니다.
import { isSolid, getBlockHeight } from './blocks.js'; // [NEW] 블록 종류(blocks.js)에서 가져옵니다.
import { getBlock } from './world.js'; // [NEW] 세계 데이터(world.js)에서 가져옵니다.
import { blockMaterial, buildBlockGeometry } from './mesher.js'; // [NEW] 블록 모양(mesher.js)에서 가져옵니다.
import { isItem, buildItemGeometry, toolMaterial } from './items.js'; // [NEW] 물건(items.js)에서 가져옵니다.
import { addItem } from './inventory.js'; // [NEW] 인벤토리(inventory.js)에서 가져옵니다.
import { playEffect } from './audio.js'; // [NEW] 소리(audio.js)에서 가져옵니다.

export const drops = [];                  // [NEW] 지금 땅에 떨어져 있는 물건 목록
const blockGeometryCache = new Map();     // [NEW] 블록 번호 → 작은 블록 모양 (한 번만 만듦)

/**
 * [NEW] 물건을 땅에 떨어뜨린다.
 * @param {number} id - 블록·물건 번호
 * @param {number} count - 개수
 * @param {number} x - 떨어뜨릴 곳 x (블록 가운데면 +0.5)
 * @param {number} y - 높이
 * @param {number} z - 앞뒤
 * @param {number} [durability] - 도구의 남은 내구도
 */
export function spawnDrop(id, count, x, y, z, durability) {
  if (count <= 0) return;                                            // [NEW] 개수가 없으면 끝
  if (drops.length >= CONFIG.DROP_LIMIT) removeDrop(0);             // [NEW] 너무 많으면 가장 오래된 것부터 지웁니다.
  let mesh;                                                          // [NEW] 보이는 모양
  if (isItem(id)) {                                                  // [NEW] 물건이면 픽셀 입체
    mesh = new THREE.Mesh(buildItemGeometry(id), toolMaterial);      // [NEW] 무기·재료는 납작한 픽셀 모양
    mesh.scale.setScalar(0.42);                                      // [NEW] 작게
  } else {                                                           // [NEW] 블록이면 작은 블록
    if (!blockGeometryCache.has(id)) blockGeometryCache.set(id, buildBlockGeometry(id)); // [NEW] 처음 보는 블록이면 모양을 만들고
    mesh = new THREE.Mesh(blockGeometryCache.get(id), blockMaterial); // [NEW] 그 모양을 씁니다.
    mesh.scale.setScalar(0.26);                                      // [NEW] 4분의 1 크기
  }
  mesh.position.set(x, y, z);                                        // [NEW] 떨어뜨린 곳
  scene.add(mesh);                                                   // [NEW] 무대에 넣습니다.
  const angle = Math.random() * Math.PI * 2;                         // [NEW] 아무 방향으로
  drops.push({                                                       // [NEW] 목록에 넣습니다.
    id, count, durability, mesh,                                     // [NEW] 무엇을 몇 개
    velocity: new THREE.Vector3(Math.cos(angle) * 1.5, 4, Math.sin(angle) * 1.5), // [NEW] 살짝 튀어 오르며 흩어집니다.
    age: 0, spin: Math.random() * Math.PI * 2,                       // [NEW] 생긴 지 지난 시간, 도는 각도
  });
}

/** [NEW] 목록의 index번 물건을 지운다. */
function removeDrop(index) {
  scene.remove(drops[index].mesh);                                   // [NEW] 무대에서 빼고
  drops.splice(index, 1);                                            // [NEW] 목록에서 지웁니다.
}

/** [NEW] 그 점 아래 블록 윗면 높이 (점이 블록 안에 있으면 그 블록 윗면) */
function getFloorBelow(position) {
  const x = Math.floor(position.x);                                  // [NEW] 칸 x
  const z = Math.floor(position.z);                                  // [NEW] 칸 z
  const y = Math.floor(position.y);                                  // [NEW] 칸 y
  const blockId = getBlock(x, y, z);                                 // [NEW] 지금 칸
  if (isSolid(blockId)) return y + getBlockHeight(blockId);          // [NEW] 블록 안이면 그 윗면
  return -Infinity;                                                  // [NEW] 아니면 아직 바닥이 아님
}

/**
 * [NEW] 떨어진 물건을 움직이고, 가까우면 줍는다. (매 프레임)
 * @param {number} dt - 흐른 시간(초)
 */
export function updateDrops(dt) {
  if (!state.isPlaying) return;                                      // [NEW] 멈춘 동안에는 그대로
  const chest = state.position.clone().setY(state.position.y + 0.9); // [NEW] 플레이어 가슴 높이 (끌려오는 곳)
  for (let i = drops.length - 1; i >= 0; i--) {                      // [NEW] 뒤에서부터 (지우면서 돌아도 안전)
    const drop = drops[i];                                           // [NEW] 물건 하나
    drop.age += dt;                                                  // [NEW] 나이를 먹고
    if (drop.age > CONFIG.DROP_LIFETIME) { removeDrop(i); continue; } // [NEW] 오래되면 사라집니다.
    const position = drop.mesh.position;                             // [NEW] 지금 위치
    const distance = position.distanceTo(chest);                     // [NEW] 플레이어까지 거리
    if (drop.age > 0.5 && distance < CONFIG.DROP_MAGNET_DISTANCE && !state.isGameOver) { // [NEW] 조금 지난 뒤 가까우면
      position.lerp(chest, Math.min(1, dt * 8));                     // [NEW] 플레이어 쪽으로 끌려옵니다.
      if (distance < CONFIG.DROP_PICKUP_DISTANCE * 0.5) {            // [NEW] 아주 가까우면 줍습니다.
        const left = addItem(drop.id, drop.count, drop.durability);  // [NEW] 인벤토리에 넣고
        if (left < drop.count) playEffect('pickup');                 // [NEW] 하나라도 들어갔으면 '뽁'
        if (left === 0) { removeDrop(i); continue; }                 // [NEW] 다 들어가면 사라집니다.
        drop.count = left;                                           // [NEW] 가방이 꽉 차면 남은 만큼 그대로 둡니다.
        drop.age = 0;                                                // [NEW] (바로 다시 끌려오지 않게 잠깐 쉼)
      }
    } else {                                                         // [NEW] 멀면 혼자 떨어집니다.
      drop.velocity.y -= CONFIG.GRAVITY * dt;                        // [NEW] 중력
      position.addScaledVector(drop.velocity, dt);                   // [NEW] 움직이고
      const floor = getFloorBelow(position);                         // [NEW] 바닥에 닿았는지
      if (position.y < floor + 0.15) {                               // [NEW] 닿았으면
        position.y = floor + 0.15;                                   // [NEW] 바닥 위에 멈추고
        drop.velocity.set(0, 0, 0);                                  // [NEW] 더 움직이지 않습니다.
      }
      drop.velocity.x *= Math.max(0, 1 - dt * 3);                    // [NEW] 옆으로 튀는 힘은 금방 줄어듭니다.
      drop.velocity.z *= Math.max(0, 1 - dt * 3);                    // [NEW] 바닥에서 미끄러지다 멈춥니다. (z 방향)
    }
    drop.spin += dt * 1.6;                                           // [NEW] 천천히 돌고
    drop.mesh.rotation.y = drop.spin;                                // [NEW] 빙글빙글 돕니다.
    drop.mesh.position.y += Math.sin(drop.age * 3) * 0.002;          // [NEW] 살짝 위아래로 떠 있는 느낌
    if (position.y < CONFIG.FALL_LIMIT_Y) removeDrop(i);             // [NEW] 세계 밖으로 떨어지면 지웁니다.
  }
}
