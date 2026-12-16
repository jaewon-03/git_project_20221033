/**
 * interaction.js
 * 역할: 화면 가운데로 조준한 블록·몬스터·동물을 찾고, 꾹 눌러 캐기(금 가는 효과)·블록 놓기·때리기를 한다.
 *       알맞은 도구·떨어지는 물건·작업대·침대·음식 먹기
 * 사용처: 다른 js 파일이 import 해서 쓴다. (시작은 main.js)
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { scene } from './scene.js'; // 3D 무대(scene.js)에서 가져옵니다.
import { BLOCK_TYPES, BLOCK_ID, getDropKey, getDropCount, isReplaceable, isSolid, isLiquid, getBlockShape, getBlockHeight, getBlockBox } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다. 모양·높이
import { chunks, getBlock, setBlock, fillWaterAround, pourFluid, toBlockKey } from './world.js'; // 세계 데이터(world.js)에서 가져옵니다.
import { spawnBreakParticles, spawnColorParticles } from './particles.js'; // 부서지는 조각(particles.js)에서 가져옵니다. 치명타 별가루
import { addItem, getSelectedBlockId, getSelectedItemId, useSelectedItem, wearSelectedTool, countItem, removeItem, holdItem, swapSelectedItem } from './inventory.js'; // [NEW] 인벤토리(inventory.js)에서 가져옵니다. 닳기·세기·빼기
import { ITEM_TYPES, ITEM_ID, isItem, isTool, getIdByKey, getEnchantLevel } from './items.js'; // 무기·도구(items.js)에서 가져옵니다.
import { spawnDrop } from './drops.js'; // 떨어진 물건(drops.js)에서 가져옵니다.
import { openInventory } from './crafting.js'; // 가방·만들기(crafting.js)에서 가져옵니다. (작업대·화로 우클릭)
import { changeHunger, healPlayer } from './health.js'; // 체력·배고픔(health.js)에서 가져옵니다.
import { isNight } from './sky.js'; // 낮과 밤(sky.js)에서 가져옵니다. (잠자기)
import { clearWeather } from './weather.js'; // 날씨(weather.js)에서 가져옵니다. (자고 나면 맑음)
import { shootArrow } from './arrows.js'; // 화살(arrows.js)에서 가져옵니다.
import { getEyePosition, getLookDirection } from './view.js'; // 시점(view.js)에서 가져옵니다.
import { lightPortal, breakPortalsNear, fillStarFrame } from './travel.js'; // 다른 세계로 가는 문(travel.js)에서 가져옵니다.
import { throwItem, teleportRandomly } from './projectiles.js'; // 던지기·순간 이동(projectiles.js)에서 가져옵니다.
import { shatterCrystal } from './boss.js'; // 회복 수정(boss.js)에서 가져옵니다.
import { toggleBoss } from './warp.js'; // 보스 부르기(warp.js)에서 가져옵니다.
import { getPickId } from './creative.js'; // 가운데 클릭(creative.js)에서 가져옵니다.
import { getAltar } from './dimensions.js'; // 별의 제단 자리(dimensions.js)에서 가져옵니다.
import { mobs, hitMob, findMobByObject, spawnMob, offerGold } from './mobs.js'; // 몬스터·동물(mobs.js)에서 가져옵니다.
import { swingHand } from './hand.js'; // 손(hand.js)에서 가져옵니다.
import { playBlockSound, playEffect } from './audio.js'; // 소리(audio.js)에서 가져옵니다.
import { showMessage, sleepFade } from './ui.js'; // 화면 요소(ui.js)에서 가져옵니다.
import { spawnXpOrbs, equipSelectedArmor } from './survival.js'; // 경험치·갑옷(survival.js)에서 가져옵니다.
import { takeAllFromChest } from './chests.js'; // 상자(chests.js)에서 가져옵니다. // 화면 요소(ui.js)에서 가져옵니다. 잘 때 어두워지는 판
import { igniteBlast, explode } from './explosions.js'; // 폭발(explosions.js)에서 가져옵니다.
import { startTrade } from './villagers.js'; // [NEW] 주민과 거래
import { feedAnimal } from './animals.js'; // [NEW] 동물에게 먹이 주기
import { useFishingRod } from './fishing.js'; // [NEW] 낚시
import { castStaff, throwBoomerang, callStar } from './weapons.js'; // [NEW] 특별한 무기
import { drinkPotion, hasEffect } from './effects.js'; // [NEW] 물약
import { completeGoal } from './journal.js'; // [NEW] 모험 일지
import { clock } from './scene.js'; // [NEW] 게임 시계

/** 지금 든 물건(칸)에 걸린 마법 단계 */
function getHeldEnchant(key) {
  return getEnchantLevel(state.slots[state.selectedSlot], key); // 빈손이면 0
}

// Raycaster: 눈에서 바라보는 방향으로 보이지 않는 광선을 쏴서 처음 맞는 면을 찾습니다. 3인칭에서도 캐릭터 눈 기준 (카메라 기준이면 카메라와 캐릭터 사이 블록을 고르게 됨)
export const raycaster = new THREE.Raycaster();                     // 광선을 쏘는 도구입니다.
const rayOrigin = new THREE.Vector3();                              // 광선 출발점 (눈, 계속 다시 씀)
const rayDirection = new THREE.Vector3();                           // 광선 방향 (계속 다시 씀)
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
  chunks.forEach((chunk) => { if (chunk.mesh) meshes.push(chunk.mesh); }); // 청크 땅 그림만 모읍니다. 물 그림은 빼서 물 너머 블록을 캘 수 있게
  const hit = raycaster.intersectObjects(meshes, false)[0];     // 가장 가까이 맞은 것 하나입니다.
  const gate = findTargetGate(hit ? hit.distance : CONFIG.REACH_DISTANCE); // 앞에 울타리 문이 있으면
  if (gate) return gate;                                          // 문을 먼저 고릅니다.
  if (!hit) return null;                                          // 맞은 블록이 없으면 끝
  const normal = hit.face.normal.clone();                       // 맞은 면이 바라보는 방향입니다. (예: 윗면이면 0,1,0)
  // NOTE: 맞은 점은 면 위에 있으므로, 면 방향 반대로 조금 들어가면 맞은 블록 안쪽이 됩니다. 0.5 → 0.05: 침대처럼 낮은 블록·X자 풀도 맞게
  const inside = hit.point.clone().addScaledVector(normal, -0.05).addScaledVector(rayDirection, 0.01); // [NEW] 맞은 블록 안쪽 점 (모서리를 딱 맞혀도 옆 빈칸이 안 잡히게 보는 쪽으로 조금 더)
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
 * 지금 든 도구가 그 블록에 맞는 도구인지와 등급을 본다.
 * @returns {{held: object|null, isRightTool: boolean, canHarvest: boolean}}
 */
