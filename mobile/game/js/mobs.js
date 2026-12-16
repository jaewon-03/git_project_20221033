/**
 * mobs.js  새 파일 (예전 zombies.js를 넓힘)
 * 역할: 몬스터(좀비·해골 궁수·동굴 거미, 지옥의 도깨비·불씨 정령·용암 방울, 공허의 그림자 방랑자)와 동물(돼지·닭·양·소)을 만들고, 움직이고, 맞으면 쓰러뜨린다.
 *       밤에는 몬스터가 나타나고, 낮에는 동물이 풀밭에 나타난다. 좀비·해골은 햇빛을 받으면 탄다.
 *       쓰러뜨리면 물건(고기·깃털·양털·실·화살)을 떨어뜨린다.
 * 사용처: main.js(매 프레임), interaction.js(조준·때리기), arrows.js(화살 맞음), health.js(다시 시작), debug.js(수)
 * NOTE: 모습은 상자 몇 개로 직접 만들고 색도 직접 정했다. 다른 게임의 캐릭터 그림·이름은 쓰지 않는다.
 * PERF: 상자 모양(geometry)은 크기별로 한 번만 만들어 모두 같이 쓴다. 재질은 맞았을 때 빨갛게 하려고 몹마다 만들고, 사라질 때 dispose 한다.
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { getRules } from './difficulty.js'; // [NEW] 난이도 배율
import { scene, clock } from './scene.js'; // 3D 무대(scene.js)에서 가져옵니다.
import { BLOCK_ID, isLiquid, isOpaque } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다.
import { getBlock, findSurfaceY } from './world.js'; // 세계 데이터(world.js)에서 가져옵니다.
import { isBodyBlocked, moveBodyWithPhysics, isPointInLava } from './physics.js'; // 물리(physics.js)에서 가져옵니다.
import { damagePlayer } from './health.js'; // 체력(health.js)에서 가져옵니다.
import { spawnColorParticles } from './particles.js'; // 조각(particles.js)에서 가져옵니다.
import { playEffect } from './audio.js'; // 소리(audio.js)에서 가져옵니다.
import { isNight } from './sky.js'; // 낮과 밤(sky.js)에서 가져옵니다.
import { isRaining } from './weather.js'; // 날씨(weather.js)에서 가져옵니다.
import { shootArrow } from './arrows.js'; // 화살(arrows.js)에서 가져옵니다.
import { spawnDrop } from './drops.js'; // 떨어진 물건(drops.js)에서 가져옵니다.
import { getIdByKey, buildItemGeometry, toolMaterial, ITEM_ID } from './items.js'; // 물건(items.js)에서 가져옵니다.
import { spawnXpOrbs } from './survival.js'; // 경험치 구슬(survival.js)에서 가져옵니다.
import { useEntityLight, createLightUniform } from './lightShader.js'; // 빛 재질(lightShader.js)에서 가져옵니다.
import { updateBodyLight } from './lighting.js'; // 칸마다 빛(lighting.js)에서 가져옵니다.
import { getLightLevels } from './lighting.js'; // 칸의 빛(lighting.js)에서 가져옵니다.
import { explode } from './explosions.js'; // 폭발(explosions.js)에서 가져옵니다.
import { shootBall, teleportRandomly } from './projectiles.js'; // 불덩이·순간 이동(projectiles.js)에서 가져옵니다.
import { buildDragon, buildManta, buildMantaling, buildMantaOrb, updateBoss, scaleBossDamage } from './boss.js'; // [NEW] 공허의 섬 보스
import { buildVillager, getWayHome, isTrading } from './villagers.js'; // [NEW] 마을 주민
import { updateAnimal, getAnimalGoal } from './animals.js'; // [NEW] 동물 기르기
import { getSelectedItemId } from './inventory.js'; // [NEW] 손에 든 물건 (먹이면 동물이 따라옴)

// 종류별 성질. hostile: 몬스터인지 / neutralByDay: 낮에는 먼저 때리지 않음 / burns: 햇빛에 탐 / drops: [이름, 최소, 최대, 확률]
const MOB_TYPES = {
  zombie: { name: '좀비', hostile: true, burns: true, attack: 'melee', health: CONFIG.ZOMBIE_HEALTH, speed: CONFIG.ZOMBIE_SPEED, damage: CONFIG.ZOMBIE_DAMAGE, reach: CONFIG.ZOMBIE_HIT_DISTANCE, stop: CONFIG.ZOMBIE_STOP_DISTANCE, width: 0.6, height: 1.9, color: 0x7d9a6a, sounds: { idle: 'zombieGroan', hurt: 'zombieHurt', death: 'zombieDeath' }, drops: [['ironIngot', 1, 1, 0.06], ['coal', 1, 1, 0.2]], build: buildZombie }, // 느리게 따라와 때림
  skeleton: { name: '해골 궁수', hostile: true, burns: true, attack: 'ranged', health: 20, speed: 1.7, damage: CONFIG.SKELETON_ARROW_DAMAGE, width: 0.6, height: 1.9, color: 0xd8d6cc, sounds: { idle: 'skeletonRattle', hurt: 'skeletonHurt', death: 'mobDeath' }, drops: [['arrow', 1, 3, 1], ['stick', 0, 1, 1]], build: buildSkeleton }, // 거리를 두고 화살을 쏨
  spider: { name: '동굴 거미', hostile: true, neutralByDay: true, attack: 'melee', climbs: true, health: 16, speed: 2.6, damage: 8, reach: 1.25, stop: 1, width: 0.95, height: 0.8, color: 0x3a2f2a, sounds: { idle: 'spiderHiss', hurt: 'spiderHurt', death: 'mobDeath' }, drops: [['string', 0, 2, 1]], build: buildSpider }, // 빠르고 벽을 탐, 덮쳐 뛰어듦
  boomcap: { name: '폭탄 버섯', hostile: true, attack: 'explode', health: 20, speed: 2, stop: 1.2, width: 0.7, height: 1.35, color: 0xc0392b, sounds: { idle: 'boomcapIdle', hurt: 'boomcapHurt', death: 'mobDeath' }, drops: [['blastPowder', 1, 2, 1]], build: buildBoomcap }, // 가까이 오면 부풀어 터지는 버섯
  goblin: { name: '도깨비', hostile: true, neutral: true, fireproof: true, attack: 'melee', health: 24, speed: 2.3, damage: 13, reach: 1.4, stop: 1.1, width: 0.65, height: 1.95, color: 0xc4573a, sounds: { idle: 'goblinGrunt', hurt: 'goblinHurt', death: 'mobDeath' }, drops: [['goldNugget', 1, 4, 1], ['goldIngot', 1, 1, 0.12], ['rawMeat', 0, 1, 0.4]], build: buildGoblin }, // 건드리지 않으면 얌전함. 한 명을 때리면 떼로 화남. 금을 주면 물건으로 바꿔 줌
  ember: { name: '불씨 정령', hostile: true, fireproof: true, attack: 'fireball', flies: true, health: 20, speed: 1.8, damage: 10, width: 0.7, height: 1.6, color: 0xffa52a, sounds: { idle: 'emberHum', hurt: 'emberHurt', death: 'mobDeath' }, drops: [['flameRod', 0, 2, 1], ['glowDust', 0, 2, 0.6]], build: buildEmber }, // 떠다니며 불덩이를 세 발씩 쏨
  lavablob: { name: '용암 방울', hostile: true, fireproof: true, attack: 'melee', hops: true, health: 18, speed: 4.2, damage: 10, reach: 1.15, stop: 0.3, width: 0.9, height: 0.85, color: 0xd2480e, sounds: { idle: 'blobSquish', hurt: 'blobSquish', death: 'mobDeath' }, drops: [['emberJelly', 0, 2, 1]], build: buildLavablob }, // 통통 튀며 다가옴
  wanderer: { name: '그림자 방랑자', hostile: true, neutral: true, teleports: true, attack: 'melee', health: 40, speed: 3.6, damage: 16, reach: 1.6, stop: 1.1, width: 0.6, height: 2.75, color: 0x2a2440, sounds: { idle: 'wandererHum', hurt: 'wandererHurt', death: 'mobDeath' }, drops: [['voidPearl', 0, 1, 1]], build: buildWanderer }, // 눈을 마주치면 화를 냄. 순간 이동함
  dragon: { name: '공허 용', hostile: true, fireproof: true, attack: 'boss', health: CONFIG.BOSS_HEALTH, speed: 0, damage: 20, width: 4, height: 2.9, color: 0x5af0d0, sounds: { idle: 'bossRoar', hurt: 'bossHurt', death: 'bossRoar' }, drops: [], build: buildDragon }, // 공허의 섬 보스 (움직임은 boss.js)
  manta: { name: '공허 가오리', hostile: true, fireproof: true, attack: 'boss', health: CONFIG.MANTA_HEALTH, speed: 0, damage: 16, width: 3.6, height: 1.9, color: 0x5af0d0, sounds: { idle: 'bossRoar', hurt: 'bossHurt', death: 'bossRoar' }, drops: [], build: buildManta }, // 바깥 섬 보스 (움직임은 boss.js)
  mantaling: { name: '꼬마 가오리', hostile: true, attack: 'fireball', flies: true, isBossPart: true, ball: { color: 0x5af0d0, reason: '꼬마 가오리의 물빛 구슬에 맞았어요' }, health: 14, speed: 2.6, damage: 7, width: 0.9, height: 0.8, color: 0x3b3670, sounds: { idle: 'wandererHum', hurt: 'wandererHurt', death: 'mobDeath' }, drops: [['glowDust', 1, 2, 0.6]], build: buildMantaling }, // [NEW] 공허 가오리가 부르는 부하
  mantaorb: { name: '보호 구슬', hostile: true, attack: 'orb', isBossPart: true, health: 8, speed: 0, width: 0.95, height: 0.95, color: 0x5af0d0, sounds: { idle: 'shieldBlock', hurt: 'shieldBlock', death: 'starHit' }, drops: [], build: buildMantaOrb }, // [NEW] 가오리를 지키는 구슬 (움직임은 boss.js)
  villager: { name: '주민', hostile: false, health: 20, speed: 1, fleeSpeed: 2.7, width: 0.6, height: 1.9, color: 0xc98a5a, sounds: { idle: 'villagerHum', hurt: 'animalHurt', death: 'mobDeath' }, drops: [], build: buildVillager }, // [NEW] 마을 주민 (거래)
  pig: { name: '돼지', hostile: false, health: 10, speed: 1.1, fleeSpeed: 2.8, width: 0.8, height: 0.9, color: 0xf0a3ab, sounds: { idle: 'pigOink', hurt: 'animalHurt', death: 'mobDeath' }, drops: [['rawMeat', 1, 3, 1]], build: buildPig }, // 날고기
  chicken: { name: '닭', hostile: false, slowFall: true, health: 4, speed: 1, fleeSpeed: 2.6, width: 0.45, height: 0.7, color: 0xf4f4f0, sounds: { idle: 'chickenCluck', hurt: 'animalHurt', death: 'mobDeath' }, drops: [['feather', 0, 2, 1], ['rawMeat', 1, 1, 1]], build: buildChicken }, // 깃털·날고기
  cow: { name: '소', hostile: false, health: 10, speed: 0.95, fleeSpeed: 2.4, width: 0.9, height: 1.4, color: 0x4a3426, sounds: { idle: 'cowMoo', hurt: 'animalHurt', death: 'mobDeath' }, drops: [['leather', 0, 2, 1], ['rawMeat', 1, 3, 1]], build: buildCow }, // 가죽·날고기
  sheep: { name: '양', hostile: false, health: 8, speed: 1, fleeSpeed: 2.5, width: 0.9, height: 1.25, color: 0xecece6, sounds: { idle: 'sheepBaa', hurt: 'animalHurt', death: 'mobDeath' }, drops: [['wool', 1, 2, 1], ['rawMeat', 0, 1, 1]], build: buildSheep }, // 양털
};
const NIGHT_SPAWN_TABLE = [['zombie', 0.36], ['skeleton', 0.25], ['spider', 0.17], ['boomcap', 0.17], ['wanderer', 0.05]]; // 밤과 어두운 동굴에 나타나는 몬스터 비율 (방랑자는 드묾)
const HELL_SPAWN_TABLE = [['goblin', 0.5], ['ember', 0.25], ['lavablob', 0.25]]; // 지옥 몬스터 비율
const ANIMAL_TABLE = [['pig', 0.27], ['cow', 0.25], ['sheep', 0.25], ['chicken', 0.23]]; // 동물 비율 소 추가

export const mobs = [];                     // 지금 세계에 있는 몬스터·동물 목록
let spawnTimer = 0;                         // 다음 등장까지 남은 시간(초)
const boxCache = new Map();                 // 크기 → 상자 모양 (한 번 만들면 다시 씀)
const tempVector = new THREE.Vector3();     // 계산용 (계속 다시 씀)

// ----- 모습 만들기 (발 위치가 원점, 얼굴이 +z 쪽) -----

/** 크기별 상자 모양을 한 번만 만든다. */
function getBox(width, height, depth) {
  const key = `${width},${height},${depth}`;                              // 크기 이름표
  if (!boxCache.has(key)) boxCache.set(key, new THREE.BoxGeometry(width, height, depth)); // 처음이면 만듭니다.
  return boxCache.get(key);                                               // 결과를 돌려줍니다.
}

