/**
 * mobs.js  [NEW] 새 파일 (예전 zombies.js를 넓힘)
 * 역할: 몬스터(좀비·해골 궁수·동굴 거미)와 동물(돼지·닭·양)을 만들고, 움직이고, 맞으면 쓰러뜨린다.
 *       밤에는 몬스터가 나타나고, 낮에는 동물이 풀밭에 나타난다. 좀비·해골은 햇빛을 받으면 탄다.
 *       쓰러뜨리면 물건(고기·깃털·양털·실·화살)을 떨어뜨린다.
 * 사용처: main.js(매 프레임), interaction.js(조준·때리기), arrows.js(화살 맞음), health.js(다시 시작), debug.js(수)
 * NOTE: 모습은 상자 몇 개로 직접 만들고 색도 직접 정했다. 다른 게임의 캐릭터 그림·이름은 쓰지 않는다.
 * PERF: 상자 모양(geometry)은 크기별로 한 번만 만들어 모두 같이 쓴다. 재질은 맞았을 때 빨갛게 하려고 몹마다 만들고, 사라질 때 dispose 한다.
 */

import * as THREE from 'three'; // [NEW] Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // [NEW] 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // [NEW] 게임 상태(state.js)에서 가져옵니다.
import { scene, clock } from './scene.js'; // [NEW] 3D 무대(scene.js)에서 가져옵니다.
import { BLOCK_ID, isLiquid, isOpaque } from './blocks.js'; // [NEW] 블록 종류(blocks.js)에서 가져옵니다.
import { getBlock, findSurfaceY } from './world.js'; // [NEW] 세계 데이터(world.js)에서 가져옵니다.
import { isBodyBlocked, moveBodyWithPhysics } from './physics.js'; // [NEW] 물리(physics.js)에서 가져옵니다.
import { damagePlayer } from './health.js'; // [NEW] 체력(health.js)에서 가져옵니다.
import { spawnColorParticles } from './particles.js'; // [NEW] 조각(particles.js)에서 가져옵니다.
import { playEffect } from './audio.js'; // [NEW] 소리(audio.js)에서 가져옵니다.
import { isNight } from './sky.js'; // [NEW] 낮과 밤(sky.js)에서 가져옵니다.
import { isRaining } from './weather.js'; // [NEW] 날씨(weather.js)에서 가져옵니다.
import { shootArrow } from './arrows.js'; // [NEW] 화살(arrows.js)에서 가져옵니다.
import { spawnDrop } from './drops.js'; // [NEW] 떨어진 물건(drops.js)에서 가져옵니다.
import { getIdByKey, buildItemGeometry, toolMaterial, ITEM_ID } from './items.js'; // [NEW] 물건(items.js)에서 가져옵니다.

// [NEW] 종류별 성질. hostile: 몬스터인지 / neutralByDay: 낮에는 먼저 때리지 않음 / burns: 햇빛에 탐 / drops: [이름, 최소, 최대, 확률]
const MOB_TYPES = {
  zombie: { name: '좀비', hostile: true, burns: true, attack: 'melee', health: CONFIG.ZOMBIE_HEALTH, speed: CONFIG.ZOMBIE_SPEED, damage: CONFIG.ZOMBIE_DAMAGE, reach: CONFIG.ZOMBIE_HIT_DISTANCE, stop: CONFIG.ZOMBIE_STOP_DISTANCE, width: 0.6, height: 1.9, color: 0x7d9a6a, sounds: { idle: 'zombieGroan', hurt: 'zombieHurt', death: 'zombieDeath' }, drops: [['ironIngot', 1, 1, 0.06], ['coal', 1, 1, 0.2]], build: buildZombie }, // [NEW] 느리게 따라와 때림
  skeleton: { name: '해골 궁수', hostile: true, burns: true, attack: 'ranged', health: 20, speed: 1.7, damage: CONFIG.SKELETON_ARROW_DAMAGE, width: 0.6, height: 1.9, color: 0xd8d6cc, sounds: { idle: 'skeletonRattle', hurt: 'skeletonHurt', death: 'mobDeath' }, drops: [['arrow', 1, 3, 1], ['stick', 0, 1, 1]], build: buildSkeleton }, // [NEW] 거리를 두고 화살을 쏨
  spider: { name: '동굴 거미', hostile: true, neutralByDay: true, attack: 'melee', climbs: true, health: 16, speed: 2.6, damage: 8, reach: 1.25, stop: 1, width: 0.95, height: 0.8, color: 0x3a2f2a, sounds: { idle: 'spiderHiss', hurt: 'spiderHurt', death: 'mobDeath' }, drops: [['string', 0, 2, 1]], build: buildSpider }, // [NEW] 빠르고 벽을 탐, 덮쳐 뛰어듦
  pig: { name: '돼지', hostile: false, health: 10, speed: 1.1, fleeSpeed: 2.8, width: 0.8, height: 0.9, color: 0xf0a3ab, sounds: { idle: 'pigOink', hurt: 'animalHurt', death: 'mobDeath' }, drops: [['rawMeat', 1, 3, 1]], build: buildPig }, // [NEW] 날고기
  chicken: { name: '닭', hostile: false, slowFall: true, health: 4, speed: 1, fleeSpeed: 2.6, width: 0.45, height: 0.7, color: 0xf4f4f0, sounds: { idle: 'chickenCluck', hurt: 'animalHurt', death: 'mobDeath' }, drops: [['feather', 0, 2, 1], ['rawMeat', 1, 1, 1]], build: buildChicken }, // [NEW] 깃털·날고기
  sheep: { name: '양', hostile: false, health: 8, speed: 1, fleeSpeed: 2.5, width: 0.9, height: 1.25, color: 0xecece6, sounds: { idle: 'sheepBaa', hurt: 'animalHurt', death: 'mobDeath' }, drops: [['wool', 1, 2, 1], ['rawMeat', 0, 1, 1]], build: buildSheep }, // [NEW] 양털
};
const NIGHT_SPAWN_TABLE = [['zombie', 0.45], ['skeleton', 0.3], ['spider', 0.25]]; // [NEW] 밤에 나타나는 몬스터 비율
const ANIMAL_TABLE = [['pig', 0.36], ['sheep', 0.34], ['chicken', 0.3]];             // [NEW] 동물 비율

