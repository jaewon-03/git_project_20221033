/**
 * travel.js
 * 역할: 다른 세계로 가는 문을 다룬다. 흑요석 틀에 불을 붙여 지옥문을 열고, 별의 제단에 눈을 끼워 별의 문을 연다.
 *       문에 들어가면 세계를 바꾸고, 도착한 곳에 문이 없으면 새로 만든다.
 * 사용처: main.js(매 프레임), item-use.js(점화석·별의 눈), player.js(지상으로 돌아오기), warp.js(이동 메뉴)
 */

import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 현재 상태(state.js)에서 가져옵니다.
import { BLOCK_TYPES, BLOCK_ID, isOpaque, isReplaceable, isLiquid, isLava } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다.
import { worldChanges, switchWorld, updateChunks, getBlock, setBlock, setBlocks, findSurfaceY } from './world.js'; // 월드(world.js)에서 가져옵니다.
import { getDimension, getAltar, ALTAR_FRAMES, getVoidColumn } from './dimensions.js'; // 세계 정보(dimensions.js)에서 가져옵니다.
import { getPortalAt } from './physics.js'; // 문 안에 있는지(physics.js)에서 가져옵니다.
import { placePlayerAtSpawn } from './player.js'; // 플레이어(player.js)에서 가져옵니다.
import { removeAllMobs } from './mob-spawning.js'; // 몹 만들기·없애기(mob-spawning.js)에서 가져옵니다.
import { clearArrows } from './arrows.js'; // 화살(arrows.js)에서 가져옵니다.
import { clearOrbs } from './survival.js'; // 경험치 구슬(survival.js)에서 가져옵니다.
import { clearBlasts } from './explosions.js'; // 폭약(explosions.js)에서 가져옵니다.
import { clearShots } from './projectiles.js'; // 날아가는 것(projectiles.js)에서 가져옵니다.
import { spawnBossIfNeeded } from './boss.js'; // 보스(boss.js)에서 가져옵니다.
import { clearHazards } from './boss-moves.js'; // 보스의 바닥 공격
import { clearWeapons } from './weapons.js'; // 날아가는 별·부메랑
import { stopFishing } from './fishing.js'; // 낚시
import { clearMeteor } from './meteors.js'; // 유성
import { rememberAnimals, returnAnimals } from './animals.js'; // 기르는 동물
import { findNearest } from './structures.js'; // 마을·유적
import { completeGoal } from './journal.js'; // 모험 일지
import { spawnColorParticles } from './particles.js'; // 파편(particles.js)에서 가져옵니다.
import { savePlayer } from './storage.js'; // 저장(storage.js)에서 가져옵니다.
import { playEffect } from './audio.js'; // 소리(audio.js)에서 가져옵니다.
import { showMessage, portalOverlay } from './ui.js'; // 화면 요소(ui.js)에서 가져옵니다.

let lastOverSpot = null;                                        // 지상을 마지막으로 떠난 자리 { x, z } (순간 이동으로 돌아올 때)

/**
 * 세계를 바꾸고 (x, z) 둘레 지형을 만든다. 몬스터·화살 같은 떠다니는 것은 치운다. 높이(y)는 부른 쪽이 정한다.
 * @param {string} name - 'over' | 'hell' | 'void'
 */
export function changeWorld(name, x, z) {
  if (state.dimension === 'over' && name !== 'over') lastOverSpot = { x: Math.floor(state.position.x), z: Math.floor(state.position.z) }; // 지상을 떠난 자리를 기억
  rememberAnimals();                                             // 기르는 동물을 적어 두고
  removeAllMobs();                                              // 몬스터·동물
  clearArrows();                                                // 화살
  clearShots();                                                 // 불덩이·구슬
  clearOrbs();                                                  // 경험치 구슬
  clearBlasts();                                                // 폭약
  clearHazards();                                               // 보스 공격·무기·낚시·유성도
  clearWeapons();                                               // 날아가던 무기도
  stopFishing();                                                // 낚시를 멈춤
  clearMeteor();                                                // 유성도
  switchWorld(name);                                            // 세계 데이터를 바꿈
  state.position.set(x + 0.5, 30, z + 0.5);                     // 잠깐 이 자리로
  state.target = null;                                          // 조준하던 블록은 다른 세계 것이라 지움
  updateChunks(9);                                              // 둘레 청크를 바로 만듦
  state.velocityY = 0;                                          // 속도를 멈추고
  state.isGliding = false;                                      // 활공도 멈춤
  state.portalTime = 0;                                         // 문 시간도 처음으로
  returnAnimals();                                               // 지상이면 기르는 동물을 다시 세움
  if (name === 'hell' || name === 'void') completeGoal(name);    // 처음 간 세계
}

