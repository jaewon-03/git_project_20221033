/**
 * explosions.js
 * 역할: 폭발(블록 부수기·피해·불꽃)과 불이 붙은 폭약
 * 사용처: item-use.js(폭약에 불 붙이기), mob-attacks.js(폭탄 버섯), main.js(매 프레임)
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { scene } from './scene.js'; // 3D 공간(scene.js)에서 가져옵니다.
import { BLOCK_TYPES, BLOCK_ID, getDropKey, getDropCount, isLiquid, isOpaque } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다.
import { getBlock, setBlock, setBlocks, fillWaterAround, toBlockKey } from './world.js'; // 월드(world.js)에서 가져옵니다.
import { buildBlockGeometry, itemBlockMaterial } from './mesher.js'; // 블록 모양(mesher.js)에서 가져옵니다.
import { useEntityLight, createLightUniform } from './light-shader.js'; // 빛 재질(light-shader.js)에서 가져옵니다.
import { updateBodyLight } from './lighting.js'; // 칸마다 빛(lighting.js)에서 가져옵니다.
import { moveBodyWithPhysics } from './physics.js'; // 물리(physics.js)에서 가져옵니다.
import { spawnColorParticles } from './particles.js'; // 조각(particles.js)에서 가져옵니다.
import { spawnDrop } from './drops.js'; // 떨어진 물건(drops.js)에서 가져옵니다.
import { takeAllFromChest } from './chests.js'; // 상자(chests.js)에서 가져옵니다.
import { shatterCrystal } from './boss-crystals.js'; // 회복 수정(boss-crystals.js)에서 가져옵니다.
import { breakPortalsNear } from './travel.js'; // 깨진 지옥문 치우기(travel.js)에서 가져옵니다.
import { getIdByKey } from './items.js'; // 물건(items.js)에서 가져옵니다.
import { mobs } from './mobs.js'; // 몬스터·동물(mobs.js)에서 가져옵니다.
import { hitMob } from './mob-damage.js'; // 몹이 맞는 일(mob-damage.js)에서 가져옵니다.
import { damagePlayer } from './health.js'; // 체력(health.js)에서 가져옵니다.
import { playEffect } from './audio.js'; // 소리(audio.js)에서 가져옵니다.

export const litBlasts = []; // 불이 붙어 곧 터질 폭약 목록
/** 타고 있는 폭약과 불덩이를 모두 없앤다 (다른 세계로 갈 때) */
export function clearBlasts() {
  litBlasts.splice(0).forEach((blast) => {                      // 폭약
    scene.remove(blast.mesh);                                   // 폭약 모양을 치움
    blast.material.dispose();                                   // 재질 메모리를 풂
  });
  fireballs.splice(0).forEach((fire) => {                       // 불덩이
    scene.remove(fire.mesh);                                    // 불덩이를 치움
    fire.mesh.material.dispose();                               // 재질 메모리를 풂
  });
}
const fireballs = []; // 터질 때 잠깐 보이는 불덩이 목록
const fireGeometry = new THREE.BoxGeometry(1, 1, 1); // 불덩이 상자 모양 (모두 같이 씀, PERF)
const FIRE_COLORS = [0xfff3c0, 0xffb13a, 0xe2622a, 0x6a6460]; // 흰 불꽃 → 노랑 → 주황 → 연기
const LADDERS = { ladderW: [1, 0], ladderE: [-1, 0], ladderN: [0, 1], ladderS: [0, -1] }; // 벽이 부서지면 떨어질 사다리와, 벽에서 본 사다리 방향

/** 플레이어와 얼마나 가까운지에 따라 소리 크기(0~1)를 정한다. */
function volumeAt(x, y, z) {
  const distance = Math.hypot(x - state.position.x, y - state.position.y, z - state.position.z); // 거리
  return Math.max(0, 1 - distance / (CONFIG.MOB_HEAR_DISTANCE * 2)); // 멀수록 작게 (폭발은 멀리까지 들림)
}

/**
 * 폭약 블록에 불을 붙인다. 블록은 사라지고, 깜빡이는 폭약이 그 자리에서 fuse초 뒤에 터진다.
 * @param {number} x - 블록 x
 * @param {number} y - 블록 y
 * @param {number} z - 블록 z
 * @param {number} fuse - 터질 때까지 시간(초)
 */