export const mobs = [];                     // [NEW] 지금 세계에 있는 몬스터·동물 목록
let spawnTimer = 0;                         // [NEW] 다음 등장까지 남은 시간(초)
const boxCache = new Map();                 // [NEW] 크기 → 상자 모양 (한 번 만들면 다시 씀)
const tempVector = new THREE.Vector3();     // [NEW] 계산용 (계속 다시 씀)

// ----- [NEW] 모습 만들기 (발 위치가 원점, 얼굴이 +z 쪽) -----

/** [NEW] 크기별 상자 모양을 한 번만 만든다. */
function getBox(width, height, depth) {
  const key = `${width},${height},${depth}`;                              // [NEW] 크기 이름표
  if (!boxCache.has(key)) boxCache.set(key, new THREE.BoxGeometry(width, height, depth)); // [NEW] 처음이면 만듭니다.
  return boxCache.get(key);                                               // [NEW] 결과를 돌려줍니다.
}

/** [NEW] 모습 만들기 도구: 재질을 몹마다 만들어 목록에 모으고, 상자를 붙인다. */
function createBuilder() {
  const group = new THREE.Group();                                        // [NEW] 몹 전체 묶음
  const materials = [];                                                   // [NEW] 이 몹의 재질 (빨갛게·dispose 하려고 모음)
  const material = (color, glow = false) => {                             // [NEW] 재질 하나
    const made = glow ? new THREE.MeshBasicMaterial({ color }) : new THREE.MeshLambertMaterial({ color }); // [NEW] 눈은 빛나게(빛 영향 없음)
    materials.push(made);                                                 // [NEW] 모아 두고
    return made;                                                          // [NEW] 결과를 돌려줍니다.
  };
  const box = (parent, size, color, x, y, z) => {                         // [NEW] 상자 하나 붙이기
    const mesh = new THREE.Mesh(getBox(...size), typeof color === 'number' ? material(color) : color); // [NEW] 색이나 재질로
    mesh.position.set(x, y, z);                                           // [NEW] 위치
    parent.add(mesh);                                                     // [NEW] 붙이고
    return mesh;                                                          // [NEW] 결과를 돌려줍니다.
  };
  const pivot = (parent, x, y, z) => {                                    // [NEW] 돌아가는 축(어깨·엉덩이)
    const joint = new THREE.Group();                                      // [NEW] 관절(돌아가는 축)
    joint.position.set(x, y, z);                                          // [NEW] 관절 자리
    parent.add(joint);                                                    // [NEW] 몸에 붙입니다.
    return joint;                                                         // [NEW] 결과를 돌려줍니다.
  };
  return { group, materials, material, box, pivot };                      // [NEW] 결과를 돌려줍니다.
}

/** [NEW] 좀비: 초록 피부, 낡은 갈색 웃옷, 노란 눈, 팔을 앞으로 내밂 */
function buildZombie() {
  const { group, materials, material, box, pivot } = createBuilder();     // [NEW] 상자 만들기 도구
  const skin = material(0x7d9a6a);                                        // [NEW] 피부
  const pants = material(0x3b3f4a);                                       // [NEW] 바지
  const legs = [-0.13, 0.13].map((x) => { const leg = pivot(group, x, 0.7, 0); box(leg, [0.22, 0.7, 0.22], pants, 0, -0.35, 0); return leg; }); // [NEW] 다리 둘
  box(group, [0.5, 0.7, 0.28], 0x6b4f3a, 0, 1.05, 0);                     // [NEW] 몸통 (웃옷)
  box(group, [0.5, 0.5, 0.5], skin, 0, 1.65, 0);                          // [NEW] 머리
  const eye = material(0xffd23a, true);                                   // [NEW] 빛나는 노란 눈
  [-0.11, 0.11].forEach((x) => box(group, [0.1, 0.07, 0.02], eye, x, 1.7, 0.26)); // [NEW] 눈 둘
  const arms = [-0.36, 0.36].map((x) => { const arm = pivot(group, x, 1.35, 0); box(arm, [0.22, 0.7, 0.22], skin, 0, -0.35, 0); return arm; }); // [NEW] 팔 둘
  return { group, materials, legs, arms };                                // [NEW] 결과를 돌려줍니다.
}

/** [NEW] 해골 궁수: 가는 뼈, 남색 낡은 두건, 푸른 눈빛, 활을 듦 */
function buildSkeleton() {
  const { group, materials, material, box, pivot } = createBuilder();     // [NEW] 상자 만들기 도구
  const bone = material(0xd8d6cc);                                        // [NEW] 뼈색
  const legs = [-0.1, 0.1].map((x) => { const leg = pivot(group, x, 0.7, 0); box(leg, [0.12, 0.7, 0.12], bone, 0, -0.35, 0); return leg; }); // [NEW] 가는 다리
  box(group, [0.42, 0.7, 0.2], bone, 0, 1.05, 0);                         // [NEW] 갈비뼈 몸통
  box(group, [0.46, 0.36, 0.24], 0x2c3550, 0, 1.25, -0.01);               // [NEW] 남색 망토 (어깨)
  box(group, [0.46, 0.46, 0.46], bone, 0, 1.65, 0);                       // [NEW] 머리뼈
  box(group, [0.52, 0.2, 0.52], 0x2c3550, 0, 1.88, -0.02);                // [NEW] 두건 윗부분
  const eye = material(0x7fd4ff, true);                                   // [NEW] 푸른 눈빛
  [-0.1, 0.1].forEach((x) => box(group, [0.1, 0.08, 0.02], eye, x, 1.68, 0.24)); // [NEW] 눈 둘
  box(group, [0.2, 0.05, 0.02], 0x3a3a3a, 0, 1.53, 0.24);                 // [NEW] 이 (어두운 줄)
  const arms = [-0.29, 0.29].map((x) => { const arm = pivot(group, x, 1.35, 0); box(arm, [0.12, 0.7, 0.12], bone, 0, -0.35, 0); return arm; }); // [NEW] 가는 팔
  const bow = new THREE.Mesh(buildItemGeometry(ITEM_ID.bow), toolMaterial); // [NEW] 손에 든 활 (물건 모양을 같이 씀)
  bow.position.set(0, -0.68, 0.08);                                       // [NEW] 왼손 끝
  bow.rotation.set(0, -Math.PI / 2, Math.PI / 4);                         // [NEW] 세워서 듦
  bow.scale.setScalar(0.8);                                               // [NEW] 조금 작게
  arms[0].add(bow);                                                       // [NEW] 왼팔에 붙입니다.
  return { group, materials, legs, arms };                                // [NEW] 결과를 돌려줍니다.
}