function getToolInfo(blockId) {
  const type = BLOCK_TYPES[blockId];                            // 블록 종류
  const heldId = getSelectedItemId();                           // 든 물건
  const held = heldId !== null && isTool(heldId) ? ITEM_TYPES[heldId] : null; // 도구 정보 (재료·블록이면 null)
  const isRightTool = Boolean(held && type.tool === held.kind); // 돌에 곡괭이, 나무에 도끼, 흙에 삽
  const canHarvest = !type.needsTool || (isRightTool && held.tier >= type.needsTool); // 곡괭이가 필요한 블록은 알맞은 등급이어야 물건이 나옴
  return { held, isRightTool, canHarvest };                     // 결과를 돌려줍니다.
}

/**
 * (x, y, z) 블록을 부수고 떨어질 물건을 떨어뜨린다. 위에 얹힌 풀·꽃·횃불도 함께 떨어진다.
 * @param {boolean} canHarvest - 알맞은 도구로 캤는지 (아니면 아무것도 안 떨어짐)
 */
function breakBlockAt(x, y, z, canHarvest) {
  const brokenId = getBlock(x, y, z);                           // 부수기 전 블록
  if (brokenId === BLOCK_ID.air) return false;                  // [NEW] 빈 칸은 부술 것이 없음
  if (BLOCK_TYPES[brokenId].unbreakable && !state.isCreative) return false; // 기반암·문 틀은 크리에이티브에서만 부술 수 있음
  if (BLOCK_TYPES[brokenId].crystal) return shatterCrystal(x, y, z); // 회복 수정은 터짐
  if (!setBlock(x, y, z, BLOCK_ID.air)) return false;           // 공기로 바꿔 지웁니다.
  if (brokenId === BLOCK_ID.spawner) completeGoal('spawner');     // [NEW] 소환석을 부숨
  if (BLOCK_TYPES[brokenId].door) breakOtherDoorHalf(x, y, z);  // 문이면 위·아래 다른 반쪽도 함께 치웁니다. (문은 하나만 떨어짐)
  if (BLOCK_TYPES[brokenId].container) {                        // 상자면
    takeAllFromChest(toBlockKey(x, y, z)).forEach((item) => spawnDrop(item.id, item.count, x + 0.5, y + 0.5, z + 0.5, item.durability, { enchants: item.enchants })); // 안의 물건을 모두 쏟습니다.
  }
  if (canHarvest && !state.isCreative && BLOCK_TYPES[brokenId].xp) spawnXpOrbs(BLOCK_TYPES[brokenId].xp, x + 0.5, y + 0.5, z + 0.5); // 광석은 경험치 구슬도
  spawnBreakParticles(x, y, z, brokenId);                       // 조각을 튀게 하고
  playBlockSound(BLOCK_TYPES[brokenId].sound, 'break');         // 부서지는 소리
  const dropKey = canHarvest && !state.isCreative ? getDropKey(brokenId) : null; // 떨어질 물건 (크리에이티브는 없음)
  const fortune = dropKey && dropKey !== BLOCK_TYPES[brokenId].key && BLOCK_TYPES[brokenId].key.endsWith('Ore') ? getHeldEnchant('fortune') : 0; // 행운은 광석에서 나오는 물건에만
  if (dropKey) spawnDrop(getIdByKey(dropKey), getDropCount(brokenId) * (1 + Math.floor(Math.random() * (fortune + 1))), x + 0.5, y + 0.3, z + 0.5); // 떨어뜨립니다. (행운 단계만큼 더 나올 수 있음)
  (state.isCreative ? [] : BLOCK_TYPES[brokenId].bonusDrops || []).forEach(([key, chance]) => { // 가끔 나오는 것 (나뭇잎 → 사과) 여러 가지 (나뭇잎 → 사과·묘목, 풀 → 씨앗)
    if (Math.random() < chance) spawnDrop(getIdByKey(key), 1, x + 0.5, y + 0.3, z + 0.5); // 정한 확률로 덤을 떨어뜨립니다.
  });
  const aboveId = getBlock(x, y + 1, z);                        // 바로 위 블록
  if (BLOCK_TYPES[aboveId].support) breakBlockAt(x, y + 1, z, true); // 풀·꽃·횃불이 얹혀 있었으면 함께 떨어집니다.
  breakDetachedLadders(x, y, z);                                // 이 블록에 붙어 있던 사다리도 떨어집니다.
  if (brokenId === BLOCK_ID.obsidian) breakPortalsNear(x, y, z); // 틀이 깨진 지옥문은 꺼짐
  fillWaterAround(x, y, z);                                     // 옆에 물·용암이 있으면 흘러들어 옵니다.
  return true;                                                  // 됐다고 알려 줍니다.
}

/** 문 한쪽을 부수면 위나 아래의 다른 반쪽도 물건 없이 치운다. */
function breakOtherDoorHalf(x, y, z) {
  [y + 1, y - 1].forEach((otherY) => {                          // 위·아래 칸
    if (BLOCK_TYPES[getBlock(x, otherY, z)].door) setBlock(x, otherY, z, BLOCK_ID.air); // 문이면 치움
  });
}

// 사다리 방향별로 붙어 있는 벽 쪽 (사다리 칸 + 이만큼 = 벽 칸)
const LADDER_WALL = { ladderW: [-1, 0], ladderE: [1, 0], ladderN: [0, -1], ladderS: [0, 1] };

