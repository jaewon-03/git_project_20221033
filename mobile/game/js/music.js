/**
 * music.js  새 파일
 * 역할: 배경 음악과 주변 소리. 음악 파일 없이 Web Audio로 그 자리에서 곡을 만들어 연주한다(직접 만든 음악, 저작권 걱정 없음).
 *       낮에는 밝은 장조 5음계, 밤에는 차분한 단조 5음계로 잔잔한 피아노 같은 곡을 만들고, 곡과 곡 사이에는 조용히 쉰다.
 *       낮에는 가끔 새소리, 밤에는 풀벌레 소리가 난다. B 키로 음악을 끄고 켠다.
 * 사용처: main.js(매 프레임), input.js(B 키)
 */

import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { state } from './state.js'; // 게임 상태(state.js)에서 가져옵니다.
import { getAudioParts } from './synth.js'; // 소리 만들기(synth.js)에서 가져옵니다.
import { isNight } from './sky.js'; // 낮과 밤(sky.js)에서 가져옵니다.
import { saveSettings } from './storage.js'; // 설정 저장(storage.js)에서 가져옵니다.

const DAY_SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];    // 낮: 장조 5음계 (반음 단위, 0이 으뜸음)
const NIGHT_SCALE = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22]; // 밤: 단조 5음계
const DAY_CHORDS = [[0, 4, 7], [-3, 0, 4], [5, 9, 12], [7, 11, 14]];   // 낮 화음 진행 (밝게 돌아옴)
const NIGHT_CHORDS = [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]];  // 밤 화음 진행 (어둡고 잔잔하게)
const DAY_ROOTS = [261.63, 293.66, 349.23];               // 낮 으뜸음 후보 (도·레·파)
const NIGHT_ROOTS = [220, 196, 246.94];                   // 밤 으뜸음 후보 (라·솔·시)
// 다른 세계의 곡 재료 (직접 정함). 지옥은 낮고 불안하게, 공허는 느리고 비어 있게
const WORLD_MUSIC = {
  hell: { scale: [0, 1, 4, 5, 7, 8, 12, 13, 16, 17], chords: [[0, 3, 7], [1, 5, 8], [0, 4, 7], [-2, 1, 5]], roots: [130.81, 146.83], tempo: 50 }, // 지옥
  void: { scale: [0, 2, 6, 7, 11, 12, 14, 18, 19, 23], chords: [[0, 7, 11], [2, 6, 9], [-3, 4, 7], [0, 6, 11]], roots: [174.61, 196], tempo: 46 }, // 공허의 섬
};

let bus = null;            // 음악 소리가 모이는 곳 (메아리로도 보냄)
let musicGain = null;      // 음악 전체 크기 (B 키로 0)
let waitTime = 8;          // 다음 곡까지 남은 시간(초). 처음엔 조금 뒤에 시작
let ambientTimer = 6;      // 다음 새소리·풀벌레 소리까지

/** 음악용 소리 길(크기 조절 + 메아리)을 처음 한 번 만든다. */
function setupMusic(audio) {
  const ctx = audio.context;                              // 소리 도구
  musicGain = ctx.createGain();                           // 음악 전체 크기
  musicGain.gain.value = state.isMusicOn ? CONFIG.MUSIC_VOLUME : 0; // 켜져 있으면 정한 크기
  bus = ctx.createGain();                                 // 음이 모이는 곳
  const echo = ctx.createDelay(1.5);                      // 메아리 (0.42초 뒤 다시 들림)
  echo.delayTime.value = 0.42;                            // 메아리 간격 0.42초
  const feedback = ctx.createGain();                      // 메아리가 다시 메아리로 (점점 작게)
  feedback.gain.value = 0.32;                             // 메아리가 다시 들리는 크기 (점점 작게)
  const soften = ctx.createBiquadFilter();                // 메아리를 부드럽게 (높은 소리 깎기)
  soften.type = 'lowpass';                                // 낮은 소리만 통과
  soften.frequency.value = 2000;                          // 소리 높이(진동수)
  bus.connect(musicGain);                                 // 원래 소리
  bus.connect(echo);                                      // 메아리로도 보내고
  echo.connect(soften).connect(feedback).connect(echo);   // 메아리가 돌며 작아짐
  soften.connect(musicGain);                              // 메아리 소리도 들리게
  musicGain.connect(audio.master);                        // 전체 소리(M 키)로 보냄
}