/** [NEW] 동굴 거미: 납작한 몸, 다리 8개, 빨간 눈 4개 */
function buildSpider() {
  const { group, materials, material, box, pivot } = createBuilder();     // [NEW] 상자 만들기 도구
  const shell = material(0x3a2f2a);                                       // [NEW] 짙은 갈색 몸
  box(group, [0.9, 0.55, 0.85], shell, 0, 0.5, -0.45);                    // [NEW] 뒤쪽 큰 배
  box(group, [0.5, 0.06, 0.7], 0x6a4a2a, 0, 0.78, -0.45);                 // [NEW] 배 위 무늬 (밝은 줄)
  box(group, [0.55, 0.42, 0.5], shell, 0, 0.45, 0.2);                     // [NEW] 앞쪽 머리가슴
  const eye = material(0xff3030, true);                                   // [NEW] 빛나는 빨간 눈
  [[-0.14, 0.55], [0.14, 0.55], [-0.08, 0.47], [0.08, 0.47]].forEach(([x, y]) => box(group, [0.07, 0.07, 0.02], eye, x, y, 0.46)); // [NEW] 눈 넷
  const legs = [];                                                        // [NEW] 다리 8개
  [-1, 1].forEach((side) => {                                             // [NEW] 왼쪽·오른쪽
    [0.35, 0.18, 0.01, -0.16].forEach((z, i) => {                         // [NEW] 앞에서 뒤로 4쌍
      const leg = pivot(group, side * 0.26, 0.5, z);                      // [NEW] 몸 옆 축
      const mesh = box(leg, [0.75, 0.07, 0.07], shell, side * 0.37, 0, 0); // [NEW] 옆으로 뻗은 다리
      mesh.rotation.z = side * -0.55;                                     // [NEW] 아래로 꺾어 땅을 짚음
      leg.rotation.y = side * (i - 1.5) * 0.35;                           // [NEW] 앞다리는 앞으로, 뒷다리는 뒤로 퍼짐
      leg.userData.baseY = leg.rotation.y;                                // [NEW] 원래 각도 기억 (걷는 동작)
      legs.push(leg);                                                     // [NEW] 목록에 넣습니다.
    });
  });
  return { group, materials, legs, arms: [] };                            // [NEW] 결과를 돌려줍니다.
}

/** [NEW] 네 발 동물 몸통·다리 공통 (돼지·양) */
function buildQuadruped(builder, bodySize, bodyColor, legColor, legHeight) {
  const { group, box, pivot } = builder;                                  // [NEW] 만들기 도구에서 꺼냅니다.
  box(group, bodySize, bodyColor, 0, legHeight + bodySize[1] / 2, 0);     // [NEW] 몸통
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz]) => {   // [NEW] 앞왼·앞오·뒤왼·뒤오
    const leg = pivot(group, sx * (bodySize[0] / 2 - 0.12), legHeight, sz * (bodySize[2] / 2 - 0.14)); // [NEW] 몸 네 모서리
    box(leg, [0.18, legHeight, 0.18], legColor, 0, -legHeight / 2, 0);    // [NEW] 다리
    return leg;                                                           // [NEW] 결과를 돌려줍니다.
  });
  return legs;                                                            // [NEW] 결과를 돌려줍니다.
}

/** [NEW] 돼지: 분홍 몸, 납작한 코 */
function buildPig() {
  const builder = createBuilder();                                        // [NEW] 상자 만들기 도구
  const { group, materials, box } = builder;                              // [NEW] 만들기 도구에서 꺼냅니다.
  const legs = buildQuadruped(builder, [0.62, 0.5, 0.95], 0xf0a3ab, 0xe0909a, 0.32); // [NEW] 몸·다리
  box(group, [0.5, 0.46, 0.42], 0xf0a3ab, 0, 0.72, 0.6);                  // [NEW] 머리
  box(group, [0.26, 0.17, 0.06], 0xd97b88, 0, 0.66, 0.83);                // [NEW] 코
  box(group, [0.08, 0.06, 0.02], 0x2a2a2a, -0.13, 0.82, 0.815);           // [NEW] 왼눈
  box(group, [0.08, 0.06, 0.02], 0x2a2a2a, 0.13, 0.82, 0.815);            // [NEW] 오른눈
  return { group, materials, legs, arms: [] };                            // [NEW] 결과를 돌려줍니다.
}

/** [NEW] 양: 두툼한 흰 털, 회갈색 얼굴 */
function buildSheep() {
  const builder = createBuilder();                                        // [NEW] 상자 만들기 도구
  const { group, materials, box } = builder;                              // [NEW] 만들기 도구에서 꺼냅니다.
  const legs = buildQuadruped(builder, [0.78, 0.66, 1.05], 0xecece6, 0x8a7d70, 0.42); // [NEW] 털 몸통·다리
  box(group, [0.36, 0.38, 0.4], 0x8a7d70, 0, 0.98, 0.64);                 // [NEW] 얼굴
  box(group, [0.46, 0.2, 0.3], 0xecece6, 0, 1.18, 0.58);                  // [NEW] 머리 위 털
  box(group, [0.07, 0.06, 0.02], 0x1e1e1e, -0.1, 1.02, 0.845);            // [NEW] 왼눈
  box(group, [0.07, 0.06, 0.02], 0x1e1e1e, 0.1, 1.02, 0.845);             // [NEW] 오른눈
  return { group, materials, legs, arms: [] };                            // [NEW] 결과를 돌려줍니다.
}

