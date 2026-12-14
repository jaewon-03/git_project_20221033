/**
 * zombies.js
 * 역할: 좀비를 만들고 플레이어를 쫓아오게 한다.
 * 사용처: 다른 js 파일이 import 해서 쓴다. (시작은 main.js)
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { scene, clock } from './scene.js'; // 3D 무대(scene.js)에서 가져옵니다.
import { findSurfaceY } from './world.js'; // 세계 데이터(world.js)에서 가져옵니다.
import { isBodyBlocked, moveBodyWithPhysics } from './physics.js'; // 물리(physics.js)에서 가져옵니다.
import { damagePlayer } from './health.js'; // 체력(health.js)에서 가져옵니다.
import { spawnColorParticles } from './particles.js'; // [NEW] 부서지는 조각(particles.js)에서 가져옵니다.
import { playEffect } from './audio.js'; // [NEW] 소리(audio.js)에서 가져옵니다.
import { isNight } from './sky.js'; // [NEW] 낮과 밤(sky.js)에서 가져옵니다.

// 상자 몇 개로 만든 단순한 사람 모양입니다. (다른 게임의 캐릭터 그림을 쓰지 않고 색만 직접 정함)
// PERF: 모양(geometry)은 한 번만 만들어 모든 좀비가 같이 씁니다. 좀비는 지우지 않고 자리만 옮기므로 dispose도 필요 없습니다.
// [NEW] 재질은 좀비마다 복사해서 씁니다. 맞은 좀비만 빨갛게 번쩍이게 하려고요. (5마리라 부담 없음)
export const ZOMBIE_LOOK = {                                                          // 좀비 몸 부분별 크기와 색입니다.
  skin: new THREE.MeshLambertMaterial({ color: 0x7d9a6a }),                    // 잿빛 도는 초록 피부
  shirt: new THREE.MeshLambertMaterial({ color: 0x6b4f3a }),                   // 낡은 갈색 웃옷
  pants: new THREE.MeshLambertMaterial({ color: 0x3b3f4a }),                   // 짙은 회색 바지
  eye: new THREE.MeshBasicMaterial({ color: 0xffd23a }),                       // 밤에도 보이게 빛나는 노란 눈 (빛 영향을 안 받는 재질)
  head: new THREE.BoxGeometry(0.5, 0.5, 0.5),                                  // 머리 상자
  body: new THREE.BoxGeometry(0.5, 0.7, 0.28),                                 // 몸통 상자
  limb: new THREE.BoxGeometry(0.22, 0.7, 0.22),                                // 팔·다리 상자 (같은 모양을 같이 씀)
  eyeBox: new THREE.BoxGeometry(0.1, 0.07, 0.02),                              // 눈 상자
};

/**
 * 팔·다리처럼 위쪽 끝(어깨·엉덩이)을 축으로 흔들리는 부분을 만든다.
 * @param {THREE.Material} material - 색(재질)
 * @param {number} x - 축의 좌우 위치
 * @param {number} y - 축의 높이
 * @returns {THREE.Group} 돌리면 위쪽 끝을 중심으로 흔들리는 묶음
 */
export function createSwingingLimb(material, x, y) {
  const pivot = new THREE.Group();                                             // 돌리는 축(어깨·엉덩이)입니다.
  pivot.position.set(x, y, 0);                                                 // 축 위치입니다.
  const limb = new THREE.Mesh(ZOMBIE_LOOK.limb, material);                     // 팔·다리 상자입니다.
  limb.position.y = -0.35;                                                     // 축 아래로 늘어뜨립니다. (길이 0.7의 절반)
  pivot.add(limb);                                                             // 축에 붙입니다.
  return pivot;                                                                // 만든 묶음을 돌려줍니다.
}

/**
 * 좀비 한 마리를 만든다. (모양 + 물리용 몸 정보)
 * @returns {object} 좀비 { group, position, velocityY, isOnGround, width, height, walkTime, legs, arms }
 */
