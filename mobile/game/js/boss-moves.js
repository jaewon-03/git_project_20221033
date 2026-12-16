/**
 * boss-moves.js  새 파일
 * 역할: 보스가 쓰는 공격들: 별불 웅덩이, 바닥 표시 뒤에 떨어지는 별비, 날개 돌풍, 돌진 예고 줄.
 * 언제 쓰는지는 boss.js가 정하고, 여기서는 보이는 모양과 다치는 것을 맡는다.
 * 사용처: boss.js가 공격할 때 부르고, main.js가 매 프레임 updateHazards(dt)를 부른다. health.js·travel.js는 clearHazards()로 치운다.
 */
import * as THREE from 'three';                                    // 3D 라이브러리
import { CONFIG } from './config.js';                              // 설정값
import { state } from './state.js';                                // 게임 상태
import { scene } from './scene.js';                                // 3D 장면
import { isSolid } from './blocks.js';                             // 단단한 블록인지
import { getBlock } from './world.js';                             // 블록 읽기
import { damagePlayer } from './health.js';                        // 다치기
import { spawnColorParticles } from './particles.js';              // 반짝이
import { playEffect } from './audio.js'; // 소리(audio.js)에서 가져옵니다.

const hazards = [];                                                // 지금 있는 위험한 것들
const discGeometry = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2); // 바닥에 눕힌 원
const ringGeometry = new THREE.RingGeometry(0.82, 1, 24).rotateX(-Math.PI / 2); // 바닥에 눕힌 고리
const starGeometry = new THREE.OctahedronGeometry(0.42, 0);        // 떨어지는 별
const lineGeometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5); // 돌진 예고 줄 (앞으로 뻗음)

/** 반투명하게 빛나는 재질을 만든다. */
function glowMaterial(color, opacity) {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide }); // 양쪽에서 보임
}

/** 근처 땅 높이를 찾는다. 없으면 null (공허 위) */
export function findGround(x, z, nearY) {
  const [bx, bz] = [Math.floor(x), Math.floor(z)];                 // 블록 자리
  for (let y = Math.floor(nearY) + 4; y > Math.max(CONFIG.WORLD_BOTTOM_Y, nearY - 12); y--) { // 조금 위에서 아래로
    if (isSolid(getBlock(bx, y - 1, bz)) && !isSolid(getBlock(bx, y, bz))) return y; // 땅 바로 위
  }
  return null;                                                     // 땅이 없음
}

/** 위험한 것 하나를 넣는다. */
function addHazard(kind, meshes, { life, ...extra }) {
  meshes.forEach((mesh) => scene.add(mesh));                       // 보이게
  hazards.push({ kind, meshes, life, age: 0, ...extra });          // 목록에
}

/** 하나를 없앤다. */
function removeHazard(index) {
  hazards[index].meshes.forEach((mesh) => {                        // 그림과 재질
    scene.remove(mesh);                                            // 화면에서 치움
    mesh.material.dispose();                                       // 재질 메모리를 풂
  });
  hazards.splice(index, 1);                                        // 목록에서
}

/** 모두 없앤다. (보스가 사라지거나 다른 세계로 갈 때) */
export function clearHazards() {
  while (hazards.length > 0) removeHazard(hazards.length - 1);     // 하나씩
}

/** 별불 웅덩이를 남긴다. 밟으면 다친다. */
export function spawnPool(x, z, nearY, radius = 1.7) {
  const y = findGround(x, z, nearY);                               // 땅
  if (y === null) return;                                          // 공허 위에는 안 생김
  const mesh = new THREE.Mesh(discGeometry, glowMaterial(0x9a6bff, 0.5)); // 보랏빛 원
  mesh.position.set(x, y + 0.04, z);                               // 바닥에 붙임
  addHazard('pool', [mesh], { life: CONFIG.POOL_SECONDS, radius, tick: 0.3 }); // 조금 뒤부터 다침
}

/** 바닥에 표시를 띄우고 조금 뒤 별을 떨어뜨린다. */
export function spawnStarMark(x, z, nearY, delay = CONFIG.STAR_RAIN_DELAY) {
  const y = findGround(x, z, nearY);                               // 땅
  if (y === null) return;                                          // 공허 위
  const ring = new THREE.Mesh(ringGeometry, glowMaterial(0xff5a7a, 0.9)); // 빨간 테두리
  const disc = new THREE.Mesh(discGeometry, glowMaterial(0xff5a7a, 0.25)); // 차오르는 원
  const star = new THREE.Mesh(starGeometry, glowMaterial(0xffe27a, 1)); // 떨어질 별
  ring.position.set(x, y + 0.06, z);                               // 자리
  disc.position.set(x, y + 0.05, z);                               // 안쪽 원도 바닥에
  star.position.set(x, y + 22, z);                                 // 별은 높은 하늘에
  ring.scale.setScalar(1.6);                                       // 크기
  disc.scale.setScalar(0.1);                                       // 안쪽 원은 작게 시작
  addHazard('mark', [ring, disc, star], { life: delay, radius: 1.6, y }); // 별이 닿을 때까지
}

/** 돌진하기 전에 바닥에 줄을 그어 알려 준다. */
export function showDashLine(from, yaw, { nearY, length, seconds }) {
  const line = new THREE.Mesh(lineGeometry, glowMaterial(0xff5a7a, 0.35)); // 붉은 줄
  line.position.set(from.x, (findGround(state.position.x, state.position.z, nearY) ?? nearY) + 0.08, from.z); // 사람이 선 땅 높이에
  line.rotation.y = yaw;                                           // 날아갈 방향
  line.scale.set(3.2, 1, length);                                  // 폭과 길이
  line.material.depthTest = false;                                 // 언덕에 가려도 보이게
  addHazard('line', [line], { life: seconds });                          // 잠깐 동안
}