/** 새 자리에 내려놓는다 */
function placeAt(x, y, z) {
  state.position.set(x, y, z);                                  // 자리
  state.fallStartY = y;                                         // 떨어진 높이를 처음으로
  state.velocityY = 0;                                          // 멈춤
  state.needsPortalExit = true;                                 // 문 밖으로 나가야 다시 이동할 수 있음
}

// ===== 지옥문 =====
/** 이 칸이 문을 세울 수 있게 비었는지 */
function isOpenCell(x, y, z) {
  const blockId = getBlock(x, y, z);                            // 그 칸
  return blockId === BLOCK_ID.air || BLOCK_TYPES[blockId].portal === 'hell'; // 빈칸이거나 이미 지옥문
}

/** (x, y, z)를 둘러싼 흑요석 직사각형 틀을 찾는다. 없으면 null. axis는 문이 놓인 방향('x' | 'z') */
function findPortalFrame(x, y, z, axis) {
  const dx = axis === 'x' ? 1 : 0;                              // 옆으로 가는 방향
  const dz = 1 - dx;                                            // 앞뒤로 가는 방향
  const max = CONFIG.PORTAL_MAX_SIZE;                           // 가장 큰 크기
  const open = (i, j) => isOpenCell(x + dx * i, y + j, z + dz * i); // 옆으로 i, 위로 j칸이 비었는지
  const frame = (i, j) => getBlock(x + dx * i, y + j, z + dz * i) === BLOCK_ID.obsidian; // 흑요석인지
  if (!open(0, 0)) return null;                                 // 시작 칸이 막힘
  let bottom = 0;                                               // 바닥까지 내려감
  while (bottom > -max && open(0, bottom - 1)) bottom -= 1;     // 빈칸이면 한 칸씩 내려감
  let left = 0;                                                 // 왼쪽 끝까지
  while (left > -max && open(left - 1, bottom)) left -= 1;      // 빈칸이면 한 칸씩 왼쪽으로
  let width = 1;                                                // 너비
  while (width <= max && open(left + width, bottom)) width += 1; // 빈칸인 동안 넓힘
  let height = 1;                                               // 높이
  while (height <= max && open(left, bottom + height)) height += 1; // 빈칸인 동안 높임
  if (width < 2 || height < 3 || width > max || height > max) return null; // 너무 작거나 큼 (안쪽 2×3 이상)
  for (let i = 0; i < width; i++) {                             // 가로로
    if (!frame(left + i, bottom - 1) || !frame(left + i, bottom + height)) return null; // 아래·위 틀
    for (let j = 0; j < height; j++) {                          // 안쪽은 모두 빈칸
      if (!open(left + i, bottom + j)) return null;             // 막혔으면 문틀이 아님
    }
  }
  for (let j = 0; j < height; j++) {                            // 왼쪽·오른쪽 틀
    if (!frame(left - 1, bottom + j) || !frame(left + width, bottom + j)) return null; // 틀이 끊겼으면 문틀이 아님
  }
  const cells = [];                                             // 문이 될 칸들
  for (let i = 0; i < width; i++) {                             // 안쪽 전부
    for (let j = 0; j < height; j++) cells.push([x + dx * (left + i), y + bottom + j, z + dz * (left + i)]); // 칸 자리를 담음
  }
  return cells;                                                 // 결과
}

