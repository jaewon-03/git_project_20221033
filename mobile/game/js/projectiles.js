/**
 * projectiles.js
 * 역할: 화살이 아닌 날아가는 것을 움직인다. 불씨 정령의 불덩이, 보스의 별똥, 던진 공허 구슬, 길을 알려 주는 별의 눈.
 * 사용처: main.js(매 프레임), mobs.js·boss-flight.js(쏘기), item-use.js(던지기)
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 현재 상태(state.js)에서 가져옵니다.
import { scene } from './scene.js'; // 화면(scene.js)에서 가져옵니다.
import { isSolid } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다.
import { getBlock } from './world.js'; // 월드(world.js)에서 가져옵니다.
import { isBodyBlocked } from './physics.js'; // 물리(physics.js)에서 가져옵니다.
import { damagePlayer, hurtPlayer } from './health.js'; // 체력(health.js)에서 가져옵니다.
import { spawnColorParticles } from './particles.js'; // 파편(particles.js)에서 가져옵니다.
import { buildItemGeometry, toolMaterial } from './item-models.js'; // 물건 입체 모양(item-models.js)에서 가져옵니다.
import { ITEM_ID } from './items.js'; // 물건(items.js)에서 가져옵니다.
import { spawnDrop } from './drops.js'; // 떨어진 물건(drops.js)에서 가져옵니다.
import { getAltar } from './dimensions.js'; // 별의 제단(dimensions.js)에서 가져옵니다.
import { playEffect } from './audio.js'; // 소리(audio.js)에서 가져옵니다.

export const shots = [];                    // 날아가는 것 목록
const ballGeometry = new THREE.BoxGeometry(1, 1, 1); // 불덩이·별똥은 빙글빙글 도는 상자

/**
 * 몬스터가 쏘는 빛 덩어리를 만든다.
 * @param {THREE.Vector3} from - 시작 자리
 * @param {THREE.Vector3} direction - 날아갈 방향 (길이 1)
 * @param {object} options - { color 색, size 크기, speed 빠르기, damage 공격력, burns 불이 붙는지, splash 터지는 반지름, reason 쓰러졌을 때 글 }
 */
export function shootBall(from, direction, options) {
  const mesh = new THREE.Mesh(ballGeometry, new THREE.MeshBasicMaterial({ color: options.color })); // 스스로 빛나는 상자
  mesh.scale.setScalar(options.size);                           // 크기
  mesh.position.copy(from);                                     // 시작 자리
  scene.add(mesh);                                              // 무대에 올림
  shots.push({ kind: 'ball', mesh, velocity: direction.clone().multiplyScalar(options.speed), age: 0, options }); // 목록에 넣음
}

/** 공허 구슬이나 별의 눈을 던진다. kind는 'pearl' | 'eye' */
export function throwItem(kind, from, direction) {
  const mesh = new THREE.Mesh(buildItemGeometry(kind === 'pearl' ? ITEM_ID.voidPearl : ITEM_ID.starEye), toolMaterial); // 물건 모양 그대로
  mesh.scale.setScalar(0.4);                                    // 작게
  mesh.position.copy(from).addScaledVector(direction, 0.5);     // 눈앞에서
  scene.add(mesh);                                              // 무대에 올림
  const velocity = direction.clone().multiplyScalar(CONFIG.PEARL_SPEED); // 던지는 속도
  if (kind === 'eye') {                                         // 별의 눈은 제단 쪽으로 떠감
    const altar = getAltar();                                   // 제단 자리
    velocity.set(altar.x + 0.5 - from.x, 0, altar.z + 0.5 - from.z).normalize().multiplyScalar(7); // 제단 방향
    velocity.y = 2.4;                                           // 살짝 위로
  }
  shots.push({ kind, mesh, velocity, age: 0, options: {} });    // 목록에 넣음
  playEffect('swing');                                          // 던지는 소리
}

