/**
 * weapons.js  새 파일
 * 역할: 특별한 무기: 용의 별 지팡이(별똥), 가오리 부메랑(던지면 돌아옴), 별빛 검(때리면 별이 떨어짐).
 * 사용처: interaction.js가 지팡이·부메랑·별빛 검을 쓸 때 부르고, main.js가 매 프레임 updateWeapons(dt)를 부른다.
 */
import * as THREE from 'three';                                    // 3D 라이브러리
import { CONFIG } from './config.js';                              // 설정값
import { state } from './state.js';                                // 게임 상태
import { scene } from './scene.js';                                // 3D 장면
import { isSolid } from './blocks.js';                             // 단단한 블록인지
import { getBlock } from './world.js';                             // 블록 읽기
import { mobs } from './mobs.js'; // 몬스터·동물(mobs.js)에서 가져옵니다.
import { hitMob } from './mob-damage.js'; // 몹이 맞는 일(mob-damage.js)에서 가져옵니다.
import { shatterCrystal } from './boss-crystals.js'; // 회복 수정(boss-crystals.js)에서 가져옵니다.
import { spawnColorParticles } from './particles.js';              // 반짝이
import { buildItemGeometry, toolMaterial } from './item-models.js'; // 물건 입체 모양(item-models.js)에서 가져옵니다.
import { ITEM_ID } from './items.js'; // 물건(items.js)에서 가져옵니다.
import { wearSelectedTool } from './inventory.js';                 // 내구도
import { getEyePosition, getLookDirection } from './view.js';      // 눈과 바라보는 방향
import { swingHand } from './hand.js';                             // 팔 휘두르기
import { playEffect } from './audio.js'; // 소리(audio.js)에서 가져옵니다.

const flying = [];                                                 // 날아가는 것들
const starGeometry = new THREE.OctahedronGeometry(0.28, 0);        // 별 모양 (마름모 덩어리)
let staffCooldown = 0;                                             // 지팡이를 다시 쏠 때까지

/** 별 하나를 날린다. */
function launchStar(from, velocity, { damage, splash, color }) {
  const mesh = new THREE.Mesh(starGeometry, new THREE.MeshBasicMaterial({ color })); // 빛나는 별
  mesh.position.copy(from);                                        // 시작 자리
  scene.add(mesh);                                                 // 보이게
  flying.push({ kind: 'star', mesh, velocity, age: 0, damage, splash, color }); // 목록에
}

/** 지팡이로 별똥을 쏜다. */
export function castStaff() {
  if (staffCooldown > 0) return;                                   // 아직 식는 중
  staffCooldown = CONFIG.STAFF_COOLDOWN;                           // 다시 기다림
  const look = getLookDirection();                                 // 보는 쪽
  launchStar(getEyePosition().addScaledVector(look, 0.8), look.clone().multiplyScalar(CONFIG.STAFF_STAR_SPEED), { damage: CONFIG.STAFF_DAMAGE, splash: CONFIG.STAFF_SPLASH, color: 0xb48aff }); // 보랏빛 별
  wearSelectedTool(1);                                             // 닳음
  swingHand();                                                     // 휘두르기
  playEffect('starShoot');                                         // 슝
}

/** 별빛 검으로 때린 자리에 별을 떨어뜨린다. */
export function callStar(target) {
  const from = target.clone().setY(target.y + 1);                  // 적 위에서 시작
  for (let i = 0; i < 7 && !isSolid(getBlock(Math.floor(from.x), Math.floor(from.y + 1), Math.floor(from.z))); i++) from.y += 1; // 천장에 닿을 때까지 위로
  launchStar(from, new THREE.Vector3(0, -24, 0), { damage: CONFIG.STAR_SWORD_DAMAGE, splash: 2, color: 0xffe27a }); // 노란 별이 내리꽂힘
}