export function createZombie() {
  const group = new THREE.Group();                                             // 좀비 전체를 묶는 그룹입니다. (발 위치가 원점)
  const materials = [ZOMBIE_LOOK.skin.clone(), ZOMBIE_LOOK.shirt.clone(), ZOMBIE_LOOK.pants.clone()]; // [NEW] 이 좀비만의 재질 (피부·웃옷·바지)
  const [skin, shirt, pants] = materials;                                      // [NEW] 이름을 붙여 둡니다.
  const leftLeg = createSwingingLimb(pants, -0.13, 0.7);                       // 왼다리
  const rightLeg = createSwingingLimb(pants, 0.13, 0.7);                       // 오른다리
  const body = new THREE.Mesh(ZOMBIE_LOOK.body, shirt);                        // 몸통
  body.position.y = 1.05;                                                      // 다리 위에 올립니다.
  const head = new THREE.Mesh(ZOMBIE_LOOK.head, skin);                         // 머리
  head.position.y = 1.65;                                                      // 몸통 위에 올립니다. (키 약 1.9)
  const leftArm = createSwingingLimb(skin, -0.36, 1.35);                       // 왼팔 (피부색: 소매 없는 팔)
  const rightArm = createSwingingLimb(skin, 0.36, 1.35);                       // 오른팔
  [-0.11, 0.11].forEach((eyeX) => {                                            // 눈 두 개
    const eye = new THREE.Mesh(ZOMBIE_LOOK.eyeBox, ZOMBIE_LOOK.eye);           // 눈 상자
    eye.position.set(eyeX, 1.7, 0.26);                                         // 머리 앞면(+z)에 붙입니다.
    group.add(eye);                                                            // 그룹에 넣습니다.
  });
  group.add(leftLeg, rightLeg, body, head, leftArm, rightArm);                 // 부분을 모두 묶습니다.
  scene.add(group);                                                            // 무대에 넣습니다.
  return {                                                                     // 물리 계산에 쓰는 몸 정보도 함께 돌려줍니다.
    group, position: group.position, velocityY: 0, isOnGround: false,          // position은 그룹 위치를 그대로 씁니다. (따로 맞출 필요 없음)
    width: CONFIG.PLAYER_WIDTH, height: CONFIG.PLAYER_HEIGHT,                  // 충돌 크기는 플레이어와 같습니다.
    walkTime: 0, legs: [leftLeg, rightLeg], arms: [leftArm, rightArm],         // 걷는 동작용 값입니다.
    materials, health: CONFIG.ZOMBIE_HEALTH, hurtTime: 0,                      // [NEW] 재질·체력·맞은 뒤 번쩍이는 남은 시간
    knockback: new THREE.Vector3(), respawnAt: 0, groanIn: Math.random() * CONFIG.ZOMBIE_GROAN_SECONDS, // [NEW] 밀려나는 속도·되살아날 시각·다음 신음까지 시간
  };
}

/**
 * 좀비를 플레이어 주변 아무 곳(정한 거리 사이)의 땅 위에 놓는다.
 * @param {object} zombie - 옮길 좀비
 */
export function placeZombieNearPlayer(zombie) {
  const angle = Math.random() * Math.PI * 2;                                   // 아무 방향
  const distance = CONFIG.ZOMBIE_SPAWN_MIN + Math.random() * (CONFIG.ZOMBIE_SPAWN_MAX - CONFIG.ZOMBIE_SPAWN_MIN); // 정한 거리 사이 아무 거리
  const x = Math.floor(state.position.x + Math.sin(angle) * distance);        // 그 방향·거리의 블록 x
  const z = Math.floor(state.position.z + Math.cos(angle) * distance);        // 블록 z
  zombie.position.set(x + 0.5, findSurfaceY(x, z), z + 0.5);                   // 그 칸 가운데, 땅 위에 세웁니다.
  zombie.velocityY = 0;                                                        // 떨어지던 속도를 없앱니다.
}

export const zombies = [];                                                            // 좀비 목록입니다.

/**
 * [NEW] 플레이어가 좀비를 때린다: 체력이 줄고, 빨갛게 번쩍이고, 뒤로 밀려난다. 0이면 쓰러진다.
 * @param {object} zombie - 맞은 좀비
 */