/** 흑요석 틀 안쪽 칸에 불을 붙여 지옥문을 연다. 열었으면 true */
export function lightPortal(x, y, z) {
  if (state.dimension === 'void') return false;                 // 공허의 섬에서는 안 열림
  for (const axis of ['x', 'z']) {                              // 두 방향으로
    const cells = findPortalFrame(x, y, z, axis);               // 틀을 찾고
    if (!cells) continue;                                       // 없으면 다른 방향
    const blockId = axis === 'x' ? BLOCK_ID.hellPortalX : BLOCK_ID.hellPortalZ; // 방향에 맞는 문
    setBlocks(cells.map(([cx, cy, cz]) => [cx, cy, cz, blockId])); // 채움
    playEffect('portalOpen');                                   // 웅 하는 소리
    return true;                                                // 열림
  }
  return false;                                                 // 틀이 없음
}

/** 부서진 블록 둘레에 지옥문이 있고 틀이 깨졌으면 문을 끈다 */
export function breakPortalsNear(x, y, z) {
  const queue = [[x, y, z]];                                    // 살펴볼 칸
  const removed = new Map();                                    // 끌 칸
  while (queue.length > 0 && removed.size < 200) {              // 이어진 문을 따라감
    const [cx, cy, cz] = queue.pop();                           // 하나 꺼내서
    [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].forEach(([dx, dy, dz]) => { // 여섯 이웃
      const cell = [cx + dx, cy + dy, cz + dz];                 // 이웃 칸
      const key = cell.join(',');                               // 이름표
      if (removed.has(key) || BLOCK_TYPES[getBlock(...cell)].portal !== 'hell') return; // 문이 아니거나 이미 봄
      removed.set(key, [...cell, BLOCK_ID.air]);                // 끌 목록에 넣고
      queue.push(cell);                                         // 이어서 살핌
    });
  }
  if (removed.size === 0) return;                               // 문이 없음
  setBlocks([...removed.values()]);                             // 한꺼번에 끔
  playEffect('toolBreak', 0.6);                                 // 깨지는 소리
}

/** 도착할 세계에 이미 있는 지옥문 가운데 가장 가까운 것의 바닥 칸. 없으면 null */
function findExistingPortal(name, x, z, reach) {
  const cells = [];                                             // 문 칸
  worldChanges[name].forEach((blockId, key) => {                // 문은 늘 사람이 만든 블록이라 바뀐 목록만 보면 됨
    if (BLOCK_TYPES[blockId].portal === 'hell') cells.push(key.split(',').map(Number)); // 문 칸 모으기
  });
  let best = null;                                              // 가장 가까운 문
  cells.forEach(([px, py, pz]) => {                             // 칸마다
    const distance = Math.max(Math.abs(px - x), Math.abs(pz - z)); // 거리
    if (distance > reach) return;                               // 너무 멀면 새로 만듦
    if (!best || distance < best.distance || (distance === best.distance && py < best.y)) best = { x: px, y: py, z: pz, distance }; // 더 가깝거나 더 낮은 칸
  });
  return best;                                                  // 결과
}

/** 문 자리 (4칸 너비) 둘레 몇 칸 안에 용암이 있는지 */
function hasLavaNear(bx, by, bz) {
  const reach = CONFIG.PORTAL_LAVA_GAP;                         // 살펴볼 거리
  for (let dx = -reach; dx < 4 + reach; dx++) {                 // 가로 (문 너비 + 양옆)
    for (let dz = -reach; dz <= reach; dz++) {                  // 앞뒤
      for (let dy = -3; dy <= 5; dy++) {                        // 발밑부터 머리 위까지
        if (isLava(getBlock(bx + dx, by + dy, bz + dz))) return true; // 용암이 있으면 위험
      }
    }
  }
  return false;                                                 // 용암이 없음
}

