/**
 * synth.js
 * 역할: 소리 파일 없이 Web Audio로 음과 잡음을 만드는 기본 도구. 소리 켜고 끄기도 맡는다.
 * 사용처: audio.js·effect-sounds.js가 playTone()·playNoise()로 소리를 만들고, input.js가 첫 클릭 때 unlockAudio()를 부른다.
 * NOTE: 브라우저 규칙상 화면을 한 번 클릭한 뒤부터 소리가 난다. (unlockAudio)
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
export function canPlay() {
  return audioContext !== null && !state.isMuted;                 // 소리를 낼 수 있는 때인지
}

/** 소리 크기를 '빠르게 커졌다가 서서히 작아지게' 만든다. */
function createEnvelope(volume, duration, delay = 0) {
  const now = audioContext.currentTime + delay;                   // 지금 시각 delay초 뒤에 시작할 수도 있음
  const gain = audioContext.createGain();                         // 크기 조절기
  gain.gain.setValueAtTime(0.0001, now);                          // 거의 0에서 시작해
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.008);    // 아주 빠르게 커지고
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration); // 정한 시간 동안 줄어듭니다.
  gain.connect(masterGain);                                       // 전체 조절기로 보냅니다.
  return gain;                                                    // 만든 크기 조절기
}

/**
 * 잡음을 걸러(필터) 짧게 낸다. 걸러 내는 높이에 따라 풀·흙·돌 느낌이 달라진다.
 * @param {{type:string, frequency:number, q:number, duration:number, volume:number}} options - 필터 종류·높이·날카로움·길이·크기
 */
export function playNoise({ type, frequency, q = 1, duration, volume, delay = 0 }) {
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
export function playTone({ wave, from, to, duration, volume, delay = 0 }) {
  const oscillator = audioContext.createOscillator();             // 음 발생기
  oscillator.type = wave;                                         // 'sine'(맑음), 'square'(삑), 'sawtooth'(거침), 'triangle'(부드러움)
  const now = audioContext.currentTime + delay;                   // 지금 시각 delay초 뒤
  oscillator.frequency.setValueAtTime(from, now);                 // 시작 높이
  oscillator.frequency.exponentialRampToValueAtTime(to, now + duration); // 끝 높이로 미끄러짐
  oscillator.connect(createEnvelope(volume, duration, delay));    // 크기 조절 → 스피커
  oscillator.start(now);                                          // 시작
  oscillator.stop(now + duration + 0.05);                         // 멈춤
}

/**
 * 배경 음악·빗소리가 쓸 소리 도구를 돌려준다. 아직 소리를 켜지 않았으면 null.
 * @returns {{context: AudioContext, master: GainNode, noise: AudioBuffer}|null}
 */
export function getAudioParts() {
  return audioContext ? { context: audioContext, master: masterGain, noise: noiseBuffer } : null; // 결과를 돌려줍니다.
}