/** 모습 만들기 도구: 재질을 몹마다 만들어 목록에 모으고, 상자를 붙인다. */
export function createBuilder() {
  const group = new THREE.Group();                                        // 몹 전체 묶음
  const materials = [];                                                   // 이 몹의 재질 (빨갛게·dispose 하려고 모음)
  const light = createLightUniform();                          // 이 몹이 서 있는 자리의 빛 (몹마다 하나)
  const material = (color, glow = false) => {                             // 재질 하나
    const made = glow ? new THREE.MeshBasicMaterial({ color }) : new THREE.MeshLambertMaterial({ color }); // 눈은 빛나게(빛 영향 없음)
    if (!glow) useEntityLight(made, light);                     // 빛나는 눈만 빼고 자리의 빛을 받습니다.
    materials.push(made);                                                 // 모아 두고
    return made;                                                          // 결과를 돌려줍니다.
  };
  const box = (parent, size, color, x, y, z) => {                         // 상자 하나 붙이기
    const mesh = new THREE.Mesh(getBox(...size), typeof color === 'number' ? material(color) : color); // 색이나 재질로
    mesh.position.set(x, y, z);                                           // 위치
    parent.add(mesh);                                                     // 붙이고
    return mesh;                                                          // 결과를 돌려줍니다.
  };
  const pivot = (parent, x, y, z) => {                                    // 돌아가는 축(어깨·엉덩이)
    const joint = new THREE.Group();                                      // 관절(돌아가는 축)
    joint.position.set(x, y, z);                                          // 관절 자리
    parent.add(joint);                                                    // 몸에 붙입니다.
    return joint;                                                         // 결과를 돌려줍니다.
  };
  return { group, materials, light, material, box, pivot };                      // 결과를 돌려줍니다.
}

/** 좀비: 초록 피부, 낡은 갈색 웃옷, 노란 눈, 팔을 앞으로 내밂 */
function buildZombie() {
  const { group, materials, light, material, box, pivot } = createBuilder();     // 상자 만들기 도구
  const skin = material(0x7d9a6a);                                        // 피부
  const pants = material(0x3b3f4a);                                       // 바지
  const legs = [-0.13, 0.13].map((x) => { const leg = pivot(group, x, 0.7, 0); box(leg, [0.22, 0.7, 0.22], pants, 0, -0.35, 0); return leg; }); // 다리 둘
  box(group, [0.5, 0.7, 0.28], 0x6b4f3a, 0, 1.05, 0);                     // 몸통 (웃옷)
  const head = pivot(group, 0, 1.4, 0);                                   // 목 관절 (머리가 따로 돌아 플레이어를 봄)
  box(head, [0.5, 0.5, 0.5], skin, 0, 0.25, 0);                           // 머리 목 관절에 붙임
  const eye = material(0xffd23a, true);                                   // 빛나는 노란 눈
  [-0.11, 0.11].forEach((x) => box(head, [0.1, 0.07, 0.02], eye, x, 0.3, 0.26)); // 눈 둘 머리와 같이 움직임
  const arms = [-0.36, 0.36].map((x) => { const arm = pivot(group, x, 1.35, 0); box(arm, [0.22, 0.7, 0.22], skin, 0, -0.35, 0); return arm; }); // 팔 둘
  return { group, materials, light, legs, arms, head };                          // 결과를 돌려줍니다. 머리도
}

/** 폭탄 버섯: 크림색 기둥 몸에 점박이 빨간 갓, 짧은 발 두 개 */
function buildBoomcap() {
  const { group, materials, light, material, box, pivot } = createBuilder(); // 조립 도구
  const stem = material(0xeadfc6);                              // 기둥 색
  const cap = material(0xc0392b);                               // 갓 색
  const dots = material(0xfff4dc);                              // 점 색
  const legs = [-0.14, 0.14].map((x) => { const leg = pivot(group, x, 0.2, 0); box(leg, [0.2, 0.2, 0.26], 0x8a6a4c, 0, -0.1, 0.02); return leg; }); // 짧은 발
  box(group, [0.44, 0.6, 0.44], stem, 0, 0.5, 0);               // 기둥 몸
  const head = pivot(group, 0, 0.78, 0);                        // 갓이 붙는 자리 (까딱거림)
  box(head, [0.86, 0.24, 0.86], cap, 0, 0.12, 0);               // 넓은 갓
  box(head, [0.6, 0.18, 0.6], cap, 0, 0.32, 0);                 // 갓 윗단
  box(head, [0.16, 0.1, 0.16], 0x4a3a2c, 0, 0.45, 0);           // 심지
  [[0.28, 0.14, 0.43], [-0.22, 0.1, 0.43], [0.43, 0.12, -0.1], [-0.43, 0.14, 0.12], [0.1, 0.12, -0.43]].forEach(([x, y, z]) => box(head, [Math.abs(x) > 0.4 ? 0.03 : 0.14, 0.12, Math.abs(z) > 0.4 ? 0.03 : 0.14], dots, x, y, z)); // 옆면 점
  [[0.14, 0.42, 0.12], [-0.16, 0.42, -0.1]].forEach(([x, y, z]) => box(head, [0.14, 0.02, 0.14], dots, x, y, z)); // 윗면 점
  const eye = material(0x2a2030);                               // 눈
  [-0.1, 0.1].forEach((x) => box(group, [0.08, 0.14, 0.02], eye, x, 0.58, 0.225)); // 세로로 긴 눈
  box(group, [0.12, 0.04, 0.02], eye, 0, 0.42, 0.225);          // 작은 입
  return { group, materials, light, legs, arms: [], head, headLimit: 0.5, fuse: 0 }; // fuse: 부푼 시간
}

/** 해골 궁수: 가는 뼈, 남색 낡은 두건, 푸른 눈빛, 활을 듦 */
function buildSkeleton() {
  const { group, materials, light, material, box, pivot } = createBuilder();     // 상자 만들기 도구
  const bone = material(0xd8d6cc);                                        // 뼈색
  const legs = [-0.1, 0.1].map((x) => { const leg = pivot(group, x, 0.7, 0); box(leg, [0.12, 0.7, 0.12], bone, 0, -0.35, 0); return leg; }); // 가는 다리
  box(group, [0.42, 0.7, 0.2], bone, 0, 1.05, 0);                         // 갈비뼈 몸통
  box(group, [0.46, 0.36, 0.24], 0x2c3550, 0, 1.25, -0.01);               // 남색 망토 (어깨)
  const head = pivot(group, 0, 1.42, 0);                                  // 목 관절
  box(head, [0.46, 0.46, 0.46], bone, 0, 0.23, 0);                        // 머리뼈 목 관절에 붙임
  box(head, [0.52, 0.2, 0.52], 0x2c3550, 0, 0.46, -0.02);                 // 두건 윗부분
  const eye = material(0x7fd4ff, true);                                   // 푸른 눈빛
  [-0.1, 0.1].forEach((x) => box(head, [0.1, 0.08, 0.02], eye, x, 0.26, 0.24)); // 눈 둘
  box(head, [0.2, 0.05, 0.02], 0x3a3a3a, 0, 0.11, 0.24);                  // 이 (어두운 줄)
  const arms = [-0.29, 0.29].map((x) => { const arm = pivot(group, x, 1.35, 0); box(arm, [0.12, 0.7, 0.12], bone, 0, -0.35, 0); return arm; }); // 가는 팔
  const bowMaterial = toolMaterial.clone();                              // 손에 든 도구 재질을 베껴
  useEntityLight(bowMaterial, light);                                    // 해골이 선 자리의 빛을 받게 하고
  materials.push(bowMaterial);                                           // 없앨 때 같이 정리되게 넣습니다.
  const bow = new THREE.Mesh(buildItemGeometry(ITEM_ID.bow), bowMaterial); // 손에 든 활
  bow.position.set(0, -0.68, 0.08);                                       // 왼손 끝
  bow.rotation.set(0, -Math.PI / 2, Math.PI / 4);                         // 세워서 듦
  bow.scale.setScalar(0.8);                                               // 조금 작게
  arms[0].add(bow);                                                       // 왼팔에 붙입니다.
  return { group, materials, light, legs, arms, head };                          // 결과를 돌려줍니다. 머리도
}

/** 동굴 거미: 납작한 몸, 다리 8개, 빨간 눈 4개 */
function buildSpider() {
  const { group, materials, light, material, box, pivot } = createBuilder();     // 상자 만들기 도구
  const shell = material(0x3a2f2a);                                       // 짙은 갈색 몸
  box(group, [0.9, 0.55, 0.85], shell, 0, 0.5, -0.45);                    // 뒤쪽 큰 배
  box(group, [0.5, 0.06, 0.7], 0x6a4a2a, 0, 0.78, -0.45);                 // 배 위 무늬 (밝은 줄)
  const head = pivot(group, 0, 0.45, 0);                                  // 머리가슴 관절
  box(head, [0.55, 0.42, 0.5], shell, 0, 0, 0.2);                         // 앞쪽 머리가슴 관절에 붙임
  const eye = material(0xff3030, true);                                   // 빛나는 빨간 눈
  [[-0.14, 0.1], [0.14, 0.1], [-0.08, 0.02], [0.08, 0.02]].forEach(([x, y]) => box(head, [0.07, 0.07, 0.02], eye, x, y, 0.46)); // 눈 넷 머리와 같이
  const legs = [];                                                        // 다리 8개
  [-1, 1].forEach((side) => {                                             // 왼쪽·오른쪽
    [0.35, 0.18, 0.01, -0.16].forEach((z, i) => {                         // 앞에서 뒤로 4쌍
      const leg = pivot(group, side * 0.26, 0.5, z);                      // 몸 옆 축
      const mesh = box(leg, [0.75, 0.07, 0.07], shell, side * 0.37, 0, 0); // 옆으로 뻗은 다리
      mesh.rotation.z = side * -0.55;                                     // 아래로 꺾어 땅을 짚음
      leg.rotation.y = side * (i - 1.5) * 0.35;                           // 앞다리는 앞으로, 뒷다리는 뒤로 퍼짐
      leg.userData.baseY = leg.rotation.y;                                // 원래 각도 기억 (걷는 동작)
      legs.push(leg);                                                     // 목록에 넣습니다.
    });
  });
  return { group, materials, light, legs, arms: [], head, headLimit: 0.35 };     // 결과를 돌려줍니다. 거미 머리는 조금만 돎
}

