/**
 * arrows.js
 * 역할: 활로 쏜 화살을 날린다. 중력으로 포물선을 그리며 날아가 몬스터·동물에 맞으면 피해를 주고, 블록에 맞으면 박혀 있다가 사라진다.
 *       해골 궁수가 쏜 화살은 플레이어에 맞고, 내가 쏜 박힌 화살은 다시 주울 수 있다.
 * 사용처: item-use.js가 활을 놓을 때 shootArrow()를 부르고, main.js가 매 프레임 updateArrows(dt)를 부른다.
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { scene, clock } from './scene.js'; // 3D 무대(scene.js)에서 가져옵니다.
import { isSolid } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다.
import { getBlock } from './world.js'; // 세계 데이터(world.js)에서 가져옵니다.
import { findMobAt } from './mobs.js'; // 몬스터·동물(mobs.js)에서 가져옵니다.
import { hitMob } from './mob-damage.js'; // 몹이 맞는 일(mob-damage.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다. (해골 화살이 플레이어에 맞는지)
import { damagePlayer } from './health.js'; // 체력(health.js)에서 가져옵니다.
import { addItem } from './inventory.js'; // 인벤토리(inventory.js)에서 가져옵니다. (박힌 화살 줍기)
import { ITEM_ID } from './items.js'; // 물건(items.js)에서 가져옵니다.
import { playEffect } from './audio.js'; // 소리(audio.js)에서 가져옵니다.
import { useEntityLight, playerLight } from './light-shader.js'; // 빛 재질(light-shader.js)에서 가져옵니다.
import { shatterCrystal } from './boss-crystals.js'; // 회복 수정(boss-crystals.js)에서 가져옵니다.

export const arrows = [];          // 지금 세계에 있는 화살 목록
// PERF: 화살 모양과 재질은 한 번만 만들어 모든 화살이 같이 씁니다. 화살이 사라질 때는 무대에서만 빼고 dispose는 하지 않습니다. (계속 다시 쓰므로)
const shaftGeometry = new THREE.BoxGeometry(0.05, 0.05, 0.62);      // 화살대 (앞뒤로 긴 막대)
const headGeometry = new THREE.BoxGeometry(0.09, 0.09, 0.1);        // 화살촉
const featherGeometry = new THREE.BoxGeometry(0.14, 0.02, 0.14);    // 깃털
const shaftMaterial = new THREE.MeshLambertMaterial({ color: 0x9a6a3c }); // 나무색
const headMaterial = new THREE.MeshLambertMaterial({ color: 0x9aa3ad }); // 돌 촉 색
const featherMaterial = new THREE.MeshLambertMaterial({ color: 0xf2f2f2 }); // 흰 깃털
[shaftMaterial, headMaterial, featherMaterial].forEach((material) => useEntityLight(material, playerLight)); // 화살도 동굴에서 어둡게

/** 화살 모양 하나를 만든다. (앞이 -z) */
function createArrowMesh() {
  const group = new THREE.Group();                                   // 화살 묶음
  const shaft = new THREE.Mesh(shaftGeometry, shaftMaterial);        // 화살대
  const head = new THREE.Mesh(headGeometry, headMaterial);           // 촉
  head.position.z = -0.33;                                           // 앞 끝에
  const feather = new THREE.Mesh(featherGeometry, featherMaterial);  // 깃털
  feather.position.z = 0.26;                                         // 뒤 끝에
  group.add(shaft, head, feather);                                   // 묶습니다.
  return group;                                                      // 완성된 화살
}

/**
 * 화살을 쏜다.
 * @param {THREE.Vector3} from - 출발 위치 (눈)
 * @param {THREE.Vector3} direction - 쏘는 방향 (길이 1)
 * @param {object} shot - charge: 당긴 정도 (0~1), owner: 쏜 몹 (플레이어면 null), damage: 정한 공격력
 */
export function shootArrow(from, direction, { charge, owner = null, damage = null }) {
  if (arrows.length >= CONFIG.ARROW_LIMIT) removeArrow(0);           // 너무 많으면 가장 오래된 화살을 지웁니다.
  const speed = CONFIG.ARROW_MIN_SPEED + (CONFIG.ARROW_MAX_SPEED - CONFIG.ARROW_MIN_SPEED) * charge; // 많이 당길수록 빠르게
  const mesh = createArrowMesh();                                    // 모양
  mesh.position.copy(from).addScaledVector(direction, 0.6);          // 눈 조금 앞에서 출발 (내 몸에 안 걸리게)
  scene.add(mesh);                                                   // 무대에 넣고
  arrows.push({ mesh, velocity: direction.clone().multiplyScalar(speed), damage: damage ?? Math.max(2, Math.round(CONFIG.ARROW_MAX_DAMAGE * charge)), stuckAt: -1, owner }); // 목록에 넣습니다. 쏜 몹(owner, 플레이어면 null)
  const distance = from.distanceTo(state.position);                  // 쏜 곳까지 거리 (멀면 작게)
  playEffect('bowShoot', (0.6 + charge * 0.4) * Math.max(0.15, 1 - distance / CONFIG.MOB_HEAR_DISTANCE)); // '팅' 소리 해골이 멀리서 쏘면 작게
}

