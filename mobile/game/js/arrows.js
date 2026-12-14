/**
 * arrows.js
 * 역할: [NEW] 활로 쏜 화살을 날린다. 중력으로 포물선을 그리며 날아가 좀비에 맞으면 피해를 주고, 블록에 맞으면 박혀 있다가 사라진다.
 * 사용처: interaction.js가 활을 놓을 때 shootArrow()를 부르고, main.js가 매 프레임 updateArrows(dt)를 부른다.
 */

import * as THREE from 'three'; // [NEW] Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // [NEW] 설정 값(config.js)에서 가져옵니다.
import { scene, clock } from './scene.js'; // [NEW] 3D 무대(scene.js)에서 가져옵니다.
import { isSolid } from './blocks.js'; // [NEW] 블록 종류(blocks.js)에서 가져옵니다.
import { getBlock } from './world.js'; // [NEW] 세계 데이터(world.js)에서 가져옵니다.
import { zombies, hitZombie } from './zombies.js'; // [NEW] 좀비(zombies.js)에서 가져옵니다.
import { playEffect } from './audio.js'; // [NEW] 소리(audio.js)에서 가져옵니다.

export const arrows = [];          // [NEW] 지금 세계에 있는 화살 목록
// PERF: 화살 모양과 재질은 한 번만 만들어 모든 화살이 같이 씁니다. 화살이 사라질 때는 무대에서만 빼고 dispose는 하지 않습니다. (계속 다시 쓰므로)
const shaftGeometry = new THREE.BoxGeometry(0.05, 0.05, 0.62);      // [NEW] 화살대 (앞뒤로 긴 막대)
const headGeometry = new THREE.BoxGeometry(0.09, 0.09, 0.1);        // [NEW] 화살촉
const featherGeometry = new THREE.BoxGeometry(0.14, 0.02, 0.14);    // [NEW] 깃털
const shaftMaterial = new THREE.MeshLambertMaterial({ color: 0x9a6a3c }); // [NEW] 나무색
const headMaterial = new THREE.MeshLambertMaterial({ color: 0x9aa3ad }); // [NEW] 돌 촉 색
const featherMaterial = new THREE.MeshLambertMaterial({ color: 0xf2f2f2 }); // [NEW] 흰 깃털

/** [NEW] 화살 모양 하나를 만든다. (앞이 -z) */
function createArrowMesh() {
  const group = new THREE.Group();                                   // [NEW] 화살 묶음
  const shaft = new THREE.Mesh(shaftGeometry, shaftMaterial);        // [NEW] 화살대
  const head = new THREE.Mesh(headGeometry, headMaterial);           // [NEW] 촉
  head.position.z = -0.33;                                           // [NEW] 앞 끝에
  const feather = new THREE.Mesh(featherGeometry, featherMaterial);  // [NEW] 깃털
  feather.position.z = 0.26;                                         // [NEW] 뒤 끝에
  group.add(shaft, head, feather);                                   // [NEW] 묶습니다.
  return group;                                                      // [NEW]
}

/**
 * [NEW] 화살을 쏜다.
 * @param {THREE.Vector3} from - 출발 위치 (눈)
 * @param {THREE.Vector3} direction - 쏘는 방향 (길이 1)
 * @param {number} charge - 당긴 정도 (0~1)
 */
export function shootArrow(from, direction, charge) {
  if (arrows.length >= CONFIG.ARROW_LIMIT) removeArrow(0);           // [NEW] 너무 많으면 가장 오래된 화살을 지웁니다.
  const speed = CONFIG.ARROW_MIN_SPEED + (CONFIG.ARROW_MAX_SPEED - CONFIG.ARROW_MIN_SPEED) * charge; // [NEW] 많이 당길수록 빠르게
  const mesh = createArrowMesh();                                    // [NEW] 모양
  mesh.position.copy(from).addScaledVector(direction, 0.6);          // [NEW] 눈 조금 앞에서 출발 (내 몸에 안 걸리게)
  scene.add(mesh);                                                   // [NEW] 무대에 넣고
  arrows.push({ mesh, velocity: direction.clone().multiplyScalar(speed), damage: Math.max(2, Math.round(CONFIG.ARROW_MAX_DAMAGE * charge)), stuckAt: -1 }); // [NEW] 목록에 넣습니다.
  playEffect('bowShoot', 0.6 + charge * 0.4);                         // [NEW] '팅' 소리
}

