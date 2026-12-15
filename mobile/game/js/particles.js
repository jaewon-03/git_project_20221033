/**
 * particles.js
 * 역할: 블록을 부술 때 튀는 조각(파티클)을 만들고 정리한다.
 * 사용처: 다른 js 파일이 import 해서 쓴다. (시작은 main.js)
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { scene } from './scene.js'; // 3D 무대(scene.js)에서 가져옵니다.
import { BLOCK_TYPES, isSolid } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다.
import { getBlock } from './world.js'; // 세계 데이터(world.js)에서 가져옵니다.
import { useEntityLight, playerLight } from './lightShader.js'; // [NEW] 빛 재질(lightShader.js)에서 가져옵니다.

export const particles = [];                                           // 지금 날아다니는 조각 목록입니다.
// PERF: 조각 모양(상자)은 하나를 만들어 모든 조각이 같이 씁니다. 계속 쓰므로 지우지(dispose) 않습니다.
export const particleGeometry = new THREE.BoxGeometry(CONFIG.PARTICLE_SIZE, CONFIG.PARTICLE_SIZE, CONFIG.PARTICLE_SIZE); // 작은 상자 모양입니다.

/**
 * 부순 블록 자리에서 블록 색 조각을 여러 개 튀게 한다.
 * @param {number} x - 부순 블록 x
 * @param {number} y - 부순 블록 y
 * @param {number} z - 부순 블록 z
 * @param {number} blockId - 부순 블록 번호 (색을 정한다)
 */
export function spawnBreakParticles(x, y, z, blockId) {
  spawnColorParticles(x, y, z, BLOCK_TYPES[blockId].color ?? 0xffffff, CONFIG.PARTICLE_COUNT); // 블록의 대표 색으로 튀게 합니다.
}

/**
 * 정한 색 조각을 (x, y, z)부터 1칸 상자 안에서 튀게 한다. (좀비가 쓰러질 때도 쓴다)
 * @param {number} color - 조각 색 (예: 0x7d9a6a)
 * @param {number} count - 조각 수
 */
export function spawnColorParticles(x, y, z, color, count) {
  const baseColor = new THREE.Color(color);                     // 대표 색입니다.
  for (let i = 0; i < count; i++) {                             // 정한 개수만큼
    const color = baseColor.clone().multiplyScalar(0.75 + Math.random() * 0.4); // 조각마다 밝기를 조금씩 다르게 해서 자연스럽게
    const material = new THREE.MeshLambertMaterial({ color });  // 조각 재질입니다. (조각이 사라질 때 같이 지웁니다)
    useEntityLight(material, playerLight);                                                       // [NEW] 동굴에서는 조각도 어둡게
    const mesh = new THREE.Mesh(particleGeometry, material);    // 조각 하나입니다.
    mesh.position.set(x + 0.2 + Math.random() * 0.6, y + 0.2 + Math.random() * 0.6, z + 0.2 + Math.random() * 0.6); // 블록 안 아무 곳에서 시작합니다.
    const velocity = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.8 + 0.4, Math.random() - 0.5); // 사방으로, 주로 위로
    velocity.multiplyScalar(CONFIG.PARTICLE_SPEED);             // 정한 빠르기로 튑니다.
    scene.add(mesh);                                            // 무대에 넣습니다.
    particles.push({ mesh, velocity, age: 0 });                 // 목록에 넣어 매 프레임 움직입니다.
  }
}

/**
 * 조각을 움직이고(중력·바닥), 수명이 다하면 무대에서 빼고 메모리를 푼다.
 * @param {number} dt - 흐른 시간(초)
 */
export function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {             // 뒤에서부터 돌아야 지우면서 돌아도 순서가 꼬이지 않습니다.
    const particle = particles[i];                              // 조각 하나입니다.
    particle.age += dt;                                         // 나이를 먹습니다.
    if (particle.age >= CONFIG.PARTICLE_LIFETIME) {             // 수명이 다했으면
      scene.remove(particle.mesh);                              // 무대에서 빼고
      particle.mesh.material.dispose();                         // 재질 메모리를 풉니다. (모양은 같이 쓰므로 그대로)
      particles.splice(i, 1);                                   // 목록에서 지웁니다.
      continue;                                                 // 다음 조각으로
    }
    particle.velocity.y -= CONFIG.GRAVITY * dt;                 // 중력으로 아래로 빨라집니다.
    particle.mesh.position.addScaledVector(particle.velocity, dt); // 속도 × 시간만큼 움직입니다.
    const { x, y, z } = particle.mesh.position;                 // 지금 위치입니다.
    if (isSolid(getBlock(Math.floor(x), Math.floor(y - CONFIG.PARTICLE_SIZE / 2), Math.floor(z)))) { // 바닥 블록에 닿았으면 물은 통과
      particle.mesh.position.y = Math.floor(y - CONFIG.PARTICLE_SIZE / 2) + 1 + CONFIG.PARTICLE_SIZE / 2; // 바닥 위에 올려놓고
      particle.velocity.set(particle.velocity.x * 0.5, 0, particle.velocity.z * 0.5); // 멈추듯 느려집니다.
    }
    particle.mesh.scale.setScalar(1 - particle.age / CONFIG.PARTICLE_LIFETIME); // 점점 작아지며 사라집니다.
  }
}