/** 도깨비: 붉은 살갗, 이마의 뿔 하나, 줄무늬 바지, 울퉁불퉁한 방망이 */
function buildGoblin() {
  const { group, materials, light, material, box, pivot } = createBuilder(); // 상자 만들기 도구
  const skin = material(0xc4573a);                              // 붉은 살갗
  const pants = material(0xd8a832);                             // 노란 바지
  const stripe = material(0x3a2a1a);                            // 바지 줄무늬·머리카락
  const legs = [-0.14, 0.14].map((x) => {                       // 다리 둘
    const leg = pivot(group, x, 0.7, 0);                        // 엉덩이 관절
    box(leg, [0.25, 0.4, 0.27], pants, 0, -0.18, 0);            // 바지
    box(leg, [0.26, 0.06, 0.28], stripe, 0, -0.2, 0);           // 줄무늬
    box(leg, [0.2, 0.34, 0.22], skin, 0, -0.53, 0);             // 종아리
    return leg;                                                 // 결과
  });
  box(group, [0.56, 0.68, 0.34], skin, 0, 1.04, 0);             // 몸통
  box(group, [0.58, 0.12, 0.36], pants, 0, 0.74, 0);            // 허리춤
  const head = pivot(group, 0, 1.4, 0);                         // 목 관절
  box(head, [0.5, 0.48, 0.48], skin, 0, 0.24, 0);               // 머리
  box(head, [0.54, 0.16, 0.52], stripe, 0, 0.48, -0.02);        // 더벅머리
  box(head, [0.12, 0.24, 0.12], 0xf2e6c4, 0, 0.64, 0.12);       // 이마의 뿔
  const eye = material(0xfff2a0, true);                         // 빛나는 눈
  [-0.12, 0.12].forEach((x) => { box(head, [0.1, 0.08, 0.02], eye, x, 0.28, 0.25); box(head, [0.06, 0.1, 0.04], 0xf2e6c4, x * 0.9, 0.06, 0.25); }); // 눈과 아래 엄니
  const arms = [-0.39, 0.39].map((x) => { const arm = pivot(group, x, 1.34, 0); box(arm, [0.21, 0.68, 0.22], skin, 0, -0.32, 0); return arm; }); // 팔 둘
  const club = pivot(arms[1], 0, -0.62, 0.1);                   // 오른손의 방망이
  club.rotation.x = Math.PI / 2;                                // 앞으로 듦
  box(club, [0.1, 0.4, 0.1], 0x7a5230, 0, 0.1, 0);              // 손잡이
  box(club, [0.2, 0.46, 0.2], 0x94683e, 0, 0.5, 0);             // 굵은 끝
  [[0.12, 0.42, 0], [-0.12, 0.58, 0], [0, 0.5, 0.12], [0, 0.6, -0.12]].forEach(([x, y, z]) => box(club, [0.06, 0.06, 0.06], 0xd8d2c0, x, y, z)); // 혹
  return { group, materials, light, legs, arms, head };         // 결과
}

/** 불씨 정령: 빛나는 불씨 둘레를 부러진 쇠고리 조각이 돎 */
function buildEmber() {
  const { group, materials, light, material, box, pivot } = createBuilder(); // 상자 만들기 도구
  const glow = material(0xffc23a, true);                        // 빛나는 노랑
  const core = material(0xff7a1a, true);                        // 주황 불씨
  const iron = material(0x4a3430);                              // 그을린 쇠
  const head = pivot(group, 0, 1.15, 0);                        // 불씨 (머리)
  box(head, [0.5, 0.5, 0.5], core, 0, 0, 0);                    // 겉
  box(head, [0.34, 0.2, 0.34], glow, 0, 0.32, 0);               // 위로 타는 불꽃
  box(head, [0.16, 0.16, 0.16], glow, 0.05, 0.48, 0);           // 불꽃 끝
  [-0.12, 0.12].forEach((x) => box(head, [0.1, 0.12, 0.03], iron, x, 0.04, 0.25)); // 검은 눈
  const rings = [[0.95, 0.42, 1], [0.5, 0.3, -1]].map(([y, radius, spin]) => { // 위아래 두 고리
    const ring = pivot(group, 0, y, 0);                         // 고리 축
    for (let i = 0; i < 4; i++) {                               // 네 조각
      const angle = (i / 4) * Math.PI * 2;                      // 각도
      const piece = box(ring, [0.14, 0.34, 0.1], i % 2 ? glow : iron, Math.sin(angle) * radius, 0, Math.cos(angle) * radius); // 조각
      piece.rotation.y = angle;                                 // 바깥을 보게
    }
    return { ring, spin };                                      // 돌 방향
  });
  return { group, materials, light, legs: [], arms: [], head, rings }; // 결과
}

/** 용암 방울: 검은 껍질 사이로 주황빛이 새는 말랑한 덩어리 */
function buildLavablob() {
  const { group, materials, light, material, box, pivot } = createBuilder(); // 상자 만들기 도구
  const crust = material(0x3a1a14);                             // 식은 껍질
  const glow = material(0xff7a1a, true);                        // 안쪽 빛
  const body = pivot(group, 0, 0, 0);                           // 눌렸다 펴지는 몸
  [0.12, 0.41, 0.7].forEach((y) => box(body, [0.88, 0.22, 0.88], crust, 0, y, 0)); // 껍질 세 겹
  box(body, [0.76, 0.78, 0.76], glow, 0, 0.42, 0);              // 틈으로 보이는 빛
  [-0.2, 0.2].forEach((x) => box(body, [0.16, 0.12, 0.04], 0xffe48a, x, 0.56, 0.44)); // 눈
  return { group, materials, light, legs: [], arms: [], head: null, body }; // 결과
}

/** 그림자 방랑자: 키 큰 두건 망토, 푸른빛 외눈, 바닥에 끌리는 옷자락 */
function buildWanderer() {
  const { group, materials, light, material, box, pivot } = createBuilder(); // 상자 만들기 도구
  const cloak = material(0x2a2440);                             // 망토
  const dark = material(0x171226);                              // 안쪽 그늘
  const legs = [-0.12, 0.12].map((x) => { const leg = pivot(group, x, 1.15, 0); box(leg, [0.18, 1.15, 0.18], dark, 0, -0.57, 0); return leg; }); // 긴 다리
  box(group, [0.5, 0.95, 0.32], cloak, 0, 1.6, 0);              // 몸통
  box(group, [0.6, 0.5, 0.4], cloak, 0, 1.02, 0);               // 퍼진 옷자락
  box(group, [0.08, 0.5, 0.02], 0x6a5a9a, 0, 1.6, 0.17);        // 가슴의 보랏빛 줄
  const head = pivot(group, 0, 2.08, 0);                        // 목 관절
  box(head, [0.5, 0.56, 0.5], cloak, 0, 0.3, -0.02);            // 두건
  box(head, [0.38, 0.38, 0.04], dark, 0, 0.26, 0.24);           // 얼굴 그늘
  box(head, [0.3, 0.2, 0.3], cloak, 0, 0.62, -0.1);             // 뾰족한 두건 끝
  box(head, [0.16, 0.1, 0.03], material(0x5af0d0, true), 0, 0.3, 0.265); // 외눈
  const arms = [-0.34, 0.34].map((x) => { const arm = pivot(group, x, 2, 0); box(arm, [0.17, 1.1, 0.18], cloak, 0, -0.52, 0); box(arm, [0.12, 0.16, 0.12], dark, 0, -1.12, 0); return arm; }); // 긴 팔
  return { group, materials, light, legs, arms, head };         // 결과
}
/** 네 발 동물 몸통·다리 공통 (돼지·양) */
function buildQuadruped(builder, bodySize, bodyColor, legColor, legHeight) {
  const { group, box, pivot } = builder;                                  // 만들기 도구에서 꺼냅니다.
  box(group, bodySize, bodyColor, 0, legHeight + bodySize[1] / 2, 0);     // 몸통
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz]) => {   // 앞왼·앞오·뒤왼·뒤오
    const leg = pivot(group, sx * (bodySize[0] / 2 - 0.12), legHeight, sz * (bodySize[2] / 2 - 0.14)); // 몸 네 모서리
    box(leg, [0.18, legHeight, 0.18], legColor, 0, -legHeight / 2, 0);    // 다리
    return leg;                                                           // 결과를 돌려줍니다.
  });
  return legs;                                                            // 결과를 돌려줍니다.
}

/** 돼지: 분홍 몸, 납작한 코 */
function buildPig() {
  const builder = createBuilder();                                        // 상자 만들기 도구
  const { group, materials, light, box } = builder;                              // 만들기 도구에서 꺼냅니다.
  const legs = buildQuadruped(builder, [0.62, 0.5, 0.95], 0xf0a3ab, 0xe0909a, 0.32); // 몸·다리
  const head = builder.pivot(group, 0, 0.72, 0.42);                       // 목 관절 (머리 뒤쪽)
  box(head, [0.5, 0.46, 0.42], 0xf0a3ab, 0, 0, 0.18);                     // 머리 목 관절에 붙임
  box(head, [0.26, 0.17, 0.06], 0xd97b88, 0, -0.06, 0.41);                // 코
  box(head, [0.08, 0.06, 0.02], 0x2a2a2a, -0.13, 0.1, 0.395);             // 왼눈
  box(head, [0.08, 0.06, 0.02], 0x2a2a2a, 0.13, 0.1, 0.395);              // 오른눈
  return { group, materials, light, legs, arms: [], head };                      // 결과를 돌려줍니다. 머리도
}

/** 양: 두툼한 흰 털, 회갈색 얼굴 */
function buildSheep() {
  const builder = createBuilder();                                        // 상자 만들기 도구
  const { group, materials, light, box } = builder;                              // 만들기 도구에서 꺼냅니다.
  const legs = buildQuadruped(builder, [0.78, 0.66, 1.05], 0xecece6, 0x8a7d70, 0.42); // 털 몸통·다리
  const head = builder.pivot(group, 0, 0.98, 0.46);                       // 목 관절
  box(head, [0.36, 0.38, 0.4], 0x8a7d70, 0, 0, 0.18);                     // 얼굴 목 관절에 붙임
  box(head, [0.46, 0.2, 0.3], 0xecece6, 0, 0.2, 0.12);                    // 머리 위 털
  box(head, [0.07, 0.06, 0.02], 0x1e1e1e, -0.1, 0.04, 0.385);             // 왼눈
  box(head, [0.07, 0.06, 0.02], 0x1e1e1e, 0.1, 0.04, 0.385);              // 오른눈
  return { group, materials, light, legs, arms: [], head, grazes: true };        // 결과를 돌려줍니다. 머리도, 가끔 풀을 뜯음
}

/** 소: 갈색 몸에 흰 얼룩, 짧은 뿔, 연한 주둥이 (직접 정한 모양·색) */
function buildCow() {
  const builder = createBuilder();                                        // 상자 만들기 도구
  const { group, materials, light, box } = builder;                              // 만들기 도구에서 꺼냅니다.
  const legs = buildQuadruped(builder, [0.8, 0.7, 1.15], 0x4a3426, 0x3a2a1e, 0.5); // 몸·다리 (몸통은 높이 0.5~1.2)
  box(group, [0.82, 0.3, 0.36], 0xf0ece4, 0, 0.95, 0.12);                 // 흰 얼룩 (앞)
  box(group, [0.82, 0.24, 0.28], 0xf0ece4, 0, 0.78, -0.32);               // 흰 얼룩 (뒤)
  box(group, [0.26, 0.12, 0.2], 0xe8a8a8, 0, 0.46, -0.25);                // 배 아래 분홍 부분
  const head = builder.pivot(group, 0, 1.05, 0.55);                       // 목 관절
  box(head, [0.5, 0.45, 0.36], 0x4a3426, 0, 0, 0.18);                     // 머리
  box(head, [0.36, 0.2, 0.06], 0xd9b7a0, 0, -0.12, 0.38);                 // 연한 주둥이
  [-1, 1].forEach((side) => box(head, [0.08, 0.14, 0.06], 0xe8e2d0, side * 0.21, 0.27, 0.1)); // 짧은 뿔 둘
  [-1, 1].forEach((side) => box(head, [0.07, 0.06, 0.02], 0x141414, side * 0.14, 0.07, 0.365)); // 눈 둘
  return { group, materials, light, legs, arms: [], head, grazes: true };        // 결과를 돌려줍니다. (가끔 풀을 뜯음)
}

