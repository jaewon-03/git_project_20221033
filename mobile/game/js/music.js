/**
 * music.js  [NEW] 새 파일
 * 역할: 배경 음악과 주변 소리. 음악 파일 없이 Web Audio로 그 자리에서 곡을 만들어 연주한다(직접 만든 음악, 저작권 걱정 없음).
 *       낮에는 밝은 장조 5음계, 밤에는 차분한 단조 5음계로 잔잔한 피아노 같은 곡을 만들고, 곡과 곡 사이에는 조용히 쉰다.
 *       낮에는 가끔 새소리, 밤에는 풀벌레 소리가 난다. B 키로 음악을 끄고 켠다.
 * 사용처: main.js(매 프레임), input.js(B 키)
 */

import { CONFIG } from './config.js'; // [NEW] 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // [NEW] 게임 상태(state.js)에서 가져옵니다.
import { getAudioParts } from './audio.js'; // [NEW] 소리 도구(audio.js)에서 가져옵니다.
import { isNight } from './sky.js'; // [NEW] 낮과 밤(sky.js)에서 가져옵니다.
import { saveSettings } from './storage.js'; // [NEW] 설정 저장(storage.js)에서 가져옵니다.

const DAY_SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];    // [NEW] 낮: 장조 5음계 (반음 단위, 0이 으뜸음)
const NIGHT_SCALE = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22]; // [NEW] 밤: 단조 5음계
const DAY_CHORDS = [[0, 4, 7], [-3, 0, 4], [5, 9, 12], [7, 11, 14]];   // [NEW] 낮 화음 진행 (밝게 돌아옴)
const NIGHT_CHORDS = [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]];  // [NEW] 밤 화음 진행 (어둡고 잔잔하게)
const DAY_ROOTS = [261.63, 293.66, 349.23];               // [NEW] 낮 으뜸음 후보 (도·레·파)
const NIGHT_ROOTS = [220, 196, 246.94];                   // [NEW] 밤 으뜸음 후보 (라·솔·시)

let bus = null;            // [NEW] 음악 소리가 모이는 곳 (메아리로도 보냄)
let musicGain = null;      // [NEW] 음악 전체 크기 (B 키로 0)
let waitTime = 8;          // [NEW] 다음 곡까지 남은 시간(초). 처음엔 조금 뒤에 시작
let ambientTimer = 6;      // [NEW] 다음 새소리·풀벌레 소리까지

/** [NEW] 음악용 소리 길(크기 조절 + 메아리)을 처음 한 번 만든다. */
function setupMusic(audio) {
  const ctx = audio.context;                              // [NEW] 소리 도구
  musicGain = ctx.createGain();                           // [NEW] 음악 전체 크기
  musicGain.gain.value = state.isMusicOn ? CONFIG.MUSIC_VOLUME : 0; // [NEW] 켜져 있으면 정한 크기
  bus = ctx.createGain();                                 // [NEW] 음이 모이는 곳
  const echo = ctx.createDelay(1.5);                      // [NEW] 메아리 (0.42초 뒤 다시 들림)
  echo.delayTime.value = 0.42;                            // [NEW] 메아리 간격 0.42초
  const feedback = ctx.createGain();                      // [NEW] 메아리가 다시 메아리로 (점점 작게)
  feedback.gain.value = 0.32;                             // [NEW] 메아리가 다시 들리는 크기 (점점 작게)
  const soften = ctx.createBiquadFilter();                // [NEW] 메아리를 부드럽게 (높은 소리 깎기)
  soften.type = 'lowpass';                                // [NEW] 낮은 소리만 통과
  soften.frequency.value = 2000;                          // [NEW] 소리 높이(진동수)
  bus.connect(musicGain);                                 // [NEW] 원래 소리
  bus.connect(echo);                                      // [NEW] 메아리로도 보내고
  echo.connect(soften).connect(feedback).connect(echo);   // [NEW] 메아리가 돌며 작아짐
  soften.connect(musicGain);                              // [NEW] 메아리 소리도 들리게
  musicGain.connect(audio.master);                        // [NEW] 전체 소리(M 키)로 보냄
}

/** [NEW] 음 하나를 친다. (부드러운 피아노 느낌: 빨리 커졌다 천천히 사라짐) */
function playNote(ctx, frequency, start, duration, volume, wave = 'triangle') {
  const oscillator = ctx.createOscillator();              // [NEW] 음 발생기
  oscillator.type = wave;                                 // [NEW] 'triangle' 부드러움, 'sine' 맑음
  oscillator.frequency.value = frequency;                 // [NEW] 높이
  const gain = ctx.createGain();                          // [NEW] 크기 변화
  gain.gain.setValueAtTime(0.0001, start);                // [NEW] 거의 0에서
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.02); // [NEW] 빨리 커지고
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration); // [NEW] 천천히 사라짐
  oscillator.connect(gain).connect(bus);                  // [NEW] 음악 길로
  oscillator.start(start);                                // [NEW] 소리를 냅니다.
  oscillator.stop(start + duration + 0.05);               // [NEW] 정한 때에 소리를 멈춥니다.
}

