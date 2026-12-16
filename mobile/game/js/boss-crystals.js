/**
 * boss-crystals.js
 * 역할: 기둥 위 회복 수정을 깨뜨리고 되살린다. 남은 수정은 용을 치료한다.
 * 사용처: breaking.js·arrows.js·explosions.js가 shatterCrystal(), boss.js가 updateHealing()을 부른다.
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { scene } from './scene.js'; // 3D 무대(scene.js)에서 가져옵니다.
import { BLOCK_ID, BLOCK_TYPES } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다.
import { BOSS_INFO } from './boss-info.js'; // 보스 정보(boss-info.js)에서 가져옵니다.
import { VOID_PILLARS } from './dimensions.js'; // 기둥 자리(dimensions.js)에서 가져옵니다.
import { explode } from './explosions.js'; // 폭발(explosions.js)에서 가져옵니다.
import { getBlock, setBlock, setBlocks } from './world.js'; // 세계 데이터(world.js)에서 가져옵니다.
import { hitMob } from './mob-damage.js'; // 몹이 맞는 일(mob-damage.js)에서 가져옵니다.
import { mobs } from './mobs.js'; // 몬스터·동물(mobs.js)에서 가져옵니다.
import { showMessage } from './ui.js'; // 화면 요소(ui.js)에서 가져옵니다.
import { spawnColorParticles } from './particles.js'; // 파편(particles.js)에서 가져옵니다.

export const healBeams = new Map();                // 보스 → 회복 수정에서 이어지는 빛줄기

/** 깨진 회복 수정을 모두 되살린다 (보스전을 처음부터 다시 할 때) */
export function restoreCrystals() {
  setBlocks(VOID_PILLARS.flatMap(({ x, z, top }) => [[x, top, z, BLOCK_ID.obsidian], [x, top + 1, z, BLOCK_ID.healCrystal]])); // 기둥 꼭대기와 수정
}

/** 남아 있는 회복 수정의 자리 목록 */
export function getCrystals() {
  return VOID_PILLARS.map(({ x, z, top }) => ({ x, y: top + 1, z })).filter(({ x, y, z }) => getBlock(x, y, z) === BLOCK_ID.healCrystal); // 아직 안 깨진 것
}

/** 이 칸이 회복 수정이면 깨뜨려 폭발시킨다. 깼으면 true. alreadyRemoved는 폭발로 이미 블록이 사라진 때 */
export function shatterCrystal(x, y, z, alreadyRemoved = false) {
  if (!alreadyRemoved && !BLOCK_TYPES[getBlock(x, y, z)].crystal) return false; // 수정이 아님
  if (!alreadyRemoved) setBlock(x, y, z, BLOCK_ID.air);         // 없애고
  spawnColorParticles(x, y, z, 0xff8ad0, 24);                   // 분홍 조각
  setTimeout(() => {                                            // 부서진 바로 뒤에 (이어지는 폭발이 겹치지 않게)
    if (state.dimension !== 'void') return;                     // 그새 떠났으면 끝
    explode(new THREE.Vector3(x + 0.5, y + 0.5, z + 0.5), 3, { reason: '회복 수정이 터졌어요' }); // 폭발
    const guardians = mobs.filter((mob) => mob.kind === 'dragon' && mob.isGuardian && mob.dyingTime < 0); // 수정이 지키던 용
    if (guardians.length === 0) return;                         // 없으면 끝
    guardians.forEach((boss) => hitMob(boss, CONFIG.CRYSTAL_BREAK_DAMAGE, { from: null }));  // 이어져 있던 보스도 다침
    const left = getCrystals().length;                          // 남은 수정
    showMessage(left > 0 ? `회복 수정 ${left}개 남음` : '회복 수정을 모두 깼어요! 용이 땅에 앉으면 옆에서 공격해요'); // 안내
  }, 60);                                                       // 0.06초 뒤
  return true;                                                  // 깸
}

/** 가장 가까운 수정이 보스를 치료한다 (빛줄기로 이어짐) */
export function updateHealing(boss, dt) {
  const nearest = (boss.isGuardian && boss.kind === 'dragon' ? getCrystals() : []).map((crystal) => ({ crystal, gap: Math.hypot(crystal.x - boss.position.x, crystal.y - boss.position.y, crystal.z - boss.position.z) })).sort((first, second) => first.gap - second.gap)[0]; // 가장 가까운 수정
  const isHealing = nearest && nearest.gap < CONFIG.CRYSTAL_HEAL_DISTANCE && boss.health < boss.type.health; // 치료 중인지
  let healBeam = healBeams.get(boss);                           // 이 보스의 빛줄기
  if (!healBeam) {                                              // 빛줄기를 처음 만들 때
    healBeam = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 1), new THREE.MeshBasicMaterial({ color: 0xff8ad0, transparent: true, opacity: 0.7 })); // 가는 막대
    scene.add(healBeam);                                        // 무대에 올림
    healBeams.set(boss, healBeam);                              // 기억
  }
  healBeam.visible = Boolean(isHealing);                        // 치료 중일 때만 보임
  if (!isHealing) return;                                       // 끝
  boss.health = Math.min(boss.type.health, boss.health + CONFIG.BOSS_HEAL * dt); // 체력이 참
  const from = new THREE.Vector3(nearest.crystal.x + 0.5, nearest.crystal.y + 0.5, nearest.crystal.z + 0.5); // 수정 자리
  const to = boss.position.clone().setY(boss.position.y + BOSS_INFO[boss.kind].center); // 보스 자리 (몸 가운데)
  healBeam.position.copy(from).lerp(to, 0.5);                   // 가운데에 놓고
  healBeam.lookAt(to);                                          // 보스를 향하게
  healBeam.scale.z = from.distanceTo(to);                       // 길이를 맞춤
}