/** 새 문을 세울 자리를 찾는다: 바닥이 단단하고 위가 빈 4×3 자리. 지옥에서는 용암에서 떨어진 곳을 먼저 고른다 */
function findPortalSpot(x, z) {
  let risky = null;                                             // 용암 옆이지만 쓸 수는 있는 자리 (안전한 곳이 없을 때만)
  const fits = (bx, by, bz) => {                                // 이 자리에 맞는지
    for (let dx = 0; dx < 4; dx++) {                            // 가로 4칸
      for (let dz = -1; dz <= 1; dz++) {                        // 앞뒤 3칸
        if (!isOpaque(getBlock(bx + dx, by - 1, bz + dz))) return false; // 바닥이 단단해야 함
        for (let dy = 0; dy < 4; dy++) {                        // 위는 비어야 함
          const id = getBlock(bx + dx, by + dy, bz + dz);       // 그 칸의 블록
          if (!isReplaceable(id) || isLiquid(id)) return false; // 막혔거나 물이면 못 섬
        }
      }
    }
    return true;                                                // 맞음
  };
  for (let radius = 0; radius <= CONFIG.PORTAL_BUILD_REACH; radius++) { // 가까운 곳부터 둘레를 넓혀 가며
    for (let dx = -radius; dx <= radius; dx++) {                // 네모 둘레
      for (let dz = -radius; dz <= radius; dz++) {              // 앞뒤로
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== radius) continue; // 둘레만
        if (state.dimension === 'over') {                       // 지상은 땅 위
          const y = findSurfaceY(x + dx, z + dz);               // 땅 높이
          if (y < CONFIG.WORLD_HEIGHT - 6 && fits(x + dx, y, z + dz)) return [x + dx, y, z + dz]; // 설 수 있으면 그 자리
          continue;                                             // 다음으로 넘어감
        }
        for (let y = CONFIG.HELL_LAVA_Y + 2; y < CONFIG.HELL_ROOF_Y - 6; y++) { // 지옥은 동굴 바닥
          if (!fits(x + dx, y, z + dz)) continue;               // 못 세우는 자리
          if (!hasLavaNear(x + dx, y, z + dz)) return [x + dx, y, z + dz]; // 용암이 멀면 여기로 정함
          risky = risky || [x + dx, y, z + dz];                 // 용암 옆이면 기억만 해 둠
        }
      }
    }
  }
  return risky;                                                 // 안전한 곳이 없으면 용암 옆이라도, 그것도 없으면 null
}

/** 도착한 자리에 흑요석 틀과 지옥문을 만든다. 들어설 칸을 돌려준다 */
function buildPortal(x, z) {
  const spot = findPortalSpot(x, z);                            // 알맞은 자리
  const [bx, by, bz] = spot || [x, state.dimension === 'over' ? Math.max(findSurfaceY(x, z), CONFIG.SEA_LEVEL + 1) : 20, z]; // 없으면 그 자리에 억지로
  const list = [];                                              // 놓을 블록
  for (let dx = 0; dx < 4; dx++) {                              // 가로 4칸
    for (let dy = -1; dy <= 3; dy++) {                          // 세로 5칸
      const isEdge = dx === 0 || dx === 3 || dy === -1 || dy === 3; // 틀인지
      list.push([bx + dx, by + dy, bz, isEdge ? BLOCK_ID.obsidian : BLOCK_ID.hellPortalX]); // 틀은 흑요석, 안은 문
      [-1, 1].forEach((dz) => {                                 // 문 앞뒤
        if (dy >= 0 && dy < 3) list.push([bx + dx, by + dy, bz + dz, BLOCK_ID.air]); // 앞뒤를 비우고
        else if (dy === -1 && !isOpaque(getBlock(bx + dx, by - 1, bz + dz))) list.push([bx + dx, by - 1, bz + dz, BLOCK_ID.obsidian]); // 발판이 없으면 깖
      });
    }
  }
  setBlocks(list);                                              // 한꺼번에 놓음
  return { x: bx + 1, y: by, z: bz };                           // 들어설 칸
}

