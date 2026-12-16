/**
 * meteors.js  새 파일
 * 역할: 밤에 가끔 유성이 떨어진다. 떨어진 자리에는 구덩이와 별조각 광석이 생기고, 빛기둥이 위치를 알려 준다.
 * 사용처: main.js가 매 프레임 updateMeteors(dt)를 부르고, travel.js가 세계를 옮길 때 clearMeteor()를 부른다.
 */
import * as THREE from 'three';                                    // 3D 라이브러리
import { CONFIG } from './config.js';                              // 설정값
import { state } from './state.js';                                // 게임 상태
import { scene } from './scene.js';                                // 3D 장면
import { BLOCK_TYPES, BLOCK_ID, isLiquid, isSolid } from './blocks.js'; // 블록
import { getBlock, setBlocks, findSurfaceY, changedBlocks, chunks, toChunkCoords } from './world.js'; // 세계
import { getVillagesNear } from './structures.js';                 // 마을을 피하려고
import { getAltar } from './dimensions.js';                        // 별의 제단도 피함
import { isNight } from './sky.js';                                // 밤인지
import { mobs } from './mobs.js'; // 몬스터·동물(mobs.js)에서 가져옵니다.
import { hitMob } from './mob-damage.js'; // 몹이 맞는 일(mob-damage.js)에서 가져옵니다.
import { damagePlayer } from './health.js';                        // 사람도 맞으면 아픔
import { spawnColorParticles } from './particles.js';              // 불꽃
import { completeGoal } from './journal.js';                       // 모험 일지
import { playEffect } from './audio.js'; // 소리(audio.js)에서 가져옵니다.
import { meteorChip, showMessage } from './ui.js';                 // 화면 표시

const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 0), new THREE.MeshBasicMaterial({ color: 0xffe9a0 })); // 떨어지는 유성
const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 60, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide, fog: false })); // 자리를 알려 주는 빛기둥
let fall = null;                                                   // 떨어지는 중 (없으면 null)
let crater = null;                                                 // 떨어진 자리 { x, y, z, left }
let nightPlan = null;                                              // 오늘 밤 떨어질 시각 (밤이 된 뒤 몇 초)
let wasNight = false;                                              // 조금 전에 밤이었는지

/** 떨어질 자리를 고른다. 물·마을·제단·내가 지은 곳은 피한다. */
function findSpot(min = CONFIG.METEOR_MIN, max = CONFIG.METEOR_MAX) {
  for (let tries = 0; tries < CONFIG.METEOR_TRIES; tries++) {                       // 여러 번
    const angle = Math.random() * Math.PI * 2;                     // 아무 방향
    const distance = min + Math.random() * (max - min);            // 얼마나 멀리
    const x = Math.floor(state.position.x + Math.cos(angle) * distance); // 자리
    const z = Math.floor(state.position.z + Math.sin(angle) * distance); // 앞뒤 자리
    if (!chunks.has(toChunkCoords(x, z).key)) continue;            // 아직 없는 땅
    const y = findSurfaceY(x, z) - 1;                              // 땅 블록
    if (y < 5 || isLiquid(getBlock(x, y + 1, z)) || getBlock(x, y, z) === BLOCK_ID.leaves) continue; // 물이나 나무 위
    if (getVillagesNear(x, z, CONFIG.VILLAGE_RADIUS + 6).length > 0 || Math.hypot(getAltar().x - x, getAltar().z - z) < 14) continue; // 마을·제단 근처
    const isBuilt = [...changedBlocks.keys()].some((key) => {      // 내가 바꾼 블록이 가까이
      const [bx, by, bz] = key.split(',').map(Number);             // 바뀐 칸의 자리
      return Math.abs(bx - x) < 8 && Math.abs(bz - z) < 8 && by > y - 5; // 가까우면 집이 있다고 봄
    });
    if (!isBuilt) return { x, y, z };                              // 좋은 자리
  }
  return null;                                                     // 못 찾음
}

/**
 * 유성을 떨어뜨린다.
 * @returns {boolean} 떨어지기 시작했으면 true
 */
