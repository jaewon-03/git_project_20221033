/**
 * audio.js
 * 역할: 효과음을 만든다. 소리 파일 없이 Web Audio로 직접 합성한다. (발소리·캐기·부수기·놓기·맞기·좀비 소리 등)
 * 사용처: 다른 js 파일이 import 해서 쓴다. 브라우저 규칙상 화면을 한 번 클릭한 뒤부터 소리가 난다. (unlockAudio)
 */

import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.

let audioContext = null; // 소리를 만드는 도구 (처음 클릭할 때 만든다)
let masterGain = null;   // 전체 소리 크기 조절기
let noiseBuffer = null;  // '쉬익' 하는 잡음 재료 (발소리·부수는 소리에 씀)

/**
 * 소리 도구를 준비한다. 브라우저는 사람이 클릭한 뒤에만 소리를 허락하므로 시작 클릭 때 부른다.
 */
export function unlockAudio() {
  if (!audioContext) {                                            // 처음이면 만듭니다.
    const AudioContextClass = window.AudioContext || window.webkitAudioContext; // 옛 사파리 이름도 확인
    if (!AudioContextClass) return;                               // 소리를 못 쓰는 브라우저면 조용히 넘어갑니다.
    audioContext = new AudioContextClass();                       // 소리 도구
    masterGain = audioContext.createGain();                       // 전체 크기 조절기
    masterGain.gain.value = CONFIG.SOUND_VOLUME;                  // 설정한 크기
    masterGain.connect(audioContext.destination);                 // 스피커로 연결
    noiseBuffer = audioContext.createBuffer(1, audioContext.sampleRate, audioContext.sampleRate); // 1초짜리 소리 그릇
    const samples = noiseBuffer.getChannelData(0);                // 그릇 안 숫자들
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1; // 무작위 값 = 잡음
  }
  if (audioContext.state === 'suspended') audioContext.resume();  // 멈춰 있으면 다시 켭니다.
}

/**
 * 소리를 켜고 끈다. (M 키)
 * @returns {boolean} 지금 꺼져 있으면 true
 */
export function toggleMute() {
  state.isMuted = !state.isMuted;                                 // 상태를 뒤집고
  if (masterGain) masterGain.gain.value = state.isMuted ? 0 : CONFIG.SOUND_VOLUME; // 크기를 0 또는 원래대로
  return state.isMuted;                                           // 바뀐 상태를 알려 줍니다.
}

/** 소리를 낼 수 있는지 (도구가 있고 꺼져 있지 않은지) */
function canPlay() {
  return audioContext !== null && !state.isMuted;                 //
}

/** 소리 크기를 '빠르게 커졌다가 서서히 작아지게' 만든다. */
function createEnvelope(volume, duration) {
  const now = audioContext.currentTime;                           // 지금 시각
  const gain = audioContext.createGain();                         // 크기 조절기
  gain.gain.setValueAtTime(0.0001, now);                          // 거의 0에서 시작해
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.008);    // 아주 빠르게 커지고
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration); // 정한 시간 동안 줄어듭니다.
  gain.connect(masterGain);                                       // 전체 조절기로 보냅니다.
  return gain;                                                    //
}

/**
 * 잡음을 걸러(필터) 짧게 낸다. 걸러 내는 높이에 따라 풀·흙·돌 느낌이 달라진다.
 * @param {{type:string, frequency:number, q:number, duration:number, volume:number}} options - 필터 종류·높이·날카로움·길이·크기
 */
function playNoise({ type, frequency, q = 1, duration, volume }) {
  const source = audioContext.createBufferSource();               // 잡음 재생기
  source.buffer = noiseBuffer;                                    // 잡음 재료
  const filter = audioContext.createBiquadFilter();               // 소리 거르개
  filter.type = type;                                             // 'lowpass'(낮은 소리만), 'bandpass'(가운데만), 'highpass'(높은 소리만)
  filter.frequency.value = frequency * (0.9 + Math.random() * 0.2); // 매번 조금씩 다르게 (같은 소리 반복 느낌 줄이기)
  filter.Q.value = q;                                             // 날카로움
  source.connect(filter);                                         // 잡음 → 거르개
  filter.connect(createEnvelope(volume, duration));               // 거르개 → 크기 조절 → 스피커
  source.start(audioContext.currentTime, Math.random() * 0.5);    // 잡음 아무 지점부터
  source.stop(audioContext.currentTime + duration + 0.05);        // 정한 시간 뒤 멈춤
}

/**
 * 높이가 바뀌는 음(삑·퉁)을 짧게 낸다.
 * @param {{wave:string, from:number, to:number, duration:number, volume:number}} options - 파형·시작 높이·끝 높이·길이·크기
 */