/** [NEW] 화살 하나를 무대와 목록에서 뺀다. */
function removeArrow(index) {
  scene.remove(arrows[index].mesh);                                  // [NEW] 무대에서 빼고
  arrows.splice(index, 1);                                           // [NEW] 목록에서 지웁니다.
}

/** [NEW] 점이 좀비 몸(상자) 안인지 확인해 그 좀비를 돌려준다. */
function findZombieAt(point) {
  return zombies.find((zombie) => {                                  // [NEW] 살아 있는 좀비 중
    if (!zombie.group.visible) return false;                         // [NEW] 쓰러진 좀비는 빼고
    const half = zombie.width / 2 + 0.1;                             // [NEW] 몸 폭 절반 (조금 넉넉히)
    return Math.abs(point.x - zombie.position.x) < half && Math.abs(point.z - zombie.position.z) < half // [NEW] 좌우·앞뒤가 몸 안이고
      && point.y > zombie.position.y && point.y < zombie.position.y + zombie.height + 0.1; // [NEW] 발부터 머리까지
  });
}

/**
 * [NEW] 날아가는 화살을 움직이고, 맞은 것을 처리한다. (매 프레임)
 * @param {number} dt - 흐른 시간(초)
 */
export function updateArrows(dt) {
  for (let i = arrows.length - 1; i >= 0; i--) {                     // [NEW] 뒤에서부터 (지우면서 돌아도 안전)
    const arrow = arrows[i];                                         // [NEW] 화살 하나
    if (arrow.stuckAt >= 0) {                                        // [NEW] 이미 박힌 화살이면
      if (clock.elapsedTime - arrow.stuckAt > CONFIG.ARROW_STUCK_SECONDS) removeArrow(i); // [NEW] 시간이 지나면 사라집니다.
      continue;                                                      // [NEW]
    }
    arrow.velocity.y -= CONFIG.ARROW_GRAVITY * dt;                   // [NEW] 중력으로 점점 떨어집니다.
    const distance = arrow.velocity.length() * dt;                   // [NEW] 이번 프레임에 날아갈 거리
    const steps = Math.max(1, Math.ceil(distance / 0.2));            // [NEW] 0.2칸씩 나눠 확인 (빨라도 좀비·벽을 뚫지 않게)
    const step = arrow.velocity.clone().multiplyScalar(dt / steps);  // [NEW] 한 번에 움직일 거리
    for (let s = 0; s < steps; s++) {                                // [NEW] 나눈 만큼
      arrow.mesh.position.add(step);                                 // [NEW] 움직이고
      const point = arrow.mesh.position;                             // [NEW] 지금 위치
      const zombie = findZombieAt(point);                            // [NEW] 좀비에 맞았는지
      if (zombie) {                                                  // [NEW] 맞았으면
        hitZombie(zombie, arrow.damage, arrow.mesh.position.clone().sub(arrow.velocity)); // [NEW] 날아온 쪽 반대로 밀려나게 피해를 줍니다.
        removeArrow(i);                                              // [NEW] 화살은 사라집니다.
        break;                                                       // [NEW]
      }
      if (isSolid(getBlock(Math.floor(point.x), Math.floor(point.y), Math.floor(point.z)))) { // [NEW] 블록에 맞았으면
        arrow.stuckAt = clock.elapsedTime;                           // [NEW] 박힌 시각을 기억하고 멈춥니다.
        playEffect('arrowHit');                                      // [NEW] '탁' 소리
        break;                                                       // [NEW]
      }
      if (point.y < CONFIG.FALL_LIMIT_Y) { removeArrow(i); break; }  // [NEW] 세계 밖으로 떨어지면 지웁니다.
    }
    if (arrows[i] === arrow && arrow.stuckAt < 0) arrow.mesh.lookAt(arrow.mesh.position.clone().sub(arrow.velocity)); // [NEW] 날아가는 방향으로 화살 끝이 향하게 (앞이 -z라 반대쪽을 봄)
  }
}