/** 부메랑을 던진다. 이미 날아가는 중이면 못 던진다. */
export function throwBoomerang() {
  if (flying.some((shot) => shot.kind === 'boomerang')) return;    // 하나만
  const look = getLookDirection();                                 // 보는 쪽
  const mesh = new THREE.Mesh(buildItemGeometry(ITEM_ID.waveBoomerang), toolMaterial); // 물건 모양 그대로
  mesh.scale.setScalar(0.9);                                       // 크기
  mesh.position.copy(getEyePosition()).addScaledVector(look, 0.6); // 손앞에서
  scene.add(mesh);                                                 // 보이게
  flying.push({ kind: 'boomerang', mesh, velocity: look.multiplyScalar(CONFIG.BOOMERANG_REACH * 1.9), age: 0, isBack: false, hits: new Set() }); // 목록에
  wearSelectedTool(1);                                             // 닳음
  swingHand();                                                     // 휘두르기
  playEffect('boomerang');                                         // 휙휙
}

/** 부메랑이 날아가는 중인지 (손에서 안 보이게) */
export function isBoomerangOut() {
  return flying.some((shot) => shot.kind === 'boomerang');         // 목록에 있나
}

/** 하나를 없앤다. */
function removeShot(index) {
  const shot = flying[index];                                      // 없앨 것
  scene.remove(shot.mesh);                                         // 장면에서 뺌
  if (shot.kind === 'star') shot.mesh.material.dispose();          // 재질도 치움
  flying.splice(index, 1);                                         // 목록에서 뺌
}

/** 모두 없앤다. (다른 세계로 갈 때) */
export function clearWeapons() {
  while (flying.length > 0) removeShot(flying.length - 1);         // 하나씩
}

/** 별이 터지며 둘레의 적을 다치게 한다. */
function burstStar(shot) {
  const point = shot.mesh.position;                                // 터진 자리
  spawnColorParticles(point.x - 0.5, point.y - 0.5, point.z - 0.5, shot.color, 16); // 빛 조각
  spawnColorParticles(point.x - 0.5, point.y - 0.5, point.z - 0.5, 0xffffff, 6); // 흰 조각
  mobs.filter((mob) => mob.dyingTime < 0 && mob.type.hostile).forEach((mob) => { // 적마다
    const gap = Math.max(0, Math.hypot(mob.position.x - point.x, mob.position.y + mob.height / 2 - point.y, mob.position.z - point.z) - Math.max(mob.width, mob.height) / 2); // 몸까지 거리
    if (gap < shot.splash) hitMob(mob, Math.round(shot.damage * (1 - gap / shot.splash * 0.5)), { from: point }); // 가까울수록 아픔
  });
  playEffect('starHit', Math.max(0.15, 1 - point.distanceTo(state.position) / 30)); // 팡
}

/** 별을 움직인다. 부딪히면 true */
function moveStar(shot, dt) {
  const steps = Math.max(1, Math.ceil(shot.velocity.length() * dt / 0.3)); // 벽을 뚫지 않게 나눠서
  for (let i = 0; i < steps; i++) {                                // 한 걸음씩
    shot.mesh.position.addScaledVector(shot.velocity, dt / steps); // 앞으로
    const point = shot.mesh.position;                              // 지금 자리
    const [x, y, z] = [point.x, point.y, point.z].map(Math.floor); // 블록 자리
    if (shatterCrystal(x, y, z)) return true;                      // 회복 수정을 깸
    if (isSolid(getBlock(x, y, z)) || mobs.some((mob) => mob.type.hostile && mob.dyingTime < 0 && Math.hypot(mob.position.x - point.x, mob.position.z - point.z) < mob.width / 2 + 0.4 && point.y > mob.position.y - 0.3 && point.y < mob.position.y + mob.height + 0.4)) return true; // 블록이나 적 (살짝 빗나가도 맞음)
  }
  return shot.age > CONFIG.STAFF_STAR_LIFETIME;                                             // 너무 멀리 가도 터짐
}

