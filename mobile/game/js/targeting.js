/**
 * targeting.js
 * 역할: 눈에서 광선을 쏴 조준한 블록·몹·액체를 찾고, 테두리와 금 가는 그림을 보여 준다.
 * 사용처: main.js가 매 프레임 updateTarget(), interaction.js가 캐는 동안 showCrack()을 부른다.
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { scene } from './scene.js'; // 3D 무대(scene.js)에서 가져옵니다.
import { BLOCK_TYPES, getBlockBox, getBlockShape, isLiquid, isSolid } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다.
import { chunks, getBlock } from './world.js'; // 세계 데이터(world.js)에서 가져옵니다.
import { findMobByObject, mobs } from './mobs.js'; // 몬스터·동물(mobs.js)에서 가져옵니다.
import { getEyePosition, getLookDirection } from './view.js'; // 시점(view.js)에서 가져옵니다.

// Raycaster: 눈에서 바라보는 방향으로 보이지 않는 광선을 쏴서 처음 맞는 면을 찾습니다. 3인칭에서도 캐릭터 눈 기준 (카메라 기준이면 카메라와 캐릭터 사이 블록을 고르게 됨)
export const raycaster = new THREE.Raycaster();                     // 광선을 쏘는 도구입니다.
const rayOrigin = new THREE.Vector3();                              // 광선 출발점 (눈, 계속 다시 씀)
export const rayDirection = new THREE.Vector3();                           // 광선 방향 (계속 다시 씀)

export const targetOutline = new THREE.LineSegments(                // 조준한 블록에 그리는 검은 테두리입니다.
  new THREE.EdgesGeometry(new THREE.BoxGeometry(1.004, 1.004, 1.004)), // 블록보다 아주 조금 크게 해서 면에 묻히지 않게 합니다.
  new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.6 }) // 반투명 검은 선입니다.
);

targetOutline.visible = false;                               // 처음엔 숨깁니다.
scene.add(targetOutline);                                    // 무대에 넣습니다.

// ----- 금 가는 효과: 캐는 정도에 따라 6단계 금 그림을 블록 위에 덮습니다 -----
export const CRACK_STAGES = 6;                                      // 단계 수
export const crackTextures = [];                                    // 단계별 그림

for (let stage = 0; stage < CRACK_STAGES; stage++) {         // 단계마다
  const canvas = document.createElement('canvas');           // 16×16 그림판
  canvas.width = 16;                                         // 가로 16픽셀
  canvas.height = 16;                                        // 세로 16픽셀
  const ctx = canvas.getContext('2d');                       // 그림 도구
  ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';                     // 검은 금
  let seed = 7;                                              // 단계가 올라가도 같은 금이 이어서 자라게 같은 씨앗
  const random = () => {                                        // 간단한 무작위
    seed = (seed * 16807) % 2147483647;                         // 다음 수를 만듦
    return seed / 2147483647;                                   // 0~1로 바꿔 돌려줌
  };
  const lines = 2 + stage * 2;                               // 단계가 높을수록 금 줄이 많고
  for (let line = 0; line < lines; line++) {                 // 줄마다
    let x = 8;                                                  // 가운데에서 시작해
    let y = 8;                                                  // 세로도 가운데에서
    const length = 3 + stage;                                // 길게 뻗습니다.
    for (let step = 0; step < length; step++) {              // 한 칸씩
      x += Math.round(random() * 2 - 1);                        // 아무 쪽으로
      y += Math.round(random() * 2 - 1);                        // 위아래도 조금씩
      ctx.fillRect(Math.max(0, Math.min(15, x)), Math.max(0, Math.min(15, y)), 1, 1); // 점을 찍습니다.
    }
  }
  const texture = new THREE.CanvasTexture(canvas);           // 텍스처로
  texture.magFilter = THREE.NearestFilter;                   // 픽셀 또렷하게
  texture.minFilter = THREE.NearestFilter;                   // 멀리서도 픽셀이 또렷하게
  crackTextures.push(texture);                               // 목록에 넣습니다.
}

export const crackMesh = new THREE.Mesh(                            // 금 그림을 덮을 상자
  new THREE.BoxGeometry(1.002, 1.002, 1.002),                // 블록보다 아주 조금 크게
  new THREE.MeshBasicMaterial({ map: crackTextures[0], transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }) // 블록 면 위에 겹쳐 그리기
);

crackMesh.visible = false;                                   // 캐는 중에만 보입니다.
scene.add(crackMesh);                                        // 무대에 넣습니다.

/**
 * 보는 방향에 울타리 문이 있으면 찾는다. 가로대 사이 빈틈을 겨눠도 문을 열 수 있게, 그림이 아니라 문 전체 상자로 본다.
 * @param {number} limit - 이 거리까지만 (먼저 맞은 블록보다 앞에 있을 때만)
 */