/** 닭: 작은 흰 몸, 주황 부리, 빨간 볏, 날개 */
function buildChicken() {
  const { group, materials, light, box, pivot } = createBuilder();               // 상자 만들기 도구
  const legs = [-0.08, 0.08].map((x) => { const leg = pivot(group, x, 0.28, 0); box(leg, [0.05, 0.28, 0.05], 0xe8b030, 0, -0.14, 0); return leg; }); // 가는 노란 다리
  box(group, [0.34, 0.3, 0.44], 0xf4f4f0, 0, 0.43, 0);                    // 몸통
  const head = pivot(group, 0, 0.6, 0.15);                                // 목 관절
  box(head, [0.22, 0.3, 0.2], 0xf4f4f0, 0, 0.06, 0.05);                   // 머리 목 관절에 붙임
  box(head, [0.12, 0.07, 0.1], 0xf09a20, 0, 0.06, 0.19);                  // 부리
  box(head, [0.06, 0.1, 0.05], 0xd02a2a, 0, -0.02, 0.16);                 // 턱 아래 빨간 살
  box(head, [0.05, 0.08, 0.12], 0xd02a2a, 0, 0.24, 0.05);                 // 볏
  const arms = [-1, 1].map((side) => { const wing = pivot(group, side * 0.18, 0.55, 0); box(wing, [0.05, 0.24, 0.34], 0xe6e6e0, 0, -0.1, 0); return wing; }); // 날개 둘 (팔 자리)
  return { group, materials, light, legs, arms, head, pecks: true };             // 결과를 돌려줍니다. 머리도, 가끔 땅을 쪼음
}

// ----- 만들기·없애기 -----

/**
 * 몹 하나를 만들어 (x, y, z)에 세운다.
 * @param {string} kind - 'zombie' | 'skeleton' | 'spider' | 'pig' | 'chicken' | 'sheep' | 'cow'
 */
export function spawnMob(kind, x, y, z, options = {}) {
  const type = MOB_TYPES[kind];                                           // 종류 성질
  const look = type.build(options);                                              // [NEW] 모습
  look.group.position.set(x, y, z);                                       // 위치
  look.group.rotation.y = Math.random() * Math.PI * 2;                    // 아무 쪽을 보고
  scene.add(look.group);                                                  // 무대에 넣습니다.
  const mob = {                                                           // 물리·행동 정보
    kind, type, ...look, position: look.group.position,                   // 위치는 그룹 위치를 그대로 씀
    velocityY: 0, isOnGround: false, isInWater: false,                    // 물리
    width: type.width, height: type.height, health: type.health,          // 크기·체력
    hurtTime: 0, knockback: new THREE.Vector3(), walkTime: 0,              // 맞은 번쩍임·밀림·걷기
    idleIn: Math.random() * CONFIG.MOB_SOUND_SECONDS,                     // 다음 울음까지
    wanderDir: new THREE.Vector3(), wanderTimer: 0,                       // 어슬렁거리는 방향·시간
    fleeUntil: 0, isAngry: false, attackCooldown: 0,                      // 도망·화남·공격 쉬는 시간
    shootTimer: CONFIG.SKELETON_SHOOT_SECONDS, strafeSign: 1, strafeTimer: 0, // 해골: 쏘기·옆걸음
    leapCooldown: 0, burnTimer: 0, isBurning: false, dyingTime: -1,       // 거미 덮치기·타는 중·쓰러지는 중
    yaw: look.group.rotation.y, walkPhase: 0, walkAmount: 0,              // 몸 방향(부드럽게 돎)·걸음 진행·걸음 세기(부드럽게 커지고 작아짐)
    headYaw: 0, headPitch: 0, grazeTimer: 3 + Math.random() * 6, grazeAmount: 0, // 머리 좌우·위아래(부드럽게), 풀 뜯기
    lastHitByPlayer: false, idleTime: Math.random() * 10,                 // 플레이어가 쓰러뜨렸는지(경험치), 숨 쉬는 동작 시간
  };
  mobs.push(mob);                                                         // 목록에 넣고
  updateBodyLight(mob.position, mob.height, mob.light, 0);                // 생긴 자리의 빛으로 바로 맞춤
  return mob;                                                             // 돌려줍니다.
}

/** 몹을 세계에서 없앤다. (재질 dispose, 모양은 같이 쓰므로 그대로) */
export function removeMob(mob) {
  scene.remove(mob.group);                                                // 무대에서 빼고
  mob.materials.forEach((material) => material.dispose());                // 재질을 정리합니다. (PERF: 메모리)
  const index = mobs.indexOf(mob);                                        // 목록에서 찾아
  if (index !== -1) mobs.splice(index, 1);                                // 지웁니다.
}

/** 몬스터만 모두 없앤다. (게임 오버 후 다시 시작할 때) */
export function removeHostileMobs() {
  [...mobs].filter((mob) => mob.type.hostile).forEach(removeMob);         // 복사본으로 돌며 지움
}

/** 몬스터와 동물을 모두 없앤다. (다른 세계로 갈 때) */
export function removeAllMobs() {
  [...mobs].forEach(removeMob);                                 // 복사본으로 돌며 지움
}
/** 비율표에서 하나를 무작위로 고른다. */
function pickWeighted(table) {
  let roll = Math.random();                                               // 0~1
  for (const [kind, weight] of table) { roll -= weight; if (roll <= 0) return kind; } // 비율만큼 빼다 0 아래면 그것
  return table[table.length - 1][0];                                      // 혹시 남으면 마지막
}

/**
 * 플레이어 둘레에서 몹이 설 자리를 찾는다. (물 위·안 된 곳은 빼고)
 * @param {boolean} needGrass - 동물처럼 잔디 위에만 나와야 하면 true
 * @returns {{x:number,y:number,z:number}|null}
 */
function findSpawnSpot(needGrass) {
  for (let tries = 0; tries < 6; tries++) {                               // 몇 번 시도
    const angle = Math.random() * Math.PI * 2;                            // 아무 방향
    const distance = CONFIG.MOB_SPAWN_MIN + Math.random() * (CONFIG.MOB_SPAWN_MAX - CONFIG.MOB_SPAWN_MIN); // 정한 거리 사이
    const x = Math.floor(state.position.x + Math.sin(angle) * distance); // 칸 x
    const z = Math.floor(state.position.z + Math.cos(angle) * distance); // 칸 z
    const y = findSurfaceY(x, z);                                         // 서 있을 높이
    if (y <= 1 || y >= CONFIG.WORLD_HEIGHT - 2) continue;                 // 청크가 없거나(0) 너무 높으면 다시
    if (isLiquid(getBlock(x, y, z))) continue;                            // 물속이면 다시
    if (needGrass && getBlock(x, y - 1, z) !== BLOCK_ID.grass) continue;  // 동물은 잔디 위에만
    return { x: x + 0.5, y, z: z + 0.5 };                                 // 칸 가운데
  }
  return null;                                                            // 못 찾음
}

/** 횃불빛이 밝은 자리인지 (밝으면 몬스터가 생기지 않음) */
function isTorchLit(x, y, z) {
  return (getLightLevels(x, y, z) & 15) > CONFIG.SPAWN_MAX_LIGHT; // 아래 4비트가 횃불빛
}

/** 하늘빛도 횃불빛도 거의 없는 어두운 자리인지 (동굴) */
function isDarkCave(x, y, z) {
  const levels = getLightLevels(Math.floor(x), Math.floor(y), Math.floor(z)); // 빛 단계
  return (levels >> 4) <= 3 && (levels & 15) <= CONFIG.SPAWN_MAX_LIGHT; // 둘 다 어두움
}

/** 플레이어 둘레의 어두운 동굴 바닥을 찾는다. 몇 번 찾아보고 없으면 null */
function findCaveSpot(needDark = true) {
  for (let tries = 0; tries < CONFIG.CAVE_SPAWN_TRIES; tries++) { // 정한 횟수만큼
    const angle = Math.random() * Math.PI * 2;                  // 아무 방향
    const distance = CONFIG.CAVE_SPAWN_MIN + Math.random() * (CONFIG.MOB_SPAWN_MAX - CONFIG.CAVE_SPAWN_MIN); // 거리
    const x = Math.floor(state.position.x + Math.sin(angle) * distance); // 칸 x
    const z = Math.floor(state.position.z + Math.cos(angle) * distance); // 칸 z
    const top = Math.floor(state.position.y) + CONFIG.CAVE_SPAWN_HEIGHT; // 찾기 시작할 높이
    for (let y = top; y > top - CONFIG.CAVE_SPAWN_HEIGHT * 2 && y > 1; y--) { // 위에서 아래로 내려오며
      const isFloor = isOpaque(getBlock(x, y - 1, z)) && getBlock(x, y, z) === BLOCK_ID.air && getBlock(x, y + 1, z) === BLOCK_ID.air; // 바닥 위 두 칸이 빈 곳
      if (isFloor && (!needDark || isDarkCave(x, y, z))) return { x: x + 0.5, y, z: z + 0.5 }; // 어두우면 여기 (지옥은 밝아도 됨)
    }
  }
  return null;                                                  // 못 찾음
}

/** 정한 수보다 적으면 몬스터나 동물을 하나 내보낸다. (MOB_SPAWN_SECONDS마다) */
function trySpawn() {
  if (state.dimension !== 'over') {                             // 다른 세계는 그 세계 몬스터만
    const count = mobs.filter((mob) => mob.type.attack !== 'boss' && !mob.type.isBossPart).length; // [NEW] 보스는 빼고 셈
    const isHell = state.dimension === 'hell';                  // 지옥인지
    if (count >= (isHell ? CONFIG.HELL_MOB_CAP : CONFIG.VOID_MOB_CAP) * getRules().mobs) return; // [NEW] 난이도 · 꽉 참
    const spot = isHell ? findCaveSpot(false) : findSpawnSpot(false); // 지옥은 동굴 바닥, 공허는 섬 위
    if (spot) spawnMob(isHell ? pickWeighted(HELL_SPAWN_TABLE) : 'wanderer', spot.x, spot.y, spot.z); // 내보냄
    return;                                                     // 끝
  }
  const night = isNight();                                                // 밤인지
  const caveCount = mobs.filter((mob) => mob.isCave).length;                  // 동굴에서 생긴 몬스터 수
  const hostileCount = mobs.filter((mob) => mob.type.hostile && !mob.isCave && !mob.isSpawned && !mob.type.isBossPart).length; // [NEW] 땅 위 몬스터 수
  if (caveCount < CONFIG.CAVE_HOSTILE_CAP * getRules().mobs) { // [NEW] 난이도 ·                                   // 동굴 자리가 남으면 (낮에도)
    const cave = findCaveSpot();                                               // 어두운 자리를 찾아
    if (cave) spawnMob(pickWeighted(NIGHT_SPAWN_TABLE), cave.x, cave.y, cave.z).isCave = true; // 몬스터를 만들고 표시
  }
  const animalCount = mobs.filter((mob) => !mob.type.hostile && !mob.isKept && mob.kind !== 'villager').length;                         // [NEW] 지금 동물 수
  if (hostileCount < (night ? CONFIG.HOSTILE_CAP_NIGHT : CONFIG.HOSTILE_CAP_DAY) * getRules().mobs) { // [NEW] 난이도 · 몬스터가 모자라면
    const kind = night ? pickWeighted(NIGHT_SPAWN_TABLE) : 'spider';      // 밤엔 섞어서, 낮엔 거미만
    const spot = findSpawnSpot(false);                                    // 자리
    if (spot && !isTorchLit(Math.floor(spot.x), spot.y, Math.floor(spot.z))) spawnMob(kind, spot.x, spot.y, spot.z); // 횃불로 밝힌 곳에는 안 나옴
  }
  if (!night && animalCount < CONFIG.ANIMAL_CAP) {                        // 낮에 동물이 모자라면
    const spot = findSpawnSpot(true);                                     // 잔디 자리
    if (spot) spawnMob(pickWeighted(ANIMAL_TABLE), spot.x, spot.y, spot.z); // 동물을 내보냅니다.
  }
}