/** [NEW] 닭: 작은 흰 몸, 주황 부리, 빨간 볏, 날개 */
function buildChicken() {
  const { group, materials, box, pivot } = createBuilder();               // [NEW] 상자 만들기 도구
  const legs = [-0.08, 0.08].map((x) => { const leg = pivot(group, x, 0.28, 0); box(leg, [0.05, 0.28, 0.05], 0xe8b030, 0, -0.14, 0); return leg; }); // [NEW] 가는 노란 다리
  box(group, [0.34, 0.3, 0.44], 0xf4f4f0, 0, 0.43, 0);                    // [NEW] 몸통
  box(group, [0.22, 0.3, 0.2], 0xf4f4f0, 0, 0.66, 0.2);                   // [NEW] 머리
  box(group, [0.12, 0.07, 0.1], 0xf09a20, 0, 0.66, 0.34);                 // [NEW] 부리
  box(group, [0.06, 0.1, 0.05], 0xd02a2a, 0, 0.58, 0.31);                 // [NEW] 턱 아래 빨간 살
  box(group, [0.05, 0.08, 0.12], 0xd02a2a, 0, 0.84, 0.2);                 // [NEW] 볏
  const arms = [-1, 1].map((side) => { const wing = pivot(group, side * 0.18, 0.55, 0); box(wing, [0.05, 0.24, 0.34], 0xe6e6e0, 0, -0.1, 0); return wing; }); // [NEW] 날개 둘 (팔 자리)
  return { group, materials, legs, arms };                                // [NEW] 결과를 돌려줍니다.
}

// ----- [NEW] 만들기·없애기 -----

/**
 * [NEW] 몹 하나를 만들어 (x, y, z)에 세운다.
 * @param {string} kind - 'zombie' | 'skeleton' | 'spider' | 'pig' | 'chicken' | 'sheep'
 */
export function spawnMob(kind, x, y, z) {
  const type = MOB_TYPES[kind];                                           // [NEW] 종류 성질
  const look = type.build();                                              // [NEW] 모습
  look.group.position.set(x, y, z);                                       // [NEW] 위치
  look.group.rotation.y = Math.random() * Math.PI * 2;                    // [NEW] 아무 쪽을 보고
  scene.add(look.group);                                                  // [NEW] 무대에 넣습니다.
  const mob = {                                                           // [NEW] 물리·행동 정보
    kind, type, ...look, position: look.group.position,                   // [NEW] 위치는 그룹 위치를 그대로 씀
    velocityY: 0, isOnGround: false, isInWater: false,                    // [NEW] 물리
    width: type.width, height: type.height, health: type.health,          // [NEW] 크기·체력
    hurtTime: 0, knockback: new THREE.Vector3(), walkTime: 0,              // [NEW] 맞은 번쩍임·밀림·걷기
    idleIn: Math.random() * CONFIG.MOB_SOUND_SECONDS,                     // [NEW] 다음 울음까지
    wanderDir: new THREE.Vector3(), wanderTimer: 0,                       // [NEW] 어슬렁거리는 방향·시간
    fleeUntil: 0, isAngry: false, attackCooldown: 0,                      // [NEW] 도망·화남·공격 쉬는 시간
    shootTimer: CONFIG.SKELETON_SHOOT_SECONDS, strafeSign: 1, strafeTimer: 0, // [NEW] 해골: 쏘기·옆걸음
    leapCooldown: 0, burnTimer: 0, isBurning: false, dyingTime: -1,       // [NEW] 거미 덮치기·타는 중·쓰러지는 중
  };
  mobs.push(mob);                                                         // [NEW] 목록에 넣고
  return mob;                                                             // [NEW] 돌려줍니다.
}

/** [NEW] 몹을 세계에서 없앤다. (재질 dispose, 모양은 같이 쓰므로 그대로) */
function removeMob(mob) {
  scene.remove(mob.group);                                                // [NEW] 무대에서 빼고
  mob.materials.forEach((material) => material.dispose());                // [NEW] 재질을 정리합니다. (PERF: 메모리)
  const index = mobs.indexOf(mob);                                        // [NEW] 목록에서 찾아
  if (index !== -1) mobs.splice(index, 1);                                // [NEW] 지웁니다.
}

/** [NEW] 몬스터만 모두 없앤다. (게임 오버 후 다시 시작할 때) */
export function removeHostileMobs() {
  [...mobs].filter((mob) => mob.type.hostile).forEach(removeMob);         // [NEW] 복사본으로 돌며 지움
}

/** [NEW] 비율표에서 하나를 무작위로 고른다. */
function pickWeighted(table) {
  let roll = Math.random();                                               // [NEW] 0~1
  for (const [kind, weight] of table) { roll -= weight; if (roll <= 0) return kind; } // [NEW] 비율만큼 빼다 0 아래면 그것
  return table[table.length - 1][0];                                      // [NEW] 혹시 남으면 마지막
}

/**
 * [NEW] 플레이어 둘레에서 몹이 설 자리를 찾는다. (물 위·안 된 곳은 빼고)
 * @param {boolean} needGrass - 동물처럼 잔디 위에만 나와야 하면 true
 * @returns {{x:number,y:number,z:number}|null}
 */
function findSpawnSpot(needGrass) {
  for (let tries = 0; tries < 6; tries++) {                               // [NEW] 몇 번 시도
    const angle = Math.random() * Math.PI * 2;                            // [NEW] 아무 방향
    const distance = CONFIG.MOB_SPAWN_MIN + Math.random() * (CONFIG.MOB_SPAWN_MAX - CONFIG.MOB_SPAWN_MIN); // [NEW] 정한 거리 사이
    const x = Math.floor(state.position.x + Math.sin(angle) * distance); // [NEW] 칸 x
    const z = Math.floor(state.position.z + Math.cos(angle) * distance); // [NEW] 칸 z
    const y = findSurfaceY(x, z);                                         // [NEW] 서 있을 높이
    if (y <= 1 || y >= CONFIG.WORLD_HEIGHT - 2) continue;                 // [NEW] 청크가 없거나(0) 너무 높으면 다시
    if (isLiquid(getBlock(x, y, z))) continue;                            // [NEW] 물속이면 다시
    if (needGrass && getBlock(x, y - 1, z) !== BLOCK_ID.grass) continue;  // [NEW] 동물은 잔디 위에만
    return { x: x + 0.5, y, z: z + 0.5 };                                 // [NEW] 칸 가운데
  }
  return null;                                                            // [NEW] 못 찾음
}

