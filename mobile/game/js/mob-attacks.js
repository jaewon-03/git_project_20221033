/**
 * mob-attacks.js
 * 역할: 몬스터가 플레이어를 알아보고 공격하는 일(활쏘기·폭발·노려봄)을 맡는다.
 * 사용처: mobs.js가 매 프레임 부르고, mob-moves.js가 isMobAggressive()로 쫓을지 정한다.
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { angerGroup, soundVolumeFor } from './mob-damage.js'; // 몹이 맞는 일(mob-damage.js)에서 가져옵니다.
import { explode } from './explosions.js'; // 폭발(explosions.js)에서 가져옵니다.
import { getBlock } from './world.js'; // 세계 데이터(world.js)에서 가져옵니다.
import { isDarkCave, removeMob } from './mob-spawning.js'; // 몹 만들기·없애기(mob-spawning.js)에서 가져옵니다.
import { isNight } from './sky.js'; // 낮과 밤(sky.js)에서 가져옵니다.
import { isOpaque } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다.
import { playEffect } from './audio.js'; // 소리(audio.js)에서 가져옵니다.
import { shootArrow } from './arrows.js'; // 화살(arrows.js)에서 가져옵니다.

const tempVector = new THREE.Vector3();     // 계산용 (계속 다시 씀)

/** 플레이어가 그림자 방랑자의 얼굴을 똑바로 보고 있으면 화를 낸다 */
export function checkStare(mob, distance) {
  if (mob.isAngry || state.isCreative || distance > CONFIG.WANDERER_LOOK_DISTANCE) return; // 이미 화났거나 멀면 끝
  const toHead = tempVector.set(mob.position.x - state.position.x, mob.position.y + 2.35 - state.position.y - CONFIG.EYE_HEIGHT, mob.position.z - state.position.z).normalize(); // 얼굴 방향
  const lookX = -Math.sin(state.yaw) * Math.cos(state.pitch);           // 보는 방향
  const lookZ = -Math.cos(state.yaw) * Math.cos(state.pitch);           // 앞뒤 방향
  if (toHead.x * lookX + toHead.y * Math.sin(state.pitch) + toHead.z * lookZ < CONFIG.WANDERER_LOOK_ANGLE) return; // 안 보고 있음
  if (!canSeePlayer(mob)) return;                               // 벽에 가림
  angerGroup(mob);                                              // 화냄
  playEffect('wandererAngry', 1);                               // 비명
}

// ----- 행동 -----

/** 몹 눈높이에서 플레이어 눈까지 블록에 막히지 않았는지 (해골이 쏠 수 있는지) */
export function canSeePlayer(mob) {
  const from = tempVector.set(mob.position.x, mob.position.y + mob.height * 0.85, mob.position.z); // 몹 눈
  const toX = state.position.x;                                         // 플레이어 눈
  const toY = state.position.y + CONFIG.EYE_HEIGHT;                     // 눈높이
  const toZ = state.position.z;                                         // 앞뒤 자리
  const distance = Math.hypot(toX - from.x, toY - from.y, toZ - from.z);  // 거리
  const steps = Math.ceil(distance / 0.4);                                // 0.4칸씩 확인
  for (let i = 1; i < steps; i++) {                                       // 하나씩 돌며
    const progress = i / steps;                                                  // 진행 비율
    const blockId = getBlock(Math.floor(from.x + (toX - from.x) * progress), Math.floor(from.y + (toY - from.y) * progress), Math.floor(from.z + (toZ - from.z) * progress)); // 그 점의 블록
    if (isOpaque(blockId)) return false;                                  // 막혔으면 못 봄
  }
  return true;                                                            // 보임
}

/** 해골 궁수가 플레이어에게 화살을 쏜다. (멀수록 위로 조준해 포물선 보정) */
export function shootAtPlayer(mob) {
  const from = new THREE.Vector3(mob.position.x, mob.position.y + 1.45, mob.position.z); // 어깨 높이
  const target = new THREE.Vector3(state.position.x, state.position.y + 1.1, state.position.z); // 플레이어 가슴
  const distance = from.distanceTo(target);                               // 거리
  const speed = CONFIG.ARROW_MIN_SPEED + (CONFIG.ARROW_MAX_SPEED - CONFIG.ARROW_MIN_SPEED) * 0.5; // 반쯤 당긴 속도
  const flightTime = distance / speed;                                    // 날아가는 시간
  target.y += 0.5 * CONFIG.ARROW_GRAVITY * flightTime * flightTime;       // 떨어지는 만큼 위로 조준
  const direction = target.sub(from).normalize();                         // 쏠 방향
  direction.x += (Math.random() - 0.5) * 0.06;                            // 살짝 빗나가게
  direction.y += (Math.random() - 0.5) * 0.04;                            // 무작위로 정합니다.
  shootArrow(from, direction.normalize(), { charge: 0.5, owner: mob, damage: mob.type.damage }); // 쏩니다.
}

/** 지금 플레이어를 공격하는 몹인지. 거미는 밤이거나, 맞았거나, 어두운 동굴에 있을 때만 */
export function isMobAggressive(mob) {
  if (!mob.type.hostile) return false;                          // 동물은 아님
  if (state.isCreative) return false;                           // 크리에이티브에서는 아무도 덤비지 않음
  if (mob.type.neutral) return mob.isAngry;                     // 얌전한 종류는 화났을 때만
  return !mob.type.neutralByDay || isNight() || mob.isAngry || isDarkCave(mob.position.x, mob.position.y + 0.3, mob.position.z); // 낮에 순한 종류는 밤·화났을 때·동굴에서만 덤빔
}

/**
 * 폭탄 버섯: 가까이 오면 멈춰서 부풀고, 다 부풀면 터진다. 멀어지면 다시 쪼그라든다.
 * @returns {boolean} 터졌으면 true (이 몹은 이미 없어짐)
 */
export function updateFuse(mob, distance, dt) {
  const gap = Math.hypot(distance, state.position.y - mob.position.y); // 위아래까지 본 거리
  const limit = mob.fuse > 0 ? CONFIG.BOOMCAP_CANCEL_DISTANCE : CONFIG.BOOMCAP_TRIGGER_DISTANCE; // 한번 시작하면 조금 멀어져도 계속
  const isFusing = !state.isGameOver && gap < limit && canSeePlayer(mob); // 보이고 가까우면
  if (isFusing && mob.fuse === 0) playEffect('fuse', soundVolumeFor(mob)); // 시작할 때 치이익 (도망칠 신호)
  mob.fuse = Math.max(0, mob.fuse + (isFusing ? dt : -dt));     // 부풀거나 쪼그라듦
  const ratio = Math.min(1, mob.fuse / CONFIG.BOOMCAP_FUSE_SECONDS); // 0→1
  mob.group.scale.setScalar(1 + ratio * 0.35);                  // 부푼 크기
  if (ratio < 1) return false;                                  // 아직
  const center = mob.position.clone().setY(mob.position.y + 0.6); // 몸 가운데
  removeMob(mob);                                               // 몸은 사라지고
  explode(center, CONFIG.BOOMCAP_POWER, { reason: '폭탄 버섯이 터졌어요', source: mob }); // 쾅
  return true;                                                  // 터졌다고 알려 줌
}