export function dropMeteor() {
  if (fall || state.dimension !== 'over') return false;            // 이미 떨어지는 중이거나 하늘이 없음
  const spot = findSpot();                                         // 자리
  if (!spot) return false;                                         // 없음
  const target = new THREE.Vector3(spot.x + 0.5, spot.y + 1, spot.z + 0.5); // 닿을 곳
  const side = Math.random() * Math.PI * 2;                        // 날아오는 쪽
  const from = target.clone().add(new THREE.Vector3(Math.cos(side) * 60, 70, Math.sin(side) * 60)); // 하늘 높은 곳
  fall = { spot, target, from, time: 0 };                          // 시작
  scene.add(rock);                                                 // 보이게
  playEffect('meteorFall');                                        // 슈우우
  showMessage('🌠 별똥별이 떨어져요! 어디에 떨어지는지 봐 두세요', 4); // 안내
  return true;                                                     // 떨어짐
}

/** 땅에 닿았을 때: 구덩이를 파고 광석을 심는다. */
function landMeteor({ spot, target }) {
  const list = [];                                                 // 바꿀 블록
  for (let dx = -4; dx <= 4; dx++) {                               // 둘레
    for (let dz = -4; dz <= 4; dz++) { // 앞뒤로
      for (let dy = -4; dy <= 5; dy++) {                           // 위아래
        const distance = Math.hypot(dx, dy * 1.25, dz);            // 납작한 공 모양
        const [x, y, z] = [spot.x + dx, spot.y + dy, spot.z + dz]; // 자리
        const old = getBlock(x, y, z);                             // 원래 블록
        if (y < 2 || BLOCK_TYPES[old].unbreakable || old === BLOCK_ID.chest) continue; // 못 바꿈
        if (distance < 3) {                                        // 구덩이
          if (old !== BLOCK_ID.air && !isLiquid(old)) list.push([x, y, z, BLOCK_ID.air]); // 굳은 블록만 비움
        } else if (dy <= 0 && distance < 4.1 && isSolid(old) && Math.random() < 0.75) list.push([x, y, z, Math.random() < 0.22 ? BLOCK_ID.hotStone : BLOCK_ID.basalt]); // 그을린 바닥
      }
    }
  }
  [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1]].forEach(([dx, dz], i) => { // 바닥 가운데 별조각 광석
    if (i < 2 || Math.random() < 0.6) list.push([spot.x + dx, spot.y - 2, spot.z + dz, BLOCK_ID.starOre]); // 가운데는 꼭, 둘레는 가끔
  });
  list.push([spot.x, spot.y - 3, spot.z, BLOCK_ID.basalt]);        // 광석 아래 받침
  setBlocks(list);                                                 // 한꺼번에
  mobs.filter((mob) => mob.dyingTime < 0 && mob.position.distanceTo(target) < CONFIG.METEOR_HIT_DISTANCE).forEach((mob) => hitMob(mob, CONFIG.METEOR_MOB_DAMAGE, { from: target, byPlayer: false })); // 맞은 것들
  if (state.position.distanceTo(target) < CONFIG.METEOR_HIT_DISTANCE) damagePlayer(CONFIG.METEOR_PLAYER_DAMAGE, target, '별똥별에 맞았어요'); // 사람도
  const closeness = Math.max(0.2, 1 - state.position.distanceTo(target) / 90); // 가까울수록 크게
  playEffect('explosion', closeness);                              // 쾅
  state.shake = Math.max(state.shake, closeness * 0.35);           // 화면 흔들림
  for (let i = 0; i < 5; i++) spawnColorParticles(target.x - 0.5 + (Math.random() - 0.5) * 3, target.y, target.z - 0.5 + (Math.random() - 0.5) * 3, i % 2 ? 0xffe27a : 0xff9a3a, 10); // 불꽃
  crater = { ...spot, left: CONFIG.METEOR_BEACON_SECONDS };        // 자리를 기억
  beam.position.set(spot.x + 0.5, spot.y + 28, spot.z + 0.5);      // 빛기둥
  scene.add(beam);                                                 // 보이게
  showMessage(`🌠 유성이 약 ${Math.round(state.position.distanceTo(target))}칸 앞에 떨어졌어요 · 빛기둥을 따라가면 별조각이 있어요`, 5); // 안내
}