/** 하나를 없앤다 */
function removeShot(index) {
  const shot = shots[index];                                    // 없앨 것
  scene.remove(shot.mesh);                                      // 무대에서 빼고
  if (shot.kind === 'ball') shot.mesh.material.dispose();       // 따로 만든 재질만 정리
  shots.splice(index, 1);                                       // 목록에서 지움
}

/** 모두 없앤다 (다른 세계로 갈 때) */
export function clearShots() {
  while (shots.length > 0) removeShot(shots.length - 1);        // 뒤에서부터
}

/** 이 점이 플레이어 몸 안(조금 넉넉히)인지 */
function isNearPlayer(point, margin) {
  const { x, y, z } = state.position;                           // 내 자리
  const half = CONFIG.PLAYER_WIDTH / 2 + margin;                // 넉넉한 반폭
  return Math.abs(point.x - x) < half && Math.abs(point.z - z) < half && point.y > y - margin && point.y < y + CONFIG.PLAYER_HEIGHT + margin; // 상자 안인지
}

/** 불덩이가 부딪힌 곳에서 터진다 */
function burstBall(shot) {
  const point = shot.mesh.position;                             // 터진 자리
  const { splash = 0, damage, burns, reason, color } = shot.options; // 설정
  spawnColorParticles(point.x - 0.5, point.y - 0.5, point.z - 0.5, color, splash ? 18 : 8); // 불티
  playEffect('fizz', 0.8);                                      // 치익
  if (!isNearPlayer(point, splash || 0.3)) return;              // 안 맞음
  damagePlayer(damage, point, reason);                          // 맞음
  if (burns && !state.isCreative) state.burnTime = Math.max(state.burnTime, CONFIG.FIREBALL_BURN_SECONDS); // 불이 붙음
}

/** 공허 구슬이 닿은 자리로 순간 이동한다 */
function landPearl(safe) {
  spawnColorParticles(state.position.x - 0.5, state.position.y + 0.5, state.position.z - 0.5, 0x5af0d0, 12); // 떠난 자리 반짝임
  if (!isBodyBlocked(safe, CONFIG.PLAYER_WIDTH, CONFIG.PLAYER_HEIGHT)) state.position.copy(safe); // 부딪히기 바로 앞
  else state.position.set(Math.floor(safe.x) + 0.5, Math.floor(safe.y) + 0.01, Math.floor(safe.z) + 0.5); // 좁으면 칸 가운데
  state.velocityY = 0;                                          // 멈춤
  state.fallStartY = state.position.y;                          // 떨어진 높이를 처음으로
  playEffect('teleport');                                       // 슉
  hurtPlayer(CONFIG.PEARL_DAMAGE, null, '공허 구슬로 무리하게 이동했어요'); // 조금 다침
}

/** 별의 눈: 느려지며 날다가 멈추면 떨어지거나 깨진다. */
function updateStarEye(shot, index, dt) {
  shot.velocity.multiplyScalar(Math.exp(-dt * 0.6));        // 점점 느려짐
  shot.mesh.position.addScaledVector(shot.velocity, dt);    // 이동
  if (Math.random() < dt * 20) spawnColorParticles(shot.mesh.position.x - 0.5, shot.mesh.position.y - 0.5, shot.mesh.position.z - 0.5, 0x5af0d0, 1); // 자국
  if (shot.age < CONFIG.STAR_EYE_FLY_SECONDS) return;                             // 아직
  const { x, y, z } = shot.mesh.position;                   // 멈춘 자리
  if (Math.random() < CONFIG.STAR_EYE_KEEP_CHANCE || state.isCreative) {            // 대부분은 떨어져서 다시 주움
    if (!state.isCreative) spawnDrop({ id: ITEM_ID.starEye, count: 1 }, x, y, z); // 떨어진 별의 눈을 남김
  } else {                                                  // 가끔 깨짐
    spawnColorParticles(x - 0.5, y - 0.5, z - 0.5, 0x5af0d0, 14); // 깨진 조각이 튐
    playEffect('toolBreak', 0.5);                           // 깨지는 소리
  }
  removeShot(index);                                            // 없앰
}