/** (x, y, z) 블록이 없어져서 옆 칸 사다리가 붙을 벽이 사라졌으면 그 사다리를 떨어뜨린다. */
function breakDetachedLadders(x, y, z) {
  Object.entries(LADDER_WALL).forEach(([key, [dx, dz]]) => {    // 방향마다
    const lx = x - dx;                                          // 이 블록을 벽으로 쓰는 사다리 자리
    const lz = z - dz;                                          // (앞뒤)
    if (getBlock(lx, y, lz) === BLOCK_ID[key]) breakBlockAt(lx, y, lz, true); // 그 방향 사다리면 떨어짐
  });
}

/**
 * 조준한 블록을 다 캐서 부순다. 얻은 블록은 인벤토리에 들어가고, 물가였다면 물이 흘러든다.
 */
export function breakTargetBlock() {
  const target = state.target;                                  // 지금 조준한 블록입니다.
  if (!target) return;                                          // 조준한 블록이 없으면 아무것도 안 합니다.
  const blockId = getBlock(target.x, target.y, target.z);       // 부수는 블록
  const { held, canHarvest } = getToolInfo(blockId);            // 든 도구
  if (BLOCK_TYPES[blockId].unbreakable && !state.isCreative) { showMessage(`${BLOCK_TYPES[blockId].name}은(는) 부술 수 없어요`); return; } // 안내
  if (!breakBlockAt(target.x, target.y, target.z, canHarvest)) return; // 부수고 떨어뜨립니다.
  if (held && BLOCK_TYPES[blockId].hardness > 0) wearSelectedTool(1); // 도구로 캤으면 조금 닳습니다. (풀·꽃은 안 닳음)
  if (!canHarvest && !state.isCreative) showMessage('알맞은 곡괭이가 있어야 얻을 수 있어요');  // 아무것도 안 나온 이유
  state.breaking.key = '';                                      // 캐기를 끝냅니다.
  state.breaking.progress = 0;                                  //
}

/**
 * 풀·꽃·횃불을 그 자리에 놓을 수 있는지 (아래가 단단해야 하고, 풀·꽃은 흙이나 잔디 위)
 */
function canSupport(blockId, x, y, z) {
  if (!BLOCK_TYPES[blockId].support) return true;               // 받침이 필요 없는 블록이면 됨
  if (isLiquid(getBlock(x, y, z))) return false;                // 물속에는 못 놓음
  const belowId = getBlock(x, y - 1, z);                        // 아래 블록
  const soil = BLOCK_TYPES[blockId].soil;                       // 놓을 수 있는 바닥 이름들 (묘목: 잔디·흙, 밀: 농지)
  if (soil) return soil.includes(BLOCK_TYPES[belowId].key);     // 정해 둔 바닥 위에만 (농지는 높이가 1보다 낮아도 됨)
  if (!isSolid(belowId) || getBlockHeight(belowId) < 1) return false; // 단단한 보통 블록이어야
  const needsSoil = [BLOCK_ID.tallGrass, BLOCK_ID.flowerRed, BLOCK_ID.flowerYellow].includes(blockId); // 풀·꽃인지
  return !needsSoil || belowId === BLOCK_ID.grass || belowId === BLOCK_ID.dirt; // 풀·꽃은 잔디·흙 위에만
}

/**
 * 조준한 면의 바깥쪽 칸에 고른 블록을 놓는다. (우클릭)
 * @returns {boolean} 놓았으면 true
 */
export function placeBlockAtTarget() {
  const target = state.target;                                  // 지금 조준한 블록입니다.
  const blockId = getSelectedBlockId();                         // 고른 칸의 블록 (빈 칸이면 null)
  if (!target || blockId === null) return false;                // 조준한 블록이 없거나 빈 칸이면 아무것도 안 합니다.
  const targetId = getBlock(target.x, target.y, target.z);      // 조준한 블록
  const intoTarget = isReplaceable(targetId) || getBlockShape(targetId) === 'cross'; // 풀·꽃을 조준했으면 그 칸에 놓기
  if (intoTarget && !isReplaceable(targetId)) return false;     // 꽃·횃불 칸에는 놓지 않습니다. (풀만 덮어씀)
  const x = intoTarget ? target.x : target.x + target.normal.x; // 맞은 면 방향으로 한 칸 바깥입니다. 풀이면 그 칸
  const y = intoTarget ? target.y : target.y + target.normal.y; // (윗면이면 한 칸 위)
  const z = intoTarget ? target.z : target.z + target.normal.z; // (옆면이면 그 옆 칸)
  if (!isReplaceable(getBlock(x, y, z))) return false;          // 이미 블록이 있으면 놓지 않습니다. 물 자리에는 놓을 수 있습니다.
  if (isSolid(blockId) && isInsidePlayer(x, y, z)) return false; // 내 몸과 겹치면 놓지 않습니다. 풀·횃불은 겹쳐도 됨
  if (!canSupport(blockId, x, y, z)) return false;              // 풀·꽃·횃불은 받침이 있어야
  if (!setBlock(x, y, z, blockId)) return false;                // 고른 종류의 블록을 놓습니다.
  useSelectedItem();                                            // 인벤토리에서 하나 줄입니다.
  playBlockSound(BLOCK_TYPES[blockId].sound, 'place');          // 놓는 소리
  swingHand();                                                  // 손을 휘두릅니다.
  return true;                                                  // 놓았습니다.
}

/**
 * 조준한 면 바깥쪽에 물건을 놓을 칸을 찾는다. 풀을 조준했으면 그 칸 자체.
 * @returns {{x:number, y:number, z:number}|null}
 */
function getPlaceCell(target) {
  const targetId = getBlock(target.x, target.y, target.z);      // 조준한 블록
  if (isReplaceable(targetId)) return { x: target.x, y: target.y, z: target.z }; // 풀이면 그 칸에
  const cell = { x: target.x + target.normal.x, y: target.y + target.normal.y, z: target.z + target.normal.z }; // 맞은 면 바깥 칸
  return isReplaceable(getBlock(cell.x, cell.y, cell.z)) ? cell : null; // 비어 있어야 놓을 수 있음
}

