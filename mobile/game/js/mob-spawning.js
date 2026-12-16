/**
 * mob-spawning.js
 * 역할: 몹을 만들고 없앤다. 밤·동굴·지옥마다 알맞은 자리를 찾아 몬스터와 동물을 내보낸다.
 * 사용처: mobs.js가 정한 간격마다 trySpawn(), 여러 파일이 spawnMob()·removeMob()을 부른다.
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { scene } from './scene.js'; // 3D 무대(scene.js)에서 가져옵니다.
import { BLOCK_ID, isLiquid, isOpaque } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다.
import { MOB_TYPES } from './mob-types.js'; // 몬스터·동물 성질(mob-types.js)에서 가져옵니다.
import { findSurfaceY, getBlock } from './world.js'; // 세계 데이터(world.js)에서 가져옵니다.
import { getLightLevels, updateBodyLight } from './lighting.js'; // 칸마다 빛(lighting.js)에서 가져옵니다.
import { getRules } from './difficulty.js'; // 난이도(difficulty.js)에서 가져옵니다.
import { isNight } from './sky.js'; // 낮과 밤(sky.js)에서 가져옵니다.
import { mobs } from './mobs.js'; // 몬스터·동물(mobs.js)에서 가져옵니다.

const NIGHT_SPAWN_TABLE = [['zombie', 0.36], ['skeleton', 0.25], ['spider', 0.17], ['boomcap', 0.17], ['wanderer', 0.05]]; // 밤과 어두운 동굴에 나타나는 몬스터 비율 (방랑자는 드묾)
const HELL_SPAWN_TABLE = [['goblin', 0.5], ['ember', 0.25], ['lavablob', 0.25]]; // 지옥 몬스터 비율
const ANIMAL_TABLE = [['pig', 0.27], ['cow', 0.25], ['sheep', 0.25], ['chicken', 0.23]]; // 동물 비율 소 추가

// ----- 만들기·없애기 -----

/**
 * 몹 하나를 만들어 (x, y, z)에 세운다.
 * @param {string} kind - 'zombie' | 'skeleton' | 'spider' | 'pig' | 'chicken' | 'sheep' | 'cow'
 */
export function spawnMob(kind, x, y, z, options = {}) {
  const type = MOB_TYPES[kind];                                           // 종류 성질
  const look = type.build(options);                                              // 모습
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
  updateBodyLight(mob, mob.light, 0);                // 생긴 자리의 빛으로 바로 맞춤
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
export function pickWeighted(table) {
  let roll = Math.random();                                               // 0~1
  for (const [kind, weight] of table) {                                 // 비율만큼 빼다 0 아래면 그것
    roll -= weight;                                                     // 이 종류의 몫을 뺌
    if (roll <= 0) return kind;                                         // 뽑힌 종류
  }
  return table[table.length - 1][0];                                      // 혹시 남으면 마지막
}

/**
 * 플레이어 둘레에서 몹이 설 자리를 찾는다. (물 위·안 된 곳은 빼고)
 * @param {boolean} needGrass - 동물처럼 잔디 위에만 나와야 하면 true
 * @returns {{x:number,y:number,z:number}|null}
 */
function findSpawnSpot(needGrass) {
  for (let tries = 0; tries < CONFIG.MOB_SPAWN_TRIES; tries++) {                               // 몇 번 시도
    const angle = Math.random() * Math.PI * 2;                            // 아무 방향
    const distance = CONFIG.MOB_SPAWN_MIN + Math.random() * (CONFIG.MOB_SPAWN_MAX - CONFIG.MOB_SPAWN_MIN); // 정한 거리 사이
    const x = Math.floor(state.position.x + Math.sin(angle) * distance); // 칸 x
    const z = Math.floor(state.position.z + Math.cos(angle) * distance); // 칸 z
    const y = findSurfaceY(x, z);                                         // 서 있을 높이
    if (y <= CONFIG.WORLD_BOTTOM_Y + 1 || y >= CONFIG.WORLD_HEIGHT - 2) continue; // [NEW] 땅이 없거나 너무 높으면 다시
    if (Math.abs(y - state.position.y) > CONFIG.MOB_SPAWN_HEIGHT) continue; // [NEW] 깊은 땅속에 있을 때 땅 위에 생기면 바로 사라지므로 건너뜀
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
export function isDarkCave(x, y, z) {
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
    for (let y = top; y > top - CONFIG.CAVE_SPAWN_HEIGHT * 2 && y > CONFIG.WORLD_BOTTOM_Y + 1; y--) { // 위에서 아래로 내려오며
      const isFloor = isOpaque(getBlock(x, y - 1, z)) && getBlock(x, y, z) === BLOCK_ID.air && getBlock(x, y + 1, z) === BLOCK_ID.air; // 바닥 위 두 칸이 빈 곳
      if (isFloor && (!needDark || isDarkCave(x, y, z))) return { x: x + 0.5, y, z: z + 0.5 }; // 어두우면 여기 (지옥은 밝아도 됨)
    }
  }
  return null;                                                  // 못 찾음
}

/** 정한 수보다 적으면 몬스터나 동물을 하나 내보낸다. (MOB_SPAWN_SECONDS마다) */
export function trySpawn() {
  if (state.dimension !== 'over') {                             // 다른 세계는 그 세계 몬스터만
    const count = mobs.filter((mob) => mob.type.attack !== 'boss' && !mob.type.isBossPart).length; // 보스는 빼고 셈
    const isHell = state.dimension === 'hell';                  // 지옥인지
    if (count >= (isHell ? CONFIG.HELL_MOB_CAP : CONFIG.VOID_MOB_CAP) * getRules().mobs) return; // 난이도 · 꽉 참
    const spot = isHell ? findCaveSpot(false) : findSpawnSpot(false); // 지옥은 동굴 바닥, 공허는 섬 위
    if (spot) spawnMob(isHell ? pickWeighted(HELL_SPAWN_TABLE) : 'wanderer', spot.x, spot.y, spot.z); // 내보냄
    return;                                                     // 끝
  }
  const night = isNight();                                                // 밤인지
  const caveCount = mobs.filter((mob) => mob.isCave).length;                  // 동굴에서 생긴 몬스터 수
  const hostileCount = mobs.filter((mob) => mob.type.hostile && !mob.isCave && !mob.isSpawned && !mob.type.isBossPart).length; // 땅 위 몬스터 수
  if (caveCount < CONFIG.CAVE_HOSTILE_CAP * getRules().mobs) { // 난이도 ·                                   // 동굴 자리가 남으면 (낮에도)
    const cave = findCaveSpot();                                               // 어두운 자리를 찾아
    if (cave) spawnMob(pickWeighted(NIGHT_SPAWN_TABLE), cave.x, cave.y, cave.z).isCave = true; // 몬스터를 만들고 표시
  }
  const animalCount = mobs.filter((mob) => !mob.type.hostile && !mob.isKept && mob.kind !== 'villager').length;                         // 지금 동물 수
  if (hostileCount < (night ? CONFIG.HOSTILE_CAP_NIGHT : CONFIG.HOSTILE_CAP_DAY) * getRules().mobs) { // 난이도 · 몬스터가 모자라면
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