/** [NEW] 정한 수보다 적으면 몬스터나 동물을 하나 내보낸다. (MOB_SPAWN_SECONDS마다) */
function trySpawn() {
  const night = isNight();                                                // [NEW] 밤인지
  const hostileCount = mobs.filter((mob) => mob.type.hostile).length;     // [NEW] 지금 몬스터 수
  const animalCount = mobs.length - hostileCount;                         // [NEW] 지금 동물 수
  if (hostileCount < (night ? CONFIG.HOSTILE_CAP_NIGHT : CONFIG.HOSTILE_CAP_DAY)) { // [NEW] 몬스터가 모자라면
    const kind = night ? pickWeighted(NIGHT_SPAWN_TABLE) : 'spider';      // [NEW] 밤엔 섞어서, 낮엔 거미만
    const spot = findSpawnSpot(false);                                    // [NEW] 자리
    if (spot) spawnMob(kind, spot.x, spot.y, spot.z);                     // [NEW] 내보냅니다.
  }
  if (!night && animalCount < CONFIG.ANIMAL_CAP) {                        // [NEW] 낮에 동물이 모자라면
    const spot = findSpawnSpot(true);                                     // [NEW] 잔디 자리
    if (spot) spawnMob(pickWeighted(ANIMAL_TABLE), spot.x, spot.y, spot.z); // [NEW] 동물을 내보냅니다.
  }
}

/** [NEW] 게임 시작 때 주변에 동물 몇 마리를 미리 놓는다. */
export function spawnStartingAnimals() {
  for (let i = 0; i < 12 && mobs.length < 5; i++) {                       // [NEW] 5마리까지 (자리를 못 찾으면 그만)
    const spot = findSpawnSpot(true);                                     // [NEW] 잔디 자리
    if (spot) spawnMob(pickWeighted(ANIMAL_TABLE), spot.x, spot.y, spot.z); // [NEW] 자리를 찾았으면 동물을 놓습니다.
  }
}

// ----- [NEW] 맞기·쓰러지기 -----

/**
 * [NEW] 몹을 때린다. (플레이어 공격·화살·햇빛)
 * @param {object} mob - 맞은 몹
 * @param {number} damage - 줄어드는 체력
 * @param {THREE.Vector3|null} from - 때린 곳 (밀려나는 방향). null이면 밀리지 않음 (햇빛)
 */
export function hitMob(mob, damage = CONFIG.PLAYER_ATTACK_DAMAGE, from = state.position) {
  if (mob.dyingTime >= 0) return;                                         // [NEW] 이미 쓰러지는 중이면 무시
  mob.health -= damage;                                                   // [NEW] 체력을 줄이고
  mob.hurtTime = 0.3;                                                     // [NEW] 0.3초 동안 빨갛게
  if (from) {                                                             // [NEW] 때린 곳이 있으면
    const away = new THREE.Vector3(mob.position.x - from.x, 0, mob.position.z - from.z); // [NEW] 반대쪽으로
    if (away.lengthSq() < 0.0001) away.set(0, 0, 1);                      // [NEW] 겹쳤으면 아무 쪽으로
    mob.knockback.copy(away.normalize().multiplyScalar(CONFIG.MOB_KNOCKBACK_SPEED)); // [NEW] 밀려나는 속도
    if (mob.isOnGround) mob.velocityY = 4;                                // [NEW] 살짝 튀어 오름
    if (!mob.type.hostile) mob.fleeUntil = clock.elapsedTime + 5;         // [NEW] 동물은 5초 동안 도망
    if (mob.type.neutralByDay) mob.isAngry = true;                        // [NEW] 거미는 맞으면 화가 남
  }
  const volume = soundVolumeFor(mob);                                     // [NEW] 거리에 맞는 소리 크기
  if (mob.health > 0) { playEffect(mob.type.sounds.hurt, volume); return; } // [NEW] 살아 있으면 아픈 소리
  playEffect(mob.type.sounds.death, volume);                              // [NEW] 쓰러지는 소리
  mob.dyingTime = 0;                                                      // [NEW] 쓰러지기 시작 (옆으로 넘어짐)
}

/** [NEW] 쓰러진 몹이 물건을 떨어뜨리고 사라진다. */
function finishDeath(mob) {
  const { x, y, z } = mob.position;                                       // [NEW] 쓰러진 곳
  spawnColorParticles(x - 0.5, y + 0.3, z - 0.5, mob.type.color, 16);     // [NEW] 조각이 흩어지고
  spawnColorParticles(x - 0.5, y + 0.3, z - 0.5, 0xdddddd, 8);            // [NEW] 흰 연기
  mob.type.drops.forEach(([key, min, max, chance]) => {                   // [NEW] 떨어뜨릴 물건마다
    if (Math.random() > chance) return;                                   // [NEW] 확률에 안 걸리면 없음
    const count = min + Math.floor(Math.random() * (max - min + 1));      // [NEW] 개수 (min~max)
    const id = getIdByKey(key);                                           // [NEW] 이름 → 번호
    if (count > 0 && id !== null) spawnDrop(id, count, x, y + 0.5, z);    // [NEW] 땅에 떨어뜨립니다.
  });
  removeMob(mob);                                                         // [NEW] 사라집니다.
}

/** [NEW] 가까울수록 큰 소리 크기 (멀면 0) */
function soundVolumeFor(mob) {
  const distance = mob.position.distanceTo(state.position);               // [NEW] 거리
  return Math.max(0, 1 - distance / CONFIG.MOB_HEAR_DISTANCE);            // [NEW] 0~1
}

// ----- [NEW] 행동 -----

/** [NEW] 몹 눈높이에서 플레이어 눈까지 블록에 막히지 않았는지 (해골이 쏠 수 있는지) */
function canSeePlayer(mob) {
  const from = tempVector.set(mob.position.x, mob.position.y + mob.height * 0.85, mob.position.z); // [NEW] 몹 눈
  const toX = state.position.x; const toY = state.position.y + CONFIG.EYE_HEIGHT; const toZ = state.position.z; // [NEW] 플레이어 눈
  const distance = Math.hypot(toX - from.x, toY - from.y, toZ - from.z);  // [NEW] 거리
  const steps = Math.ceil(distance / 0.4);                                // [NEW] 0.4칸씩 확인
  for (let i = 1; i < steps; i++) {                                       // [NEW] 하나씩 돌며
    const t = i / steps;                                                  // [NEW] 진행 비율
    const blockId = getBlock(Math.floor(from.x + (toX - from.x) * t), Math.floor(from.y + (toY - from.y) * t), Math.floor(from.z + (toZ - from.z) * t)); // [NEW] 그 점의 블록
    if (isOpaque(blockId)) return false;                                  // [NEW] 막혔으면 못 봄
  }
  return true;                                                            // [NEW] 보임
}

