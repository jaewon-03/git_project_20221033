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
    masterGain.gain.value = state.isMuted ? 0 : CONFIG.SOUND_VOLUME; // 설정한 크기 저장된 설정이 꺼짐이면 0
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
function createEnvelope(volume, duration, delay = 0) {
  const now = audioContext.currentTime + delay;                   // 지금 시각 delay초 뒤에 시작할 수도 있음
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
function playNoise({ type, frequency, q = 1, duration, volume, delay = 0 }) {
  const source = audioContext.createBufferSource();               // 잡음 재생기
  source.buffer = noiseBuffer;                                    // 잡음 재료
  const filter = audioContext.createBiquadFilter();               // 소리 거르개
  filter.type = type;                                             // 'lowpass'(낮은 소리만), 'bandpass'(가운데만), 'highpass'(높은 소리만)
  filter.frequency.value = frequency * (0.9 + Math.random() * 0.2); // 매번 조금씩 다르게 (같은 소리 반복 느낌 줄이기)
  filter.Q.value = q;                                             // 날카로움
  source.connect(filter);                                         // 잡음 → 거르개
  filter.connect(createEnvelope(volume, duration, delay));        // 거르개 → 크기 조절 → 스피커 늦게 시작 가능
  source.start(audioContext.currentTime + delay, Math.random() * 0.5); // 잡음 아무 지점부터
  source.stop(audioContext.currentTime + delay + duration + 0.05); // 정한 시간 뒤 멈춤
}

/**
 * 높이가 바뀌는 음(삑·퉁)을 짧게 낸다.
 * @param {{wave:string, from:number, to:number, duration:number, volume:number}} options - 파형·시작 높이·끝 높이·길이·크기
 */
function playTone({ wave, from, to, duration, volume, delay = 0 }) {
  const oscillator = audioContext.createOscillator();             // 음 발생기
  oscillator.type = wave;                                         // 'sine'(맑음), 'square'(삑), 'sawtooth'(거침), 'triangle'(부드러움)
  const now = audioContext.currentTime + delay;                   // 지금 시각 delay초 뒤
  oscillator.frequency.setValueAtTime(from, now);                 // 시작 높이
  oscillator.frequency.exponentialRampToValueAtTime(to, now + duration); // 끝 높이로 미끄러짐
  oscillator.connect(createEnvelope(volume, duration, delay));    // 크기 조절 → 스피커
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
  if (!canPlay() || !MATERIAL_SOUNDS[material] || volumeScale < 0.01) return;           // 소리를 못 내거나 모르는 재질이면 넘어갑니다.
  const sound = MATERIAL_SOUNDS[material];                        // 재질 재료
  const timing = ACTION_SOUNDS[action];                           // 동작 길이·크기
  const isGlassBreak = material === 'glass' && action === 'break'; // 유리 깨짐은 길고 날카롭게
  playNoise({ ...sound, duration: isGlassBreak ? 0.4 : timing.duration, volume: timing.volume * volumeScale }); // 잡음 부분
  if (sound.tone && action !== 'step') playTone({ ...sound.tone, duration: timing.duration * 0.8, volume: timing.volume * 0.35 * volumeScale }); // '퉁' 부분 (발소리는 빼고)
}

// [NEW] 소리를 만드는 법을 이름마다 적은 표. v는 크기
const NEW_SOUNDS = { // [NEW] 이번에 더한 소리 (이름: 만드는 방법)
  villagerHum: (v) => { const base = 170 + Math.random() * 50; playTone({ wave: 'triangle', from: base, to: base * 1.25, duration: 0.16, volume: 0.2 * v }); playTone({ wave: 'triangle', from: base * 1.2, to: base * 0.85, duration: 0.26, volume: 0.2 * v, delay: 0.15 }); }, // [NEW] 주민의 흠~
  trade: (v) => { playTone({ wave: 'sine', from: 1250, to: 1300, duration: 0.12, volume: 0.16 * v }); playTone({ wave: 'sine', from: 1680, to: 1720, duration: 0.2, volume: 0.16 * v, delay: 0.08 }); }, // [NEW] 짤랑
  shieldBlock: (v) => { playTone({ wave: 'square', from: 240, to: 130, duration: 0.13, volume: 0.2 * v }); playNoise({ type: 'bandpass', frequency: 1900, q: 2.5, duration: 0.12, volume: 0.4 * v }); }, // [NEW] 텅
  potion: (v) => [0, 0.09, 0.18].forEach((delay, i) => playTone({ wave: 'sine', from: 420 + i * 190, to: 700 + i * 210, duration: 0.16, volume: 0.14 * v, delay })), // [NEW] 보글보글
  fishBite: (v) => { playNoise({ type: 'lowpass', frequency: 1100, duration: 0.16, volume: 0.4 * v }); playTone({ wave: 'sine', from: 700, to: 320, duration: 0.14, volume: 0.22 * v }); }, // [NEW] 퐁
  starShoot: (v) => { playTone({ wave: 'triangle', from: 900, to: 1800, duration: 0.18, volume: 0.16 * v }); playNoise({ type: 'highpass', frequency: 3500, duration: 0.12, volume: 0.12 * v }); }, // [NEW] 슝
  starHit: (v) => { playTone({ wave: 'sine', from: 1500, to: 500, duration: 0.25, volume: 0.2 * v }); playNoise({ type: 'bandpass', frequency: 2400, q: 1, duration: 0.18, volume: 0.28 * v }); }, // [NEW] 팡
  starCharge: (v) => [0, 0.12, 0.24, 0.36].forEach((delay, i) => playTone({ wave: 'sine', from: 900 + i * 160, to: 980 + i * 160, duration: 0.14, volume: 0.1 * v, delay })), // [NEW] 별비 예고
  boomerang: (v) => [0, 0.11, 0.22].forEach((delay) => playNoise({ type: 'bandpass', frequency: 800, q: 1.4, duration: 0.09, volume: 0.26 * v, delay })), // [NEW] 휙휙휙
  meteorFall: (v) => { playTone({ wave: 'sawtooth', from: 900, to: 110, duration: 3.2, volume: 0.1 * v }); playNoise({ type: 'bandpass', frequency: 600, q: 0.8, duration: 3.2, volume: 0.22 * v }); }, // [NEW] 슈우우웅
  goal: (v) => [523, 659, 784, 1047].forEach((note, i) => playTone({ wave: 'triangle', from: note, to: note, duration: 0.24, volume: 0.16 * v, delay: i * 0.1 })), // [NEW] 도미솔도 (목표 달성)
  gust: (v) => { playNoise({ type: 'lowpass', frequency: 520, duration: 0.8, volume: 0.6 * v }); playTone({ wave: 'sine', from: 160, to: 60, duration: 0.6, volume: 0.24 * v }); }, // [NEW] 날개 돌풍
  breath: (v) => playNoise({ type: 'bandpass', frequency: 1000, q: 0.5, duration: 0.5, volume: 0.32 * v }), // [NEW] 숨결
  bossInhale: (v) => playTone({ wave: 'sawtooth', from: 70, to: 210, duration: 0.9, volume: 0.16 * v }), // [NEW] 숨 들이쉬기
  mantaCharge: (v) => playTone({ wave: 'triangle', from: 110, to: 420, duration: 0.9, volume: 0.22 * v }), // [NEW] 돌진 준비
  mantaDash: (v) => { playTone({ wave: 'sawtooth', from: 420, to: 90, duration: 0.5, volume: 0.18 * v }); playNoise({ type: 'bandpass', frequency: 900, q: 0.7, duration: 0.5, volume: 0.42 * v }); }, // [NEW] 쌔앵
};

/**
 * 그 밖의 효과음을 낸다.
 * @param {string} name - 'xp' 'levelUp' 'chestOpen' 'chestClose' 'doorOpen' 'doorClose' 'armorEquip' 'cowMoo' 'till' 'bubble' 도 있음 / 'hurt'(내가 맞음) | 'zombieHurt'(좀비가 맞음) | 'zombieDeath' | 'zombieGroan' | 'splash' | 'pickup' | 'swing' | 'bowShoot' | 'arrowHit' | 'bowDraw'
 * @param {number} [volumeScale=1] - 크기 배수
 */
export function playEffect(name, volumeScale = 1) {
  if (!canPlay() || volumeScale < 0.01) return;                  // 소리를 낼 수 없거나 너무 멀어 안 들리면 끝
  if (NEW_SOUNDS[name]) { NEW_SOUNDS[name](volumeScale); return; } // [NEW] 표에 적은 소리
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
  } else if (name === 'bowShoot') {                               // 활 쏘기: 시위가 튕기는 '팅' + 바람 소리
    playTone({ wave: 'triangle', from: 420, to: 180, duration: 0.18, volume: 0.25 * volumeScale }); //
    playNoise({ type: 'highpass', frequency: 2200, duration: 0.12, volume: 0.12 * volumeScale });  //
  } else if (name === 'arrowHit') {                               // 화살이 블록에 박힘: 짧은 '탁'
    playNoise({ type: 'bandpass', frequency: 1200, q: 2, duration: 0.07, volume: 0.3 * volumeScale }); //
  } else if (name === 'bowDraw') {                                // 활 당기기: 낮게 끼익
    playTone({ wave: 'sawtooth', from: 90, to: 140, duration: 0.35, volume: 0.05 * volumeScale }); //
  } else if (name === 'swing') {                                  // 허공에 휘두름: 짧은 '슉'
    playNoise({ type: 'highpass', frequency: 1800, duration: 0.07, volume: 0.08 * volumeScale }); //
  } else if (name === 'skeletonRattle') {                         // 해골 궁수: 뼈가 달그락
    for (let i = 0; i < 4; i++) playNoise({ type: 'bandpass', frequency: 2400, q: 4, duration: 0.04, volume: 0.16 * volumeScale, delay: i * 0.07 }); // 짧은 딸깍 네 번
  } else if (name === 'skeletonHurt') {                           // 해골이 맞음: 마른 '딱'
    playNoise({ type: 'bandpass', frequency: 1900, q: 3, duration: 0.1, volume: 0.3 * volumeScale }); // 딱딱한 껍질 부딪히는 소리
    playTone({ wave: 'square', from: 520, to: 260, duration: 0.1, volume: 0.1 * volumeScale }); // 짧게 내려가는 음
  } else if (name === 'spiderHiss') {                             // 거미: 쉬익
    playNoise({ type: 'highpass', frequency: 3200, duration: 0.5, volume: 0.1 * volumeScale }); // 쉬익 하는 잡음
  } else if (name === 'spiderHurt') {                             // 거미가 맞음: 날카로운 '찍'
    playTone({ wave: 'sawtooth', from: 900, to: 400, duration: 0.15, volume: 0.15 * volumeScale }); // 날카롭게 내려가는 음
    playNoise({ type: 'highpass', frequency: 2500, duration: 0.12, volume: 0.15 * volumeScale }); // 까슬한 잡음을 더함
  } else if (name === 'pigOink') {                                // 돼지: 꿀꿀 (짧은 낮은 소리 두 번)
    [0, 0.16].forEach((delay) => playTone({ wave: 'sawtooth', from: 210, to: 150, duration: 0.1, volume: 0.13 * volumeScale, delay })); // 시간 차를 두고 여러 번 냅니다.
  } else if (name === 'chickenCluck') {                           // 닭: 꼬꼭 (높고 짧게)
    [0, 0.12, 0.2].forEach((delay, i) => playTone({ wave: 'square', from: 900 + i * 120, to: 700, duration: 0.05, volume: 0.07 * volumeScale, delay })); // 시간 차를 두고 여러 번 냅니다.
  } else if (name === 'sheepBaa') {                               // 양: 메에 (흔들리는 소리)
    playTone({ wave: 'sawtooth', from: 420, to: 380, duration: 0.55, volume: 0.1 * volumeScale }); // 낮게 길게 우는 소리
    playTone({ wave: 'sawtooth', from: 432, to: 372, duration: 0.55, volume: 0.08 * volumeScale }); // 살짝 다른 높이를 겹쳐 떨리게
  } else if (name === 'animalHurt') {                             // 동물이 맞음: 짧게 높아지는 '끽'
    playTone({ wave: 'triangle', from: 480, to: 760, duration: 0.14, volume: 0.2 * volumeScale }); // 위로 올라가는 짧은 음
  } else if (name === 'mobDeath') {                               // 쓰러짐: '펑' 연기
    playNoise({ type: 'lowpass', frequency: 700, duration: 0.4, volume: 0.35 * volumeScale }); // 낮은 쿵 소리
  } else if (name === 'eat') {                                    // 먹는 중: 우물우물
    playNoise({ type: 'bandpass', frequency: 1100, q: 1.5, duration: 0.09, volume: 0.22 * volumeScale }); // 짧은 바스락 소리
  } else if (name === 'burp') {                                   // 다 먹음: 꺽
    playTone({ wave: 'sawtooth', from: 120, to: 80, duration: 0.25, volume: 0.15 * volumeScale }); // 낮게 떨어지는 음
  } else if (name === 'toolBreak') {                              // 도구가 부서짐: 쨍그랑
    playNoise({ type: 'highpass', frequency: 3000, duration: 0.3, volume: 0.3 * volumeScale }); // 치익 하는 잡음
    playTone({ wave: 'square', from: 1200, to: 500, duration: 0.25, volume: 0.1 * volumeScale }); // 높은 데서 떨어지는 음
  } else if (name === 'craft') {                                  // 만들기: 통통 두드림
    [0, 0.1].forEach((delay) => playNoise({ type: 'bandpass', frequency: 700, q: 2, duration: 0.07, volume: 0.3 * volumeScale, delay })); // 시간 차를 두고 여러 번 냅니다.
  } else if (name === 'smelt') {                                  // 굽기: 불이 화르르
    playNoise({ type: 'lowpass', frequency: 1200, duration: 0.5, volume: 0.25 * volumeScale }); // 둔한 잡음
  } else if (name === 'click') {                                  // 가방 칸 누름: 딸깍
    playTone({ wave: 'sine', from: 1300, to: 1000, duration: 0.03, volume: 0.06 * volumeScale }); // 아주 짧은 딸깍 음
  } else if (name === 'fizz') {                                   // 햇빛에 타는 소리: 치익
    playNoise({ type: 'highpass', frequency: 4000, duration: 0.25, volume: 0.1 * volumeScale }); // 가는 쉬익 소리
  } else if (name === 'thunder') {                                // 천둥: 우르릉 (낮은 잡음 길게)
    playNoise({ type: 'lowpass', frequency: 180, duration: 2.8, volume: 0.9 * volumeScale }); // 낮게 길게
    playNoise({ type: 'lowpass', frequency: 420, duration: 0.6, volume: 0.6 * volumeScale }); // 처음 '쾅'
  } else if (name === 'xp') {                                     // 경험치 구슬: 맑게 띵 (높이를 조금씩 바꿔 반짝이게)
    const pitch = 900 + Math.random() * 500;                      // 매번 조금 다른 높이
    playTone({ wave: 'sine', from: pitch, to: pitch * 1.5, duration: 0.09, volume: 0.09 * volumeScale }); // 짧게 올라가는 음
  } else if (name === 'levelUp') {                                // 레벨 업: 세 음이 차례로 올라감
    [523, 659, 784].forEach((note, i) => playTone({ wave: 'triangle', from: note, to: note, duration: 0.18, volume: 0.14 * volumeScale, delay: i * 0.09 })); // 도·미·솔
  } else if (name === 'chestOpen' || name === 'chestClose') {     // 상자: 나무 뚜껑이 끼익·탁
    playTone({ wave: 'sawtooth', from: name === 'chestOpen' ? 160 : 240, to: name === 'chestOpen' ? 240 : 140, duration: 0.22, volume: 0.07 * volumeScale }); // 경첩 끼익
    playNoise({ type: 'bandpass', frequency: 500, q: 1.5, duration: 0.08, volume: 0.25 * volumeScale, delay: name === 'chestOpen' ? 0 : 0.15 }); // 나무 탁
  } else if (name === 'doorOpen' || name === 'doorClose') {       // 문: 끼익 + 탁
    playTone({ wave: 'sawtooth', from: 300, to: name === 'doorOpen' ? 420 : 220, duration: 0.18, volume: 0.05 * volumeScale }); // 경첩 소리
    playNoise({ type: 'bandpass', frequency: 650, q: 2, duration: 0.07, volume: 0.28 * volumeScale, delay: 0.12 }); // 닫히는 탁
  } else if (name === 'armorEquip') {                             // 갑옷 입기: 철컥
    playNoise({ type: 'bandpass', frequency: 2600, q: 3, duration: 0.06, volume: 0.22 * volumeScale }); // 금속 부딪힘
    playNoise({ type: 'bandpass', frequency: 1800, q: 3, duration: 0.06, volume: 0.18 * volumeScale, delay: 0.07 }); // 한 번 더 철컥
  } else if (name === 'cowMoo') {                                 // 소: 음머 (낮게 길게)
    playTone({ wave: 'sawtooth', from: 150, to: 120, duration: 0.8, volume: 0.12 * volumeScale }); // 낮은 울음
    playTone({ wave: 'triangle', from: 154, to: 116, duration: 0.8, volume: 0.08 * volumeScale }); // 겹쳐서 굵게
  } else if (name === 'till') {                                   // 괭이질: 흙을 사각
    playNoise({ type: 'lowpass', frequency: 900, duration: 0.14, volume: 0.3 * volumeScale }); // 흙 긁는 소리
  } else if (name === 'explosion') {                            // 폭발: 낮은 쿵 + 부서지는 잡음
    playTone({ wave: 'sine', from: 120, to: 32, duration: 0.7, volume: 0.8 * volumeScale }); // 낮은 울림
    playNoise({ type: 'lowpass', frequency: 500, duration: 1.1, volume: 0.9 * volumeScale }); // 쿠웅
    playNoise({ type: 'bandpass', frequency: 1800, duration: 0.25, volume: 0.45 * volumeScale }); // 파편
  } else if (name === 'fuse') {                                 // 심지 타는 소리: 치이익
    playNoise({ type: 'highpass', frequency: 3600, duration: 1.2, volume: 0.16 * volumeScale }); // 높은 잡음
  } else if (name === 'boomcapHurt') {                          // 폭탄 버섯이 맞음: 통통한 소리
    playTone({ wave: 'sine', from: 300, to: 190, duration: 0.14, volume: 0.3 * volumeScale }); //
    playNoise({ type: 'lowpass', frequency: 900, duration: 0.1, volume: 0.2 * volumeScale }); //
  } else if (name === 'boomcapIdle') {                          // 폭탄 버섯이 걷는 소리: 푹푹
    [0, 0.22].forEach((delay) => playNoise({ type: 'lowpass', frequency: 420, duration: 0.12, volume: 0.16 * volumeScale, delay })); //
  } else if (name === 'enchant') {                              // 마법부여: 올라가는 맑은 소리
    [392, 494, 587, 784, 988].forEach((note, i) => playTone({ wave: 'sine', from: note, to: note * 1.02, duration: 0.35, volume: 0.12 * volumeScale, delay: i * 0.07 })); //
  } else if (name === 'portalOpen') {                           // 문이 열림: 낮은 울림이 올라감
    [0, 0.18, 0.36].forEach((delay, i) => playTone({ wave: 'sine', from: 110 * (i + 1), to: 220 * (i + 1), duration: 1.1, volume: 0.22 * volumeScale, delay })); // 세 겹
    playNoise({ type: 'bandpass', frequency: 600, q: 3, duration: 1.3, volume: 0.25 * volumeScale }); // 바람
  } else if (name === 'portalHum') {                            // 문 안에 들어섬
    playTone({ wave: 'sine', from: 90, to: 320, duration: 2.4, volume: 0.22 * volumeScale }); // 점점 높아짐
    playTone({ wave: 'triangle', from: 93, to: 331, duration: 2.4, volume: 0.1 * volumeScale }); // 살짝 어긋난 소리
  } else if (name === 'portalTravel') {                         // 다른 세계에 도착
    playTone({ wave: 'sine', from: 700, to: 80, duration: 1.2, volume: 0.28 * volumeScale }); // 쑥 내려감
    playNoise({ type: 'lowpass', frequency: 900, duration: 1, volume: 0.3 * volumeScale }); // 휘익
  } else if (name === 'teleport') {                             // 순간 이동
    playTone({ wave: 'sine', from: 1200, to: 260, duration: 0.2, volume: 0.2 * volumeScale }); // 슉
    playTone({ wave: 'sine', from: 300, to: 900, duration: 0.16, volume: 0.12 * volumeScale, delay: 0.1 }); // 톡
  } else if (name === 'eyePlace') {                             // 별의 눈을 끼움
    playNoise({ type: 'bandpass', frequency: 1700, q: 3, duration: 0.06, volume: 0.3 * volumeScale }); // 딸깍
    [880, 1318].forEach((note, i) => playTone({ wave: 'sine', from: note, to: note, duration: 0.5, volume: 0.12 * volumeScale, delay: 0.05 + i * 0.08 })); // 맑은 울림
  } else if (name === 'lighter') {                              // 점화석
    playNoise({ type: 'highpass', frequency: 3600, duration: 0.05, volume: 0.35 * volumeScale }); // 탁
    playNoise({ type: 'bandpass', frequency: 1100, duration: 0.22, volume: 0.18 * volumeScale, delay: 0.05 }); // 화륵
  } else if (name === 'ballShoot') {                            // 불덩이·별똥
    playNoise({ type: 'bandpass', frequency: 800, q: 1.2, duration: 0.3, volume: 0.35 * volumeScale }); // 화륵
    playTone({ wave: 'sawtooth', from: 260, to: 90, duration: 0.25, volume: 0.1 * volumeScale }); // 낮은 소리
  } else if (name === 'goblinGrunt') {                          // 도깨비
    [0, 0.2].forEach((delay, i) => playTone({ wave: 'sawtooth', from: 130 - i * 25, to: 95 - i * 15, duration: 0.17, volume: 0.15 * volumeScale, delay })); // 흐흠
  } else if (name === 'goblinHurt') {                           // 도깨비가 아픔
    playTone({ wave: 'square', from: 210, to: 110, duration: 0.2, volume: 0.18 * volumeScale }); // 억
  } else if (name === 'emberHum') {                             // 불씨 정령
    playNoise({ type: 'bandpass', frequency: 420, q: 2, duration: 0.9, volume: 0.16 * volumeScale }); // 타닥
    playTone({ wave: 'triangle', from: 180, to: 240, duration: 0.8, volume: 0.06 * volumeScale }); // 웅
  } else if (name === 'emberHurt') {                            // 불씨 정령이 아픔
    playNoise({ type: 'highpass', frequency: 2400, duration: 0.2, volume: 0.22 * volumeScale }); // 치직
    playTone({ wave: 'square', from: 640, to: 300, duration: 0.15, volume: 0.08 * volumeScale }); // 삑
  } else if (name === 'blobSquish') {                           // 용암 방울
    playNoise({ type: 'lowpass', frequency: 520, duration: 0.16, volume: 0.35 * volumeScale }); // 철퍽
    playTone({ wave: 'sine', from: 170, to: 80, duration: 0.14, volume: 0.2 * volumeScale }); // 물컹
  } else if (name === 'wandererHum') {                          // 그림자 방랑자
    playTone({ wave: 'sine', from: 210, to: 170, duration: 1.1, volume: 0.09 * volumeScale }); // 낮은 콧노래
    playTone({ wave: 'sine', from: 316, to: 250, duration: 1.1, volume: 0.05 * volumeScale }); // 겹친 소리
  } else if (name === 'wandererHurt') {                         // 방랑자가 아픔
    playTone({ wave: 'sine', from: 820, to: 380, duration: 0.22, volume: 0.18 * volumeScale }); // 휘익
  } else if (name === 'wandererAngry') {                        // 방랑자가 화냄
    playTone({ wave: 'sawtooth', from: 240, to: 980, duration: 0.7, volume: 0.16 * volumeScale }); // 높아지는 비명
    playNoise({ type: 'bandpass', frequency: 1500, q: 2, duration: 0.7, volume: 0.18 * volumeScale }); // 거친 숨
  } else if (name === 'bossRoar') {                             // 공허 용의 울음 (낮게 으르렁)
    playTone({ wave: 'sine', from: 160, to: 70, duration: 1.8, volume: 0.4 * volumeScale }); // 깊은 울림
    playTone({ wave: 'triangle', from: 330, to: 120, duration: 1.5, volume: 0.16 * volumeScale, delay: 0.1 }); // 위쪽 소리
    playTone({ wave: 'sawtooth', from: 95, to: 42, duration: 1.4, volume: 0.2 * volumeScale }); // 으르렁거리는 낮은 소리
  } else if (name === 'bossHurt') {                             // 보스가 아픔
    playTone({ wave: 'triangle', from: 300, to: 130, duration: 0.35, volume: 0.3 * volumeScale }); // 짧은 울음
  } else if (name === 'bubble') {                                 // 숨 방울이 줄어듦: 뽀글
    playTone({ wave: 'sine', from: 500, to: 900, duration: 0.06, volume: 0.06 * volumeScale }); // 짧게 올라가는 음
  }
}

/**
 * 배경 음악·빗소리가 쓸 소리 도구를 돌려준다. 아직 소리를 켜지 않았으면 null.
 * @returns {{context: AudioContext, master: GainNode, noise: AudioBuffer}|null}
 */
export function getAudioParts() {
  return audioContext ? { context: audioContext, master: masterGain, noise: noiseBuffer } : null; // 결과를 돌려줍니다.
}