export function igniteBlast(x, y, z, fuse = CONFIG.BLAST_BLOCK_FUSE) {
  if (getBlock(x, y, z) === BLOCK_ID.blastBlock) setBlock(x, y, z, BLOCK_ID.air); // 블록을 치우고
  addLitBlast(x, y, z, fuse);                                   // 불붙은 폭약을 세웁니다.
}

/** 불붙은 폭약 물체를 만든다. (연쇄 폭발에서는 블록이 이미 치워진 뒤라 이 함수만 씀) */
function addLitBlast(x, y, z, fuse) {
  const light = createLightUniform();                           // 폭약이 있는 자리의 빛
  const material = itemBlockMaterial.clone();                   // 깜빡여야 하므로 재질을 따로 만듭니다.
  useEntityLight(material, light);                              // 자리의 빛을 받게 함
  const mesh = new THREE.Mesh(buildBlockGeometry(BLOCK_ID.blastBlock), material); // 폭약 모양
  const body = { position: new THREE.Vector3(x + 0.5, y, z + 0.5), velocityY: 2.5, isOnGround: false, width: 0.9, height: 0.95 }; // 통 튀었다가 떨어지는 몸
  updateBodyLight({ position: body.position, height: 0.9 }, light, 0);                // 지금 자리의 밝기로 시작
  scene.add(mesh);                                              // 화면에 추가
  litBlasts.push({ mesh, material, light, body, fuse, time: 0 }); // 목록에 넣습니다.
  playEffect('fuse', volumeAt(x, y, z));                        // 치이익
}

/** 폭발 중심과 (x, y, z) 사이를 꽉 찬 블록이 막고 있는지 확인한다. (벽 뒤에 숨으면 덜 다침) */
function isShielded(center, x, y, z) {
  const steps = Math.ceil(Math.hypot(x - center.x, y - center.y, z - center.z) / CONFIG.BLAST_CHECK_STEP); // 0.4칸마다 확인
  for (let i = 1; i < steps; i++) {                             // 중심에서 끝까지
    const progress = i / steps;                                        // 나아간 정도
    if (isOpaque(getBlock(Math.floor(center.x + (x - center.x) * progress), Math.floor(center.y + (y - center.y) * progress), Math.floor(center.z + (z - center.z) * progress)))) return true; // 막힘
  }
  return false;                                                 // 안 막힘
}

/** 거리와 벽을 보고 폭발 피해를 계산한다. 폭발 반지름의 두 배까지 닿는다. */
function getBlastDamage(center, power, { position, height }) {
  const middleY = position.y + height * 0.5;                    // 몸 가운데 높이
  const distance = Math.hypot(position.x - center.x, middleY - center.y, position.z - center.z); // 거리
  const closeness = 1 - distance / (power * 2);                 // 한가운데 1, 끝 0
  if (closeness <= 0) return 0;                                 // 안 닿음
  const shield = isShielded(center, position.x, middleY, position.z) ? CONFIG.EXPLOSION_SHIELD_RATIO : 1; // 벽 뒤면 1/4만
  return Math.round(CONFIG.EXPLOSION_MAX_DAMAGE * (power / 3) * closeness * shield); // 큰 폭발일수록 아픔
}