/** 지옥문으로 이동: 지상 ↔ 지옥 (지옥 1칸 = 지상 8칸) */
function travelThroughHellPortal() {
  const isGoingDown = state.dimension === 'over';               // 지옥으로 가는지
  const name = isGoingDown ? 'hell' : 'over';                   // 갈 세계
  const scale = isGoingDown ? 1 / CONFIG.HELL_SCALE : CONFIG.HELL_SCALE; // 좌표 비율
  const x = Math.floor(state.position.x * scale);               // 도착 x
  const z = Math.floor(state.position.z * scale);               // 도착 z
  const existing = findExistingPortal(name, x, z, isGoingDown ? CONFIG.PORTAL_SEARCH : CONFIG.PORTAL_SEARCH * 4); // 이미 있는 문
  changeWorld(name, existing ? existing.x : x, existing ? existing.z : z); // 세계를 바꿈
  const cell = existing || buildPortal(x, z);                   // 문이 없으면 만듦
  placeAt(cell.x + 0.5, cell.y, cell.z + 0.5);                  // 문 안에 섬
  playEffect('portalTravel');                                   // 이동 소리
  showMessage(isGoingDown ? '🔥 지옥에 왔어요 · 용암을 조심해요' : '🌳 지상 세계로 돌아왔어요'); // 안내
}

// ===== 별의 제단과 공허의 섬 =====
/** 별의 틀에 별의 눈을 끼운다. 12개가 모두 차면 별의 문이 열린다 */
export function fillStarFrame(x, y, z) {
  setBlock(x, y, z, BLOCK_ID.starFrameFilled);                  // 눈이 박힌 틀로
  playEffect('eyePlace');                                       // 딸깍
  spawnColorParticles(x, y + 0.6, z, 0x5af0d0, 10);             // 반짝임
  const altar = getAltar();                                     // 제단 자리
  const left = ALTAR_FRAMES.filter(([dx, dz]) => getBlock(altar.x + dx, altar.y + 1, altar.z + dz) !== BLOCK_ID.starFrameFilled).length; // 남은 틀 수
  if (left > 0) {                                               // 아직
    showMessage(`별의 눈을 끼웠어요 · ${left}개 남음`);                    // 몇 개 남았는지 알림
    return;                                                     // 여기서 끝
  }
  openAltarPortal();                                            // 문을 엶
  showMessage('✨ 별의 문이 열렸어요! 뛰어들면 공허의 섬으로 가요'); // 안내
}

/** 제단 가운데 3×3에 별의 문을 채운다 */
export function openAltarPortal() {
  const altar = getAltar();                                     // 제단 자리
  const cells = [];                                             // 문 칸
  for (let dx = -1; dx <= 1; dx++) {                            // 3×3
    for (let dz = -1; dz <= 1; dz++) cells.push([altar.x + dx, altar.y + 1, altar.z + dz, BLOCK_ID.starPortal]); // 가운데 바닥에 세계 문을 놓음
  }
  setBlocks(cells);                                             // 채움
  playEffect('portalOpen');                                     // 웅장한 소리
}

/** 별의 문으로 이동: 지상 → 공허의 섬, 공허의 섬 → 시작 자리 */
export function travelThroughStarPortal() {
  if (state.dimension === 'void') {                             // 집으로
    placePlayerAtSpawn();                                       // 지상의 시작 자리
    playEffect('portalTravel');                                 // 이동 소리
    showMessage('🌳 집으로 돌아왔어요');                         // 안내
    return;                                                     // 끝
  }
  arriveAtVoid();                                               // 공허의 섬으로
}

/** 공허의 섬 가장자리의 흑요석 발판에 도착한다 */
function arriveAtVoid() {
  const x = CONFIG.VOID_ARRIVE_X;                               // 도착 자리
  const y = CONFIG.VOID_SURFACE_Y + 1;                          // 발판 높이
  changeWorld('void', x, 0);                                    // 세계를 바꿈
  const list = [];                                              // 발판
  for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) { // 5×5
    list.push([x + dx, y, dz, BLOCK_ID.obsidian]);              // 흑요석 발판
    for (let dy = 1; dy <= 3; dy++) list.push([x + dx, y + dy, dz, BLOCK_ID.air]); // 위는 비움
  }
  setBlocks(list);                                              // 놓음
  placeAt(x + 0.5, y + 1, 0.5);                                 // 발판 위
  state.yaw = Math.PI / 2;                                      // 섬 가운데(-X)를 봄
  spawnBossIfNeeded();                                          // 보스가 남아 있으면 나타남
  playEffect('portalTravel');                                   // 이동 소리
  showMessage(state.isBossDefeated ? '🌌 공허의 섬이에요' : '🌌 공허의 섬 · 기둥 위 회복 수정을 먼저 깨요!'); // 안내
}