function findTargetGate(limit) {
  const STEP = 0.04;                                              // 조금씩 나아가며 확인하는 간격
  for (let distance = 0.2; distance < limit; distance += STEP) {  // 눈에서 앞으로
    const px = rayOrigin.x + rayDirection.x * distance;           // 지금 점 x
    const py = rayOrigin.y + rayDirection.y * distance;           // 지금 점 y
    const pz = rayOrigin.z + rayDirection.z * distance;           // 지금 점 z
    const [x, y, z] = [px, py, pz].map(Math.floor);               // 그 점이 있는 칸
    const blockId = getBlock(x, y, z);                            // 그 칸 블록
    if (getBlockShape(blockId) !== 'gate') continue;              // 문이 아니면 계속
    const [x0, y0, z0, x1, y1, z1] = getBlockBox(blockId);        // 문 전체 상자
    if (px - x < x0 || px - x > x1 || py - y < y0 || py - y > y1 || pz - z < z0 || pz - z > z1) continue; // 상자 밖이면 계속
    const alongX = BLOCK_TYPES[blockId].gateAxis === 'x';         // 좌우로 놓인 문인지
    const normal = alongX ? new THREE.Vector3(0, 0, -Math.sign(rayDirection.z) || 1) : new THREE.Vector3(-Math.sign(rayDirection.x) || 1, 0, 0); // 내 쪽을 보는 면
    return { x, y, z, normal, distance };                         // 찾음
  }
  return null;                                                    // 없음
}

/**
 * 화면 가운데로 광선을 쏴서 조준한 블록과 맞은 면 방향을 찾는다.
 * @returns {{x:number, y:number, z:number, normal:THREE.Vector3, distance:number}|null} 조준한 블록 (없으면 null)
 */
export function findTargetBlock() {
  raycaster.set(getEyePosition(rayOrigin), getLookDirection(rayDirection)); // 눈에서 바라보는 방향으로 광선을 맞춥니다.
  raycaster.far = CONFIG.REACH_DISTANCE;                        // 이 거리보다 먼 블록은 맞지 않습니다.
  const meshes = [];                                            // 광선이 맞을 수 있는 물체 목록입니다.
  chunks.forEach((chunk) => {                                   // 청크 땅 그림만 모읍니다. 물 그림은 빼서 물 너머 블록을 캘 수 있게
    if (chunk.mesh) meshes.push(chunk.mesh);                    // 그려진 청크만 담음
    if (chunk.deepMesh) meshes.push(chunk.deepMesh);            // [NEW] 깊은 땅속도 조준할 수 있게
  });
  const hit = raycaster.intersectObjects(meshes, false)[0];     // 가장 가까이 맞은 것 하나입니다.
  const gate = findTargetGate(hit ? hit.distance : CONFIG.REACH_DISTANCE); // 앞에 울타리 문이 있으면
  if (gate) return gate;                                          // 문을 먼저 고릅니다.
  if (!hit) return null;                                          // 맞은 블록이 없으면 끝
  const normal = hit.face.normal.clone();                       // 맞은 면이 바라보는 방향입니다. (예: 윗면이면 0,1,0)
  // NOTE: 맞은 점은 면 위에 있으므로, 면 방향 반대로 조금 들어가면 맞은 블록 안쪽이 됩니다. 0.5 → 0.05: 침대처럼 낮은 블록·X자 풀도 맞게
  const inside = hit.point.clone().addScaledVector(normal, -0.05).addScaledVector(rayDirection, 0.01); // 맞은 블록 안쪽 점 (모서리를 딱 맞혀도 옆 빈칸이 안 잡히게 보는 쪽으로 조금 더)
  normal.set(Math.round(normal.x), Math.round(normal.y), Math.round(normal.z)); // X자 풀의 비스듬한 방향은 0으로 (놓을 때는 그 칸을 씀)
  return { x: Math.floor(inside.x), y: Math.floor(inside.y), z: Math.floor(inside.z), normal, distance: hit.distance }; // 블록 좌표(정수)로 바꿉니다.
}

