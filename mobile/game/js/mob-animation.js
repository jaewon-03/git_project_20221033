/**
 * mob-animation.js
 * 역할: 몹의 머리·팔·다리를 부드럽게 움직인다.
 * 사용처: mobs.js가 매 프레임 animateMob()을 부른다.
 */

import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { clock } from './scene.js'; // 3D 무대(scene.js)에서 가져옵니다.
import { isTrading } from './villagers.js'; // 마을 주민(villagers.js)에서 가져옵니다.
import { angleDifference, smoothTo } from './math-utils.js'; // 공통 계산(math-utils.js)에서 가져옵니다.

/**
 * 머리를 움직인다. 가까운 플레이어를 바라보고, 동물은 가끔 풀을 뜯거나(소·양) 땅을 쪼음(닭).
 * @param {number} distance - 플레이어까지 수평 거리
 */
function animateHead(mob, distance, dt) {
  if (!mob.head) return;                                                  // 머리 관절이 없으면 끝
  const limit = mob.headLimit ?? 0.9;                                     // 머리가 돌 수 있는 최대 각도 (약 50도)
  let targetYaw = 0;                                                      // 머리 좌우 목표 (몸 기준)
  let targetPitch = 0;                                                    // 머리 위아래 목표
  const isFleeing = clock.elapsedTime < mob.fleeUntil;                    // 도망치는 중인지
  if (distance < (mob.type.hostile ? 16 : 6) && !isFleeing) {             // 가까우면 플레이어를 봄 (동물은 아주 가까울 때만)
    const toYaw = Math.atan2(state.position.x - mob.position.x, state.position.z - mob.position.z); // 플레이어 쪽 방향
    targetYaw = Math.max(-limit, Math.min(limit, angleDifference(mob.yaw, toYaw))); // 몸 기준으로 바꾸고 범위 안으로
    const eyeGap = state.position.y + CONFIG.EYE_HEIGHT - (mob.position.y + mob.height * 0.85); // 눈높이 차이
    targetPitch = -Math.max(-0.6, Math.min(0.6, Math.atan2(eyeGap, Math.max(0.5, distance)))); // 위를 보면 고개를 들고 아래면 숙임
  }
  mob.grazeTimer -= dt;                                                   // 풀 뜯기 간격
  if (mob.grazeTimer <= 0) mob.grazeTimer = (mob.grazes || mob.pecks) ? 5 + Math.random() * 8 : 999; // 동물만 가끔
  const isGrazing = (mob.grazes || mob.pecks) && mob.grazeTimer < (mob.pecks ? 0.6 : 2) && mob.walkAmount < 0.2 && !isFleeing; // 서 있을 때만 잠깐
  mob.grazeAmount = smoothTo(mob.grazeAmount, isGrazing ? 1 : 0, 6 * dt);  // 고개를 천천히 숙였다 듦
  if (mob.grazeAmount > 0.01) {                                           // 숙이는 중이면
    targetYaw *= 1 - mob.grazeAmount;                                     // 정면으로 돌리고
    targetPitch = targetPitch * (1 - mob.grazeAmount) + mob.grazeAmount * (0.9 + Math.sin(mob.idleTime * (mob.pecks ? 22 : 9)) * 0.12); // 아래로 숙여 오물오물·콕콕
  }
  mob.headYaw = smoothTo(mob.headYaw, targetYaw, 7 * dt);                  // 머리 좌우를 부드럽게
  mob.headPitch = smoothTo(mob.headPitch, targetPitch, 7 * dt);            // 머리 위아래를 부드럽게
  mob.head.rotation.set(mob.headPitch, mob.headYaw, 0, 'YXZ');            // 머리에 적용 (좌우 먼저, 그다음 위아래)
}

/** 불씨 정령: 고리가 서로 반대로 돌고 머리가 둥실 떠 있다. */
function animateRings(mob, dt) {
  mob.rings.forEach(({ ring, spin }) => { ring.rotation.y += spin * dt * 2.4; }); // 고리
  mob.head.position.y = 1.15 + Math.sin(mob.idleTime * 2.2) * 0.07; // 둥실
}

/** 꼬마 가오리: 두 날개를 같이 젓는다. */
function flapMantaling(mob) {
  mob.arms.forEach((wing, i) => { wing.rotation.z = (i ? 1 : -1) * (Math.sin(mob.idleTime * 9) * 0.45 + 0.1); }); // 양쪽이 같이
  mob.head.position.y = 0.5 + Math.sin(mob.idleTime * 2.6) * 0.06; // 둥실
}

