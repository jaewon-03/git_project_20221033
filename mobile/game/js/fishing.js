/**
 * fishing.js  새 파일
 * 역할: 낚시: 물을 보고 낚싯대를 우클릭하면 찌를 던지고, 찌가 쑥 들어갈 때 다시 우클릭하면 잡는다.
 * 사용처: item-use.js가 낚싯대를 쓸 때 useFishingRod(), main.js가 매 프레임 updateFishing(dt)를 부른다.
 */
import * as THREE from 'three';                                    // 3D 라이브러리
import { CONFIG } from './config.js';                              // 설정값
import { state } from './state.js';                                // 게임 상태
import { scene, camera } from './scene.js';                        // 장면과 카메라
import { isSolid, isLiquid, isLava } from './blocks.js';           // 블록 성질
import { getBlock } from './world.js';                             // 블록 읽기
import { getIdByKey, getItemName, ITEM_ID } from './items.js'; // 물건(items.js)에서 가져옵니다.
import { getSelectedItemId, wearSelectedTool } from './inventory.js'; // 든 물건
import { spawnDrop } from './drops.js';                            // 떨어진 물건
import { spawnXpOrbs } from './survival.js';                       // 경험치
import { spawnColorParticles } from './particles.js';              // 물방울
import { getEyePosition, getLookDirection } from './view.js';      // 눈과 방향
import { swingHand } from './hand.js';                             // 팔 휘두르기
import { completeGoal } from './journal.js';                       // 모험 일지
import { playEffect } from './audio.js'; // 소리(audio.js)에서 가져옵니다.
import { showMessage } from './ui.js';                             // 안내 글

// 낚이는 것: [이름, 나올 확률]
const CATCHES = [['rawFish', 0.74], ['string', 0.05], ['leather', 0.05], ['bottle', 0.04], ['lapis', 0.04], ['emerald', 0.03], ['treasureMap', 0.03], ['starShard', 0.02]]; // 대부분 생선, 가끔 보물
const bobber = new THREE.Group();                                  // 찌
const redPart = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.16), new THREE.MeshBasicMaterial({ color: 0xe0483a })); // 빨간 윗부분
const whitePart = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.16), new THREE.MeshBasicMaterial({ color: 0xf4f4f0 })); // 흰 아랫부분
redPart.position.y = 0.1;                                          // 위에 붙임
bobber.add(redPart, whitePart);                                    // 한 덩어리로
const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 9 }, () => new THREE.Vector3())), new THREE.LineBasicMaterial({ color: 0xe8e4d8 })); // 낚싯줄 (가운데가 처짐)
line.frustumCulled = false;                                        // 끝점이 계속 바뀌므로 늘 그림
let cast = null;                                                   // 던진 상태 (없으면 null)

/** 찌를 거둔다. */
export function stopFishing() {
  if (!cast) return;                                               // 안 던졌으면 끝
  scene.remove(bobber, line);                                      // 장면에서 뺌
  cast = null;                                                     // 상태 지움
}

/** 낚싯대를 우클릭했을 때: 던지거나, 당긴다. */
export function useFishingRod() {
  swingHand();                                                     // 휘두르기
  if (cast) {                                                      // 이미 던졌으면 당김
    pullLine();                                                    // 낚싯줄을 당김
    return;                                                        // 여기서 끝
  }
  const look = getLookDirection();                                 // 보는 쪽
  bobber.position.copy(getEyePosition()).addScaledVector(look, 0.8); // 눈앞에서
  cast = { velocity: look.multiplyScalar(CONFIG.FISH_CAST_SPEED).add(new THREE.Vector3(0, 2.5, 0)), isFloating: false, waterY: 0, wait: 0, bite: 0, time: 0 }; // 포물선으로 던짐
  scene.add(bobber, line);                                         // 보이게
  playEffect('swing');                                             // 휙
}

/** 줄을 당긴다. 물었을 때면 낚는다. */
function pullLine() {
  const { x, y, z } = bobber.position;                             // 찌 자리
  if (cast.bite > 0) {                                             // 지금 물었음
    let roll = Math.random();                                      // 무엇이 나올지
    const [key] = CATCHES.find(([, chance]) => (roll -= chance) < 0) || CATCHES[0]; // 확률대로
    const id = getIdByKey(key);                                    // 번호
    const pull = new THREE.Vector3(state.position.x - x, 0, state.position.z - z); // 내 쪽으로
    spawnDrop({ id, count: 1 }, x, y + 0.6, z, { velocity: pull.multiplyScalar(1.15).setY(5.5 + pull.length() * 0.12), pickupDelay: 0.2 }); // 물건이 날아옴
    spawnXpOrbs(2 + Math.floor(Math.random() * 4), state.position.x, state.position.y + 1, state.position.z); // 경험치
    completeGoal('fish');                                          // 첫 낚시
    showMessage(`🎣 ${getItemName(id)}을(를) 낚았어요!`);          // 안내
    playEffect('splash', 0.8);                                     // 첨벙
    wearSelectedTool(1);                                           // 닳음
  } else if (cast.isFloating) showMessage('아직 안 물었어요. 찌가 쑥 들어갈 때 당겨요'); // 너무 빠름
  stopFishing();                                                   // 거두기
}