/** 게임 시작 때 주변에 동물 몇 마리를 미리 놓는다. */
export function spawnStartingAnimals() {
  for (let i = 0; i < 12 && mobs.length < 5; i++) {                       // 5마리까지 (자리를 못 찾으면 그만)
    const spot = findSpawnSpot(true);                                     // 잔디 자리
    if (spot) spawnMob(pickWeighted(ANIMAL_TABLE), spot.x, spot.y, spot.z); // 자리를 찾았으면 동물을 놓습니다.
  }
}

// ----- 맞기·쓰러지기 -----

/**
 * 몹을 때린다. (플레이어 공격·화살·햇빛)
 * @param {object} mob - 맞은 몹
 * @param {number} damage - 줄어드는 체력
 * @param {THREE.Vector3|null} from - 때린 곳 (밀려나는 방향). null이면 밀리지 않음 (햇빛)
 */
export function hitMob(mob, damage = CONFIG.PLAYER_ATTACK_DAMAGE, from = state.position, byPlayer = true) { // byPlayer: 플레이어가 때렸는지 (폭발이면 경험치 없음)
  if (mob.dyingTime >= 0) return;                                         // 이미 쓰러지는 중이면 무시
  if (from && byPlayer && mob.type.hostile && mob.type.attack !== 'orb') damage *= getRules().hit; // [NEW] 난이도 (보호 구슬은 그대로)
  mob.health -= from && mob.type.attack === 'boss' ? scaleBossDamage(mob, damage) : damage; // [NEW] 보스는 때에 따라 통하는 정도가 다름
  if (from && byPlayer) mob.lastHitByPlayer = true;                                   // 플레이어(또는 플레이어 화살)가 때렸으면 경험치를 줌
  mob.hurtTime = 0.3;                                                     // 0.3초 동안 빨갛게
  if (from) {                                                             // 때린 곳이 있으면
    const away = new THREE.Vector3(mob.position.x - from.x, 0, mob.position.z - from.z); // 반대쪽으로
    if (away.lengthSq() < 0.0001) away.set(0, 0, 1);                      // 겹쳤으면 아무 쪽으로
    mob.knockback.copy(away.normalize().multiplyScalar(CONFIG.MOB_KNOCKBACK_SPEED)); // 밀려나는 속도
    if (mob.isOnGround) mob.velocityY = 4;                                // 살짝 튀어 오름
    if (!mob.type.hostile) mob.fleeUntil = clock.elapsedTime + 5;         // 동물은 5초 동안 도망
    if (mob.type.neutralByDay) mob.isAngry = true;                        // 거미는 맞으면 화가 남
    if (mob.type.neutral && byPlayer) angerGroup(mob);          // 도깨비·방랑자는 맞으면 화를 냄
  }
  const volume = soundVolumeFor(mob);                                     // 거리에 맞는 소리 크기
  if (mob.health > 0) { playEffect(mob.type.sounds.hurt, volume); return; } // 살아 있으면 아픈 소리
  playEffect(mob.type.sounds.death, volume);                              // 쓰러지는 소리
  mob.dyingTime = 0;                                                      // 쓰러지기 시작 (옆으로 넘어짐)
}

/** 얌전하던 몹을 화나게 한다. 도깨비는 가까운 무리가 다 같이 화를 냄 */
function angerGroup(mob) {
  if (state.isCreative) return;                                 // 크리에이티브에서는 덤비지 않음
  mobs.filter((other) => other === mob || (mob.kind === 'goblin' && other.kind === 'goblin' && other.position.distanceTo(mob.position) < 16)) // 무리
    .forEach((other) => { other.isAngry = true; other.calmIn = 30; }); // 30초 동안 화남
}

// 도깨비가 금을 받고 주는 물건: [이름, 최소, 최대, 비율]
const BARTER_TABLE = [['obsidian', 1, 2, 0.16], ['voidPearl', 1, 2, 0.16], ['quartz', 4, 9, 0.2], ['glowDust', 3, 6, 0.16], ['arrow', 6, 12, 0.14], ['string', 2, 5, 0.1], ['alloyScrap', 1, 1, 0.04], ['flameRod', 1, 1, 0.04]];

/** 도깨비에게 금괴를 준다. 받았으면 true (잠깐 살펴본 뒤 물건을 던져 줌) */
export function offerGold(mob) {
  if (mob.kind !== 'goblin' || mob.isAngry || mob.barterTime > 0) return false; // 화났거나 이미 살펴보는 중
  mob.barterTime = 1.8;                                         // 금을 살펴보는 시간
  playEffect('goblinGrunt', 1);                                 // 흐음
  return true;                                                  // 받음
}

/** 금을 살펴보던 도깨비가 다 봤으면 물건을 던져 준다 */
function updateBarter(mob, dt) {
  if (!mob.barterTime) return;                                  // 거래 중이 아님
  mob.barterTime = Math.max(0, mob.barterTime - dt);            // 시간이 감
  if (mob.barterTime > 0) return;                               // 아직
  const key = pickWeighted(BARTER_TABLE.map(([name, , , weight]) => [name, weight])); // 줄 물건
  const [, min, max] = BARTER_TABLE.find(([name]) => name === key); // 개수 범위
  const toPlayer = new THREE.Vector3(state.position.x - mob.position.x, 0, state.position.z - mob.position.z).normalize(); // 내 쪽
  spawnDrop(getIdByKey(key), min + Math.floor(Math.random() * (max - min + 1)), mob.position.x + toPlayer.x, mob.position.y + 1, mob.position.z + toPlayer.z); // 던져 줌
  playEffect('pickup', 0.8);                                    // 톡
}

/** 플레이어가 그림자 방랑자의 얼굴을 똑바로 보고 있으면 화를 낸다 */
function checkStare(mob, distance) {
  if (mob.isAngry || state.isCreative || distance > 26) return; // 이미 화났거나 멀면 끝
  const toHead = tempVector.set(mob.position.x - state.position.x, mob.position.y + 2.35 - state.position.y - CONFIG.EYE_HEIGHT, mob.position.z - state.position.z).normalize(); // 얼굴 방향
  const lookX = -Math.sin(state.yaw) * Math.cos(state.pitch); const lookZ = -Math.cos(state.yaw) * Math.cos(state.pitch); // 보는 방향
  if (toHead.x * lookX + toHead.y * Math.sin(state.pitch) + toHead.z * lookZ < 0.992) return; // 안 보고 있음
  if (!canSeePlayer(mob)) return;                               // 벽에 가림
  angerGroup(mob);                                              // 화냄
  playEffect('wandererAngry', 1);                               // 비명
}
/** 쓰러진 몹이 물건을 떨어뜨리고 사라진다. */
function finishDeath(mob) {
  const { x, y, z } = mob.position;                                       // 쓰러진 곳
  spawnColorParticles(x - 0.5, y + 0.3, z - 0.5, mob.type.color, 16);     // 조각이 흩어지고
  spawnColorParticles(x - 0.5, y + 0.3, z - 0.5, 0xdddddd, 8);            // 흰 연기
  (mob.growLeft > 0 ? [] : mob.type.drops).forEach(([key, min, max, chance]) => {                   // [NEW] 떨어뜨릴 물건마다
    if (Math.random() > chance) return;                                   // 확률에 안 걸리면 없음
    const count = min + Math.floor(Math.random() * (max - min + 1));      // 개수 (min~max)
    const id = getIdByKey(key);                                           // 이름 → 번호
    if (count > 0 && id !== null) spawnDrop(id, count, x, y + 0.5, z);    // 땅에 떨어뜨립니다.
  });
  if (mob.lastHitByPlayer) spawnXpOrbs(mob.type.hostile ? Math.round(5 * getRules().xp) : 1 + Math.floor(Math.random() * 3), x, y + 0.5, z); // [NEW] 경험치 구슬 (몬스터 5, 동물 1~3)
  removeMob(mob);                                                         // 사라집니다.
}

/** 가까울수록 큰 소리 크기 (멀면 0) */
function soundVolumeFor(mob) {
  const distance = mob.position.distanceTo(state.position);               // 거리
  return Math.max(0, 1 - distance / CONFIG.MOB_HEAR_DISTANCE);            // 0~1
}

// ----- 행동 -----

/** 몹 눈높이에서 플레이어 눈까지 블록에 막히지 않았는지 (해골이 쏠 수 있는지) */
function canSeePlayer(mob) {
  const from = tempVector.set(mob.position.x, mob.position.y + mob.height * 0.85, mob.position.z); // 몹 눈
  const toX = state.position.x; const toY = state.position.y + CONFIG.EYE_HEIGHT; const toZ = state.position.z; // 플레이어 눈
  const distance = Math.hypot(toX - from.x, toY - from.y, toZ - from.z);  // 거리
  const steps = Math.ceil(distance / 0.4);                                // 0.4칸씩 확인
  for (let i = 1; i < steps; i++) {                                       // 하나씩 돌며
    const t = i / steps;                                                  // 진행 비율
    const blockId = getBlock(Math.floor(from.x + (toX - from.x) * t), Math.floor(from.y + (toY - from.y) * t), Math.floor(from.z + (toZ - from.z) * t)); // 그 점의 블록
    if (isOpaque(blockId)) return false;                                  // 막혔으면 못 봄
  }
  return true;                                                            // 보임
}

/** 머리 위로 하늘이 뚫려 있는지 (햇빛에 타는지 확인) */
function isUnderOpenSky(mob) {
  const x = Math.floor(mob.position.x);                                   // 좌표를 정합니다.
  const z = Math.floor(mob.position.z);                                   // 좌표를 정합니다.
  for (let y = Math.floor(mob.position.y + mob.height); y < CONFIG.WORLD_HEIGHT; y++) { // 머리 위부터 꼭대기까지
    if (getBlock(x, y, z) !== BLOCK_ID.air) return false;                 // 무엇이든 있으면 그늘
  }
  return true;                                                            // 됐다고 알려 줍니다.
}

/** 해골 궁수가 플레이어에게 화살을 쏜다. (멀수록 위로 조준해 포물선 보정) */
function shootAtPlayer(mob) {
  const from = new THREE.Vector3(mob.position.x, mob.position.y + 1.45, mob.position.z); // 어깨 높이
  const target = new THREE.Vector3(state.position.x, state.position.y + 1.1, state.position.z); // 플레이어 가슴
  const distance = from.distanceTo(target);                               // 거리
  const speed = CONFIG.ARROW_MIN_SPEED + (CONFIG.ARROW_MAX_SPEED - CONFIG.ARROW_MIN_SPEED) * 0.5; // 반쯤 당긴 속도
  const flightTime = distance / speed;                                    // 날아가는 시간
  target.y += 0.5 * CONFIG.ARROW_GRAVITY * flightTime * flightTime;       // 떨어지는 만큼 위로 조준
  const direction = target.sub(from).normalize();                         // 쏠 방향
  direction.x += (Math.random() - 0.5) * 0.06;                            // 살짝 빗나가게
  direction.y += (Math.random() - 0.5) * 0.04;                            // 무작위로 정합니다.
  shootArrow(from, direction.normalize(), 0.5, { owner: mob, damage: mob.type.damage }); // 쏩니다.
}