export function hitZombie(zombie) {
  zombie.health -= CONFIG.PLAYER_ATTACK_DAMAGE;                                // [NEW] 체력을 줄이고
  zombie.hurtTime = 0.3;                                                       // [NEW] 0.3초 동안 빨갛게
  const away = new THREE.Vector3(zombie.position.x - state.position.x, 0, zombie.position.z - state.position.z); // [NEW] 플레이어 반대쪽
  if (away.lengthSq() < 0.0001) away.set(0, 0, 1);                             // [NEW] 겹쳤으면 아무 쪽으로
  zombie.knockback.copy(away.normalize().multiplyScalar(CONFIG.ZOMBIE_KNOCKBACK_SPEED)); // [NEW] 밀려나는 속도
  if (zombie.isOnGround) zombie.velocityY = 4;                                 // [NEW] 살짝 튀어 오릅니다.
  if (zombie.health > 0) { playEffect('zombieHurt'); return; }                 // [NEW] 아직 살아 있으면 '꾸웩'
  playEffect('zombieDeath');                                                   // [NEW] 쓰러지는 소리
  spawnColorParticles(zombie.position.x - 0.5, zombie.position.y + 0.5, zombie.position.z - 0.5, 0x7d9a6a, 18); // [NEW] 초록 조각이 흩어지고
  zombie.group.visible = false;                                                // [NEW] 사라집니다.
  zombie.respawnAt = clock.elapsedTime + CONFIG.ZOMBIE_RESPAWN_SECONDS;        // [NEW] 잠시 뒤 다른 곳에 다시 나타납니다.
}

/**
 * [NEW] 좀비를 되살려 플레이어 주변 먼 곳에 놓는다.
 * @param {object} zombie - 되살릴 좀비
 */
export function reviveZombie(zombie) {
  zombie.health = CONFIG.ZOMBIE_HEALTH;                                        // [NEW] 체력을 채우고
  zombie.hurtTime = 0;                                                         // [NEW] 번쩍임과
  zombie.knockback.set(0, 0, 0);                                               // [NEW] 밀림을 없앤 뒤
  zombie.group.visible = true;                                                 // [NEW] 보이게 하고
  placeZombieNearPlayer(zombie);                                               // [NEW] 주변에 놓습니다.
}

/**
 * 정한 수만큼 좀비를 만들어 플레이어 주변에 놓는다.
 */
export function spawnZombies() {
  for (let i = 0; i < CONFIG.ZOMBIE_COUNT; i++) {                              // 정한 수만큼
    const zombie = createZombie();                                             // 만들고
    placeZombieNearPlayer(zombie);                                             // 주변에 놓은 뒤
    zombies.push(zombie);                                                      // 목록에 넣습니다.
  }
}

/**
 * 좀비가 플레이어를 향해 걸어오게 한다. (중력·충돌은 플레이어와 같은 함수)
 * @param {number} dt - 흐른 시간(초)
 */