/**
 * 씨앗·문·사다리처럼 '물건'으로 들고 있다가 블록으로 놓는 것을 놓는다.
 * @param {string} kind - 'wheat0' 씨앗 / 'door' 문 / 'ladder' 사다리
 */
function placeItemBlock(kind) {
  const target = state.target;                                  // 조준한 블록
  if (!target) return false;                                    // 조준한 게 없으면 끝
  const cell = getPlaceCell(target);                            // 놓을 칸
  if (!cell) return false;                                      // 자리가 없으면 끝
  let placed = null;                                            // 실제로 놓은 블록 번호
  if (kind === 'ladder') {                                      // 사다리: 옆면에만, 붙는 벽 방향으로
    if (target.normal.y !== 0 || !isSolid(getBlock(target.x, target.y, target.z)) || getBlockShape(getBlock(target.x, target.y, target.z)) !== 'cube') { showMessage('사다리는 블록 옆면에 붙여요'); return false; } // 벽 옆면이 아니면 안 됨
    const key = target.normal.x === 1 ? 'ladderW' : target.normal.x === -1 ? 'ladderE' : target.normal.z === 1 ? 'ladderN' : 'ladderS'; // 벽이 있는 쪽 (벽에서 나온 방향의 반대)
    placed = BLOCK_ID[key];                                     // 그 방향 사다리
    if (!setBlock(cell.x, cell.y, cell.z, placed)) return false; // 놓음
  } else if (kind === 'gate') {                                   // 울타리 문
    if (isInsidePlayer(cell.x, cell.y, cell.z)) return false;     // 몸이 있는 자리에는 못 놓음
    const look = getLookDirection(rayDirection);                  // 보는 방향
    placed = Math.abs(look.z) >= Math.abs(look.x) ? BLOCK_ID.gateClosedX : BLOCK_ID.gateClosedZ; // 내 앞을 가로막는 방향으로
    if (!setBlock(cell.x, cell.y, cell.z, placed)) return false;  // 놓기
  } else if (kind === 'door') {                                 // 문: 두 칸 높이, 바라보는 방향에 맞게
    const below = getBlock(cell.x, cell.y - 1, cell.z);         // 문 아래 블록
    const upperFree = isReplaceable(getBlock(cell.x, cell.y + 1, cell.z)); // 위 칸도 비었는지
    if (!isSolid(below) || getBlockHeight(below) < 1 || !upperFree) { showMessage('문은 땅 위 두 칸 빈 곳에 놓아요'); return false; } // 자리 확인
    if (isInsidePlayer(cell.x, cell.y, cell.z) || isInsidePlayer(cell.x, cell.y + 1, cell.z)) return false; // 내 몸과 겹치면 안 됨
    const look = getLookDirection(rayDirection);                // 바라보는 방향
    placed = Math.abs(look.z) >= Math.abs(look.x) ? BLOCK_ID.doorClosedX : BLOCK_ID.doorClosedZ; // 앞뒤를 보면 좌우로 막는 문, 옆을 보면 앞뒤로 막는 문
    if (!setBlock(cell.x, cell.y, cell.z, placed)) return false; // 아래 칸
    setBlock(cell.x, cell.y + 1, cell.z, placed);               // 위 칸
  } else {                                                      // 씨앗 (밀 싹): 농지 위에만
    placed = BLOCK_ID[kind];                                    // 놓을 블록
    if (!canSupport(placed, cell.x, cell.y, cell.z)) { showMessage('씨앗은 괭이로 간 농지에 심어요'); return false; } // 바닥 확인
    if (!setBlock(cell.x, cell.y, cell.z, placed)) return false; // 심음
  }
  useSelectedItem();                                            // 하나 씀
  playBlockSound(BLOCK_TYPES[placed].sound, 'place');           // 놓는 소리
  swingHand();                                                  // 손을 휘두름
  return true;                                                  // 놓았음
}

/** 괭이로 잔디·흙을 갈아 농지로 만든다. (위가 비어 있어야) */
function tillTarget() {
  const target = state.target;                                  // 조준한 블록
  swingHand();                                                  // 손을 휘두름
  if (!target) return false;                                    // 없으면 끝
  const blockId = getBlock(target.x, target.y, target.z);       // 조준한 블록
  if (blockId !== BLOCK_ID.grass && blockId !== BLOCK_ID.dirt) return false; // 잔디·흙만 갈 수 있음
  const aboveId = getBlock(target.x, target.y + 1, target.z);   // 위 칸
  if (aboveId !== BLOCK_ID.air && !isReplaceable(aboveId)) return false; // 위가 막혀 있으면 안 됨
  if (aboveId !== BLOCK_ID.air) breakBlockAt(target.x, target.y + 1, target.z, true); // 풀이 있으면 베고 (가끔 씨앗)
  setBlock(target.x, target.y, target.z, BLOCK_ID.farmland);    // 농지로
  wearSelectedTool(1);                                          // 괭이가 조금 닳음
  playEffect('till');                                           // 사각
  return true;                                                  // 갈았음
}

/** 문을 열거나 닫는다. 위·아래 두 칸을 함께 바꾼다. */
function toggleDoor(x, y, z) {
  const bottomY = BLOCK_TYPES[getBlock(x, y - 1, z)].door ? y - 1 : y; // 아래쪽 반 높이
  const nextId = BLOCK_ID[BLOCK_TYPES[getBlock(x, bottomY, z)].door]; // 바뀔 문 (열림 ↔ 닫힘)
  const isClosing = isSolid(nextId);                            // 닫는 중인지
  if (isClosing && (isInsidePlayer(x, bottomY, z) || isInsidePlayer(x, bottomY + 1, z))) { showMessage('문 자리에서 비켜야 닫을 수 있어요'); return; } // 끼이지 않게
  setBlock(x, bottomY, z, nextId);                              // 아래 칸
  if (BLOCK_TYPES[getBlock(x, bottomY + 1, z)].door) setBlock(x, bottomY + 1, z, nextId); // 위 칸
  playEffect(isClosing ? 'doorClose' : 'doorOpen');             // 끼익·탁
  swingHand();                                                  // 손을 뻗음
}