/** 화살 하나를 무대와 목록에서 뺀다. */
function removeArrow(index) {
  scene.remove(arrows[index].mesh);                                  // 무대에서 빼고
  arrows.splice(index, 1);                                           // 목록에서 지웁니다.
}

/** 점이 플레이어 몸(상자) 안인지 확인한다. (해골 화살) */
function isInsidePlayerBody(point) {
  const half = CONFIG.PLAYER_WIDTH / 2 + 0.1;                        // 몸 폭 절반 (조금 넉넉히)
  return Math.abs(point.x - state.position.x) < half && Math.abs(point.z - state.position.z) < half // 좌우·앞뒤가 몸 안이고
    && point.y > state.position.y && point.y < state.position.y + CONFIG.PLAYER_HEIGHT; // 발부터 머리까지
}

/** 화살을 모두 없앤다 (다른 세계로 갈 때) */
export function clearArrows() {
  while (arrows.length > 0) removeArrow(arrows.length - 1);     // 뒤에서부터 지움
}
/** 화살이 몹·플레이어·수정·블록에 맞았는지 보고 처리한다. 맞았으면 true */
function hitSomething(arrow, index) {
  const point = arrow.mesh.position;                                 // 지금 위치
  const mob = findMobAt(point, arrow.owner);                     // 몬스터·동물에 맞았는지 쏜 해골 자신은 빼고
  if (mob) {                                                     // 맞았으면
    hitMob(mob, arrow.damage, { from: arrow.mesh.position.clone().sub(arrow.velocity) }); // 날아온 쪽 반대로 밀려나게 피해를 줍니다.
    removeArrow(index);                                              // 화살은 사라집니다.
    return true;                                                 // 맞았음
  }
  if (arrow.owner && isInsidePlayerBody(point)) {                // 해골 화살이 나에게 맞았으면
    damagePlayer(arrow.damage, arrow.mesh.position.clone().sub(arrow.velocity), `${arrow.owner.type.name}의 화살에 쓰러졌어요`); // 다칩니다.
    removeArrow(index);                                              // 화살은 사라집니다.
    return true;                                                 // 맞았음
  }
  if (!arrow.owner && shatterCrystal(Math.floor(point.x), Math.floor(point.y), Math.floor(point.z))) { // 회복 수정은 화살로 깰 수 있음
    removeArrow(index);                                              // 화살은 사라짐
    return true;                                                 // 맞았음
  }
  if (isSolid(getBlock(Math.floor(point.x), Math.floor(point.y), Math.floor(point.z)))) { // 블록에 맞았으면
    arrow.stuckAt = clock.elapsedTime;                           // 박힌 시각을 기억하고 멈춥니다.
    playEffect('arrowHit');                                      // '탁' 소리
    return true;                                                 // 맞았음
  }
  if (point.y < CONFIG.FALL_LIMIT_Y) {                           // 세계 밖으로 떨어지면 지웁니다.
    removeArrow(index);                                              // 화살은 사라짐
    return true;                                                 // 맞았음
  }
  return false;                                                      // 안 맞음
}

/**
 * 날아가는 화살을 움직이고, 맞은 것을 처리한다. (매 프레임)
 * @param {number} dt - 흐른 시간(초)
 */
export function updateArrows(dt) {
  for (let i = arrows.length - 1; i >= 0; i--) {                     // 뒤에서부터 (지우면서 돌아도 안전)
    const arrow = arrows[i];                                         // 화살 하나
    if (arrow.stuckAt >= 0) {                                        // 이미 박힌 화살이면
      if (clock.elapsedTime - arrow.stuckAt > CONFIG.ARROW_STUCK_SECONDS) removeArrow(i); // 시간이 지나면 사라집니다.
      else if (!arrow.owner && arrow.mesh.position.distanceTo(state.position.clone().setY(state.position.y + 0.9)) < CONFIG.ARROW_PICKUP_DISTANCE && addItem(ITEM_ID.arrow) === 0) { // 내가 쏜 화살 가까이 가면
        playEffect('pickup');                                        // 주워서 '뽁'
        removeArrow(i);                                              // 사라집니다.
      }
      continue;                                                      // 박힌 화살은 여기까지
    }
    arrow.velocity.y -= CONFIG.ARROW_GRAVITY * dt;                   // 중력으로 점점 떨어집니다.
    const distance = arrow.velocity.length() * dt;                   // 이번 프레임에 날아갈 거리
    const steps = Math.max(1, Math.ceil(distance / CONFIG.ARROW_STEP));            // 0.2칸씩 나눠 확인 (빨라도 좀비·벽을 뚫지 않게)
    const step = arrow.velocity.clone().multiplyScalar(dt / steps);  // 한 번에 움직일 거리
    for (let stepIndex = 0; stepIndex < steps; stepIndex++) {                                // 나눈 만큼
      arrow.mesh.position.add(step);                                 // 움직이고
      if (hitSomething(arrow, i)) break;                             // 맞았으면 멈춤
    }
    if (arrows[i] === arrow && arrow.stuckAt < 0) arrow.mesh.lookAt(arrow.mesh.position.clone().sub(arrow.velocity)); // 날아가는 방향으로 화살 끝이 향하게 (앞이 -z라 반대쪽을 봄)
  }
}