/** 날아가는 찌를 움직인다. */
function flyBobber(dt) {
  cast.velocity.y -= CONFIG.GRAVITY * 0.6 * dt;                    // 떨어짐
  const steps = Math.max(1, Math.ceil(cast.velocity.length() * dt / 0.2)); // 나눠서
  for (let i = 0; i < steps; i++) {                                // 한 걸음씩
    const next = bobber.position.clone().addScaledVector(cast.velocity, dt / steps); // 다음 자리
    const blockId = getBlock(Math.floor(next.x), Math.floor(next.y), Math.floor(next.z)); // 그 자리 블록
    if (isLava(blockId)) {                                         // 용암
      playEffect('fizz');                                          // 치익 타는 소리
      stopFishing();                                               // 낚시를 멈춤
      showMessage('찌가 용암에 타 버렸어요');                                // 찌가 탔다고 알림
      return;                                                      // 여기서 끝
    }
    if (isLiquid(blockId)) {                                       // 물에 닿음
      cast.isFloating = true;                                      // 떠 있음
      cast.waterY = Math.floor(next.y) + 0.86;                     // 물 높이
      cast.wait = CONFIG.FISH_WAIT_MIN + Math.random() * (CONFIG.FISH_WAIT_MAX - CONFIG.FISH_WAIT_MIN); // 물 때까지
      bobber.position.set(next.x, cast.waterY, next.z);            // 물 위에
      playEffect('splash', 0.5);                                   // 퐁당
      return;                                                      // 끝
    }
    if (isSolid(blockId)) {                                        // 땅
      stopFishing();                                               // 낚시를 멈춤
      showMessage('물에 던져야 낚을 수 있어요');                              // 물에 던지라고 알림
      return;                                                      // 여기서 끝
    }
    bobber.position.copy(next);                                    // 앞으로
  }
}

/** 떠 있는 찌: 기다리다가 물면 쑥 들어간다. */
function floatBobber(dt) {
  const { x, z } = bobber.position;                                // 찌 자리
  if (cast.bite > 0) {                                             // 물고 있는 동안
    cast.bite -= dt;                                               // 시간이 감
    if (cast.bite <= 0) {                                          // 놓침
      cast.wait = CONFIG.FISH_WAIT_MIN + Math.random() * CONFIG.FISH_WAIT_EXTRA;        // 다음 입질까지 시간
      showMessage('놓쳤어요. 다시 기다려요');                                // 다시 기다리라고 알림
    }
  } else {                                                         // 기다리는 동안
    cast.wait -= dt * (state.rainLevel > CONFIG.RAIN_VISIBLE_LEVEL ? CONFIG.FISH_RAIN_SPEED : 1);           // 비가 오면 더 잘 물음
    if (cast.wait < 1.4 && Math.random() < dt * 9) spawnColorParticles(x - 0.5 + (Math.random() - 0.5), cast.waterY - 0.4, z - 0.5 + (Math.random() - 0.5), 0xbfe0f5, 1); // 물결이 다가옴
    if (cast.wait <= 0) {                                          // 물었다
      cast.bite = CONFIG.FISH_BITE_SECONDS;                        // 당길 수 있는 시간
      spawnColorParticles(x - 0.5, cast.waterY - 0.3, z - 0.5, 0xdff2ff, 12); // 물방울
      playEffect('fishBite');                                      // 퐁
      showMessage('❗ 물었어요! 지금 우클릭', CONFIG.FISH_BITE_SECONDS); // 안내
    }
  }
  const dip = cast.bite > 0 ? -0.28 + Math.sin(cast.time * 22) * 0.05 : Math.sin(cast.time * 2.2) * 0.03; // 물었으면 쑥, 아니면 둥실
  bobber.position.y += (cast.waterY + dip - bobber.position.y) * Math.min(1, dt * 14); // 부드럽게
}

/** 낚싯줄을 손에서 찌까지 잇는다. */
function drawLine() {
  const way = new THREE.Vector3(0.75, -0.13, 0.5).unproject(camera).sub(camera.position).normalize(); // 화면에서 낚싯대 끝이 보이는 쪽
  const tip = getEyePosition().addScaledVector(way, 1.1);          // 낚싯대 끝쯤
  const end = bobber.position;                                     // 찌
  const sag = Math.min(0.8, tip.distanceTo(end) * 0.06);           // 처지는 정도
  const points = line.geometry.attributes.position;                // 점 아홉 개
  for (let i = 0; i < 9; i++) {                                    // 점마다
    const part = i / 8;                                            // 낚싯대(0) → 찌(1)
    points.setXYZ(i, tip.x + (end.x - tip.x) * part, tip.y + (end.y + 0.12 - tip.y) * part - Math.sin(part * Math.PI) * sag, tip.z + (end.z - tip.z) * part); // 둥글게 처진 줄
  }
  points.needsUpdate = true;                                       // 바뀜
}

/** 낚시를 움직인다. (게임 루프에서 부름) */
export function updateFishing(dt) {
  if (!cast || !state.isPlaying) return;                           // 던졌을 때만
  cast.time += dt;                                                 // 시간
  const isFar = bobber.position.distanceTo(state.position) > CONFIG.FISH_LINE_LENGTH; // 줄보다 멂
  if (isFar || getSelectedItemId() !== ITEM_ID.fishingRod || state.isGameOver || cast.time > CONFIG.FISH_LIMIT_SECONDS) { // 멀거나 다른 걸 들면 거둠
    stopFishing();                                                 // 낚시를 멈춤
    return;                                                        // 여기서 끝
  }
  if (cast.isFloating) floatBobber(dt);                            // 떠 있음
  else flyBobber(dt);                                              // 날아가는 중
  if (cast) drawLine();                                            // 줄
}