/** 울타리 문을 열거나 닫는다. */
function toggleGate(x, y, z) {
  const nextId = BLOCK_ID[BLOCK_TYPES[getBlock(x, y, z)].gate];  // 바뀔 블록
  const isClosing = isSolid(nextId);                              // 닫히는 쪽인지
  if (isClosing && isInsidePlayer(x, y, z)) { showMessage('문 자리에서 비켜야 닫을 수 있어요'); return; } // 몸이 끼지 않게
  setBlock(x, y, z, nextId);                                      // 바꾸기
  playEffect(isClosing ? 'doorClose' : 'doorOpen');               // 문소리
  swingHand();                                                    // 손 휘두름
}

/**
 * 조준한 블록이 우클릭으로 쓰는 블록(작업대·상자·문·폭약 등)이면 쓴다.
 * @returns {boolean} 썼으면 true
 */
function useTargetBlock(target, targetId) {
  const type = BLOCK_TYPES[targetId];                             // 블록 정보
  const { x, y, z } = target;                                     // 칸
  if (type.station) openInventory();                              // 작업대·화로
  else if (type.enchants) openInventory(null, true);              // 마법부여대
  else if (targetId === BLOCK_ID.bed) sleepInBed(x, y, z);        // 침대
  else if (type.container) openInventory(toBlockKey(x, y, z));    // 상자
  else if (type.door) toggleDoor(x, y, z);                        // 문
  else if (type.gate) toggleGate(x, y, z);                        // 울타리 문
  else if (type.explosive) { igniteBlast(x, y, z); swingHand(); showMessage('폭약에 불이 붙었어요. 멀리 피해요!'); } // 폭약
  else return false;                                              // 쓰는 블록이 아님
  state.isPlaceHeld = false;                                      // 꾹 누르고 있어도 손에 든 블록이 이어서 놓이지 않게
  return true;                                                    //
}

/**
 * 양동이로 조준한 물·용암 칸을 찾는다. 액체는 조준 대상이 아니라서 따로 광선을 조금씩 나아가며 본다.
 * @returns {{x: number, y: number, z: number, blockId: number}|null}
 */
