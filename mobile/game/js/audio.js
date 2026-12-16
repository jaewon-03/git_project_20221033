/**
 * audio.js
 * 역할: 블록 소리(발소리·캐기·부수기·놓기)와 효과음을 이름으로 골라 낸다.
 * 사용처: 다른 js 파일이 playBlockSound()와 playEffect()를 부른다. 소리를 만드는 도구는 synth.js, 효과음 표는 effect-sounds.js에 있다.
 */

import { EFFECT_SOUNDS } from './effect-sounds.js'; // 효과음 표(effect-sounds.js)에서 가져옵니다.
import { canPlay, playNoise, playTone } from './synth.js'; // 소리 만들기(synth.js)에서 가져옵니다.

// 블록 재질별 소리 재료: 잡음 거르개 높이·날카로움, 덧붙이는 '퉁' 소리
const MATERIAL_SOUNDS = {
  grass: { type: 'bandpass', frequency: 2600, q: 0.7 },                                             // 풀: 사각사각 (높은 잡음)
  soft: { type: 'lowpass', frequency: 900, q: 0.8 },                                                // 흙·모래·눈: 푹푹 (낮은 잡음)
  stone: { type: 'bandpass', frequency: 1500, q: 1.6, tone: { wave: 'square', from: 210, to: 110 } }, // 돌: 딱딱 (가운데 잡음 + 짧은 딸깍)
  wood: { type: 'bandpass', frequency: 650, q: 2.2, tone: { wave: 'triangle', from: 260, to: 150 } }, // 나무: 통통
  glass: { type: 'highpass', frequency: 3800, q: 0.8, tone: { wave: 'sine', from: 2100, to: 1500 } }, // 유리: 쨍
};

// 동작별 길이·크기
const ACTION_SOUNDS = {
  step: { duration: 0.09, volume: 0.16 },   // 발소리
  dig: { duration: 0.08, volume: 0.22 },    // 캐는 중 톡톡
  break: { duration: 0.22, volume: 0.5 },   // 다 부숨
  place: { duration: 0.14, volume: 0.38 },  // 놓기
};

/**
 * 블록 재질과 동작에 맞는 소리를 낸다.
 * @param {string} material - 'grass' | 'soft' | 'stone' | 'wood' | 'glass'
 * @param {string} action - 'step' | 'dig' | 'break' | 'place'
 * @param {number} [volumeScale=1] - 크기 배수 (멀리 있는 소리는 작게)
 */
export function playBlockSound(material, action, volumeScale = 1) {
  if (!canPlay() || !MATERIAL_SOUNDS[material] || volumeScale < 0.01) return;           // 소리를 못 내거나 모르는 재질이면 넘어갑니다.
  const sound = MATERIAL_SOUNDS[material];                        // 재질 재료
  const timing = ACTION_SOUNDS[action];                           // 동작 길이·크기
  const isGlassBreak = material === 'glass' && action === 'break'; // 유리 깨짐은 길고 날카롭게
  playNoise({ ...sound, duration: isGlassBreak ? 0.4 : timing.duration, volume: timing.volume * volumeScale }); // 잡음 부분
  if (sound.tone && action !== 'step') playTone({ ...sound.tone, duration: timing.duration * 0.8, volume: timing.volume * 0.35 * volumeScale }); // '퉁' 부분 (발소리는 빼고)
}

/**
 * 이름으로 효과음을 낸다. 소리 이름은 effect-sounds.js 표에 있다.
 * @param {string} name - 소리 이름 (예: 'hurt', 'pickup', 'explosion')
 * @param {number} [volumeScale=1] - 크기 배수
 */
export function playEffect(name, volumeScale = 1) {
  if (!canPlay() || volumeScale < 0.01) return;                   // 소리를 낼 수 없거나 너무 멀어 안 들리면 끝
  EFFECT_SOUNDS[name]?.(volumeScale);                             // 표에 있는 소리면 냅니다.
}