/** 음 하나를 친다. (부드러운 피아노 느낌: 빨리 커졌다 천천히 사라짐) */
function playNote(ctx, frequency, { start, duration, volume, wave = 'triangle' }) {
  const oscillator = ctx.createOscillator();              // 음 발생기
  oscillator.type = wave;                                 // 'triangle' 부드러움, 'sine' 맑음
  oscillator.frequency.value = frequency;                 // 높이
  const gain = ctx.createGain();                          // 크기 변화
  gain.gain.setValueAtTime(0.0001, start);                // 거의 0에서
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.02); // 빨리 커지고
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration); // 천천히 사라짐
  oscillator.connect(gain).connect(bus);                  // 음악 길로
  oscillator.start(start);                                // 소리를 냅니다.
  oscillator.stop(start + duration + 0.05);               // 정한 때에 소리를 멈춥니다.
}

/** 깔리는 화음 (천천히 커졌다 작아지는 맑은 소리) */
function playPad(ctx, frequencies, { start, duration }) {
  frequencies.forEach((frequency) => {                    // 화음의 음마다
    const oscillator = ctx.createOscillator();            // 음을 만드는 발생기
    oscillator.type = 'sine';                             // 맑은 소리
    oscillator.frequency.value = frequency;               // 소리 높이(진동수)
    const gain = ctx.createGain();                        // 소리 크기 조절기
    gain.gain.setValueAtTime(0, start);                   // 0에서
    gain.gain.linearRampToValueAtTime(0.035, start + duration * 0.4); // 천천히 커지고
    gain.gain.linearRampToValueAtTime(0, start + duration); // 천천히 사라짐
    oscillator.connect(gain).connect(bus);                // 소리 길을 연결합니다.
    oscillator.start(start);                              // 소리를 냅니다.
    oscillator.stop(start + duration + 0.05);             // 정한 때에 소리를 멈춥니다.
  });
}

/** 반음 수 → 주파수 (root에서 semitone만큼 올림) */
function toFrequency(root, semitone) {
  return root * 2 ** (semitone / 12);                     // 반음 하나 = 2의 12제곱근 배
}

/**
 * 곡 하나를 만들어 연주 예약한다. 화음 4개 × 2번(두 번째는 조금 바꿈), 멜로디는 5음계 안에서 이웃 음으로 걷는다.
 * @returns {number} 곡 길이(초)
 */
function playPiece(ctx) {
  const night = isNight();                                // 밤인지
  const other = WORLD_MUSIC[state.dimension];                   // 다른 세계면 그 세계 재료
  const scale = other ? other.scale : night ? NIGHT_SCALE : DAY_SCALE; // 음계
  const chords = other ? other.chords : night ? NIGHT_CHORDS : DAY_CHORDS; // 화음
  const roots = other ? other.roots : night ? NIGHT_ROOTS : DAY_ROOTS; // 으뜸음
  const root = roots[Math.floor(Math.random() * roots.length)]; // 이번 곡 으뜸음
  const beat = 60 / (other ? other.tempo : night ? 62 : 74);    // 한 박 길이
  const pieceStart = ctx.currentTime + 0.1;                    // 시작 시각
  let step = 2 + Math.floor(Math.random() * 3);           // 멜로디 시작 음 (음계 안 번호)
  let time = pieceStart;                                       // 지금 위치(시각)
  for (let round = 0; round < 2; round++) {               // 두 번 반복
    chords.forEach((chord) => {                           // 화음마다 4박
      playPad(ctx, chord.map((semitone) => toFrequency(root / 2, semitone)), { start: time, duration: beat * 4.4 }); // 한 옥타브 아래 화음
      playNote(ctx, toFrequency(root / 4, chord[0]), { start: time, duration: beat * 3.5, volume: 0.09, wave: 'sine' }); // 낮은 베이스 음
      for (let beatIndex = 0; beatIndex < 4; beatIndex++) {                       // 4박
        if (Math.random() < (round === 0 ? 0.65 : 0.75)) { // 박마다 음을 칠지 (쉼도 있음)
          step = Math.max(0, Math.min(scale.length - 1, step + [-2, -1, -1, 1, 1, 2, 0][Math.floor(Math.random() * 7)])); // 이웃 음으로 걸음
          const offset = Math.random() < 0.2 ? beat / 2 : 0; // 가끔 반 박 늦게 (엇박)
          const start = time + beatIndex * beat + offset;       // 이 음을 칠 시각
          playNote(ctx, toFrequency(root, scale[step]), { start, duration: beat * 2.2, volume: 0.11 }); // 멜로디
          if (Math.random() < 0.25) playNote(ctx, toFrequency(root, scale[step] + 12), { start, duration: beat * 1.2, volume: 0.03, wave: 'sine' }); // 가끔 한 옥타브 위 반짝임
        }
      }
      time += beat * 4;                                   // 다음 화음
    });
  }
  playNote(ctx, toFrequency(root, 0), { start: time, duration: beat * 5, volume: 0.1 });   // 마지막은 으뜸음으로 끝
  playPad(ctx, chords[0].map((semitone) => toFrequency(root / 2, semitone)), { start: time, duration: beat * 6 }); // 첫 화음으로 마무리
  return time - pieceStart + beat * 6;                         // 곡 길이
}

