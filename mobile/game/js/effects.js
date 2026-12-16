/**
 * effects.js  새 파일
 * 역할: 물약 효과: 마시면 생기는 효과와 남은 시간, 화면 왼쪽 위 표시를 맡는다.
 * 사용처: interaction.js가 마실 때 drinkPotion(), main.js가 매 프레임 updateEffects(dt)를 부르고, player.js·sky.js·survival.js가 hasEffect()로 확인한다.
 */
import { CONFIG } from './config.js';                              // 설정값
import { state } from './state.js';                                // 게임 상태
import { healPlayer } from './health.js';                          // 체력 채우기
import { spawnColorParticles } from './particles.js';              // 반짝이
import { completeGoal } from './journal.js';                       // 모험 일지
import { playEffect } from './audio.js'; // 소리(audio.js)에서 가져옵니다.
import { effectChip, showMessage } from './ui.js';                 // 화면 표시

// 효과마다 그림 글자·이름·반짝이 색
const EFFECTS = { // 물약 효과 종류
  speed: { icon: '⚡', name: '빠름', color: 0x58c8f0 },             // 빨리 달림
  strength: { icon: '💪', name: '힘', color: 0xd8483a },            // 세게 때림
  heal: { icon: '❤️', name: '회복', color: 0xff6a9a },              // 바로 체력이 참
  night: { icon: '👁️', name: '밤눈', color: 0x4a62e0 },            // 어두운 곳이 환하게
  fire: { icon: '🔥', name: '불막이', color: 0xff9a2a },            // 불에 안 다침
  breath: { icon: '🫧', name: '물숨', color: 0x3ad0b8 },            // 물속에서 숨이 안 줄음
};
let shownText = '';                                                // 지금 화면에 적힌 글자

/** 효과가 남아 있는지 */
export function hasEffect(key) {
  return (state.effects[key] ?? 0) > 0;                            // 남은 시간이 있나
}

/** 물약을 마신 효과를 준다. */
export function drinkPotion(type) {
  const info = EFFECTS[type.effect];                               // 효과 정보
  if (type.effect === 'heal') healPlayer(CONFIG.HEAL_POTION);      // 바로 낫는 것
  else state.effects[type.effect] = Math.max(state.effects[type.effect] ?? 0, type.seconds); // 시간이 있는 것 (더 긴 쪽으로)
  if (type.effect === 'fire') state.burnTime = 0;                  // 붙은 불도 꺼짐
  spawnColorParticles(state.position.x - 0.5, state.position.y + 0.8, state.position.z - 0.5, info.color, 16); // 반짝임
  playEffect('potion');                                            // 보글
  completeGoal('potion');                                          // 첫 물약
  showMessage(type.effect === 'heal' ? `체력이 ${CONFIG.HEAL_POTION} 찼어요` : `${info.icon} ${info.name} 효과가 ${type.seconds}초 동안 이어져요`); // 안내
}

/** 모든 효과를 지운다. (쓰러졌을 때) */
export function clearEffects() {
  state.effects = {};                                              // 비움
}

/** 남은 시간을 줄이고 화면에 적는다. (게임 루프에서 부름) */
export function updateEffects(dt) {
  if (state.isPlaying) {                                           // 하고 있을 때만
    Object.keys(state.effects).forEach((key) => {                  // 효과마다
      state.effects[key] -= dt;                                    // 시간이 감
      if (state.effects[key] <= 0) {                               // 끝
        delete state.effects[key];                                 // 효과를 지움
        showMessage(`${EFFECTS[key].icon} ${EFFECTS[key].name} 효과가 끝났어요`); // 끝났다고 알림
      }
    });
  }
  const text = Object.entries(state.effects).map(([key, left]) => `${EFFECTS[key].icon} ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`).join('  '); // 그림과 남은 시간
  if (text === shownText) return;                                  // 그대로면 끝
  shownText = text;                                                // 기억
  effectChip.textContent = text;                                   // 적기
  effectChip.classList.toggle('is-hidden', text === '');           // 없으면 숨김
}

/** 저장된 효과를 되살린다. 모르는 이름이나 이상한 값은 버린다. */
export function readEffects(saved) {
  state.effects = {};                                              // 비우고
  if (!saved || typeof saved !== 'object') return;                 // 없으면 끝
  Object.keys(EFFECTS).forEach((key) => {                          // 맞는 것만
    const left = saved[key];                                       // 저장된 남은 시간
    if (Number.isFinite(left) && left > 0 && left <= 600) state.effects[key] = left; // 이상한 값은 빼고 되살림
  });
}