/**
 * 조준한 몬스터·동물을 찾는다. (때릴 수 있는 거리 안) 좀비만이 아니라 모두
 * @returns {{mob:object, distance:number}|null}
 */
export function findTargetMob() {
  raycaster.set(getEyePosition(rayOrigin), getLookDirection(rayDirection)); // 같은 광선을 눈 기준으로
  raycaster.far = CONFIG.ATTACK_REACH;                          // 때릴 수 있는 거리까지만
  const nearby = mobs.filter((mob) => mob.dyingTime < 0 && mob.position.distanceTo(state.position) < CONFIG.ATTACK_REACH + 3); // 가까운 몹만 (PERF)
  const hits = raycaster.intersectObjects(nearby.map((mob) => mob.group), true); // 몸 부분까지 모두 확인합니다.
  for (const hit of hits) {                                     // 가까운 것부터
    const mob = findMobByObject(hit.object);                    // 맞은 몸 부분의 주인
    if (mob) return { mob, distance: hit.distance };            // 주인을 찾았으면 그 몹을 돌려줍니다.
  }
  return null;                                                  // 안 맞으면 없음
}

/**
 * 양동이로 조준한 물·용암 칸을 찾는다. 액체는 조준 대상이 아니라서 따로 광선을 조금씩 나아가며 본다.
 * @returns {{x: number, y: number, z: number, blockId: number}|null}
 */
export function findTargetLiquid() {
  getEyePosition(rayOrigin);                                    // 눈 위치
  getLookDirection(rayDirection);                               // 보는 방향
  for (let distance = 0.1; distance < CONFIG.REACH_DISTANCE; distance += 0.08) { // 조금씩
    const x = Math.floor(rayOrigin.x + rayDirection.x * distance); // 칸 x
    const y = Math.floor(rayOrigin.y + rayDirection.y * distance); // 칸 y
    const z = Math.floor(rayOrigin.z + rayDirection.z * distance); // 칸 z
    const blockId = getBlock(x, y, z);                          // 그 칸
    if (isLiquid(blockId)) return { x, y, z, blockId };         // 액체를 찾음
    if (isSolid(blockId)) return null;                          // 블록에 막힘
  }
  return null;                                                  // 닿는 액체가 없음
}

/**
 * 조준한 블록·몬스터를 찾아 테두리를 옮긴다. (매 프레임)
 */
export function updateTarget() {
  state.target = state.isPlaying ? findTargetBlock() : null;    // 게임 중일 때만 조준합니다.
  const mobHit = state.isPlaying ? findTargetMob() : null;      // 몬스터·동물도 찾고
  state.targetMob = mobHit && (!state.target || mobHit.distance < state.target.distance) ? mobHit.mob : null; // 블록보다 가까울 때만 조준합니다.
  targetOutline.visible = state.target !== null && !state.targetMob; // 조준한 블록이 있을 때만 테두리를 보입니다.
  if (!state.target) return;                                    // 블록이 없으면 끝
  const blockId = getBlock(state.target.x, state.target.y, state.target.z); // 조준한 블록
  const isCross = getBlockShape(blockId) === 'cross';           // 풀·꽃·횃불인지
  const box = isCross ? [0.12, 0, 0.12, 0.88, 0.8, 0.88] : getBlockBox(blockId); // 테두리 범위 (풀은 가운데 작게, 문·사다리·상자는 그 모양대로)
  targetOutline.scale.set(box[3] - box[0], box[4] - box[1], box[5] - box[2]); // 모양에 맞게 테두리 크기를 바꿉니다. 상자 범위로
  targetOutline.position.set(state.target.x + (box[0] + box[3]) / 2, state.target.y + (box[1] + box[4]) / 2, state.target.z + (box[2] + box[5]) / 2); // 블록 가운데로 옮깁니다. 범위 가운데로
}