/** 바깥 작은 섬 가운데 설 만큼 넓은 곳을 찾는다 { x, y, z } (가까운 곳부터) */
function findOuterIsland() {
  for (let distance = CONFIG.VOID_OUTER_START + 18; distance < CONFIG.VOID_OUTER_START + 160; distance += 6) { // 점점 멀리
    for (let step = 0; step < 48; step++) {                     // 한 바퀴
      const x = Math.round(Math.cos(step / 48 * Math.PI * 2) * distance); // 자리 x
      const z = Math.round(Math.sin(step / 48 * Math.PI * 2) * distance); // 자리 z
      const isWide = [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]].every(([dx, dz]) => getVoidColumn(x + dx, z + dz)); // 둘레 5칸도 땅인지
      if (isWide) return { x, y: getVoidColumn(x, z).top + 1, z }; // 찾음
    }
  }
  return null;                                                  // 없음
}

/** 가까운 마을이나 지하 유적으로 이동한다. 못 찾으면 false */
function warpToBuilding(place, start) {
  const spot = findNearest(place, start.x, start.z);           // 가까운 곳
  if (!spot) {                                                // 없음
    showMessage('근처에 없어요. 다른 곳에서 다시 눌러 봐요');                  // 다른 곳에서 해 보라고 알림
    return false;                                               // 이동하지 못함
  }
  changeWorld('over', spot.x, spot.z);                         // 지상으로
  if (place === 'village') {                                  // 우물 앞
    placeAt(spot.x + 0.5, findSurfaceY(spot.x, spot.z + 5), spot.z + 5.5); // 우물 남쪽에 세움
    state.yaw = 0;                                            // 우물 쪽을 봄
    state.pitch = -0.05;                                      // 조금 아래를 봄
  } else {                                                    // 방 구석
    placeAt(spot.x + 3.5, spot.y + 1, spot.z + 3.5);          // 방 구석에 세움
    state.yaw = Math.PI / 4;                                  // 방 가운데를 봄
    state.pitch = -0.15;                                      // 조금 아래를 봄
  }
  showMessage(place === 'village' ? '🏘️ 마을이에요 · 주민을 우클릭하면 거래해요' : '🗝️ 지하 유적이에요 · 어두우면 횃불을 켜요'); // 안내
  return true;                                                  // 이동함
}

/** 지옥으로 이동한다. scale은 떠나는 자리를 지옥 자리로 바꾸는 비율 */
function warpToHell(here, scale) {
  const x = Math.floor(here.x * scale);                       // 도착 x
  const z = Math.floor(here.z * scale);                       // 도착 z
  changeWorld('hell', x, z);                                  // 세계를 바꿈
  const spot = findPortalSpot(x, z);                          // 용암에서 떨어진 평평한 자리
  const cell = spot ? { x: spot[0] + 1, y: spot[1], z: spot[2] } : buildPortal(x, z); // 없으면 문을 세워 발판을 만듦
  placeAt(cell.x + 0.5, cell.y, cell.z + 0.5);                // 그 자리에 섬
  showMessage('🔥 지옥에 왔어요 · 용암을 조심해요');             // 안내
}

/** 지상의 별의 제단·마지막 자리·시작 자리로 이동한다. */
function warpToSurface(place, from) {
  const altar = getAltar();                                   // 별의 제단
  const spot = place === 'altar' ? { x: altar.x, z: altar.z + 3 } : place === 'over' && from !== 'over' ? lastOverSpot : null; // 갈 자리 (없으면 시작 자리)
  changeWorld('over', spot ? spot.x : 0, spot ? spot.z : 0);  // 세계를 바꿈 (지상 안에서도 둘레 청크를 새로 만듦)
  if (!spot) placePlayerAtSpawn();                            // 시작 자리
  else placeAt(spot.x + 0.5, place === 'altar' ? altar.y + 1 : findSurfaceY(spot.x, spot.z), spot.z + 0.5); // 그 자리
  if (place === 'altar') {                                    // 제단 가운데(-Z)를 내려다봄
    state.yaw = 0;                                            // 제단 가운데를 봄
    state.pitch = -0.35;                                      // 아래를 봄
  }
  showMessage(place === 'altar' ? '✨ 별의 제단이에요' : spot ? '🌳 지상으로 돌아왔어요' : '🏠 시작 자리예요'); // 안내
}