/** [NEW] 깔리는 화음 (천천히 커졌다 작아지는 맑은 소리) */
function playPad(ctx, frequencies, start, duration) {
  frequencies.forEach((frequency) => {                    // [NEW] 화음의 음마다
    const oscillator = ctx.createOscillator();            // [NEW] 음을 만드는 발생기
    oscillator.type = 'sine';                             // [NEW] 맑은 소리
    oscillator.frequency.value = frequency;               // [NEW] 소리 높이(진동수)
    const gain = ctx.createGain();                        // [NEW] 소리 크기 조절기
    gain.gain.setValueAtTime(0, start);                   // [NEW] 0에서
    gain.gain.linearRampToValueAtTime(0.035, start + duration * 0.4); // [NEW] 천천히 커지고
    gain.gain.linearRampToValueAtTime(0, start + duration); // [NEW] 천천히 사라짐
    oscillator.connect(gain).connect(bus);                // [NEW] 소리 길을 연결합니다.
    oscillator.start(start);                              // [NEW] 소리를 냅니다.
    oscillator.stop(start + duration + 0.05);             // [NEW] 정한 때에 소리를 멈춥니다.
  });
}

/** [NEW] 반음 수 → 주파수 (root에서 semitone만큼 올림) */
function toFrequency(root, semitone) {
  return root * 2 ** (semitone / 12);                     // [NEW] 반음 하나 = 2의 12제곱근 배
}

/**
 * [NEW] 곡 하나를 만들어 연주 예약한다. 화음 4개 × 2번(두 번째는 조금 바꿈), 멜로디는 5음계 안에서 이웃 음으로 걷는다.
 * @returns {number} 곡 길이(초)
 */
function playPiece(ctx) {
  const night = isNight();                                // [NEW] 밤인지
  const scale = night ? NIGHT_SCALE : DAY_SCALE;          // [NEW] 음계
  const chords = night ? NIGHT_CHORDS : DAY_CHORDS;       // [NEW] 화음 진행
  const roots = night ? NIGHT_ROOTS : DAY_ROOTS;          // [NEW] 으뜸음 후보
  const root = roots[Math.floor(Math.random() * roots.length)]; // [NEW] 이번 곡 으뜸음
  const beat = 60 / (night ? 62 : 74);                    // [NEW] 한 박 길이 (밤은 더 느림)
  const start = ctx.currentTime + 0.1;                    // [NEW] 시작 시각
  let step = 2 + Math.floor(Math.random() * 3);           // [NEW] 멜로디 시작 음 (음계 안 번호)
  let time = start;                                       // [NEW] 지금 위치(시각)
  for (let round = 0; round < 2; round++) {               // [NEW] 두 번 반복
    chords.forEach((chord) => {                           // [NEW] 화음마다 4박
      playPad(ctx, chord.map((semitone) => toFrequency(root / 2, semitone)), time, beat * 4.4); // [NEW] 한 옥타브 아래 화음
      playNote(ctx, toFrequency(root / 4, chord[0]), time, beat * 3.5, 0.09, 'sine'); // [NEW] 낮은 베이스 음
      for (let b = 0; b < 4; b++) {                       // [NEW] 4박
        if (Math.random() < (round === 0 ? 0.65 : 0.75)) { // [NEW] 박마다 음을 칠지 (쉼도 있음)
          step = Math.max(0, Math.min(scale.length - 1, step + [-2, -1, -1, 1, 1, 2, 0][Math.floor(Math.random() * 7)])); // [NEW] 이웃 음으로 걸음
          const offset = Math.random() < 0.2 ? beat / 2 : 0; // [NEW] 가끔 반 박 늦게 (엇박)
          playNote(ctx, toFrequency(root, scale[step]), time + b * beat + offset, beat * 2.2, 0.11); // [NEW] 멜로디
          if (Math.random() < 0.25) playNote(ctx, toFrequency(root, scale[step] + 12), time + b * beat + offset, beat * 1.2, 0.03, 'sine'); // [NEW] 가끔 한 옥타브 위 반짝임
        }
      }
      time += beat * 4;                                   // [NEW] 다음 화음
    });
  }
  playNote(ctx, toFrequency(root, 0), time, beat * 5, 0.1);   // [NEW] 마지막은 으뜸음으로 끝
  playPad(ctx, chords[0].map((semitone) => toFrequency(root / 2, semitone)), time, beat * 6); // [NEW] 첫 화음으로 마무리
  return time - start + beat * 6;                         // [NEW] 곡 길이
}

