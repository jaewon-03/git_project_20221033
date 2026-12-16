/**
 * spawners.js  새 파일
 * 역할: 지하 유적 가운데의 소환석: 가까이 가면 몬스터가 계속 나온다. 횃불을 켜거나 소환석을 부수면 멈춘다.
 * 사용처: main.js가 매 프레임 updateSpawners(dt)를 부른다.
 */
import { CONFIG } from './config.js';                              // 설정값
import { state } from './state.js';                                // 게임 상태
import { getRules } from './difficulty.js'; // 난이도 배율
import { BLOCK_ID, isSolid } from './blocks.js';                   // 블록
import { getBlock } from './world.js';                             // 블록 읽기
import { getDungeonsNear } from './structures.js';                 // 유적 자리
import { getLightLevels } from './lighting.js';                    // 밝기
import { mobs } from './mobs.js'; // 몬스터·동물(mobs.js)에서 가져옵니다.
import { spawnMob } from './mob-spawning.js'; // 몹 만들기·없애기(mob-spawning.js)에서 가져옵니다.
import { spawnColorParticles } from './particles.js';              // 불꽃
import { completeGoal } from './journal.js';                       // 모험 일지
import { playEffect } from './audio.js'; // 소리(audio.js)에서 가져옵니다.

let timer = 2;                                                     // 다음에 나올 때까지

/** 소환석 둘레에 몬스터 하나를 세운다. */
function summonNear(room) {
  for (let tries = 0; tries < CONFIG.SPAWNER_TRIES; tries++) {                        // 여러 번
    const x = room.x + Math.floor(Math.random() * 7) - 3;          // 방 안 아무 곳
    const z = room.z + Math.floor(Math.random() * 7) - 3;          // 앞뒤 자리
    if ((x === room.x && z === room.z) || isSolid(getBlock(x, room.y + 1, z)) || isSolid(getBlock(x, room.y + 2, z))) continue; // 막힘
    if ((getLightLevels(x, room.y + 1, z) & 15) > CONFIG.SPAWN_MAX_LIGHT) continue; // 횃불로 밝은 곳
    const mob = spawnMob(room.kind, x + 0.5, room.y + 1, z + 0.5); // 나타남
    mob.isSpawned = true;                                          // 소환석에서 나온 것
    mob.spawnerKey = room.key;                                     // 어느 유적인지
    spawnColorParticles(x, room.y + 1.4, z, 0xff8a2a, 8);          // 불꽃
    playEffect('ballShoot', 0.4);                                  // 화르륵
    return;                                                        // 하나만
  }
}

/** 가까운 유적을 살핀다. (게임 루프에서 부름) */
export function updateSpawners(dt) {
  if (!state.isPlaying || state.dimension !== 'over') return;      // 지상에서만
  const rooms = getDungeonsNear(state.position.x, state.position.z, CONFIG.SPAWNER_DISTANCE) // 가까운 유적
    .filter((room) => Math.abs(room.y + 1 - state.position.y) < CONFIG.SPAWNER_HEIGHT_DISTANCE); // 높이도 가까운 것
  if (rooms.length === 0) return;                                  // 없음
  rooms.forEach((room) => {                                        // 유적마다
    const isInside = Math.abs(state.position.x - room.x - 0.5) < 4 && Math.abs(state.position.z - room.z - 0.5) < 4 && state.position.y >= room.y && state.position.y < room.y + 5; // 방 안인가
    if (isInside) completeGoal('dungeon');                         // 찾음
    if (getBlock(room.x, room.y + 1, room.z) === BLOCK_ID.spawner && Math.random() < dt * 6) spawnColorParticles(room.x, room.y + 1.3, room.z, Math.random() < 0.5 ? 0xff8a2a : 0x7a3cff, 1); // 일렁이는 불티
  });
  timer -= dt;                                                     // 시간이 감
  if (timer > 0 || state.isCreative || state.isGameOver) return;   // 아직이거나 크리에이티브
  timer = CONFIG.SPAWNER_SECONDS;                                  // 다시 기다림
  rooms.forEach((room) => {                                        // 유적마다
    if (getBlock(room.x, room.y + 1, room.z) !== BLOCK_ID.spawner) return; // 부서짐
    if (mobs.filter((mob) => mob.spawnerKey === room.key).length < CONFIG.SPAWNER_CAP * getRules().mobs) summonNear(room); // 너무 많지 않게
  });
}