/** 바닥에서 퍼지는 고리를 보여 주고 가까운 사람을 밀어낸다. */
export function blowGust(center, reach, reason) {
  const ring = new THREE.Mesh(ringGeometry, glowMaterial(0xdff2ff, 0.8)); // 흰 고리
  ring.position.set(center.x, center.y + 0.3, center.z);           // 보스 발밑
  addHazard('ring', [ring], { life: 0.6, reach });                       // 퍼지다 사라짐
  playEffect('gust');                                              // 후우웅
  const dx = state.position.x - center.x;                          // 사람 쪽
  const dz = state.position.z - center.z;                          // 앞뒤 차이
  const distance = Math.hypot(dx, dz) || 1;                        // 거리
  if (distance > reach || Math.abs(state.position.y - center.y) > 5 || state.isCreative) return; // 안 닿음
  damagePlayer(CONFIG.GUST_DAMAGE, null, reason);                                   // 조금 다치고
  pushPlayer({ x: dx / distance, z: dz / distance }, CONFIG.GUST_PUSH * (1 - distance / reach * 0.5), 7); // 멀리 밀려남
}

/** 사람을 민다. 미는 힘은 player.js가 조금씩 줄인다. */
export function pushPlayer(direction, power, lift) {
  if (state.isCreative || state.isGameOver) return;                // 크리에이티브는 안 밀림
  state.pushX = direction.x * power;                                      // 옆으로 미는 빠르기
  state.pushZ = direction.z * power; // 앞뒤로 밀리는 힘
  state.velocityY = Math.max(state.velocityY, lift);               // 살짝 뜸
  state.fallStartY = state.position.y;                             // 밀려서 떨어진 높이는 여기부터
}

/** 사람이 바닥 원 안에 있는지 */
function isPlayerInside(mesh, radius, height = 1.2) {
  return Math.hypot(state.position.x - mesh.position.x, state.position.z - mesh.position.z) < radius + 0.2 && Math.abs(state.position.y - mesh.position.y) < height; // 거리와 높이
}

/** 위험한 것들을 움직인다. (게임 루프에서 부름) */
export function updateHazards(dt) {
  if (!state.isPlaying) return;                                    // 멈춤
  for (let i = hazards.length - 1; i >= 0; i--) {                  // 뒤에서부터
    const hazard = hazards[i];                                     // 하나
    hazard.age += dt;                                              // 나이
    const progress = Math.min(1, hazard.age / hazard.life);               // 얼마나 지났나
    const [mesh, disc, star] = hazard.meshes;                      // 그림들
    if (hazard.kind === 'pool') {                                  // 별불 웅덩이
      mesh.scale.setScalar(hazard.radius * Math.min(1, hazard.age * 4) * (progress > 0.85 ? (1 - progress) / 0.15 + 0.01 : 1)); // 퍼졌다가 줄어듦
      mesh.material.opacity = 0.42 + Math.sin(hazard.age * 8) * 0.12; // 일렁임
      if (Math.random() < dt * 3) spawnColorParticles(mesh.position.x - 0.5 + (Math.random() - 0.5) * 2, mesh.position.y - 0.2, mesh.position.z - 0.5 + (Math.random() - 0.5) * 2, 0xc8a0ff, 1); // 불티
      hazard.tick -= dt;                                           // 다음에 다칠 때까지
      if (hazard.tick <= 0 && progress < 0.9 && isPlayerInside(mesh, hazard.radius)) { // 밟음
        hazard.tick = CONFIG.POOL_TICK_SECONDS;                                         // 0.5초마다 한 번씩만
        damagePlayer(CONFIG.POOL_DAMAGE, null, '용의 별불 위에 서 있었어요'); // 불에 데임
      }
    } else if (hazard.kind === 'mark') {                           // 별비
      disc.scale.setScalar(Math.max(0.05, progress) * hazard.radius);     // 원이 차오름
      mesh.material.opacity = 0.6 + Math.sin(hazard.age * 20) * 0.3; // 깜빡
      star.position.y = hazard.y + 22 * (1 - progress * progress);               // 점점 빨리 떨어짐
      star.rotation.y += dt * 9;                                   // 빙글
      if (progress >= 1) {                                                // 닿음
        spawnColorParticles(mesh.position.x - 0.5, hazard.y, mesh.position.z - 0.5, 0xffe27a, 8); // 빛 조각
        playEffect('starHit', Math.max(0.1, 1 - mesh.position.distanceTo(state.position) / 24)); // 팡
        if (isPlayerInside(mesh, hazard.radius, 2)) damagePlayer(CONFIG.STAR_RAIN_DAMAGE, mesh.position.clone(), '하늘에서 떨어진 별에 맞았어요'); // 맞음
      }
    } else if (hazard.kind === 'line') mesh.material.opacity = 0.2 + Math.abs(Math.sin(hazard.age * 14)) * 0.35; // 예고 줄 깜빡
    else {                                                         // 돌풍 고리
      mesh.scale.setScalar(1 + progress * hazard.reach);                  // 퍼짐
      mesh.material.opacity = 0.8 * (1 - progress);                       // 흐려짐
    }
    if (progress >= 1) removeHazard(i);                                   // 끝난 것은 치움
  }
}