/** [NEW] 낮에는 새소리, 밤에는 풀벌레 소리 (음악과 따로, 작게) */
function playAmbient(audio) {
  const ctx = audio.context;                              // [NEW] 소리 도구
  const now = ctx.currentTime;                            // [NEW] 지금 소리 시각
  const out = ctx.createGain();                           // [NEW] 이번 소리 크기
  out.gain.value = 0.05;                                  // [NEW] 아주 작게
  out.connect(audio.master);                              // [NEW] 전체 소리로 (M 키로 꺼짐)
  if (!isNight()) {                                       // [NEW] 낮: 짹짹
    const count = 2 + Math.floor(Math.random() * 3);      // [NEW] 2~4번
    const base = 2200 + Math.random() * 900;              // [NEW] 새마다 높이가 다름
    for (let i = 0; i < count; i++) {                     // [NEW] 하나씩 돌며
      const oscillator = ctx.createOscillator();          // [NEW] 음을 만드는 발생기
      oscillator.type = 'sine';                           // [NEW] 맑은 소리
      const t = now + i * 0.13;                           // [NEW] 짧은 간격
      oscillator.frequency.setValueAtTime(base, t);       // [NEW] 낮은 데서
      oscillator.frequency.exponentialRampToValueAtTime(base * 1.45, t + 0.06); // [NEW] 휙 올라감
      const gain = ctx.createGain();                      // [NEW] 소리 크기 조절기
      gain.gain.setValueAtTime(0.0001, t);                // [NEW] 거의 0에서 시작해
      gain.gain.exponentialRampToValueAtTime(1, t + 0.01); // [NEW] 빠르게 커지고
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.08); // [NEW] 천천히 사라집니다.
      oscillator.connect(gain).connect(out);              // [NEW] 소리 길을 연결합니다.
      oscillator.start(t);                                // [NEW] 소리를 냅니다.
      oscillator.stop(t + 0.1);                           // [NEW] 정한 때에 소리를 멈춥니다.
    }
  } else {                                                // [NEW] 밤: 귀뚤귀뚤
    for (let i = 0; i < 6; i++) {                         // [NEW] 짧은 떨림 6번
      const oscillator = ctx.createOscillator();          // [NEW] 음을 만드는 발생기
      oscillator.type = 'square';                         // [NEW] 조금 거친 소리
      oscillator.frequency.value = 4300;                  // [NEW] 아주 높게
      const t = now + i * 0.07 + (i >= 3 ? 0.18 : 0);     // [NEW] 세 번씩 두 묶음
      const gain = ctx.createGain();                      // [NEW] 소리 크기 조절기
      gain.gain.setValueAtTime(0.0001, t);                // [NEW] 거의 0에서 시작해
      gain.gain.exponentialRampToValueAtTime(0.25, t + 0.005); // [NEW] 빠르게 커지고
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.04); // [NEW] 천천히 사라집니다.
      oscillator.connect(gain).connect(out);              // [NEW] 소리 길을 연결합니다.
      oscillator.start(t);                                // [NEW] 소리를 냅니다.
      oscillator.stop(t + 0.05);                          // [NEW] 정한 때에 소리를 멈춥니다.
    }
  }
}

/**
 * [NEW] 음악을 진행한다. (매 프레임) 쉬는 시간이 끝나면 새 곡을 연주한다.
 * @param {number} dt - 흐른 시간(초)
 */
export function updateMusic(dt) {
  const audio = getAudioParts();                          // [NEW] 소리 도구 (처음 클릭 전에는 없음)
  if (!audio || !state.isPlaying) return;                 // [NEW] 아직 없거나 멈춤이면 끝
  if (!bus) setupMusic(audio);                            // [NEW] 처음이면 소리 길을 만듦
  waitTime -= dt;                                         // [NEW] 다음 곡까지
  if (waitTime <= 0) {                                    // [NEW] 때가 되면
    const length = state.isMusicOn ? playPiece(audio.context) : 0; // [NEW] 켜져 있으면 한 곡 연주
    waitTime = length + CONFIG.MUSIC_GAP_MIN + Math.random() * (CONFIG.MUSIC_GAP_MAX - CONFIG.MUSIC_GAP_MIN); // [NEW] 곡 길이 + 쉬는 시간
  }
  ambientTimer -= dt;                                     // [NEW] 주변 소리
  if (ambientTimer <= 0) {                                // [NEW] 이 경우에만
    ambientTimer = isNight() ? 3 + Math.random() * 5 : 6 + Math.random() * 10; // [NEW] 밤 벌레는 자주, 낮 새는 가끔
    const outdoors = state.position.y > CONFIG.SEA_LEVEL - 2 && !state.isHeadInWater; // [NEW] 땅 위에 있을 때만
    if (outdoors && state.rainLevel < 0.3) playAmbient(audio); // [NEW] 비 올 때는 조용
  }
}

/**
 * [NEW] B 키: 음악을 끄고 켠다.
 * @returns {boolean} 켜졌으면 true
 */
export function toggleMusic() {
  state.isMusicOn = !state.isMusicOn;                     // [NEW] 뒤집고
  if (musicGain) musicGain.gain.setTargetAtTime(state.isMusicOn ? CONFIG.MUSIC_VOLUME : 0, musicGain.context.currentTime, 0.4); // [NEW] 부드럽게 크기를 바꿈
  if (state.isMusicOn) waitTime = Math.min(waitTime, 3);  // [NEW] 켜면 곧 한 곡 시작
  saveSettings();                                         // [NEW] 설정 저장
  return state.isMusicOn;                                 // [NEW] 결과를 돌려줍니다.
}