/** 부서질 칸을 고른다. 단단한 블록일수록 중심에 가까워야 부서지고, 가장자리는 들쭉날쭉하다. */
function collectBrokenCells(center, power) {
  const broken = new Map();                                     // 칸 키 → [x, y, z, 블록 번호]
  const add = (x, y, z) => {                                    // 한 칸을 넣고, 딸린 것도 넣는 함수
    const key = toBlockKey(x, y, z);                            // 칸 키
    const blockId = getBlock(x, y, z);                          // 그 칸 블록
    if (broken.has(key) || blockId === BLOCK_ID.air || isLiquid(blockId) || BLOCK_TYPES[blockId].unbreakable || BLOCK_TYPES[blockId].blastProof) return; // 못 부수는 칸
    broken.set(key, [x, y, z, blockId]);                        // 목록에 넣음
    if (BLOCK_TYPES[getBlock(x, y + 1, z)].support) add(x, y + 1, z); // 위에 놓인 꽃·횃불도 같이
    if (BLOCK_TYPES[blockId].door) {                            // 문은 두 칸 모두
      [y - 1, y + 1].forEach((otherY) => {                      // 아래위 칸도 보고
        if (BLOCK_TYPES[getBlock(x, otherY, z)].door) add(x, otherY, z); // 문이면 같이 부숨
      });
    }
    Object.entries(LADDERS).forEach(([ladder, [dx, dz]]) => {   // 이 벽에 붙은 사다리도
      if (getBlock(x + dx, y, z + dz) === BLOCK_ID[ladder]) add(x + dx, y, z + dz); // 사다리가 있으면 같이 부숨
    });
  };
  const reach = Math.ceil(power);                               // 확인할 칸 수
  const [cx, cy, cz] = [center.x, center.y, center.z].map(Math.floor); // 중심 칸
  for (let x = cx - reach; x <= cx + reach; x++) {              // 둘레 칸을 모두
    for (let y = cy - reach; y <= cy + reach; y++) {            // 위아래
      for (let z = cz - reach; z <= cz + reach; z++) {          // 앞뒤
        const distance = Math.hypot(x + 0.5 - center.x, y + 0.5 - center.y, z + 0.5 - center.z); // 중심에서 거리
        const hardness = BLOCK_TYPES[getBlock(x, y, z)].hardness || 0; // 단단한 정도
        if (distance + Math.min(1.2, hardness * 0.35) < power * (0.8 + Math.random() * 0.3)) add(x, y, z); // 힘이 닿으면 부서짐
      }
    }
  }
  return [...broken.values()];                                  // 목록으로 돌려줍니다.
}

/**
 * 폭발을 일으킨다. 물속이면 블록은 부서지지 않고 피해만 준다.
 * @param {{x:number, y:number, z:number}} center - 폭발 중심
 * @param {number} power - 부서지는 반지름(블록)
 * @param {object} cause - reason: 플레이어가 쓰러졌을 때 보여 줄 이유, source: 터진 몬스터 (자기 자신은 피해를 안 받음)
 */
export function explode(center, power, { reason, source = null }) {
  const isWet = isLiquid(getBlock(Math.floor(center.x), Math.floor(center.y), Math.floor(center.z))); // 물속인지
  const damage = state.isGameOver ? 0 : getBlastDamage(center, power, { position: state.position, height: CONFIG.PLAYER_HEIGHT }); // 피해는 블록이 부서지기 전에 계산 (벽이 막아 주게)
  const hits = mobs.filter((mob) => mob !== source && mob.dyingTime < 0) // 살아 있는 다른 몹마다
    .map((mob) => [mob, getBlastDamage(center, power, mob)]); // 피해 계산
  const cells = isWet ? [] : collectBrokenCells(center, power); // 부서질 칸
  setBlocks(cells.map(([x, y, z]) => [x, y, z, BLOCK_ID.air])); // 한꺼번에 지웁니다. (그림은 한 번만 다시 그림, PERF)
  cells.forEach(([x, y, z, blockId]) => {                       // 부서진 칸마다
    const type = BLOCK_TYPES[blockId];                          // 블록 정보
    if (type.explosive) {                                       // 폭약은 이어서 폭발
      addLitBlast(x, y, z, 0.2 + Math.random() * 0.5);          // 잠깐 뒤에 터짐
      return;                                                   // 여기서 끝
    }
    if (type.crystal) {                                         // 회복 수정도 이어서 폭발
      shatterCrystal(x, y, z, true);                            // 수정을 터뜨림
      return;                                                   // 여기서 끝
    }
    if (type.container) takeAllFromChest(toBlockKey(x, y, z)).forEach((item) => spawnDrop(item, x + 0.5, y + 0.5, z + 0.5)); // 상자 속 물건은 모두 떨어짐
    const dropKey = getDropKey(blockId);                        // 떨어질 물건
    if (dropKey && (type.container || Math.random() < CONFIG.EXPLOSION_DROP_CHANCE)) spawnDrop({ id: getIdByKey(dropKey), count: getDropCount(blockId) }, x + 0.5, y + 0.3, z + 0.5); // 일부만 떨어짐
  });
  cells.forEach(([x, y, z]) => {                                // 물이 흘러들고, 둘레가 깨진 지옥문은 꺼짐
    fillWaterAround(x, y, z);                                   // 빈자리에 물이 흘러듦
    breakPortalsNear(x, y, z);                                  // 깨진 세계 문을 끔
  });
  hits.forEach(([mob, amount]) => {                             // 몹 피해
    if (amount > 0) hitMob(mob, amount, { from: center, byPlayer: false }); // 맞았으면 체력을 줄임
  });
  if (damage > 0) damagePlayer(damage, center, reason);         // 플레이어 피해 (갑옷이 줄여 줌)
  const closeness = volumeAt(center.x, center.y, center.z);     // 가까운 정도
  playEffect('explosion', closeness);                           // 쾅
  state.shake = Math.max(state.shake, closeness * closeness * 0.5); // 화면 흔들기
  spawnFireballs(center, power);                                // 불덩이
  [[0xffb13a, 14], [0x55504a, 14]].forEach(([color, count]) => spawnColorParticles(center.x - 0.5, center.y - 0.5, center.z - 0.5, color, count)); // 불티와 연기 조각
}