/** 용암 방울: 뛸 때 길어지고 땅에 닿으면 납작해진다. */
function squashBlob(mob, dt) {
  const stretch = mob.isOnGround ? (mob.hopTimer < 0.25 ? 0.72 : 1) : 1 + Math.min(0.25, Math.abs(mob.velocityY) * 0.04); // 세로 길이
  mob.squash = smoothTo(mob.squash ?? 1, stretch, 14 * dt);    // 말랑하게
  mob.body.scale.set(1 / Math.sqrt(mob.squash), mob.squash, 1 / Math.sqrt(mob.squash)); // 부피는 그대로
}

/** 다리를 걸음에 맞춰 흔든다. (거미·네 발·두 발) */
function swingLegs(mob, swing) {
  if (mob.kind === 'spider') {                                            // 거미: 다리가 번갈아 앞뒤로
    mob.legs.forEach((leg, i) => { leg.rotation.y = leg.userData.baseY + (i % 2 ? swing : -swing) * 0.4; }); // 하나씩 돌며
    return;                                                               // 다른 다리 동작은 없음
  }
  if (mob.legs.length === 4) {                                            // 네 발: 대각선끼리 같이
    mob.legs.forEach((leg, i) => { leg.rotation.x = i === 0 || i === 3 ? swing : -swing; }); // 하나씩 돌며
  } else {                                                                // 두 발
    mob.legs[0].rotation.x = swing;                                       // 왼다리
    mob.legs[1].rotation.x = -swing;                                      // 오른다리
  }
}

/** 좀비: 팔을 앞으로 내밀고 흔든다. */
function moveZombieArms(mob, { swing, breathe }) {
  mob.arms[0].rotation.x = -Math.PI / 2.3 + swing * 0.15 + breathe;     // 왼팔을 앞으로 뻗고 흔들림 숨쉬기
  mob.arms[1].rotation.x = -Math.PI / 2.3 - swing * 0.15 - breathe;     // 오른팔도 반대로
  mob.arms[0].rotation.z = Math.sin(mob.idleTime * 1.3) * 0.05;         // 팔이 좌우로도 살짝 흐느적
  mob.arms[1].rotation.z = -Math.sin(mob.idleTime * 1.3 + 1) * 0.05;    // 오른팔은 조금 늦게
}

/** 도깨비: 화나면 방망이를 치켜들고, 금을 받으면 들여다본다. */
function moveGoblinArms(mob, { swing, breathe, dt }) {
  mob.raise = smoothTo(mob.raise ?? 0, mob.isAngry ? 1 : 0, 7 * dt); // 드는 정도
  mob.peek = smoothTo(mob.peek ?? 0, mob.barterTime > 0 ? 1 : 0, 8 * dt); // 들여다보는 정도
  mob.arms[1].rotation.x = swing * 0.7 * (1 - mob.raise) - mob.raise * (1.9 + Math.sin(mob.idleTime * 9) * 0.35); // 방망이 팔
  mob.arms[0].rotation.x = -swing * 0.7 * (1 - mob.peek) - mob.peek * 1.7 + breathe; // 금을 든 팔
}

/** 그림자 방랑자: 화나면 두 팔을 뻗고 머리를 떤다. */
function moveWandererArms(mob, { swing, breathe, dt }) {
  mob.raise = smoothTo(mob.raise ?? 0, mob.isAngry ? 1 : 0, 6 * dt); // 뻗는 정도
  mob.arms[0].rotation.x = -mob.raise * 1.3 - swing * 0.4 + breathe; // 왼팔
  mob.arms[1].rotation.x = -mob.raise * 1.3 + swing * 0.4 - breathe; // 오른팔
  mob.head.position.x = mob.raise * Math.sin(mob.idleTime * 40) * 0.015; // 부들부들
}