/** 지금 플레이어를 공격하는 몹인지. 거미는 밤이거나, 맞았거나, 어두운 동굴에 있을 때만 */
function isMobAggressive(mob) {
  if (!mob.type.hostile) return false;                          // 동물은 아님
  if (state.isCreative) return false;                           // 크리에이티브에서는 아무도 덤비지 않음
  if (mob.type.neutral) return mob.isAngry;                     // 얌전한 종류는 화났을 때만
  return !mob.type.neutralByDay || isNight() || mob.isAngry || isDarkCave(mob.position.x, mob.position.y + 0.3, mob.position.z); //
}

/**
 * 폭탄 버섯: 가까이 오면 멈춰서 부풀고, 다 부풀면 터진다. 멀어지면 다시 쪼그라든다.
 * @returns {boolean} 터졌으면 true (이 몹은 이미 없어짐)
 */
function updateFuse(mob, distance, dt) {
  const gap = Math.hypot(distance, state.position.y - mob.position.y); // 위아래까지 본 거리
  const limit = mob.fuse > 0 ? CONFIG.BOOMCAP_CANCEL_DISTANCE : CONFIG.BOOMCAP_TRIGGER_DISTANCE; // 한번 시작하면 조금 멀어져도 계속
  const isFusing = !state.isGameOver && gap < limit && canSeePlayer(mob); // 보이고 가까우면
  if (isFusing && mob.fuse === 0) playEffect('fuse', soundVolumeFor(mob)); // 시작할 때 치이익 (도망칠 신호)
  mob.fuse = Math.max(0, mob.fuse + (isFusing ? dt : -dt));     // 부풀거나 쪼그라듦
  const ratio = Math.min(1, mob.fuse / CONFIG.BOOMCAP_FUSE_SECONDS); // 0→1
  mob.group.scale.setScalar(1 + ratio * 0.35);                  // 부푼 크기
  if (ratio < 1) return false;                                  // 아직
  const center = mob.position.clone().setY(mob.position.y + 0.6); // 몸 가운데
  removeMob(mob);                                               // 몸은 사라지고
  explode(center, CONFIG.BOOMCAP_POWER, '폭탄 버섯이 터졌어요', mob); // 쾅
  return true;                                                  //
}

/**
 * 이번 프레임에 걸어갈 방향과 빠르기를 정한다. (쫓기·쏘기·도망·어슬렁)
 * @returns {{dir: THREE.Vector3, speed: number, face: THREE.Vector3|null}}
 */
function decideMove(mob, toPlayer, distance, dt) {
  const type = mob.type;                                                  // 종류
  const night = isNight();                                                // 밤인지
  const isAggressive = isMobAggressive(mob) && Math.abs(state.position.y - mob.position.y) < CONFIG.MOB_FOLLOW_HEIGHT; // 위아래로 너무 멀면 안 쫓아감
  const flatDir = toPlayer.clone().normalize();                           // 플레이어 쪽 방향 (수평)
  if (mob.barterTime > 0) return { dir: new THREE.Vector3(), speed: 0, face: flatDir }; // 금을 살펴보는 도깨비는 가만히
  if (isAggressive && distance < CONFIG.MOB_FOLLOW_DISTANCE && !state.isGameOver) { // 가까우면 쫓아옵니다.
    if (type.attack === 'ranged' || type.attack === 'fireball') {         // 해골 궁수·불씨 정령
      mob.strafeTimer -= dt;                                              // 옆걸음 방향 바꾸기
      if (mob.strafeTimer <= 0) { mob.strafeSign *= -1; mob.strafeTimer = 2 + Math.random() * 2; } // 무작위로 정합니다.
      if (distance > 12) return { dir: flatDir, speed: type.speed, face: flatDir }; // 멀면 다가오고
      if (distance < 6) return { dir: flatDir.clone().negate(), speed: type.speed, face: flatDir }; // 너무 가까우면 물러나고
      const side = new THREE.Vector3(-flatDir.z, 0, flatDir.x).multiplyScalar(mob.strafeSign); // 옆 방향
      return { dir: side, speed: type.speed * 0.6, face: flatDir };       // 적당하면 옆으로 움직이며 조준
    }
    const speed = type.speed * (night ? 1.2 : 1);                         // 밤에는 조금 빠름
    return { dir: distance > type.stop ? flatDir : new THREE.Vector3(), speed, face: flatDir }; // 가까이 올 때까지 다가옴
  }
  if (!type.hostile && clock.elapsedTime < mob.fleeUntil) {               // 맞은 동물은 도망
    const away = flatDir.clone().negate();                                // 반대쪽으로
    return { dir: away, speed: type.fleeSpeed, face: away };              // 결과를 돌려줍니다.
  }
  if (mob.kind === 'villager') {                                  // [NEW] 주민
    if (isTrading(mob) || distance < 2.2) return { dir: new THREE.Vector3(), speed: 0, face: flatDir }; // [NEW] 가까이 오면 서서 바라봄
    const wayHome = getWayHome(mob);                              // [NEW] 집에서 멀면
    if (wayHome) return { dir: wayHome, speed: type.speed, face: wayHome }; // [NEW] 돌아감
  } else if (!type.hostile) {                                     // [NEW] 동물
    const goal = getAnimalGoal(mob, getSelectedItemId(), distance); // [NEW] 짝이나 먹이 쪽
    if (goal) return { dir: goal, speed: type.speed * 1.4, face: goal.lengthSq() > 0 ? goal : flatDir }; // [NEW] 따라감
  }
  mob.wanderTimer -= dt;                                                  // 어슬렁거리기
  if (mob.wanderTimer <= 0) {                                             // 때가 되면 새로 정함
    mob.wanderTimer = 2 + Math.random() * 4;                              // 2~6초 동안
    if (Math.random() < 0.4) mob.wanderDir.set(0, 0, 0);                  // 40%는 가만히
    else { const angle = Math.random() * Math.PI * 2; mob.wanderDir.set(Math.sin(angle), 0, Math.cos(angle)); } // 아니면 아무 쪽으로
  }
  return { dir: mob.wanderDir, speed: type.speed * 0.6, face: mob.wanderDir.lengthSq() > 0 ? mob.wanderDir : null }; // 천천히
}

/** 두 각도 사이 가장 짧게 도는 차이 (-π~π). 350°→10°는 -340°가 아니라 +20° */
function angleDifference(from, to) {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));            // 사인·코사인으로 감싸서 짧은 쪽
}

/** 값을 목표 쪽으로 부드럽게 (지수 감쇠, 프레임 수와 관계없이 같은 빠르기) */
function smoothTo(value, target, speed, dt) {
  return value + (target - value) * (1 - Math.exp(-speed * dt));          // speed가 클수록 빨리 따라감
}

/**
 * 머리를 움직인다. 가까운 플레이어를 바라보고, 동물은 가끔 풀을 뜯거나(소·양) 땅을 쪼음(닭).
 * @param {number} distance - 플레이어까지 수평 거리
 */
function animateHead(mob, distance, dt) {
  if (!mob.head) return;                                                  // 머리 관절이 없으면 끝
  const limit = mob.headLimit ?? 0.9;                                     // 머리가 돌 수 있는 최대 각도 (약 50도)
  let targetYaw = 0;                                                      // 머리 좌우 목표 (몸 기준)
  let targetPitch = 0;                                                    // 머리 위아래 목표
  const isFleeing = clock.elapsedTime < mob.fleeUntil;                    // 도망치는 중인지
  if (distance < (mob.type.hostile ? 16 : 6) && !isFleeing) {             // 가까우면 플레이어를 봄 (동물은 아주 가까울 때만)
    const toYaw = Math.atan2(state.position.x - mob.position.x, state.position.z - mob.position.z); // 플레이어 쪽 방향
    targetYaw = Math.max(-limit, Math.min(limit, angleDifference(mob.yaw, toYaw))); // 몸 기준으로 바꾸고 범위 안으로
    const eyeGap = state.position.y + CONFIG.EYE_HEIGHT - (mob.position.y + mob.height * 0.85); // 눈높이 차이
    targetPitch = -Math.max(-0.6, Math.min(0.6, Math.atan2(eyeGap, Math.max(0.5, distance)))); // 위를 보면 고개를 들고 아래면 숙임
  }
  mob.grazeTimer -= dt;                                                   // 풀 뜯기 간격
  if (mob.grazeTimer <= 0) mob.grazeTimer = (mob.grazes || mob.pecks) ? 5 + Math.random() * 8 : 999; // 동물만 가끔
  const isGrazing = (mob.grazes || mob.pecks) && mob.grazeTimer < (mob.pecks ? 0.6 : 2) && mob.walkAmount < 0.2 && !isFleeing; // 서 있을 때만 잠깐
  mob.grazeAmount = smoothTo(mob.grazeAmount, isGrazing ? 1 : 0, 6, dt);  // 고개를 천천히 숙였다 듦
  if (mob.grazeAmount > 0.01) {                                           // 숙이는 중이면
    targetYaw *= 1 - mob.grazeAmount;                                     // 정면으로 돌리고
    targetPitch = targetPitch * (1 - mob.grazeAmount) + mob.grazeAmount * (0.9 + Math.sin(mob.idleTime * (mob.pecks ? 22 : 9)) * 0.12); // 아래로 숙여 오물오물·콕콕
  }
  mob.headYaw = smoothTo(mob.headYaw, targetYaw, 7, dt);                  // 머리 좌우를 부드럽게
  mob.headPitch = smoothTo(mob.headPitch, targetPitch, 7, dt);            // 머리 위아래를 부드럽게
  mob.head.rotation.set(mob.headPitch, mob.headYaw, 0, 'YXZ');            // 머리에 적용 (좌우 먼저, 그다음 위아래)
}