/** 폭발 불덩이(부풀었다 사라지는 상자들)를 만든다. */
function spawnFireballs(center, power) {
  for (let i = 0; i < CONFIG.FIREBALL_PUFFS; i++) {                                // 12덩이
    const material = new THREE.MeshBasicMaterial({ color: FIRE_COLORS[i % FIRE_COLORS.length], transparent: true, depthWrite: false }); // 스스로 빛나는 색
    const mesh = new THREE.Mesh(fireGeometry, material);        // 상자
    mesh.position.set(center.x + (Math.random() - 0.5) * power, center.y + (Math.random() - 0.5) * power, center.z + (Math.random() - 0.5) * power); // 폭발 안 아무 데나
    mesh.rotation.set(Math.random() * 3, Math.random() * 3, 0); // 아무렇게나 기울임
    scene.add(mesh);                                            // 화면에 추가
    fireballs.push({ mesh, age: 0, life: 0.35 + Math.random() * 0.35, size: power * (0.35 + Math.random() * 0.35) }); // 목록에
  }
}

/** 불붙은 폭약과 불덩이를 움직인다. (매 프레임) */
export function updateExplosions(dt) {
  for (let i = fireballs.length - 1; i >= 0; i--) {             // 불덩이마다 (뒤에서부터 지우기 쉽게)
    const fire = fireballs[i];                                  // 하나
    fire.age += dt;                                             // 나이
    const progress = fire.age / fire.life;                             // 0→1
    fire.mesh.scale.setScalar(Math.max(0.01, fire.size * Math.sqrt(Math.min(1, progress)))); // 빠르게 부풀고
    fire.mesh.material.opacity = Math.max(0, 0.85 * (1 - progress));   // 점점 투명해짐
    fire.mesh.position.y += dt * 1.2;                           // 위로 피어오름
    if (progress < 1) continue;                                        // 아직이면 계속
    scene.remove(fire.mesh);                                    // 다 되면 치우고
    fire.mesh.material.dispose();                               // 메모리도 정리 (PERF)
    fireballs.splice(i, 1);                                     // 목록에서 뺌
  }
  if (!state.isPlaying) return;                                 // 멈춘 동안에는 심지도 멈춤
  for (let i = litBlasts.length - 1; i >= 0; i--) {             // 불붙은 폭약마다
    const blast = litBlasts[i];                                 // 하나
    blast.time += dt;                                           // 심지가 타는 시간
    moveBodyWithPhysics(blast.body, new THREE.Vector3(), dt);   // 떨어지고 바닥에 섬
    updateBodyLight({ position: blast.body.position, height: 0.9 }, blast.light, dt); // 자리의 빛
    const left = Math.max(0, 1 - blast.time / blast.fuse);      // 남은 정도 (1→0)
    const blink = Math.sin(blast.time * (6 + (1 - left) * 18)) > 0 ? 0.55 : 0; // 터질 때가 되면 빨리 깜빡임
    blast.material.emissive.setRGB(blink, blink, blink);        // 하얗게 번쩍
    const swell = left < 0.15 ? 1 + (0.15 - left) * 1.2 : 1;    // 마지막에 조금 부풂
    blast.mesh.scale.setScalar(swell);                          // 크기
    blast.mesh.position.set(blast.body.position.x, blast.body.position.y + 0.5, blast.body.position.z); // 몸 자리로
    if (blast.time < blast.fuse) continue;                      // 아직이면 계속
    scene.remove(blast.mesh);                                   // 폭약을 치우고
    blast.material.dispose();                                   // 재질 정리
    litBlasts.splice(i, 1);                                     // 목록에서 뺀 뒤
    explode(blast.mesh.position, CONFIG.BLAST_BLOCK_POWER, { reason: '폭약에 휘말렸어요' }); // 쾅
  }
}