/** 해골 궁수: 가까우면 활을 겨눈다. */
function moveSkeletonArms(mob, { swing, breathe, dt, distance }) {
  const aiming = distance < 16 && mob.type.hostile;                     // 가까우면 활을 겨눕니다.
  mob.aimAmount = smoothTo(mob.aimAmount ?? 0, aiming ? 1 : 0, 6 * dt);  // 활을 천천히 들어 올리고 내림
  mob.arms[0].rotation.x = -Math.PI / 2 * mob.aimAmount + (-swing * 0.5 + breathe) * (1 - mob.aimAmount) + mob.headPitch * mob.aimAmount; // 활 든 팔 부드럽게 들고, 머리 각도를 따라 위아래 조준
  mob.arms[1].rotation.x = -Math.PI / 2.2 * mob.aimAmount + (swing * 0.5 - breathe) * (1 - mob.aimAmount) + mob.headPitch * mob.aimAmount; // 시위 당기는 팔 같이
}

/** 주민: 거래할 때 두 손을 모은다. */
function moveVillagerArms(mob, { swing, breathe, dt }) {
  mob.offer = smoothTo(mob.offer ?? 0, isTrading(mob) ? 1 : 0, 6 * dt); // 손을 내민 정도
  mob.arms[0].rotation.x = (-swing * 0.7 + breathe) * (1 - mob.offer) - mob.offer * 1.1; // 왼팔
  mob.arms[1].rotation.x = (swing * 0.7 - breathe) * (1 - mob.offer) - mob.offer * 1.1; // 오른팔
}

/** 닭: 떨어지거나 도망칠 때 날개를 파닥인다. */
function flapChickenWings(mob, { dt }) {
  const flapping = !mob.isOnGround || clock.elapsedTime < mob.fleeUntil; // 공중이거나 도망치는 중인지
  mob.flapAmount = smoothTo(mob.flapAmount ?? 0, flapping ? 1 : 0, 10 * dt); // 날개를 펴는 정도 (부드럽게)
  const flap = (Math.sin(clock.elapsedTime * 30) * 0.6 + 0.6) * mob.flapAmount; // 공중이거나 도망칠 때 날개를 파닥임 펴는 정도를 곱함
  mob.arms[0].rotation.z = flap;                                        // 왼날개
  mob.arms[1].rotation.z = -flap;                                       // 오른날개
}

// 팔을 쓰는 몹마다 알맞은 팔 동작 (몹 종류 → 함수)
const ARM_MOTIONS = {
  zombie: moveZombieArms,       // 앞으로 내밀기
  goblin: moveGoblinArms,       // 방망이·금
  wanderer: moveWandererArms,   // 뻗기
  skeleton: moveSkeletonArms,   // 활 겨누기
  villager: moveVillagerArms,   // 거래
  chicken: flapChickenWings,    // 날개
};

/** 다리·팔을 움직인다. (걸을 때만 흔들림) 걸은 거리만큼 걸음이 진행되고, 세기는 부드럽게 커지고 작아짐 */
export function animateMob(mob, { isMoving, distance, moved }, dt) {
  mob.idleTime += dt;                                                     // 숨 쉬는 동작 시간
  mob.walkAmount = smoothTo(mob.walkAmount, isMoving ? 1 : 0, 8 * dt);     // 걸음 세기 (멈출 때 다리가 툭 서지 않고 천천히 모임)
  mob.walkPhase += moved * (mob.legs.length === 4 ? 5 : 4.2);             // 실제로 걸은 거리만큼 걸음이 진행 (빨리 걸으면 다리도 빨리)
  mob.walkTime += isMoving ? dt : 0;                                      // 걷는 동안만 시간이 흐름
  const swing = Math.sin(mob.walkPhase) * 0.6 * mob.walkAmount;          // 흔드는 각도 걸음 세기를 곱해 부드럽게
  animateHead(mob, distance, dt);                                         // 머리 (플레이어 바라보기·풀 뜯기)
  if (mob.rings) {                                                      // 불씨 정령
    animateRings(mob, dt);                                              // 고리를 돌림
    return;                                                             // 여기서 끝
  }
  if (mob.kind === 'mantaling') {                                       // 꼬마 가오리
    flapMantaling(mob);                                                 // 날개를 퍼덕임
    return;                                                             // 여기서 끝
  }
  if (mob.type.hops) {                                                  // 용암 방울
    squashBlob(mob, dt);                                                // 몸을 늘였다 줄임
    return;                                                             // 여기서 끝
  }
  swingLegs(mob, swing);                                                  // 다리
  const breathe = Math.sin(mob.idleTime * 1.8) * 0.04;                    // 서 있을 때 팔이 살짝 흔들리는 숨쉬기
  ARM_MOTIONS[mob.kind]?.(mob, { swing, breathe, dt, distance });         // 팔을 쓰는 종류면 팔 동작
}