/** 다리·팔을 움직인다. (걸을 때만 흔들림) 걸은 거리만큼 걸음이 진행되고, 세기는 부드럽게 커지고 작아짐 */
function animateMob(mob, isMoving, distance, dt, moved) {
  mob.idleTime += dt;                                                     // 숨 쉬는 동작 시간
  mob.walkAmount = smoothTo(mob.walkAmount, isMoving ? 1 : 0, 8, dt);     // 걸음 세기 (멈출 때 다리가 툭 서지 않고 천천히 모임)
  mob.walkPhase += moved * (mob.legs.length === 4 ? 5 : 4.2);             // 실제로 걸은 거리만큼 걸음이 진행 (빨리 걸으면 다리도 빨리)
  mob.walkTime += isMoving ? dt : 0;                                      // 걷는 동안만 시간이 흐름
  const swing = Math.sin(mob.walkPhase) * 0.6 * mob.walkAmount;          // 흔드는 각도 걸음 세기를 곱해 부드럽게
  animateHead(mob, distance, dt);                                         // 머리 (플레이어 바라보기·풀 뜯기)
  if (mob.rings) {                                              // 불씨 정령: 고리가 서로 반대로 돎
    mob.rings.forEach(({ ring, spin }) => { ring.rotation.y += spin * dt * 2.4; }); // 고리
    mob.head.position.y = 1.15 + Math.sin(mob.idleTime * 2.2) * 0.07; // 둥실
    return;                                                     // 끝
  }
  if (mob.kind === 'mantaling') {                                 // [NEW] 꼬마 가오리: 날갯짓
    mob.arms.forEach((wing, i) => { wing.rotation.z = (i ? 1 : -1) * (Math.sin(mob.idleTime * 9) * 0.45 + 0.1); }); // [NEW] 양쪽이 같이
    mob.head.position.y = 0.5 + Math.sin(mob.idleTime * 2.6) * 0.06; // [NEW] 둥실
    return;                                                       // [NEW] 다리는 없음
  }
  if (mob.type.hops) {                                          // 용암 방울: 뛸 때 길어지고 닿으면 납작
    const stretch = mob.isOnGround ? (mob.hopTimer < 0.25 ? 0.72 : 1) : 1 + Math.min(0.25, Math.abs(mob.velocityY) * 0.04); // 세로 길이
    mob.squash = smoothTo(mob.squash ?? 1, stretch, 14, dt);    // 말랑하게
    mob.body.scale.set(1 / Math.sqrt(mob.squash), mob.squash, 1 / Math.sqrt(mob.squash)); // 부피는 그대로
    return;                                                     // 끝
  }
  if (mob.kind === 'spider') {                                            // 거미: 다리가 번갈아 앞뒤로
    mob.legs.forEach((leg, i) => { leg.rotation.y = leg.userData.baseY + (i % 2 ? swing : -swing) * 0.4; }); // 하나씩 돌며
    return;                                                               // 여기서 끝냅니다.
  }
  if (mob.legs.length === 4) {                                            // 네 발: 대각선끼리 같이
    mob.legs.forEach((leg, i) => { leg.rotation.x = i === 0 || i === 3 ? swing : -swing; }); // 하나씩 돌며
  } else {                                                                // 두 발
    mob.legs[0].rotation.x = swing;                                       // 왼다리
    mob.legs[1].rotation.x = -swing;                                      // 오른다리
  }
  const breathe = Math.sin(mob.idleTime * 1.8) * 0.04;                    // 서 있을 때 팔이 살짝 흔들리는 숨쉬기
  if (mob.kind === 'zombie') {                                            // 좀비: 팔을 앞으로 내밀고 흔듦
    mob.arms[0].rotation.x = -Math.PI / 2.3 + swing * 0.15 + breathe;     // 왼팔을 앞으로 뻗고 흔들림 숨쉬기
    mob.arms[1].rotation.x = -Math.PI / 2.3 - swing * 0.15 - breathe;     // 오른팔도 반대로
    mob.arms[0].rotation.z = Math.sin(mob.idleTime * 1.3) * 0.05;         // 팔이 좌우로도 살짝 흐느적
    mob.arms[1].rotation.z = -Math.sin(mob.idleTime * 1.3 + 1) * 0.05;    // 오른팔은 조금 늦게
  } else if (mob.kind === 'goblin') {                           // 도깨비: 화나면 방망이를 치켜들고, 금을 받으면 들여다봄
    mob.raise = smoothTo(mob.raise ?? 0, mob.isAngry ? 1 : 0, 7, dt); // 드는 정도
    mob.peek = smoothTo(mob.peek ?? 0, mob.barterTime > 0 ? 1 : 0, 8, dt); // 들여다보는 정도
    mob.arms[1].rotation.x = swing * 0.7 * (1 - mob.raise) - mob.raise * (1.9 + Math.sin(mob.idleTime * 9) * 0.35); // 방망이 팔
    mob.arms[0].rotation.x = -swing * 0.7 * (1 - mob.peek) - mob.peek * 1.7 + breathe; // 금을 든 팔
  } else if (mob.kind === 'wanderer') {                         // 방랑자: 화나면 두 팔을 뻗음
    mob.raise = smoothTo(mob.raise ?? 0, mob.isAngry ? 1 : 0, 6, dt); // 뻗는 정도
    mob.arms[0].rotation.x = -mob.raise * 1.3 - swing * 0.4 + breathe; // 왼팔
    mob.arms[1].rotation.x = -mob.raise * 1.3 + swing * 0.4 - breathe; // 오른팔
    mob.head.position.x = mob.raise * Math.sin(mob.idleTime * 40) * 0.015; // 부들부들
  } else if (mob.kind === 'skeleton') {                                   // 해골: 가까우면 활을 겨눔
    const aiming = distance < 16 && mob.type.hostile;                     // 가까우면 활을 겨눕니다.
    mob.aimAmount = smoothTo(mob.aimAmount ?? 0, aiming ? 1 : 0, 6, dt);  // 활을 천천히 들어 올리고 내림
    mob.arms[0].rotation.x = -Math.PI / 2 * mob.aimAmount + (-swing * 0.5 + breathe) * (1 - mob.aimAmount) + mob.headPitch * mob.aimAmount; // 활 든 팔 부드럽게 들고, 머리 각도를 따라 위아래 조준
    mob.arms[1].rotation.x = -Math.PI / 2.2 * mob.aimAmount + (swing * 0.5 - breathe) * (1 - mob.aimAmount) + mob.headPitch * mob.aimAmount; // 시위 당기는 팔 같이
  } else if (mob.kind === 'villager') {                           // [NEW] 주민: 거래할 때 두 손을 모음
    mob.offer = smoothTo(mob.offer ?? 0, isTrading(mob) ? 1 : 0, 6, dt); // [NEW] 손을 내민 정도
    mob.arms[0].rotation.x = (-swing * 0.7 + breathe) * (1 - mob.offer) - mob.offer * 1.1; // [NEW] 왼팔
    mob.arms[1].rotation.x = (swing * 0.7 - breathe) * (1 - mob.offer) - mob.offer * 1.1; // [NEW] 오른팔
  } else if (mob.kind === 'chicken') {                                    // 닭: 떨어지거나 도망칠 때 날개를 파닥
    const flapping = !mob.isOnGround || clock.elapsedTime < mob.fleeUntil; // 공중이거나 도망치는 중인지
    mob.flapAmount = smoothTo(mob.flapAmount ?? 0, flapping ? 1 : 0, 10, dt); // 날개를 펴는 정도 (부드럽게)
    const flap = (Math.sin(clock.elapsedTime * 30) * 0.6 + 0.6) * mob.flapAmount; // 공중이거나 도망칠 때 날개를 파닥임 펴는 정도를 곱함
    mob.arms[0].rotation.z = flap;                                        // 왼날개
    mob.arms[1].rotation.z = -flap;                                       // 오른날개
  }
}

/** 몹 하나를 한 프레임 움직인다. */
function updateMob(mob, dt) {
  if (mob.type.attack === 'orb') { updateOrb(mob, dt); return; }  // [NEW] 보호 구슬은 boss.js가 움직임
  if (mob.type.attack === 'boss') { updateBoss(mob, dt); updateBodyLight(mob.position, mob.height, mob.light, dt); return; } // 보스는 boss.js가 움직임
  const type = mob.type;                                                  // 종류
  if (mob.dyingTime >= 0) {                                               // 쓰러지는 중이면
    mob.dyingTime += dt;                                                  // 쓰러진 뒤 지난 시간
    const fall = Math.min(1, mob.dyingTime / 0.4);                        // 넘어지는 진행 (0.4초)
    mob.group.rotation.z = Math.PI / 2 * (1 - (1 - fall) ** 3);           // 옆으로 넘어지고 처음엔 빠르고 끝에 천천히 (툭 멈추지 않게)
    mob.materials.forEach((material) => material.emissive?.setRGB(0.6, 0, 0)); // 빨갛게
    if (mob.dyingTime > 0.7) finishDeath(mob);                            // 잠시 뒤 사라짐
    return;                                                               // 여기서 끝냅니다.
  }
  const toPlayer = new THREE.Vector3(state.position.x - mob.position.x, 0, state.position.z - mob.position.z); // 플레이어 쪽 수평
  const distance = toPlayer.length();                                     // 수평 거리
  const isFar = distance > CONFIG.MOB_DESPAWN_DISTANCE;           // [NEW] 너무 멀리 있는지
  mob.group.visible = !isFar;                                     // [NEW] 멀면 안 그림
  if (isFar && mob.isKept) return;                                // [NEW] 기르는 동물은 멀어도 사라지지 않고 제자리에 멈춰 있음
  if (isFar || mob.position.y < CONFIG.FALL_LIMIT_Y) { removeMob(mob); return; } // [NEW] 멀거나 떨어지면 없앰
  if (isBodyBlocked(mob.position, mob.width, mob.height)) mob.position.y = Math.floor(mob.position.y) + 1; // 몸 안에 블록이 생기면 위로 빼 줌
  if (mob.calmIn > 0 && !state.isGameOver) { mob.calmIn -= dt; if (mob.calmIn <= 0) mob.isAngry = false; } // 시간이 지나면 화가 풀림
  updateBarter(mob, dt);                                        // 도깨비 거래
  if (!type.hostile && mob.kind !== 'villager') updateAnimal(mob, dt); // [NEW] 짝 찾기와 자라기
  if (type.teleports) updateTeleport(mob, distance, dt);        // 방랑자의 순간 이동
  if (type.flies) hoverAbove(mob, dt);                          // 떠 있는 높이
  if (type.hops) updateHop(mob, dt);                            // 통통 뛰기
  const plan = decideMove(mob, toPlayer, distance, dt);                   // 어디로 갈지
  const knocked = mob.knockback.lengthSq() >= 1;                          // 밀려나는 중인지
  const speed = plan.speed * (mob.isInWater ? 0.6 : 1) * (type.hops && mob.isOnGround ? 0 : 1); // 물속은 느리게, 튀는 종류는 공중에서만 나아감
  if (type.attack === 'explode' && updateFuse(mob, distance, dt)) return;       // 폭탄 버섯이 터졌으면 끝
  const move = knocked || mob.fuse > 0 ? new THREE.Vector3() : plan.dir.clone().multiplyScalar(speed * dt); // 밀려나거나 부푸는 동안에는 걷지 않음
  move.addScaledVector(mob.knockback, dt);                                // 밀림도 더함
  mob.knockback.multiplyScalar(Math.max(0, 1 - dt * 8));                  // 밀림은 금방 줄어듦
  const before = mob.position.clone();                                    // 움직이기 전
  moveBodyWithPhysics(mob, move, dt);                                     // 중력·충돌
  const moved = Math.hypot(mob.position.x - before.x, mob.position.z - before.z); // 실제 움직인 거리
  const isBlocked = move.lengthSq() > 0 && moved < move.length() * 0.5;   // 벽에 막혔는지
  if (type.flies) { if (isBlocked) mob.velocityY = 2.2; }                 // 떠다니는 종류는 막히면 위로
  else if (isBlocked && type.climbs) mob.velocityY = 3;                   // 거미는 벽을 타고 오름
  else if (isBlocked && mob.isOnGround) mob.velocityY = CONFIG.JUMP_POWER; // 아니면 뛰어 넘음 (1칸 턱)
  if (mob.isInWater) mob.velocityY = Math.max(mob.velocityY, isBlocked ? CONFIG.JUMP_POWER * 0.9 : 1.5); // 물에서는 떠서 헤엄
  if (type.slowFall) mob.velocityY = Math.max(mob.velocityY, -2.5);       // 닭은 날개로 천천히 내려옴
  if (plan.face && plan.face.lengthSq() > 0) {                            // 가는(보는) 쪽이 있으면
    const targetYaw = Math.atan2(plan.face.x, plan.face.z);               // 그쪽 각도 (모델 앞이 +z)
    const turnSpeed = type.hostile ? 9 : 5;                               // 몬스터는 빨리, 동물은 느긋하게 돎
    mob.yaw += angleDifference(mob.yaw, targetYaw) * (1 - Math.exp(-turnSpeed * dt)); // 짧은 쪽으로 부드럽게 돎 (툭 돌지 않게)
  }
  mob.group.rotation.y = mob.yaw;                                         // 몸 방향 적용
  const heightGap = Math.abs(state.position.y - mob.position.y);          // 높이 차이
  const isAggressive = isMobAggressive(mob);                                  // 지금 공격하는 상태인지
  mob.attackCooldown = Math.max(0, mob.attackCooldown - dt);              // 공격 쉬는 시간
  if (isAggressive && type.attack === 'melee' && distance < type.reach && heightGap < 1.5 && mob.attackCooldown <= 0) { // 가까이 닿으면
    damagePlayer(type.damage, mob.position, `${type.name}에게 쓰러졌어요`); // 플레이어가 다칩니다.
    mob.attackCooldown = 1;                                               // 1초 쉼
  }
  mob.leapCooldown = Math.max(0, mob.leapCooldown - dt);                  // 거미 덮치기 쉬는 시간
  if (mob.kind === 'spider' && isAggressive && distance < 4 && distance > 1.5 && mob.isOnGround && mob.leapCooldown <= 0) { // 거미가 가까우면
    mob.velocityY = 6;                                                    // 뛰어올라
    mob.knockback.copy(toPlayer).normalize().multiplyScalar(6);           // 플레이어 쪽으로 덮침 (밀림 값을 앞쪽으로 씀)
    mob.leapCooldown = 2.5;                                               // 2.5초 쉼
  }
  if (type.attack === 'ranged' && isAggressive) {                         // 해골 궁수
    mob.shootTimer -= dt;                                                 // 쏘기 간격
    if (mob.shootTimer <= 0 && distance < 16 && !state.isGameOver && canSeePlayer(mob)) { // 보이고 가까우면
      shootAtPlayer(mob);                                                 // 쏩니다.
      mob.shootTimer = CONFIG.SKELETON_SHOOT_SECONDS * (0.8 + Math.random() * 0.4); // 다음 간격
    }
  }
  if (type.attack === 'fireball' && isAggressive && distance < 20 && !state.isGameOver) { // 불씨 정령
    mob.shootTimer -= dt;                                       // 쏘기 간격
    if (mob.shootTimer <= 0 && canSeePlayer(mob)) {             // 보이면
      mob.burst = ((mob.burst ?? 0) + 1) % 3;                   // 세 발씩
      mob.shootTimer = mob.burst === 0 ? 3.4 : 0.38;            // 세 발 뒤에 쉼
      const from = new THREE.Vector3(mob.position.x, mob.position.y + mob.height * 0.72, mob.position.z); // [NEW] 불씨 가운데
      const aim = new THREE.Vector3(state.position.x + (Math.random() - 0.5), state.position.y + 1, state.position.z + (Math.random() - 0.5)).sub(from).normalize(); // 살짝 빗나가게
      shootBall(from.addScaledVector(aim, 0.6), aim, { color: 0xff8a1e, size: 0.32, speed: 13, damage: type.damage, burns: !type.ball, reason: '불씨 정령의 불덩이에 맞았어요', ...type.ball }); // [NEW] 불덩이
      playEffect('ballShoot', soundVolumeFor(mob));             // 화륵
    }
  }
  updateBurning(mob, dt);                                                 // 햇빛에 타는지
  mob.hurtTime = Math.max(0, mob.hurtTime - dt);                          // 번쩍임 시간
  const flicker = mob.isBurning ? 0.35 + Math.sin(clock.elapsedTime * 25) * 0.15 : 0; // 타는 중이면 주황으로 일렁임
  mob.materials.forEach((material) => material.emissive?.setRGB(mob.hurtTime > 0 ? 0.6 : flicker, mob.hurtTime > 0 ? 0 : flicker * 0.45, 0)); // 맞으면 빨강, 타면 주황
  if (mob.fuse > 0 && mob.hurtTime <= 0 && Math.sin(mob.fuse * mob.fuse * 22) > 0) mob.materials.forEach((material) => material.emissive?.setRGB(0.5, 0.45, 0.4)); // 부풀 때 하얗게 깜빡임 (점점 빨리)
  mob.idleIn -= dt;                                                       // 울음 간격
  if (mob.idleIn <= 0) {                                                  // 때가 되면
    mob.idleIn = CONFIG.MOB_SOUND_SECONDS * (0.5 + Math.random());        // 다음 간격
    const volume = soundVolumeFor(mob);                                   // 가까울수록 크게
    if (volume > 0) playEffect(type.sounds.idle, volume);                 // 들리는 거리면 소리
  }
  updateBodyLight(mob.position, mob.height, mob.light, dt);               // 움직인 자리의 빛을 부드럽게 따라감
  animateMob(mob, moved > dt * 0.2, distance, dt, moved);                 // 다리·팔 움직임 걸은 거리도 넘김
}