/** 다른 세계의 낮게 울리는 바람 소리를 낸다. */
function playWind(ctx, out) {
  const now = ctx.currentTime;                                // 지금 소리 시각
  const oscillator = ctx.createOscillator();                  // 소리 만들기
  oscillator.type = state.dimension === 'hell' ? 'sawtooth' : 'sine'; // 지옥은 거칠게, 공허는 맑게
  const base = state.dimension === 'hell' ? 48 + Math.random() * 14 : 300 + Math.random() * 220; // 높이
  oscillator.frequency.setValueAtTime(base, now);             // 시작 높이
  oscillator.frequency.linearRampToValueAtTime(base * 0.8, now + 2.6); // 천천히 내려감
  const soften = ctx.createBiquadFilter();                    // 부드럽게
  soften.type = 'lowpass';                                // 높은 소리를 깎음
  soften.frequency.value = state.dimension === 'hell' ? 180 : 900; // 지옥은 더 낮고 먹먹하게
  const gain = ctx.createGain();                              // 크기
  gain.gain.setValueAtTime(0, now);                           // 조용히 시작해서
  gain.gain.linearRampToValueAtTime(1.6, now + 1.1);          // 커졌다가
  gain.gain.linearRampToValueAtTime(0, now + 2.6);            // 사라짐
  oscillator.connect(soften).connect(gain).connect(out);      // 이어 붙임
  oscillator.start(now);                                      // 시작
  oscillator.stop(now + 2.7);                                 // 끝
}

/** 새소리를 두세 번 짧게 낸다. */
function playBirds(ctx, out) {
  const count = 2 + Math.floor(Math.random() * 3);      // 2~4번
  const base = 2200 + Math.random() * 900;              // 새마다 높이가 다름
  for (let i = 0; i < count; i++) {                           // 짧은 지저귐을 이어서
    const oscillator = ctx.createOscillator();          // 음을 만드는 발생기
    oscillator.type = 'sine';                           // 맑은 소리
    const start = ctx.currentTime + i * 0.13;                           // 짧은 간격
    oscillator.frequency.setValueAtTime(base, start);       // 낮은 데서
    oscillator.frequency.exponentialRampToValueAtTime(base * 1.45, start + 0.06); // 휙 올라감
    const gain = ctx.createGain();                      // 소리 크기 조절기
    gain.gain.setValueAtTime(0.0001, start);                // 거의 0에서 시작해
    gain.gain.exponentialRampToValueAtTime(1, start + 0.01); // 빠르게 커지고
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.08); // 천천히 사라집니다.
    oscillator.connect(gain).connect(out);              // 소리 길을 연결합니다.
    oscillator.start(start);                                // 소리를 냅니다.
    oscillator.stop(start + 0.1);                           // 정한 때에 소리를 멈춥니다.
  }
}