/** [NEW] 머리 위로 하늘이 뚫려 있는지 (햇빛에 타는지 확인) */
function isUnderOpenSky(mob) {
  const x = Math.floor(mob.position.x);                                   // [NEW] 좌표를 정합니다.
  const z = Math.floor(mob.position.z);                                   // [NEW] 좌표를 정합니다.
  for (let y = Math.floor(mob.position.y + mob.height); y < CONFIG.WORLD_HEIGHT; y++) { // [NEW] 머리 위부터 꼭대기까지
    if (getBlock(x, y, z) !== BLOCK_ID.air) return false;                 // [NEW] 무엇이든 있으면 그늘
  }
  return true;                                                            // [NEW] 됐다고 알려 줍니다.
}

/** [NEW] 해골 궁수가 플레이어에게 화살을 쏜다. (멀수록 위로 조준해 포물선 보정) */
function shootAtPlayer(mob) {
  const from = new THREE.Vector3(mob.position.x, mob.position.y + 1.45, mob.position.z); // [NEW] 어깨 높이
  const target = new THREE.Vector3(state.position.x, state.position.y + 1.1, state.position.z); // [NEW] 플레이어 가슴
  const distance = from.distanceTo(target);                               // [NEW] 거리
  const speed = CONFIG.ARROW_MIN_SPEED + (CONFIG.ARROW_MAX_SPEED - CONFIG.ARROW_MIN_SPEED) * 0.5; // [NEW] 반쯤 당긴 속도
  const flightTime = distance / speed;                                    // [NEW] 날아가는 시간
  target.y += 0.5 * CONFIG.ARROW_GRAVITY * flightTime * flightTime;       // [NEW] 떨어지는 만큼 위로 조준
  const direction = target.sub(from).normalize();                         // [NEW] 쏠 방향
  direction.x += (Math.random() - 0.5) * 0.06;                            // [NEW] 살짝 빗나가게
  direction.y += (Math.random() - 0.5) * 0.04;                            // [NEW] 무작위로 정합니다.
  shootArrow(from, direction.normalize(), 0.5, { owner: mob, damage: mob.type.damage }); // [NEW] 쏩니다.
}

/**
 * [NEW] 이번 프레임에 걸어갈 방향과 빠르기를 정한다. (쫓기·쏘기·도망·어슬렁)
 * @returns {{dir: THREE.Vector3, speed: number, face: THREE.Vector3|null}}
 */
function decideMove(mob, toPlayer, distance, dt) {
  const type = mob.type;                                                  // [NEW] 종류
  const night = isNight();                                                // [NEW] 밤인지
  const isAggressive = type.hostile && (!type.neutralByDay || night || mob.isAngry); // [NEW] 공격할 마음이 있는지
  const flatDir = toPlayer.clone().normalize();                           // [NEW] 플레이어 쪽 방향 (수평)
  if (isAggressive && distance < CONFIG.MOB_FOLLOW_DISTANCE && !state.isGameOver) { // [NEW] 가까우면 쫓아옵니다.
    if (type.attack === 'ranged') {                                       // [NEW] 해골 궁수
      mob.strafeTimer -= dt;                                              // [NEW] 옆걸음 방향 바꾸기
      if (mob.strafeTimer <= 0) { mob.strafeSign *= -1; mob.strafeTimer = 2 + Math.random() * 2; } // [NEW] 무작위로 정합니다.
      if (distance > 12) return { dir: flatDir, speed: type.speed, face: flatDir }; // [NEW] 멀면 다가오고
      if (distance < 6) return { dir: flatDir.clone().negate(), speed: type.speed, face: flatDir }; // [NEW] 너무 가까우면 물러나고
      const side = new THREE.Vector3(-flatDir.z, 0, flatDir.x).multiplyScalar(mob.strafeSign); // [NEW] 옆 방향
      return { dir: side, speed: type.speed * 0.6, face: flatDir };       // [NEW] 적당하면 옆으로 움직이며 조준
    }
    const speed = type.speed * (night ? 1.2 : 1);                         // [NEW] 밤에는 조금 빠름
    return { dir: distance > type.stop ? flatDir : new THREE.Vector3(), speed, face: flatDir }; // [NEW] 가까이 올 때까지 다가옴
  }
  if (!type.hostile && clock.elapsedTime < mob.fleeUntil) {               // [NEW] 맞은 동물은 도망
    const away = flatDir.clone().negate();                                // [NEW] 반대쪽으로
    return { dir: away, speed: type.fleeSpeed, face: away };              // [NEW] 결과를 돌려줍니다.
  }
  mob.wanderTimer -= dt;                                                  // [NEW] 어슬렁거리기
  if (mob.wanderTimer <= 0) {                                             // [NEW] 때가 되면 새로 정함
    mob.wanderTimer = 2 + Math.random() * 4;                              // [NEW] 2~6초 동안
    if (Math.random() < 0.4) mob.wanderDir.set(0, 0, 0);                  // [NEW] 40%는 가만히
    else { const angle = Math.random() * Math.PI * 2; mob.wanderDir.set(Math.sin(angle), 0, Math.cos(angle)); } // [NEW] 아니면 아무 쪽으로
  }
  return { dir: mob.wanderDir, speed: type.speed * 0.6, face: mob.wanderDir.lengthSq() > 0 ? mob.wanderDir : null }; // [NEW] 천천히
}