function findTargetLiquid() {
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

/** 양동이 쓰기: 빈 것은 뜨고, 든 것은 붓는다 */
function useBucket(itemId) {
  const pours = ITEM_TYPES[itemId].pours;                       // 든 것 ('water' | 'lava' | 없음)
  swingHand();                                                  // 손을 흔들고
  if (!pours) {                                                 // 빈 양동이
    const liquid = findTargetLiquid();                          // 조준한 액체
    if (!liquid) { showMessage('물이나 용암을 보고 우클릭해요'); return; } // 없음
    const isLavaCell = liquid.blockId === BLOCK_ID.lava;        // 용암인지
    setBlock(liquid.x, liquid.y, liquid.z, BLOCK_ID.air);       // 떠내고
    const fullId = isLavaCell ? ITEM_ID.lavaBucket : ITEM_ID.waterBucket; // 채운 양동이
    if (swapSelectedItem(fullId) > 0) spawnDrop(fullId, 1, state.position.x, state.position.y + 1, state.position.z); // 가방이 꽉 차면 떨어뜨림
    playEffect(isLavaCell ? 'fizz' : 'splash', 0.6);            // 소리
    return;                                                     // 끝
  }
  const cell = state.target && getPlaceCell(state.target);      // 부을 칸
  if (!cell) return;                                            // 자리가 없음
  if (pours === 'water' && state.dimension === 'hell') {        // 지옥에서는 물이 말라 버림
    spawnColorParticles(cell.x, cell.y + 0.4, cell.z, 0xe8eef2, 14); // 김
    playEffect('fizz');                                         // 치익
    swapSelectedItem(ITEM_ID.bucket);                           // 빈 양동이로
    showMessage('지옥이 너무 뜨거워 물이 바로 말라 버렸어요'); // 안내
    return;                                                     // 끝
  }
  const result = pourFluid(cell.x, cell.y, cell.z, BLOCK_ID[pours]); // 부음
  if (!result) return;                                          // 못 부음
  playEffect(result === 'hardened' ? 'fizz' : 'splash', 0.7);   // 소리
  if (result === 'hardened') showMessage('용암이 식어 흑요석이 되었어요'); // 안내
  swapSelectedItem(ITEM_ID.bucket);                             // 빈 양동이로
}

/** 점화석: 폭약·지옥문에 불을 붙인다 */
function useLighter(target, targetId) {
  if (!target) return;                                          // 조준한 블록이 없음
  swingHand();                                                  // 탁
  playEffect('lighter');                                        // 불꽃 소리
  const cell = { x: target.x + target.normal.x, y: target.y + target.normal.y, z: target.z + target.normal.z }; // 불을 붙일 칸
  spawnColorParticles(cell.x, cell.y + 0.2, cell.z, 0xffa52a, 6); // 불티
  if (BLOCK_TYPES[targetId].explosive) igniteBlast(target.x, target.y, target.z); // 폭약
  else {                                                        // 지옥문
    const { x, y, z } = target;                                 // 누른 블록
    const around = [cell, { x, y: y + 1, z }, { x, y: y - 1, z }, { x: x + 1, y, z }, { x: x - 1, y, z }, { x, y, z: z + 1 }, { x, y, z: z - 1 }]; // 틀의 앞면을 눌러도 되게 둘레 칸도 봄
    const isLit = around.some((spot) => lightPortal(spot.x, spot.y, spot.z)); // 하나라도 문이 열리면 됨
    if (!isLit && targetId === BLOCK_ID.obsidian) showMessage('흑요석으로 안쪽이 가로 2칸·세로 3칸 이상인 틀을 만들어야 문이 열려요'); // 방법 안내
  }
  wearSelectedTool(1);                                          // 닳음
}

/** 별의 눈: 틀에 끼우거나, 던져서 제단 방향을 본다 */
function useStarEye(target, targetId) {
  if (target && targetId === BLOCK_ID.starFrame && state.dimension === 'over') { fillStarFrame(target.x, target.y, target.z); useSelectedItem(); swingHand(); return; } // 틀에 끼움
  if (state.dimension !== 'over') { showMessage('별의 눈은 지상 세계에서만 길을 알려 줘요'); return; } // 다른 세계
  const altar = getAltar();                                     // 제단 자리
  const distance = Math.round(Math.hypot(altar.x - state.position.x, altar.z - state.position.z)); // 거리
  throwItem('eye', getEyePosition(), getLookDirection());       // 던짐
  useSelectedItem();                                            // 하나 씀 (대부분 다시 떨어짐)
  swingHand();                                                  // 손
  showMessage(distance < 12 ? '별의 제단이 바로 근처예요!' : `별의 눈이 날아간 쪽으로 약 ${distance}칸 · 별의 제단`); // 안내
}

/** [NEW] 바라보는 주민·동물에게 우클릭했을 때. 무언가 했으면 true */
function useOnMob(mob, itemId) {
  if (mob.kind === 'villager') {                                  // [NEW] 주민
    if (startTrade(mob, clock.elapsedTime)) openInventory(null, false, true); // [NEW] 거래 창
    return true;                                                  // [NEW] 끝
  }
  if (!feedAnimal(mob, itemId)) return false;                     // [NEW] 먹이가 아님
  useSelectedItem();                                              // [NEW] 하나 씀
  swingHand();                                                    // [NEW] 내밀기
  return true;                                                    // [NEW] 먹였음
}

/**
 * 특별한 물건을 쓴다. 여기서 처리했으면 true
 * @param {string} kind - 물건 종류 (ITEM_TYPES의 kind)
 */
function useSpecialItem(itemId, kind, target, targetId) {
  if (kind === 'lighter') useLighter(target, targetId);         // 점화석
  else if (kind === 'bucket') useBucket(itemId);                // 양동이
  else if (kind === 'eye') useStarEye(target, targetId);        // 별의 눈
  else if (kind === 'pearl') { throwItem('pearl', getEyePosition(), getLookDirection()); useSelectedItem(); swingHand(); } // 공허 구슬
  else if (kind === 'rod') useFishingRod();                        // [NEW] 낚싯대: 던지기·당기기
  else if (kind === 'staff') castStaff();                         // [NEW] 별 지팡이
  else if (kind === 'boomerang') throwBoomerang();                // [NEW] 부메랑
  else if (kind === 'egg') {                                    // 소환 알
    if (!target) return true;                                   // 조준한 블록이 없음
    if (['dragon', 'manta'].includes(ITEM_TYPES[itemId].spawns)) { if (toggleBoss(ITEM_TYPES[itemId].spawns)) useSelectedItem(); swingHand(); return true; } // 보스는 하늘에서 나타남
    spawnMob(ITEM_TYPES[itemId].spawns, target.x + target.normal.x + 0.5, target.y + target.normal.y + (target.normal.y < 0 ? -1 : 0), target.z + target.normal.z + 0.5); // 그 자리에
    useSelectedItem(); swingHand(); playEffect('pickup');       // 하나 씀
  } else return false;                                          // 특별한 물건이 아님
  return true;                                                  // 처리함
}

/** 가운데 클릭: 조준한 블록을 손에 든다 (크리에이티브) */
export function handlePickPress() {
  if (!state.isCreative || !state.target) return;               // 크리에이티브에서만
  const id = getPickId(getBlock(state.target.x, state.target.y, state.target.z)); // 그 블록의 번호
  if (id !== null) holdItem(id);                                // 손에 듦
}

/**
 * 왼쪽 버튼을 누른 순간: 몬스터·동물을 조준했으면 때리고, 무한 모드면 블록을 바로 부순다. (아니면 꾹 눌러 캐기)
 */
export function handlePrimaryPress() {
  swingHand();                                                  // 손을 휘두릅니다.
  state.isEating = false;                                       // 때리면 먹기를 멈춥니다.
  if (state.targetMob) {                                        // 몬스터·동물을 조준했으면
    if (state.attackCooldown <= 0) {                            // 다시 때릴 수 있을 때만
      const itemId = getSelectedItemId();                       // 든 물건
      const weapon = itemId !== null && isItem(itemId) ? ITEM_TYPES[itemId].damage : undefined; // 무기 공격력 (재료·음식은 없음)
      const isCritical = !state.isOnGround && state.velocityY < -1 && !state.isInWater; // 떨어지면서 때리면 치명타
      const sharpness = getHeldEnchant('sharpness') * CONFIG.ENCHANT_SHARPNESS_DAMAGE; // 날카로움 마법
      const damage = Math.round(((weapon ?? CONFIG.PLAYER_ATTACK_DAMAGE) + sharpness) * (isCritical ? 1.5 : 1)) + (hasEffect('strength') ? CONFIG.STRENGTH_POTION : 0); // [NEW] 공격력
      const mob = state.targetMob;                              // 맞을 몹
      hitMob(mob, damage);                                      // 때리고 무기 공격력으로
      if (itemId !== null && isItem(itemId) && ITEM_TYPES[itemId].callsStar && mob.type.hostile) callStar(mob.position); // [NEW] 별빛 검: 별이 떨어짐
      if (isCritical) spawnColorParticles(mob.position.x - 0.5, mob.position.y + mob.height * 0.7, mob.position.z - 0.5, 0xfff2a0, 10); // 치명타면 노란 별가루
      if (isTool(itemId)) wearSelectedTool(1);                  // 무기·도구가 조금 닳습니다.
      state.attackCooldown = CONFIG.ATTACK_COOLDOWN;            // 잠깐 쉽니다.
    }
    return;                                                     // 블록은 캐지 않습니다.
  }
  if (!state.target) { playEffect('swing'); return; }           // 허공이면 '슉' 소리만
  if (state.isCreative) { breakTargetBlock(); state.breakCooldown = CONFIG.CREATIVE_BREAK_SECONDS; } // 크리에이티브면 바로 부숨 (누르고 있으면 updateActions가 이어서)
}

/**
 * 오른쪽 버튼을 누른 순간: 블록을 하나 놓고, 꾹 누르면 일정 간격으로 계속 놓는다.
 */
export function handleSecondaryPress() {
  const itemId = getSelectedItemId();                           // 든 물건
  const target = state.target;                                  // 조준한 블록
  const isSneaking = state.pressedKeys.has('ShiftLeft') || state.pressedKeys.has('ShiftRight'); // Shift를 누르고 있으면 블록 열기 대신 놓기
  if (state.targetMob && (itemId === ITEM_ID.goldIngot || itemId === ITEM_ID.emerald) && offerGold(state.targetMob)) { useSelectedItem(); swingHand(); state.isPlaceHeld = false; return; } // 도깨비에게 금·에메랄드를 줌
  if (state.targetMob && !isSneaking && useOnMob(state.targetMob, itemId)) { state.isPlaceHeld = false; return; } // [NEW] 주민 거래·동물 먹이
  const targetId = target ? getBlock(target.x, target.y, target.z) : BLOCK_ID.air; // 조준한 블록 번호
  if (target && !state.targetMob && !isSneaking && useTargetBlock(target, targetId)) return; // 쓰는 블록이면 쓰고 끝 (Shift를 누르면 블록 놓기)
  if (itemId !== null && isItem(itemId)) {                      // 무기·도구를 들었으면 블록을 놓지 않고 재료·음식도
    const kind = ITEM_TYPES[itemId].kind;                       // 종류
    if (useSpecialItem(itemId, kind, target, targetId)) { state.isPlaceHeld = false; return; } // 점화석·양동이·구슬·소환 알 같은 특별한 물건
    if (kind === 'potion') { state.isEating = true; state.eatProgress = 0; return; } // [NEW] 물약은 꾹 눌러 마심
    if (kind === 'armor') { equipSelectedArmor(); return; }     // 갑옷이면 입기
    if (kind === 'hoe') { tillTarget(); return; }               // 괭이면 밭 갈기
    if (ITEM_TYPES[itemId].places) { placeItemBlock(ITEM_TYPES[itemId].places); return; } // 씨앗·문·사다리면 놓기
    if (kind === 'bow') {                                       // 활이면
      if (countItem(ITEM_ID.arrow) <= 0) { showMessage('화살이 없어요 (작업대에서 막대기·깃털·돌로 만들어요)'); return; } // 화살이 있어야 함
      state.isDrawingBow = true; state.bowCharge = 0; playEffect('bowDraw'); // 활이면 당기기 시작
    }
    if (kind === 'food') {                                      // 음식이면
      if (state.hunger >= CONFIG.MAX_HUNGER && !ITEM_TYPES[itemId].heal && !ITEM_TYPES[itemId].teleports && !state.isCreative) showMessage('배가 불러요'); // 배부르면 못 먹음 (황금 사과는 먹을 수 있음)
      else { state.isEating = true; state.eatProgress = 0; }    // 먹기 시작 (꾹 눌러야 함)
    }
    return;                                                     //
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
  updateEating(dt);                                             // 음식 먹기
  state.breakCooldown = Math.max(0, (state.breakCooldown ?? 0) - dt);     // 크리에이티브 부수기 간격
  if (state.isCreative && state.isPlaying && state.isBreakHeld && state.target && !state.targetMob && state.breakCooldown <= 0) { // 누르고 있으면
    breakTargetBlock();                                                   // 이어서 부숨
    swingHand();                                                          // 손도 흔듦
    state.breakCooldown = CONFIG.CREATIVE_BREAK_SECONDS;                  // 다음까지
  }
  const target = state.target;                                  // 조준한 블록
  const canDig = state.isPlaying && state.isBreakHeld && target && !state.targetMob && !state.isCreative; // 캐는 중인지 targetMob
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
    const blockId = getBlock(target.x, target.y, target.z);     // 블록 번호
    const type = BLOCK_TYPES[blockId];                          // 블록 종류
    const { held, isRightTool, canHarvest } = getToolInfo(blockId); // 든 도구가 맞는지
    const efficiency = getHeldEnchant('efficiency');                // 빠른 손 마법 단계
    const toolBonus = isRightTool ? held.mineSpeed + (efficiency > 0 ? efficiency * efficiency + 1 : 0) : 1; // 알맞은 도구면 등급만큼 빠르고, 마법이면 더 빠름
    const penalty = canHarvest ? 1 : 1 / 3.3;                   // 알맞은 곡괭이가 없으면 아주 느립니다.
    const speed = (state.isInWater ? 0.5 : 1) * (state.isOnGround || state.isInWater ? 1 : 0.4) * toolBonus * penalty; // 물속에서는 캐는 속도가 절반입니다. 도구 배수 공중에서는 느림
    if (type.unbreakable) state.breaking.progress = 0;           // 기반암은 금이 가지 않습니다.
    else state.breaking.progress += type.hardness > 0 ? (dt * speed) / type.hardness : 1; // 단단할수록 천천히 찹니다. 풀·꽃(0)은 바로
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
  updateBow(dt);                                                // 활 당기기·쏘기
  state.placeCooldown -= dt;                                    // 계속 놓기 간격
  if (state.isPlaying && state.isPlaceHeld && state.placeCooldown <= 0) { // 오른쪽을 꾹 누르고 있고 때가 되면
    placeBlockAtTarget();                                       // 하나 더 놓고
    state.placeCooldown = CONFIG.PLACE_REPEAT_SECONDS;          // 다시 기다립니다.
  }
}

/**
 * 활: 우클릭을 누르고 있는 동안 당기고(최대 1초), 떼면 당긴 만큼 세게 화살을 쏜다.
 * @param {number} dt - 흐른 시간(초)
 */
function updateBow(dt) {
  if (!state.isDrawingBow) return;                              // 당기는 중이 아니면 끝
  const itemId = getSelectedItemId();                           // 든 물건
  const stillBow = state.isPlaying && itemId !== null && isItem(itemId) && ITEM_TYPES[itemId].kind === 'bow'; // 아직 활을 들고 있는지
  if (stillBow && state.isPlaceHeld) {                          // 계속 누르고 있으면
    state.bowCharge = Math.min(1, state.bowCharge + dt / CONFIG.BOW_FULL_CHARGE_SECONDS); // 더 당깁니다.
    return;                                                     //
  }
  if (stillBow && state.bowCharge >= CONFIG.BOW_MIN_CHARGE && removeItem(ITEM_ID.arrow, 1)) { // 손을 뗐고 충분히 당겼으면 화살 하나를 씀
    const power = getHeldEnchant('power');                        // 힘 마법 단계
    const damage = Math.max(2, Math.round(CONFIG.ARROW_MAX_DAMAGE * state.bowCharge * (1 + power * CONFIG.ENCHANT_POWER))); // 당긴 만큼, 마법만큼 셈
    shootArrow(getEyePosition(), getLookDirection(), state.bowCharge, { damage }); // 발사
    wearSelectedTool(1);                                        // 활이 조금 닳습니다.
    swingHand();                                                // 손이 튕기는 느낌
  }
  state.isDrawingBow = false;                                   // 당기기 끝
  state.bowCharge = 0;                                          //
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

/**
 * 음식을 꾹 눌러 먹는다. 다 먹으면 배고픔이 찬다.
 * @param {number} dt - 흐른 시간(초)
 */
function updateEating(dt) {
  if (!state.isEating) return;                                  // 먹는 중이 아니면 끝
  const itemId = getSelectedItemId();                           // 든 물건
  const food = itemId !== null && isItem(itemId) ? ITEM_TYPES[itemId].food || ITEM_TYPES[itemId].effect : undefined; // [NEW] 음식이면 채우는 양
  if (!state.isPlaying || !state.isPlaceHeld || !food) { state.isEating = false; state.eatProgress = 0; return; } // 손을 떼거나 바꾸면 멈춤
  const before = state.eatProgress;                             // 이전 진행
  state.eatProgress += dt / CONFIG.EAT_SECONDS;                 // 먹는 중
  if (Math.floor(before * 6) !== Math.floor(state.eatProgress * 6)) playEffect(ITEM_TYPES[itemId].effect ? 'bubble' : 'eat'); // [NEW] 꿀꺽 또는 냠냠
  if (state.eatProgress < 1) return;                            // 아직이면 계속
  if (ITEM_TYPES[itemId].effect) {                                // [NEW] 물약이면
    drinkPotion(ITEM_TYPES[itemId]);                              // [NEW] 효과
    useSelectedItem();                                            // [NEW] 한 병 씀
    if (!state.isCreative) addItem(ITEM_ID.bottle, 1);            // [NEW] 빈 병이 남음
    state.isEating = false; state.eatProgress = 0; state.isPlaceHeld = false; // [NEW] 다 마심
    return;                                                       // [NEW] 끝
  }
  changeHunger(food);                                           // 배고픔이 차고
  useSelectedItem();                                            // 음식 하나를 씁니다.
  playEffect('burp');                                           // 꺽
  state.eatProgress = 0;                                        // 처음부터
  const heal = ITEM_TYPES[itemId].heal || 0;                      // 체력을 채워 주는 음식인지
  if (ITEM_TYPES[itemId].teleports && teleportRandomly({ position: state.position, width: CONFIG.PLAYER_WIDTH, height: CONFIG.PLAYER_HEIGHT }, 9)) { state.fallStartY = state.position.y; playEffect('teleport'); } // 공허 열매는 먹으면 순간 이동
  if (heal > 0) { healPlayer(heal); showMessage(`체력이 ${heal} 찼어요`); } // 황금 사과
  state.isEating = heal === 0 && state.hunger < CONFIG.MAX_HUNGER; // 배가 덜 찼으면 이어서 먹음 (황금 사과는 하나씩만)
}

/**
 * 침대에 눕는다. 여기를 다시 태어날 곳으로 정하고, 밤(또는 천둥)이면 아침까지 잔다.
 */
function sleepInBed(x, y, z) {
  if (state.dimension !== 'over') {                             // 다른 세계에서는
    setBlock(x, y, z, BLOCK_ID.air);                            // 침대가 사라지고
    explode(new THREE.Vector3(x + 0.5, y + 0.5, z + 0.5), 5, '다른 세계에서 자려다 침대가 터졌어요'); // 크게 터짐
    return;                                                     // 끝
  }
  state.spawnPoint = { x, z };                                  // 다시 태어날 곳 = 이 침대 (위에서 떨어지며 시작)
  if (!isNight() && state.weather !== 'thunder') { showMessage('다시 태어날 곳을 이 침대로 정했어요 · 잠은 밤에만 잘 수 있어요'); return; } // 낮이면 못 잠
  const danger = mobs.some((mob) => mob.type.hostile && mob.position.distanceTo(state.position) < CONFIG.SLEEP_SAFE_DISTANCE); // 근처 몬스터
  if (danger) { showMessage('근처에 몬스터가 있어서 잘 수 없어요'); return; } // 화면에 알림을 띄웁니다.
  if (state.isSleeping) return;                                 // 이미 자는 중
  state.isSleeping = true;                                      // 잠듦
  sleepFade.classList.add('is-sleeping');                       // 화면이 까맣게
  setTimeout(() => {                                            // 잠시 뒤
    state.timeOfDay = CONFIG.WAKE_TIME;                         // 아침이 되고
    clearWeather();                                             // 날씨가 갭니다.
    sleepFade.classList.remove('is-sleeping');                  // 화면이 밝아지고
    state.isSleeping = false;                                   // 상태를 바꿉니다.
    showMessage('푹 자고 아침이 되었어요 · 다시 태어날 곳을 정했어요'); // 화면에 알림을 띄웁니다.
  }, 1600);                                                     // 1.6초 (화면이 어두워지는 시간)
}