/** [NEW] 보호 구슬: 깨지면 빛 조각으로 흩어진다 (자리는 boss.js의 moveOrbs가 정함) */
function updateOrb(mob, dt) {
  if (mob.dyingTime >= 0) {                                       // [NEW] 깨짐
    spawnColorParticles(mob.position.x - 0.5, mob.position.y, mob.position.z - 0.5, 0x5af0d0, 18); // [NEW] 물빛 조각
    removeMob(mob);                                               // [NEW] 사라짐
    return;                                                       // [NEW] 끝
  }
  mob.hurtTime = Math.max(0, mob.hurtTime - dt);                  // [NEW] 맞은 티
  mob.group.scale.setScalar(1 + mob.hurtTime * 0.8);              // [NEW] 맞으면 잠깐 커짐
}

/** 떠다니는 몹의 높이: 쫓을 때는 플레이어보다 조금 위, 아니면 바닥에서 2칸쯤 */
function hoverAbove(mob, dt) {
  mob.isFlying = true;                                          // 중력을 받지 않음
  const x = Math.floor(mob.position.x); const z = Math.floor(mob.position.z); // 칸
  let floor = Math.floor(mob.position.y);                       // 바닥 찾기
  while (floor > mob.position.y - 8 && getBlock(x, floor - 1, z) === BLOCK_ID.air && floor > 1) floor -= 1; // 아래로 내려가며 (용암 위도 바닥으로 봄)
  const isChasing = isMobAggressive(mob) && mob.position.distanceTo(state.position) < CONFIG.MOB_FOLLOW_DISTANCE; // 쫓는 중인지
  const target = Math.max(floor + 1.2, isChasing ? state.position.y + 2 : floor + 2) + Math.sin(mob.idleTime * 1.3) * 0.4; // 가려는 높이
  const wanted = Math.max(-2.2, Math.min(2.2, (target - mob.position.y) * 1.6)); // 바라는 속도
  mob.velocityY = smoothTo(mob.velocityY, wanted, 4, dt);       // 부드럽게
}

/** 튀는 몹: 바닥에서 잠깐 움츠렸다 뛴다 */
function updateHop(mob, dt) {
  if (!mob.isOnGround) return;                                  // 공중이면 끝
  if (mob.wasInAir) { mob.wasInAir = false; playEffect('blobSquish', soundVolumeFor(mob) * 0.5); } // 내려앉는 소리
  mob.hopTimer = (mob.hopTimer ?? 1) - dt;                      // 다음 뛰기까지
  if (mob.hopTimer > 0) return;                                 // 아직
  mob.hopTimer = isMobAggressive(mob) ? 0.45 : 1.4 + Math.random(); // 쫓을 때는 빨리 뜀
  mob.velocityY = CONFIG.JUMP_POWER * 1.05;                     // 뜀
  mob.wasInAir = true;                                          // 공중 표시
}

/** 그림자 방랑자: 눈을 마주치면 화내고, 맞거나 젖거나 가끔 심심하면 순간 이동한다 */
function updateTeleport(mob, distance, dt) {
  checkStare(mob, distance);                                    // 눈 마주침
  mob.warpIn = (mob.warpIn ?? 8) - dt;                          // 다음 이동까지
  mob.sinceWarp = (mob.sinceWarp ?? 9) + dt;                    // 마지막 이동 뒤 지난 시간
  const wasHit = mob.hurtTime > 0.2 && mob.sinceWarp > 2.5;     // 방금 맞았는지 (연달아 달아나지는 않음)
  if (mob.isInWater && mob.hurtTime <= 0) hitMob(mob, 2, null); // 물을 싫어함
  if (!(mob.warpIn <= 0 || wasHit || mob.isInWater)) return;    // 이동할 때가 아님
  mob.warpIn = 7 + Math.random() * 8;                           // 다음 시각
  mob.sinceWarp = 0;                                            // 처음부터 다시 셈
  if (mob.isAngry && !mob.isInWater && !wasHit && distance < 10) return; // 쫓는 중이고 가까우면 그냥 걸어감
  if (teleportRandomly(mob, mob.isAngry ? 6 : 12)) playEffect('teleport', soundVolumeFor(mob)); // 슉
}
/** 좀비·해골이 낮에 하늘 아래 있으면 1초마다 탄다. (비가 오면 안 탐) */
function updateBurning(mob, dt) {
  mob.burnTimer -= dt;                                                    // 1초마다 확인
  if (mob.burnTimer > 0) return;                                          // 조건이 맞지 않으면 끝냅니다.
  mob.burnTimer = 1;                                                      // 1초마다 탐
  const inLava = !mob.type.fireproof && isPointInLava(mob.position, 0.3);  // 용암에 빠졌는지 (지옥 몬스터는 괜찮음)
  mob.isBurning = inLava || (mob.type.burns && !isNight() && !isRaining() && !mob.isInWater && isUnderOpenSky(mob)); // 탈 조건
  if (!mob.isBurning) return;                                             // 조건이 맞지 않으면 끝냅니다.
  spawnColorParticles(mob.position.x - 0.5, mob.position.y + mob.height * 0.6, mob.position.z - 0.5, 0xff8a1e, 4); // 불꽃 조각
  playEffect('fizz', soundVolumeFor(mob) * 0.6);                          // 치익
  hitMob(mob, inLava ? 8 : CONFIG.SUN_BURN_DAMAGE, null);                 // 체력이 줄어듦 (밀리지 않음)
}

/**
 * 모든 몹을 움직이고, 모자라면 새로 내보낸다. (매 프레임)
 * @param {number} dt - 흐른 시간(초)
 */
export function updateMobs(dt) {
  if (!state.isPlaying) return;                                           // 멈춘 동안에는 몹도 멈춤
  spawnTimer -= dt;                                                       // 등장 간격
  if (spawnTimer <= 0) { spawnTimer = CONFIG.MOB_SPAWN_SECONDS; trySpawn(); } // 때가 되면 하나씩
  [...mobs].forEach((mob) => updateMob(mob, dt));                         // 복사본으로 돎 (도는 중에 지워져도 안전)
}

/**
 * 점이 어떤 몹 몸 안에 있는지 찾는다. (화살 맞음)
 * @param {THREE.Vector3} point - 확인할 점
 * @param {object} [ignore] - 빼고 볼 몹 (화살을 쏜 해골)
 */
export function findMobAt(point, ignore = null) {
  return mobs.find((mob) => {                                             // 몹 중에서
    if (mob === ignore || mob.dyingTime >= 0) return false;               // 쏜 몹·쓰러지는 몹은 빼고
    const half = mob.width / 2 + 0.1;                                     // 몸 폭 절반 (조금 넉넉히)
    return Math.abs(point.x - mob.position.x) < half && Math.abs(point.z - mob.position.z) < half // 좌우·앞뒤가 몸 안이고
      && point.y > mob.position.y && point.y < mob.position.y + mob.height + 0.1; // 발부터 머리까지
  });
}

/**
 * 물체(맞은 상자)가 어느 몹의 것인지 찾는다. (조준)
 * @param {THREE.Object3D} object - 광선에 맞은 물체
 */
export function findMobByObject(object) {
  return mobs.find((mob) => {                                             // 몹 중에서
    for (let current = object; current; current = current.parent) {       // 부모를 따라 올라가며
      if (current === mob.group) return mob.dyingTime < 0;                // 그 몹의 그룹이면 (쓰러지는 중은 빼고)
    }
    return false;                                                         // 안 된다고 알려 줍니다.
  });
}