/** [NEW] 다리·팔을 움직인다. (걸을 때만 흔들림) */
function animateMob(mob, isMoving, distance, dt) {
  mob.walkTime += isMoving ? dt : 0;                                      // [NEW] 걷는 동안만 시간이 흐름
  const swing = isMoving ? Math.sin(mob.walkTime * 8) * 0.6 : 0;         // [NEW] 흔드는 각도
  if (mob.kind === 'spider') {                                            // [NEW] 거미: 다리가 번갈아 앞뒤로
    mob.legs.forEach((leg, i) => { leg.rotation.y = leg.userData.baseY + (i % 2 ? swing : -swing) * 0.4; }); // [NEW] 하나씩 돌며
    return;                                                               // [NEW] 여기서 끝냅니다.
  }
  if (mob.legs.length === 4) {                                            // [NEW] 네 발: 대각선끼리 같이
    mob.legs.forEach((leg, i) => { leg.rotation.x = i === 0 || i === 3 ? swing : -swing; }); // [NEW] 하나씩 돌며
  } else {                                                                // [NEW] 두 발
    mob.legs[0].rotation.x = swing;                                       // [NEW] 왼다리
    mob.legs[1].rotation.x = -swing;                                      // [NEW] 오른다리
  }
  if (mob.kind === 'zombie') {                                            // [NEW] 좀비: 팔을 앞으로 내밀고 흔듦
    mob.arms[0].rotation.x = -Math.PI / 2.3 + swing * 0.15;               // [NEW] 왼팔을 앞으로 뻗고 흔들림
    mob.arms[1].rotation.x = -Math.PI / 2.3 - swing * 0.15;               // [NEW] 오른팔도
  } else if (mob.kind === 'skeleton') {                                   // [NEW] 해골: 가까우면 활을 겨눔
    const aiming = distance < 16 && mob.type.hostile;                     // [NEW] 가까우면 활을 겨눕니다.
    mob.arms[0].rotation.x = aiming ? -Math.PI / 2 : -swing * 0.5;        // [NEW] 활 든 팔
    mob.arms[1].rotation.x = aiming ? -Math.PI / 2.2 : swing * 0.5;       // [NEW] 시위 당기는 팔
  } else if (mob.kind === 'chicken') {                                    // [NEW] 닭: 떨어지거나 도망칠 때 날개를 파닥
    const flap = !mob.isOnGround || clock.elapsedTime < mob.fleeUntil ? Math.sin(clock.elapsedTime * 30) * 0.6 + 0.6 : 0; // [NEW] 공중이거나 도망칠 때 날개를 파닥임
    mob.arms[0].rotation.z = flap;                                        // [NEW] 왼날개
    mob.arms[1].rotation.z = -flap;                                       // [NEW] 오른날개
  }
}

/** [NEW] 몹 하나를 한 프레임 움직인다. */
function updateMob(mob, dt) {
  const type = mob.type;                                                  // [NEW] 종류
  if (mob.dyingTime >= 0) {                                               // [NEW] 쓰러지는 중이면
    mob.dyingTime += dt;                                                  // [NEW] 쓰러진 뒤 지난 시간
    mob.group.rotation.z = Math.min(Math.PI / 2, mob.dyingTime * 5);      // [NEW] 옆으로 넘어지고
    mob.materials.forEach((material) => material.emissive?.setRGB(0.6, 0, 0)); // [NEW] 빨갛게
    if (mob.dyingTime > 0.7) finishDeath(mob);                            // [NEW] 잠시 뒤 사라짐
    return;                                                               // [NEW] 여기서 끝냅니다.
  }
  const toPlayer = new THREE.Vector3(state.position.x - mob.position.x, 0, state.position.z - mob.position.z); // [NEW] 플레이어 쪽 수평
  const distance = toPlayer.length();                                     // [NEW] 수평 거리
  if (distance > CONFIG.MOB_DESPAWN_DISTANCE || mob.position.y < CONFIG.FALL_LIMIT_Y) { removeMob(mob); return; } // [NEW] 너무 멀거나 떨어지면 사라짐
  if (isBodyBlocked(mob.position, mob.width, mob.height)) mob.position.y = Math.floor(mob.position.y) + 1; // [NEW] 몸 안에 블록이 생기면 위로 빼 줌
  const plan = decideMove(mob, toPlayer, distance, dt);                   // [NEW] 어디로 갈지
  const knocked = mob.knockback.lengthSq() >= 1;                          // [NEW] 밀려나는 중인지
  const speed = plan.speed * (mob.isInWater ? 0.6 : 1);                   // [NEW] 물속은 느리게
  const move = knocked ? new THREE.Vector3() : plan.dir.clone().multiplyScalar(speed * dt); // [NEW] 이번 프레임 이동
  move.addScaledVector(mob.knockback, dt);                                // [NEW] 밀림도 더함
  mob.knockback.multiplyScalar(Math.max(0, 1 - dt * 8));                  // [NEW] 밀림은 금방 줄어듦
  const before = mob.position.clone();                                    // [NEW] 움직이기 전
  moveBodyWithPhysics(mob, move, dt);                                     // [NEW] 중력·충돌
  const moved = Math.hypot(mob.position.x - before.x, mob.position.z - before.z); // [NEW] 실제 움직인 거리
  const isBlocked = move.lengthSq() > 0 && moved < move.length() * 0.5;   // [NEW] 벽에 막혔는지
  if (isBlocked && type.climbs) mob.velocityY = 3;                        // [NEW] 거미는 벽을 타고 오름
  else if (isBlocked && mob.isOnGround) mob.velocityY = CONFIG.JUMP_POWER; // [NEW] 아니면 뛰어 넘음 (1칸 턱)
  if (mob.isInWater) mob.velocityY = Math.max(mob.velocityY, isBlocked ? CONFIG.JUMP_POWER * 0.9 : 1.5); // [NEW] 물에서는 떠서 헤엄
  if (type.slowFall) mob.velocityY = Math.max(mob.velocityY, -2.5);       // [NEW] 닭은 날개로 천천히 내려옴
  if (plan.face && plan.face.lengthSq() > 0) mob.group.rotation.y = Math.atan2(plan.face.x, plan.face.z); // [NEW] 가는(보는) 쪽을 봄 (모델 앞이 +z)
  const heightGap = Math.abs(state.position.y - mob.position.y);          // [NEW] 높이 차이
  const isAggressive = type.hostile && (!type.neutralByDay || isNight() || mob.isAngry); // [NEW] 공격할 마음
  mob.attackCooldown = Math.max(0, mob.attackCooldown - dt);              // [NEW] 공격 쉬는 시간
  if (isAggressive && type.attack === 'melee' && distance < type.reach && heightGap < 1.5 && mob.attackCooldown <= 0) { // [NEW] 가까이 닿으면
    damagePlayer(type.damage, mob.position, `${type.name}에게 쓰러졌어요`); // [NEW] 플레이어가 다칩니다.
    mob.attackCooldown = 1;                                               // [NEW] 1초 쉼
  }
  mob.leapCooldown = Math.max(0, mob.leapCooldown - dt);                  // [NEW] 거미 덮치기 쉬는 시간
  if (mob.kind === 'spider' && isAggressive && distance < 4 && distance > 1.5 && mob.isOnGround && mob.leapCooldown <= 0) { // [NEW] 거미가 가까우면
    mob.velocityY = 6;                                                    // [NEW] 뛰어올라
    mob.knockback.copy(toPlayer).normalize().multiplyScalar(6);           // [NEW] 플레이어 쪽으로 덮침 (밀림 값을 앞쪽으로 씀)
    mob.leapCooldown = 2.5;                                               // [NEW] 2.5초 쉼
  }
  if (type.attack === 'ranged' && isAggressive) {                         // [NEW] 해골 궁수
    mob.shootTimer -= dt;                                                 // [NEW] 쏘기 간격
    if (mob.shootTimer <= 0 && distance < 16 && !state.isGameOver && canSeePlayer(mob)) { // [NEW] 보이고 가까우면
      shootAtPlayer(mob);                                                 // [NEW] 쏩니다.
      mob.shootTimer = CONFIG.SKELETON_SHOOT_SECONDS * (0.8 + Math.random() * 0.4); // [NEW] 다음 간격
    }
  }
  updateBurning(mob, dt);                                                 // [NEW] 햇빛에 타는지
  mob.hurtTime = Math.max(0, mob.hurtTime - dt);                          // [NEW] 번쩍임 시간
  const flicker = mob.isBurning ? 0.35 + Math.sin(clock.elapsedTime * 25) * 0.15 : 0; // [NEW] 타는 중이면 주황으로 일렁임
  mob.materials.forEach((material) => material.emissive?.setRGB(mob.hurtTime > 0 ? 0.6 : flicker, mob.hurtTime > 0 ? 0 : flicker * 0.45, 0)); // [NEW] 맞으면 빨강, 타면 주황
  mob.idleIn -= dt;                                                       // [NEW] 울음 간격
  if (mob.idleIn <= 0) {                                                  // [NEW] 때가 되면
    mob.idleIn = CONFIG.MOB_SOUND_SECONDS * (0.5 + Math.random());        // [NEW] 다음 간격
    const volume = soundVolumeFor(mob);                                   // [NEW] 가까울수록 크게
    if (volume > 0) playEffect(type.sounds.idle, volume);                 // [NEW] 들리는 거리면 소리
  }
  animateMob(mob, moved > dt * 0.2, distance, dt);                        // [NEW] 다리·팔 움직임
}