/** 구슬·불덩이를 조금씩 나눠 움직이고, 부딪히면 처리한다. */
function flyShot(shot, index, dt) {
  const steps = Math.max(1, Math.ceil(shot.velocity.length() * dt / CONFIG.SHOT_STEP)); // 벽을 뚫지 않게 나눔
  for (let stepIndex = 0; stepIndex < steps; stepIndex++) {                           // 조금씩
    const before = shot.mesh.position.clone();                // 바로 앞 자리
    shot.mesh.position.addScaledVector(shot.velocity, dt / steps); // 이동
    const point = shot.mesh.position;                         // 새 자리
    const hitsBlock = isSolid(getBlock(Math.floor(point.x), Math.floor(point.y), Math.floor(point.z))); // 블록에 닿음
    const hitsPlayer = shot.kind === 'ball' && isNearPlayer(point, 0.15); // 플레이어에 닿음
    if (hitsBlock || hitsPlayer) {                            // 터지거나 이동
      removeShot(index);                                          // 날아가던 것은 사라짐
      if (shot.kind === 'pearl') {                            // 공허 구슬이면
        landPearl(before);                                    // 그 자리로 이동
      } else {                                                // 아니면
        burstBall(shot);                                      // 불덩이면 터짐
      }
      break;                                                  // 반복을 그만둠
    }
    if (point.y < CONFIG.FALL_LIMIT_Y || shot.age > CONFIG.SHOT_LIFETIME) {      // 너무 멀리 감
      removeShot(index);                                          // 날아가던 것은 사라짐
      break;                                                  // 반복을 그만둠
    }
  }
}

/**
 * 매 프레임 움직인다.
 * @param {number} dt - 지난 프레임부터 흐른 시간(초)
 */
export function updateProjectiles(dt) {
  if (!state.isPlaying) return;                                 // 쉬는 중이면 멈춤
  for (let i = shots.length - 1; i >= 0; i--) {                 // 뒤에서부터
    const shot = shots[i];                                      // 하나
    shot.age += dt;                                             // 나이
    if (shot.kind === 'pearl') shot.velocity.y -= CONFIG.ARROW_GRAVITY * dt; // 구슬은 포물선으로
    shot.mesh.rotation.x += dt * 6;                             // 빙글빙글
    shot.mesh.rotation.y += dt * 9;                             // 돎
    if (shot.kind === 'eye') {                                  // 별의 눈
      updateStarEye(shot, i, dt);                               // 느려지다 멈춤
      continue;                                                 // 다음
    }
    flyShot(shot, i, dt);                                       // 날아가다 부딪히면 터지거나 이동
  }
}

/** 공허 열매: 근처 아무 빈자리로 순간 이동한다. 옮겼으면 true */
export function teleportRandomly(body, reach) {
  for (let tries = 0; tries < CONFIG.TELEPORT_TRIES; tries++) {                    // 여러 번 시도
    const x = Math.floor(body.position.x + (Math.random() * 2 - 1) * reach); // 후보 x
    const z = Math.floor(body.position.z + (Math.random() * 2 - 1) * reach); // 후보 z
    for (let y = Math.floor(body.position.y) + 6; y > Math.max(CONFIG.WORLD_BOTTOM_Y + 1, body.position.y - 8); y--) { // 위에서 아래로
      const spot = new THREE.Vector3(x + 0.5, y, z + 0.5);      // 설 자리
      if (!isSolid(getBlock(x, y - 1, z)) || isBodyBlocked(spot, body.width, body.height) || getBlock(x, y, z) !== 0) continue; // 발판이 있고 비어 있어야 함
      spawnColorParticles(body.position.x - 0.5, body.position.y + 0.5, body.position.z - 0.5, 0xa060e0, 8); // 떠난 자리
      body.position.copy(spot);                                 // 이동
      spawnColorParticles(x, y + 0.5, z, 0xa060e0, 8);          // 도착 자리
      return true;                                              // 옮김
    }
  }
  return false;                                                 // 자리를 못 찾음
}