/** 귀뚜라미 소리를 세 번씩 두 묶음 낸다. */
function playCrickets(ctx, out) {
  for (let i = 0; i < 6; i++) {                               // 짧은 떨림 6번
    const oscillator = ctx.createOscillator();          // 음을 만드는 발생기
    oscillator.type = 'square';                         // 조금 거친 소리
    oscillator.frequency.value = 4300;                  // 아주 높게
    const start = ctx.currentTime + i * 0.07 + (i >= 3 ? 0.18 : 0);     // 세 번씩 두 묶음
    const gain = ctx.createGain();                      // 소리 크기 조절기
    gain.gain.setValueAtTime(0.0001, start);                // 거의 0에서 시작해
    gain.gain.exponentialRampToValueAtTime(0.25, start + 0.005); // 빠르게 커지고
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.04); // 천천히 사라집니다.
    oscillator.connect(gain).connect(out);              // 소리 길을 연결합니다.
    oscillator.start(start);                                // 소리를 냅니다.
    oscillator.stop(start + 0.05);                          // 정한 때에 소리를 멈춥니다.
  }
}

/** 낮에는 새소리, 밤에는 풀벌레 소리 (음악과 따로, 작게) */
function playAmbient(audio) {
  const ctx = audio.context;                              // 소리 도구
  const out = ctx.createGain();                           // 이번 소리 크기
  out.gain.value = 0.05;                                  // 아주 작게
  out.connect(audio.master);                              // 전체 소리로 (M 키로 꺼짐)
  if (state.dimension !== 'over') playWind(ctx, out);         // 다른 세계: 바람
  else if (!isNight()) playBirds(ctx, out);                   // 낮: 새소리
  else playCrickets(ctx, out);                                // 밤: 귀뚤귀뚤
}

/**
 * 음악을 진행한다. (매 프레임) 쉬는 시간이 끝나면 새 곡을 연주한다.
 * @param {number} dt - 흐른 시간(초)
 */
export function updateMusic(dt) {
  const audio = getAudioParts();                          // 소리 도구 (처음 클릭 전에는 없음)
  if (!audio || !state.isPlaying) return;                 // 아직 없거나 멈춤이면 끝
  if (!bus) setupMusic(audio);                            // 처음이면 소리 길을 만듦
  waitTime -= dt;                                         // 다음 곡까지
  if (waitTime <= 0) {                                    // 때가 되면
    const length = state.isMusicOn ? playPiece(audio.context) : 0; // 켜져 있으면 한 곡 연주
    waitTime = length + CONFIG.MUSIC_GAP_MIN + Math.random() * (CONFIG.MUSIC_GAP_MAX - CONFIG.MUSIC_GAP_MIN); // 곡 길이 + 쉬는 시간
  }
  ambientTimer -= dt;                                     // 주변 소리
  if (ambientTimer <= 0) {                                // 이 경우에만
    ambientTimer = isNight() ? 3 + Math.random() * 5 : 6 + Math.random() * 10; // 밤 벌레는 자주, 낮 새는 가끔
    const outdoors = (state.position.y > CONFIG.SEA_LEVEL - 2 || state.dimension !== 'over') && !state.isHeadInWater; // 땅 위인지 (다른 세계는 어디서나)
    if (outdoors && state.rainLevel < 0.3) playAmbient(audio); // 비 올 때는 조용
  }
}

/**
 * B 키: 음악을 끄고 켠다.
 * @returns {boolean} 켜졌으면 true
 */
export function toggleMusic() {
  state.isMusicOn = !state.isMusicOn;                     // 뒤집고
  if (musicGain) musicGain.gain.setTargetAtTime(state.isMusicOn ? CONFIG.MUSIC_VOLUME : 0, musicGain.context.currentTime, 0.4); // 부드럽게 크기를 바꿈
  if (state.isMusicOn) waitTime = Math.min(waitTime, 3);  // 켜면 곧 한 곡 시작
  saveSettings();                                         // 설정 저장
  return state.isMusicOn;                                 // 결과를 돌려줍니다.
}