/** [NEW] 좀비·해골이 낮에 하늘 아래 있으면 1초마다 탄다. (비가 오면 안 탐) */
function updateBurning(mob, dt) {
  mob.burnTimer -= dt;                                                    // [NEW] 1초마다 확인
  if (mob.burnTimer > 0) return;                                          // [NEW] 조건이 맞지 않으면 끝냅니다.
  mob.burnTimer = 1;                                                      // [NEW] 1초마다 탐
  mob.isBurning = mob.type.burns && !isNight() && !isRaining() && !mob.isInWater && isUnderOpenSky(mob); // [NEW] 탈 조건
  if (!mob.isBurning) return;                                             // [NEW] 조건이 맞지 않으면 끝냅니다.
  spawnColorParticles(mob.position.x - 0.5, mob.position.y + mob.height * 0.6, mob.position.z - 0.5, 0xff8a1e, 4); // [NEW] 불꽃 조각
  playEffect('fizz', soundVolumeFor(mob) * 0.6);                          // [NEW] 치익
  hitMob(mob, CONFIG.SUN_BURN_DAMAGE, null);                              // [NEW] 체력이 줄어듦 (밀리지 않음)
}

/**
 * [NEW] 모든 몹을 움직이고, 모자라면 새로 내보낸다. (매 프레임)
 * @param {number} dt - 흐른 시간(초)
 */
export function updateMobs(dt) {
  if (!state.isPlaying) return;                                           // [NEW] 멈춘 동안에는 몹도 멈춤
  spawnTimer -= dt;                                                       // [NEW] 등장 간격
  if (spawnTimer <= 0) { spawnTimer = CONFIG.MOB_SPAWN_SECONDS; trySpawn(); } // [NEW] 때가 되면 하나씩
  [...mobs].forEach((mob) => updateMob(mob, dt));                         // [NEW] 복사본으로 돎 (도는 중에 지워져도 안전)
}

/**
 * [NEW] 점이 어떤 몹 몸 안에 있는지 찾는다. (화살 맞음)
 * @param {THREE.Vector3} point - 확인할 점
 * @param {object} [ignore] - 빼고 볼 몹 (화살을 쏜 해골)
 */
export function findMobAt(point, ignore = null) {
  return mobs.find((mob) => {                                             // [NEW] 몹 중에서
    if (mob === ignore || mob.dyingTime >= 0) return false;               // [NEW] 쏜 몹·쓰러지는 몹은 빼고
    const half = mob.width / 2 + 0.1;                                     // [NEW] 몸 폭 절반 (조금 넉넉히)
    return Math.abs(point.x - mob.position.x) < half && Math.abs(point.z - mob.position.z) < half // [NEW] 좌우·앞뒤가 몸 안이고
      && point.y > mob.position.y && point.y < mob.position.y + mob.height + 0.1; // [NEW] 발부터 머리까지
  });
}

/**
 * [NEW] 물체(맞은 상자)가 어느 몹의 것인지 찾는다. (조준)
 * @param {THREE.Object3D} object - 광선에 맞은 물체
 */
export function findMobByObject(object) {
  return mobs.find((mob) => {                                             // [NEW] 몹 중에서
    for (let current = object; current; current = current.parent) {       // [NEW] 부모를 따라 올라가며
      if (current === mob.group) return mob.dyingTime < 0;                // [NEW] 그 몹의 그룹이면 (쓰러지는 중은 빼고)
    }
    return false;                                                         // [NEW] 안 된다고 알려 줍니다.
  });
}