/** 오늘 밤에 떨어뜨릴지 정하고 시각이 되면 떨어뜨린다. */
function planNight(dt) {
  const night = isNight();                                         // 지금 밤인가
  if (night && !wasNight) nightPlan = Math.random() < CONFIG.METEOR_CHANCE ? 8 + Math.random() * CONFIG.DAY_LENGTH_SECONDS * 0.22 : null; // 밤이 되면 정함
  if (!night) nightPlan = null;                                    // 낮이면 없음
  wasNight = night;                                                // 기억
  if (nightPlan === null) return;                                  // 오늘은 안 떨어짐
  nightPlan -= dt;                                                 // 시간이 감
  if (nightPlan <= 0) {                                            // 때가 됨
    nightPlan = null;                                              // 오늘 예약을 지움
    dropMeteor();                                                  // 별똥별을 떨어뜨림
  }
}

/** 유성과 빛기둥을 치운다. (다른 세계로 갈 때) */
export function clearMeteor() {
  scene.remove(rock, beam);                                        // 장면에서 뺌
  fall = null;                                                     // 상태 지움
  crater = null;                                                   // 구덩이도 잊음
}

/** 방향을 화살표로 알려 준다. */
function updateChip() {
  meteorChip.classList.toggle('is-hidden', !crater);               // 없으면 숨김
  if (!crater) return;                                             // 끝
  const dx = crater.x + 0.5 - state.position.x;                    // 구덩이 쪽
  const dz = crater.z + 0.5 - state.position.z;                    // 앞뒤 차이
  const angle = Math.atan2(dx * Math.cos(state.yaw) - dz * Math.sin(state.yaw), -dx * Math.sin(state.yaw) - dz * Math.cos(state.yaw)); // 보는 쪽 기준 각도
  const arrow = '↑↗→↘↓↙←↖'[((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8]; // 여덟 방향
  const text = `🌠 ${arrow} ${Math.round(Math.hypot(dx, dz))}칸`;   // 글자
  if (meteorChip.textContent !== text) meteorChip.textContent = text; // 바뀌었을 때만
}

/** 유성을 움직인다. (게임 루프에서 부름) */
export function updateMeteors(dt) {
  if (!state.isPlaying || state.dimension !== 'over') {            // 지상에서만
    updateChip();                                                  // 안내 표시를 고침
    return;                                                        // 여기서 끝
  }
  planNight(dt);                                                   // 오늘 밤 계획
  if (fall) {                                                      // 떨어지는 중
    fall.time += dt;                                               // 시간
    const progress = Math.min(1, fall.time / CONFIG.METEOR_FALL_SECONDS); // 얼마나 왔나
    rock.position.copy(fall.from).lerp(fall.target, progress * progress);        // 점점 빨라짐
    rock.rotation.x += dt * 7;                                     // 빙글빙글
    rock.rotation.y += dt * 5;                                     // 다른 축으로도 돎
    if (Math.random() < dt * 45) spawnColorParticles(rock.position.x - 0.5, rock.position.y - 0.5, rock.position.z - 0.5, Math.random() < 0.5 ? 0xffe27a : 0xff8a2a, 2); // 불꼬리
    if (progress >= 1) {                                           // 땅에 닿음
      const done = fall;                                           // 떨어진 곳을 기억
      fall = null;                                                 // 떨어지는 중이 아님
      scene.remove(rock);                                          // 별똥별 모양을 치움
      landMeteor(done);                                            // 구덩이를 만듦
    }
  }
  if (crater) {                                                    // 빛기둥이 있으면
    crater.left -= dt;                                             // 시간이 감
    const near = Math.hypot(crater.x - state.position.x, crater.z - state.position.z) < CONFIG.METEOR_FOUND_DISTANCE; // 다 왔나
    beam.material.opacity = 0.2 + Math.sin(crater.left * 2) * 0.08; // 은은하게 깜빡
    if (near) completeGoal('meteor');                              // 찾음
    if (near || crater.left <= 0) {                                // 끝
      scene.remove(beam);                                          // 빛기둥을 치움
      crater = null;                                               // 구덩이도 잊음
    }
  }
  updateChip();                                                    // 화살표
}