function playTone({ wave, from, to, duration, volume }) {
  const oscillator = audioContext.createOscillator();             // 음 발생기
  oscillator.type = wave;                                         // 'sine'(맑음), 'square'(삑), 'sawtooth'(거침), 'triangle'(부드러움)
  const now = audioContext.currentTime;                           // 지금 시각
  oscillator.frequency.setValueAtTime(from, now);                 // 시작 높이
  oscillator.frequency.exponentialRampToValueAtTime(to, now + duration); // 끝 높이로 미끄러짐
  oscillator.connect(createEnvelope(volume, duration));           // 크기 조절 → 스피커
  oscillator.start(now);                                          // 시작
  oscillator.stop(now + duration + 0.05);                         // 멈춤
}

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
  if (!canPlay() || !MATERIAL_SOUNDS[material]) return;           // 소리를 못 내거나 모르는 재질이면 넘어갑니다.
  const sound = MATERIAL_SOUNDS[material];                        // 재질 재료
  const timing = ACTION_SOUNDS[action];                           // 동작 길이·크기
  const isGlassBreak = material === 'glass' && action === 'break'; // 유리 깨짐은 길고 날카롭게
  playNoise({ ...sound, duration: isGlassBreak ? 0.4 : timing.duration, volume: timing.volume * volumeScale }); // 잡음 부분
  if (sound.tone && action !== 'step') playTone({ ...sound.tone, duration: timing.duration * 0.8, volume: timing.volume * 0.35 * volumeScale }); // '퉁' 부분 (발소리는 빼고)
}

/**
 * 그 밖의 효과음을 낸다.
 * @param {string} name - 'hurt'(내가 맞음) | 'zombieHurt'(좀비가 맞음) | 'zombieDeath' | 'zombieGroan' | 'splash' | 'pickup' | 'swing' | [NEW] 'bowShoot' | 'arrowHit' | 'bowDraw'
 * @param {number} [volumeScale=1] - 크기 배수
 */
export function playEffect(name, volumeScale = 1) {
  if (!canPlay()) return;                                         // 소리를 못 내면 넘어갑니다.
  if (name === 'hurt') {                                          // 내가 맞음: 거친 '윽'
    playTone({ wave: 'sawtooth', from: 330, to: 160, duration: 0.2, volume: 0.32 * volumeScale }); //
    playNoise({ type: 'lowpass', frequency: 700, duration: 0.12, volume: 0.25 * volumeScale });   //
  } else if (name === 'zombieHurt') {                             // 좀비가 맞음: 낮은 '꾸웩'
    playTone({ wave: 'square', from: 170, to: 85, duration: 0.22, volume: 0.22 * volumeScale });  //
    playNoise({ type: 'bandpass', frequency: 900, q: 1.2, duration: 0.1, volume: 0.25 * volumeScale }); // 퍽
  } else if (name === 'zombieDeath') {                            // 좀비가 쓰러짐: 길게 낮아지는 소리 + 펑
    playTone({ wave: 'sawtooth', from: 140, to: 45, duration: 0.6, volume: 0.25 * volumeScale }); //
    playNoise({ type: 'lowpass', frequency: 500, duration: 0.35, volume: 0.35 * volumeScale });   //
  } else if (name === 'zombieGroan') {                            // 좀비 신음: 낮게 흔들리는 '으어어'
    playTone({ wave: 'sawtooth', from: 95 + Math.random() * 20, to: 70, duration: 0.9, volume: 0.12 * volumeScale }); //
    playTone({ wave: 'triangle', from: 101, to: 74, duration: 0.9, volume: 0.1 * volumeScale });  // 살짝 다른 높이를 겹쳐 웅웅거리게
  } else if (name === 'splash') {                                 // 물에 풍덩
    playNoise({ type: 'lowpass', frequency: 1400, duration: 0.45, volume: 0.4 * volumeScale });   //
  } else if (name === 'pickup') {                                 // 블록 주움: 짧게 올라가는 '뽁'
    playTone({ wave: 'sine', from: 620, to: 1150, duration: 0.07, volume: 0.12 * volumeScale });  //
  } else if (name === 'bowShoot') {                               // [NEW] 활 쏘기: 시위가 튕기는 '팅' + 바람 소리
    playTone({ wave: 'triangle', from: 420, to: 180, duration: 0.18, volume: 0.25 * volumeScale }); // [NEW]
    playNoise({ type: 'highpass', frequency: 2200, duration: 0.12, volume: 0.12 * volumeScale });  // [NEW]
  } else if (name === 'arrowHit') {                               // [NEW] 화살이 블록에 박힘: 짧은 '탁'
    playNoise({ type: 'bandpass', frequency: 1200, q: 2, duration: 0.07, volume: 0.3 * volumeScale }); // [NEW]
  } else if (name === 'bowDraw') {                                // [NEW] 활 당기기: 낮게 끼익
    playTone({ wave: 'sawtooth', from: 90, to: 140, duration: 0.35, volume: 0.05 * volumeScale }); // [NEW]
  } else if (name === 'swing') {                                  // 허공에 휘두름: 짧은 '슉'
    playNoise({ type: 'highpass', frequency: 1800, duration: 0.07, volume: 0.08 * volumeScale }); //
  }
}