export function updateZombies(dt) {
  if (!state.isPlaying) return;                                                // 멈춘 동안에는 좀비도 멈춥니다.
  zombies.forEach((zombie) => {                                                // 좀비마다
    if (!zombie.group.visible) {                                               // [NEW] 쓰러진 좀비는
      if (clock.elapsedTime >= zombie.respawnAt) reviveZombie(zombie);         // [NEW] 때가 되면 되살아납니다.
      return;                                                                  // [NEW] 그 전에는 아무것도 안 합니다.
    }
    const toPlayer = new THREE.Vector3(state.position.x - zombie.position.x, 0, state.position.z - zombie.position.z); // 플레이어 쪽 수평 방향입니다.
    const distance = toPlayer.length();                                        // 플레이어까지 수평 거리입니다.
    if (distance > CONFIG.ZOMBIE_DESPAWN_DISTANCE || zombie.position.y < CONFIG.FALL_LIMIT_Y) { // 너무 멀어졌거나 세계 밖으로 떨어졌으면
      placeZombieNearPlayer(zombie);                                           // 플레이어 근처로 다시 데려옵니다.
      return;                                                                  // 이번 프레임은 여기까지입니다.
    }
    if (isBodyBlocked(zombie.position, zombie.width, zombie.height)) zombie.position.y = Math.floor(zombie.position.y) + 1; // 누가 좀비 몸 안에 블록을 놓았으면 위로 빼 줍니다. (끼임 방지)
    const isMoving = distance > CONFIG.ZOMBIE_STOP_DISTANCE && zombie.knockback.lengthSq() < 1; // 아직 멀면 걸어옵니다. [NEW] 밀려나는 동안은 걷지 않음
    const speed = CONFIG.ZOMBIE_SPEED * (isNight() ? 1.25 : 1) * (zombie.isInWater ? 0.6 : 1); // [NEW] 밤에는 조금 빠르고, 물속에서는 느립니다.
    const move = isMoving ? toPlayer.normalize().multiplyScalar(speed * dt) : new THREE.Vector3(); // 이번 프레임 이동 거리입니다.
    move.addScaledVector(zombie.knockback, dt);                                // [NEW] 맞아서 밀려나는 거리도 더합니다.
    zombie.knockback.multiplyScalar(Math.max(0, 1 - dt * 8));                  // [NEW] 밀림은 금방 줄어듭니다.
    const before = zombie.position.clone();                                    // 움직이기 전 위치입니다. (막혔는지 보려고)
    moveBodyWithPhysics(zombie, move, dt);                                     // 중력·충돌을 적용해 움직입니다.
    const moved = Math.hypot(zombie.position.x - before.x, zombie.position.z - before.z); // 실제로 수평으로 움직인 거리입니다.
    if (isMoving && zombie.isOnGround && moved < move.length() * 0.5) zombie.velocityY = CONFIG.JUMP_POWER; // 벽에 막혔으면 점프합니다. (1칸 턱은 넘어옴)
    if (zombie.isInWater) zombie.velocityY = Math.max(zombie.velocityY, moved < move.length() * 0.5 ? CONFIG.JUMP_POWER * 0.9 : 1.5); // [NEW] 물속에서는 떠서 헤엄치고, 물가에 막히면 뛰어오릅니다.
    zombie.hurtTime = Math.max(0, zombie.hurtTime - dt);                       // [NEW] 번쩍임 시간이 줄고
    zombie.materials.forEach((material) => material.emissive.setRGB(zombie.hurtTime > 0 ? 0.6 : 0, 0, 0)); // [NEW] 맞은 동안은 빨갛게 빛납니다.
    zombie.groanIn -= dt;                                                      // [NEW] 다음 신음까지 시간
    if (zombie.groanIn <= 0) {                                                 // [NEW] 때가 되면
      zombie.groanIn = CONFIG.ZOMBIE_GROAN_SECONDS * (0.5 + Math.random());   // [NEW] 다음 시간을 정하고
      if (distance < CONFIG.ZOMBIE_HEAR_DISTANCE) playEffect('zombieGroan', 1 - distance / CONFIG.ZOMBIE_HEAR_DISTANCE); // [NEW] 가까울수록 크게 '으어어'
    }
    if (isMoving) zombie.group.rotation.y = Math.atan2(move.x, move.z);        // 걷는 방향을 바라봅니다. (모델 앞이 +z)
    const hitDistance = Math.hypot(state.position.x - zombie.position.x, state.position.z - zombie.position.z); // 움직인 뒤 플레이어와의 수평 거리입니다.
    const heightGap = Math.abs(state.position.y - zombie.position.y);         // 높이 차이입니다. (높은 곳에 올라가 있으면 안 닿음)
    if (hitDistance < CONFIG.ZOMBIE_HIT_DISTANCE && heightGap < 1.5) damagePlayer(zombie); // 가까이 닿았으면 체력이 줄어듭니다.
    zombie.walkTime += isMoving ? dt : 0;                                      // 걷는 동안만 동작 시간이 흐릅니다.
    const swing = isMoving ? Math.sin(zombie.walkTime * 8) * 0.6 : 0;         // 다리를 앞뒤로 흔드는 각도입니다.
    zombie.legs[0].rotation.x = swing;                                         // 왼다리
    zombie.legs[1].rotation.x = -swing;                                        // 오른다리는 반대로
    zombie.arms[0].rotation.x = -Math.PI / 2.3 + swing * 0.15;                 // 팔은 앞으로 내민 자세에서 조금씩 흔들립니다.
    zombie.arms[1].rotation.x = -Math.PI / 2.3 - swing * 0.15;                 // 반대 팔은 반대로
  });
}