/** 부메랑을 움직인다. 손에 돌아오면 true */
function moveBoomerang(shot, dt) {
  const point = shot.mesh.position;                                // 지금 자리
  const hand = new THREE.Vector3(state.position.x, state.position.y + 1.2, state.position.z); // 돌아올 손
  const isEarly = shot.age < CONFIG.BOOMERANG_TURN_SECONDS;                                 // 나가는 동안
  if (isEarly) shot.velocity.multiplyScalar(Math.exp(-dt * 1.1));  // 점점 느려짐
  else {                                                           // 돌아오는 동안
    if (!shot.isBack) {                                            // 돌아올 때 한 번 더 맞힐 수 있음
      shot.isBack = true;                                          // 돌아오는 중으로
      shot.hits.clear();                                           // 맞힌 목록을 비움
    }
    shot.velocity.lerp(hand.clone().sub(point).normalize().multiplyScalar(CONFIG.BOOMERANG_BACK_SPEED), Math.min(1, dt * 7)); // 손 쪽으로 휘어짐
  }
  const next = point.clone().addScaledVector(shot.velocity, dt);   // 다음 자리
  const cell = [next.x, next.y, next.z].map(Math.floor);           // 블록 자리
  if (shatterCrystal(...cell)) shot.age = Math.max(shot.age, CONFIG.BOOMERANG_TURN_SECONDS); // 수정을 깨고 돌아섬
  if (!shot.isBack && isSolid(getBlock(...cell))) {                // 벽에 닿으면 돌아섬
    shot.age = CONFIG.BOOMERANG_TURN_SECONDS;                                               // 돌아서는 때로 건너뜀
    playEffect('arrowHit', 0.6);                                   // 탁 부딪히는 소리
  } else point.copy(next);                                         // 돌아올 때는 벽을 지나감 (잃어버리지 않게)
  mobs.filter((mob) => mob.dyingTime < 0 && !mob.isKept && mob.kind !== 'villager' && !shot.hits.has(mob)).forEach((mob) => { // 안 맞은 상대 (주민·기르는 동물은 빼고)
    const reach = mob.width / 2 + 0.6;                             // 닿는 거리
    if (Math.hypot(mob.position.x - point.x, mob.position.z - point.z) > reach || point.y < mob.position.y - 0.4 || point.y > mob.position.y + mob.height + 0.5) return; // 안 닿음
    shot.hits.add(mob);                                            // 한 번만
    hitMob(mob, CONFIG.BOOMERANG_DAMAGE, { from: point });                   // 때림
  });
  if (Math.random() < dt * 30) spawnColorParticles(point.x - 0.5, point.y - 0.5, point.z - 0.5, 0x5af0d0, 1); // 물빛 꼬리
  return shot.isBack && point.distanceTo(hand) < CONFIG.BOOMERANG_CATCH_DISTANCE;              // 손에 닿음
}

/** 날아가는 것들을 모두 움직인다. (게임 루프에서 부름) */
export function updateWeapons(dt) {
  if (!state.isPlaying) return;                                    // 멈춤
  staffCooldown = Math.max(0, staffCooldown - dt);                 // 지팡이가 식음
  for (let i = flying.length - 1; i >= 0; i--) {                   // 뒤에서부터 (지우기 쉽게)
    const shot = flying[i];                                        // 하나
    shot.age += dt;                                                // 나이
    shot.mesh.rotation.y += dt * (shot.kind === 'star' ? 8 : 0);   // 별은 돌고
    if (shot.kind === 'boomerang') shot.mesh.rotation.set(Math.PI / 2, 0, shot.age * 20); // 부메랑은 눕혀서 빙글빙글
    if (shot.kind === 'star' && Math.random() < dt * 40) spawnColorParticles(shot.mesh.position.x - 0.5, shot.mesh.position.y - 0.5, shot.mesh.position.z - 0.5, shot.color, 1); // 별 꼬리
    const isDone = shot.kind === 'star' ? moveStar(shot, dt) : moveBoomerang(shot, dt); // 움직이기
    if (!isDone) continue;                                         // 아직 남
    removeShot(i);                                                 // 치우고
    if (shot.kind === 'star') burstStar(shot);                     // 별은 터짐
    else playEffect('pickup', 0.8);                                // 부메랑은 손에 척
  }
}