/**
 * 문 없이 바로 이동한다. (크리에이티브 이동 메뉴)
 * @param {string} place - 'over' 지상 | 'home' 시작 자리 | 'altar' 별의 제단 | 'hell' 지옥 | 'void' 공허의 섬 | 'outer' 공허의 바깥 섬
 */
export function warpTo(place) {
  const from = state.dimension;                                 // 떠나는 세계
  const here = { x: Math.floor(state.position.x), z: Math.floor(state.position.z) }; // 떠나는 자리
  if (place === 'void') {                                       // 섬 가장자리 발판으로
    arriveAtVoid();                                             // 섬 발판에 내려놓음
    return;                                                     // 여기서 끝
  }
  const island = place === 'outer' ? findOuterIsland() : null;  // 가오리가 사는 바깥 섬
  if (place === 'outer' && !island) {                           // 못 찾으면 가운데 섬으로
    arriveAtVoid();                                             // 섬 발판에 내려놓음
    return;                                                     // 여기서 끝
  }
  if (island) {                                                 // 바깥 섬
    changeWorld('void', island.x, island.z);                    // 세계를 바꿈
    placeAt(island.x + 0.5, findSurfaceY(island.x, island.z), island.z + 0.5); // 섬 위에 섬
    showMessage('🏝️ 공허의 바깥 섬이에요');                       // 안내 (가오리가 나타나면 바뀜)
  } else if (place === 'village' || place === 'dungeon') {         // 마을이나 지하 유적
    if (!warpToBuilding(place, from === 'over' ? here : lastOverSpot || { x: 0, z: 0 })) return; // 못 찾았으면 끝
  } else if (place === 'hell') {                                // 지옥
    warpToHell(here, from === 'over' ? 1 / CONFIG.HELL_SCALE : 0); // 지상에서 가면 자리도 맞추고, 아니면 가운데로
  } else {                                                      // 지상의 어딘가
    warpToSurface(place, from);                                 // 제단·마지막 자리·시작 자리
  }
  playEffect('portalTravel');                                   // 이동 소리
  savePlayer();                                                 // 자리를 기억
}

/**
 * 매 프레임: 문 안에 있으면 시간을 재고 다 되면 이동한다.
 * @param {number} dt - 지난 프레임부터 흐른 시간(초)
 */
export function updateTravel(dt) {
  if (!state.isPlaying || state.isGameOver) return;             // 쉬는 중이면 멈춤
  const portal = getPortalAt(state.position);                   // 들어간 문
  if (!portal) state.needsPortalExit = false;                   // 밖으로 나왔으면 다시 쓸 수 있음
  const isCharging = portal && !state.needsPortalExit;          // 이동 준비 중인지
  if (isCharging && portal === 'hell' && state.portalTime === 0) playEffect('portalHum'); // 들어선 순간 울림
  state.portalTime = isCharging ? state.portalTime + dt : Math.max(0, state.portalTime - dt * 3); // 시간을 재거나 줄임
  const limit = portal === 'void' ? 0 : state.isCreative ? 0.3 : CONFIG.PORTAL_SECONDS; // 별의 문은 바로, 크리에이티브는 빨리
  portalOverlay.style.opacity = portal === 'void' ? 0 : Math.min(0.85, state.portalTime / CONFIG.PORTAL_SECONDS); // 보랏빛으로 물드는 화면
  if (!isCharging || state.portalTime < limit) return;          // 아직
  if (portal === 'void') travelThroughStarPortal();             // 별의 문
  else travelThroughHellPortal();                               // 지옥문
  portalOverlay.style.opacity = 0;                              // 화면을 되돌림
  savePlayer();                                                 // 세계를 옮겼으니 바로 저장
}

/** 지금 세계 이름 (정보 화면에 씀) */
export function getWorldLabel() {
  const { icon, name } = getDimension();                        // 이름
  return `${icon} ${name}`;                                     // 결과
}
