/**
 * effect-sounds.js
 * 역할: 효과음마다 어떤 음과 잡음을 겹칠지 적어 둔 표. (소리 이름 → 소리를 내는 함수)
 * 사용처: audio.js의 playEffect(이름, 크기)가 이 표에서 찾아 부른다. 새 효과음은 여기에 한 칸 더하면 된다.
 * NOTE: scale은 크기 배수다. 멀리서 나는 소리는 1보다 작다.
 */

import { playNoise, playTone } from './synth.js'; // 소리 만들기(synth.js)에서 가져옵니다.

/** 상자 뚜껑: 나무 경첩이 끼익 하고 탁 부딪힌다. */
function playChestLid(isOpening, scale) {
  playTone({ wave: 'sawtooth', from: isOpening ? 160 : 240, to: isOpening ? 240 : 140, duration: 0.22, volume: 0.07 * scale }); // 경첩 끼익
  playNoise({ type: 'bandpass', frequency: 500, q: 1.5, duration: 0.08, volume: 0.25 * scale, delay: isOpening ? 0 : 0.15 }); // 나무 탁
}

/** 문: 경첩이 끼익 하고 탁 닫힌다. */
function playDoorHinge(isOpening, scale) {
  playTone({ wave: 'sawtooth', from: 300, to: isOpening ? 420 : 220, duration: 0.18, volume: 0.05 * scale }); // 경첩 소리
  playNoise({ type: 'bandpass', frequency: 650, q: 2, duration: 0.07, volume: 0.28 * scale, delay: 0.12 }); // 닫히는 탁
}

// 소리 이름 → 소리를 내는 함수
export const EFFECT_SOUNDS = {
  // 주민의 흠~
  villagerHum(scale) {
    const base = 170 + Math.random() * 50; // 매번 조금 다른 높이
    playTone({ wave: 'triangle', from: base, to: base * 1.25, duration: 0.16, volume: 0.2 * scale }); // 부드러운 음
    playTone({ wave: 'triangle', from: base * 1.2, to: base * 0.85, duration: 0.26, volume: 0.2 * scale, delay: 0.15 }); // 부드러운 음
  },
  // 짤랑
  trade(scale) {
    playTone({ wave: 'sine', from: 1250, to: 1300, duration: 0.12, volume: 0.16 * scale }); // 맑은 음
    playTone({ wave: 'sine', from: 1680, to: 1720, duration: 0.2, volume: 0.16 * scale, delay: 0.08 }); // 맑은 음
  },
  // 텅
  shieldBlock(scale) {
    playTone({ wave: 'square', from: 240, to: 130, duration: 0.13, volume: 0.2 * scale }); // 딱딱한 음
    playNoise({ type: 'bandpass', frequency: 1900, q: 2.5, duration: 0.12, volume: 0.4 * scale }); // 가운데 높이 잡음
  },
  // 보글보글
  potion(scale) {
    [0, 0.09, 0.18].forEach((delay, i) => playTone({ wave: 'sine', from: 420 + i * 190, to: 700 + i * 210, duration: 0.16, volume: 0.14 * scale, delay })); // 시간 차를 두고 맑은 음
  },
  // 퐁
  fishBite(scale) {
    playNoise({ type: 'lowpass', frequency: 1100, duration: 0.16, volume: 0.4 * scale }); // 낮고 둔한 잡음
    playTone({ wave: 'sine', from: 700, to: 320, duration: 0.14, volume: 0.22 * scale }); // 맑은 음
  },
  // 슝
  starShoot(scale) {
    playTone({ wave: 'triangle', from: 900, to: 1800, duration: 0.18, volume: 0.16 * scale }); // 부드러운 음
    playNoise({ type: 'highpass', frequency: 3500, duration: 0.12, volume: 0.12 * scale }); // 높고 날카로운 잡음
  },
  // 팡
  starHit(scale) {
    playTone({ wave: 'sine', from: 1500, to: 500, duration: 0.25, volume: 0.2 * scale }); // 맑은 음
    playNoise({ type: 'bandpass', frequency: 2400, q: 1, duration: 0.18, volume: 0.28 * scale }); // 가운데 높이 잡음
  },
  // 별비 예고
  starCharge(scale) {
    [0, 0.12, 0.24, 0.36].forEach((delay, i) => playTone({ wave: 'sine', from: 900 + i * 160, to: 980 + i * 160, duration: 0.14, volume: 0.1 * scale, delay })); // 시간 차를 두고 맑은 음
  },
  // 휙휙휙
  boomerang(scale) {
    [0, 0.11, 0.22].forEach((delay) => playNoise({ type: 'bandpass', frequency: 800, q: 1.4, duration: 0.09, volume: 0.26 * scale, delay })); // 시간 차를 두고 가운데 높이 잡음
  },
  // 슈우우웅
  meteorFall(scale) {
    playTone({ wave: 'sawtooth', from: 900, to: 110, duration: 3.2, volume: 0.1 * scale }); // 거친 음
    playNoise({ type: 'bandpass', frequency: 600, q: 0.8, duration: 3.2, volume: 0.22 * scale }); // 가운데 높이 잡음
  },
  // 도미솔도 (목표 달성)
  goal(scale) {
    [523, 659, 784, 1047].forEach((note, i) => playTone({ wave: 'triangle', from: note, to: note, duration: 0.24, volume: 0.16 * scale, delay: i * 0.1 })); // 시간 차를 두고 부드러운 음
  },
  // 날개 돌풍
  gust(scale) {
    playNoise({ type: 'lowpass', frequency: 520, duration: 0.8, volume: 0.6 * scale }); // 낮고 둔한 잡음
    playTone({ wave: 'sine', from: 160, to: 60, duration: 0.6, volume: 0.24 * scale }); // 맑은 음
  },
  // 숨결
  breath(scale) {
    playNoise({ type: 'bandpass', frequency: 1000, q: 0.5, duration: 0.5, volume: 0.32 * scale }); // 가운데 높이 잡음
  },
  // 숨 들이쉬기
  bossInhale(scale) {
    playTone({ wave: 'sawtooth', from: 70, to: 210, duration: 0.9, volume: 0.16 * scale }); // 거친 음
  },
  // 돌진 준비
  mantaCharge(scale) {
    playTone({ wave: 'triangle', from: 110, to: 420, duration: 0.9, volume: 0.22 * scale }); // 부드러운 음
  },
  // 쌔앵
  mantaDash(scale) {
    playTone({ wave: 'sawtooth', from: 420, to: 90, duration: 0.5, volume: 0.18 * scale }); // 거친 음
    playNoise({ type: 'bandpass', frequency: 900, q: 0.7, duration: 0.5, volume: 0.42 * scale }); // 가운데 높이 잡음
  },
  // 내가 맞음: 거친 '윽'
  hurt(scale) {
    playTone({ wave: 'sawtooth', from: 330, to: 160, duration: 0.2, volume: 0.32 * scale }); // 거친 음
    playNoise({ type: 'lowpass', frequency: 700, duration: 0.12, volume: 0.25 * scale }); // 낮고 둔한 잡음
  },
  // 좀비가 맞음: 낮은 '꾸웩'
  zombieHurt(scale) {
    playTone({ wave: 'square', from: 170, to: 85, duration: 0.22, volume: 0.22 * scale }); // 딱딱한 음
    playNoise({ type: 'bandpass', frequency: 900, q: 1.2, duration: 0.1, volume: 0.25 * scale }); // 퍽
  },
  // 좀비가 쓰러짐: 길게 낮아지는 소리 + 펑
  zombieDeath(scale) {
    playTone({ wave: 'sawtooth', from: 140, to: 45, duration: 0.6, volume: 0.25 * scale }); // 거친 음
    playNoise({ type: 'lowpass', frequency: 500, duration: 0.35, volume: 0.35 * scale }); // 낮고 둔한 잡음
  },
  // 좀비 신음: 낮게 흔들리는 '으어어'
  zombieGroan(scale) {
    playTone({ wave: 'sawtooth', from: 95 + Math.random() * 20, to: 70, duration: 0.9, volume: 0.12 * scale }); // 거친 음
    playTone({ wave: 'triangle', from: 101, to: 74, duration: 0.9, volume: 0.1 * scale }); // 살짝 다른 높이를 겹쳐 웅웅거리게
  },
  // 물에 풍덩
  splash(scale) {
    playNoise({ type: 'lowpass', frequency: 1400, duration: 0.45, volume: 0.4 * scale }); // 낮고 둔한 잡음
  },
  // 블록 주움: 짧게 올라가는 '뽁'
  pickup(scale) {
    playTone({ wave: 'sine', from: 620, to: 1150, duration: 0.07, volume: 0.12 * scale }); // 맑은 음
  },
  // 활 쏘기: 시위가 튕기는 '팅' + 바람 소리
  bowShoot(scale) {
    playTone({ wave: 'triangle', from: 420, to: 180, duration: 0.18, volume: 0.25 * scale }); // 부드러운 음
    playNoise({ type: 'highpass', frequency: 2200, duration: 0.12, volume: 0.12 * scale }); // 높고 날카로운 잡음
  },
  // 화살이 블록에 박힘: 짧은 '탁'
  arrowHit(scale) {
    playNoise({ type: 'bandpass', frequency: 1200, q: 2, duration: 0.07, volume: 0.3 * scale }); // 가운데 높이 잡음
  },
  // 활 당기기: 낮게 끼익
  bowDraw(scale) {
    playTone({ wave: 'sawtooth', from: 90, to: 140, duration: 0.35, volume: 0.05 * scale }); // 거친 음
  },
  // 허공에 휘두름: 짧은 '슉'
  swing(scale) {
    playNoise({ type: 'highpass', frequency: 1800, duration: 0.07, volume: 0.08 * scale }); // 높고 날카로운 잡음
  },
  // 해골 궁수: 뼈가 달그락
  skeletonRattle(scale) {
    for (let i = 0; i < 4; i++) playNoise({ type: 'bandpass', frequency: 2400, q: 4, duration: 0.04, volume: 0.16 * scale, delay: i * 0.07 }); // 짧은 딸깍 네 번
  },
  // 해골이 맞음: 마른 '딱'
  skeletonHurt(scale) {
    playNoise({ type: 'bandpass', frequency: 1900, q: 3, duration: 0.1, volume: 0.3 * scale }); // 딱딱한 껍질 부딪히는 소리
    playTone({ wave: 'square', from: 520, to: 260, duration: 0.1, volume: 0.1 * scale }); // 짧게 내려가는 음
  },
  // 거미: 쉬익
  spiderHiss(scale) {
    playNoise({ type: 'highpass', frequency: 3200, duration: 0.5, volume: 0.1 * scale }); // 쉬익 하는 잡음
  },
  // 거미가 맞음: 날카로운 '찍'
  spiderHurt(scale) {
    playTone({ wave: 'sawtooth', from: 900, to: 400, duration: 0.15, volume: 0.15 * scale }); // 날카롭게 내려가는 음
    playNoise({ type: 'highpass', frequency: 2500, duration: 0.12, volume: 0.15 * scale }); // 까슬한 잡음을 더함
  },
  // 돼지: 꿀꿀 (짧은 낮은 소리 두 번)
  pigOink(scale) {
    [0, 0.16].forEach((delay) => playTone({ wave: 'sawtooth', from: 210, to: 150, duration: 0.1, volume: 0.13 * scale, delay })); // 시간 차를 두고 여러 번 냅니다.
  },
  // 닭: 꼬꼭 (높고 짧게)
  chickenCluck(scale) {
    [0, 0.12, 0.2].forEach((delay, i) => playTone({ wave: 'square', from: 900 + i * 120, to: 700, duration: 0.05, volume: 0.07 * scale, delay })); // 시간 차를 두고 여러 번 냅니다.
  },
  // 양: 메에 (흔들리는 소리)
  sheepBaa(scale) {
    playTone({ wave: 'sawtooth', from: 420, to: 380, duration: 0.55, volume: 0.1 * scale }); // 낮게 길게 우는 소리
    playTone({ wave: 'sawtooth', from: 432, to: 372, duration: 0.55, volume: 0.08 * scale }); // 살짝 다른 높이를 겹쳐 떨리게
  },
  // 동물이 맞음: 짧게 높아지는 '끽'
  animalHurt(scale) {
    playTone({ wave: 'triangle', from: 480, to: 760, duration: 0.14, volume: 0.2 * scale }); // 위로 올라가는 짧은 음
  },
  // 쓰러짐: '펑' 연기
  mobDeath(scale) {
    playNoise({ type: 'lowpass', frequency: 700, duration: 0.4, volume: 0.35 * scale }); // 낮은 쿵 소리
  },
  // 먹는 중: 우물우물
  eat(scale) {
    playNoise({ type: 'bandpass', frequency: 1100, q: 1.5, duration: 0.09, volume: 0.22 * scale }); // 짧은 바스락 소리
  },
  // 다 먹음: 꺽
  burp(scale) {
    playTone({ wave: 'sawtooth', from: 120, to: 80, duration: 0.25, volume: 0.15 * scale }); // 낮게 떨어지는 음
  },
  // 도구가 부서짐: 쨍그랑
  toolBreak(scale) {
    playNoise({ type: 'highpass', frequency: 3000, duration: 0.3, volume: 0.3 * scale }); // 치익 하는 잡음
    playTone({ wave: 'square', from: 1200, to: 500, duration: 0.25, volume: 0.1 * scale }); // 높은 데서 떨어지는 음
  },
  // 만들기: 통통 두드림
  craft(scale) {
    [0, 0.1].forEach((delay) => playNoise({ type: 'bandpass', frequency: 700, q: 2, duration: 0.07, volume: 0.3 * scale, delay })); // 시간 차를 두고 여러 번 냅니다.
  },
  // 굽기: 불이 화르르
  smelt(scale) {
    playNoise({ type: 'lowpass', frequency: 1200, duration: 0.5, volume: 0.25 * scale }); // 둔한 잡음
  },
  // 가방 칸 누름: 딸깍
  click(scale) {
    playTone({ wave: 'sine', from: 1300, to: 1000, duration: 0.03, volume: 0.06 * scale }); // 아주 짧은 딸깍 음
  },
  // 햇빛에 타는 소리: 치익
  fizz(scale) {
    playNoise({ type: 'highpass', frequency: 4000, duration: 0.25, volume: 0.1 * scale }); // 가는 쉬익 소리
  },
  // 천둥: 우르릉 (낮은 잡음 길게)
  thunder(scale) {
    playNoise({ type: 'lowpass', frequency: 180, duration: 2.8, volume: 0.9 * scale }); // 낮게 길게
    playNoise({ type: 'lowpass', frequency: 420, duration: 0.6, volume: 0.6 * scale }); // 처음 '쾅'
  },
  // 경험치 구슬: 맑게 띵 (높이를 조금씩 바꿔 반짝이게)
  xp(scale) {
    const pitch = 900 + Math.random() * 500; // 매번 조금 다른 높이
    playTone({ wave: 'sine', from: pitch, to: pitch * 1.5, duration: 0.09, volume: 0.09 * scale }); // 짧게 올라가는 음
  },
  // 레벨 업: 세 음이 차례로 올라감
  levelUp(scale) {
    [523, 659, 784].forEach((note, i) => playTone({ wave: 'triangle', from: note, to: note, duration: 0.18, volume: 0.14 * scale, delay: i * 0.09 })); // 도·미·솔
  },
  // 상자를 엶
  chestOpen(scale) {
    playChestLid(true, scale); // 여는 소리
  },
  // 상자를 닫음
  chestClose(scale) {
    playChestLid(false, scale); // 닫는 소리
  },
  // 문을 엶
  doorOpen(scale) {
    playDoorHinge(true, scale); // 여는 소리
  },
  // 문을 닫음
  doorClose(scale) {
    playDoorHinge(false, scale); // 닫는 소리
  },
  // 갑옷 입기: 철컥
  armorEquip(scale) {
    playNoise({ type: 'bandpass', frequency: 2600, q: 3, duration: 0.06, volume: 0.22 * scale }); // 금속 부딪힘
    playNoise({ type: 'bandpass', frequency: 1800, q: 3, duration: 0.06, volume: 0.18 * scale, delay: 0.07 }); // 한 번 더 철컥
  },
  // 소: 음머 (낮게 길게)
  cowMoo(scale) {
    playTone({ wave: 'sawtooth', from: 150, to: 120, duration: 0.8, volume: 0.12 * scale }); // 낮은 울음
    playTone({ wave: 'triangle', from: 154, to: 116, duration: 0.8, volume: 0.08 * scale }); // 겹쳐서 굵게
  },
  // 괭이질: 흙을 사각
  till(scale) {
    playNoise({ type: 'lowpass', frequency: 900, duration: 0.14, volume: 0.3 * scale }); // 흙 긁는 소리
  },
  // 폭발: 낮은 쿵 + 부서지는 잡음
  explosion(scale) {
    playTone({ wave: 'sine', from: 120, to: 32, duration: 0.7, volume: 0.8 * scale }); // 낮은 울림
    playNoise({ type: 'lowpass', frequency: 500, duration: 1.1, volume: 0.9 * scale }); // 쿠웅
    playNoise({ type: 'bandpass', frequency: 1800, duration: 0.25, volume: 0.45 * scale }); // 파편
  },
  // 심지 타는 소리: 치이익
  fuse(scale) {
    playNoise({ type: 'highpass', frequency: 3600, duration: 1.2, volume: 0.16 * scale }); // 높은 잡음
  },
  // 폭탄 버섯이 맞음: 통통한 소리
  boomcapHurt(scale) {
    playTone({ wave: 'sine', from: 300, to: 190, duration: 0.14, volume: 0.3 * scale }); // 맑은 음
    playNoise({ type: 'lowpass', frequency: 900, duration: 0.1, volume: 0.2 * scale }); // 낮고 둔한 잡음
  },
  // 폭탄 버섯이 걷는 소리: 푹푹
  boomcapIdle(scale) {
    [0, 0.22].forEach((delay) => playNoise({ type: 'lowpass', frequency: 420, duration: 0.12, volume: 0.16 * scale, delay })); // 시간 차를 두고 낮고 둔한 잡음
  },
  // 마법부여: 올라가는 맑은 소리
  enchant(scale) {
    [392, 494, 587, 784, 988].forEach((note, i) => playTone({ wave: 'sine', from: note, to: note * 1.02, duration: 0.35, volume: 0.12 * scale, delay: i * 0.07 })); // 시간 차를 두고 맑은 음
  },
  // 문이 열림: 낮은 울림이 올라감
  portalOpen(scale) {
    [0, 0.18, 0.36].forEach((delay, i) => playTone({ wave: 'sine', from: 110 * (i + 1), to: 220 * (i + 1), duration: 1.1, volume: 0.22 * scale, delay })); // 세 겹
    playNoise({ type: 'bandpass', frequency: 600, q: 3, duration: 1.3, volume: 0.25 * scale }); // 바람
  },
  // 문 안에 들어섬
  portalHum(scale) {
    playTone({ wave: 'sine', from: 90, to: 320, duration: 2.4, volume: 0.22 * scale }); // 점점 높아짐
    playTone({ wave: 'triangle', from: 93, to: 331, duration: 2.4, volume: 0.1 * scale }); // 살짝 어긋난 소리
  },
  // 다른 세계에 도착
  portalTravel(scale) {
    playTone({ wave: 'sine', from: 700, to: 80, duration: 1.2, volume: 0.28 * scale }); // 쑥 내려감
    playNoise({ type: 'lowpass', frequency: 900, duration: 1, volume: 0.3 * scale }); // 휘익
  },
  // 순간 이동
  teleport(scale) {
    playTone({ wave: 'sine', from: 1200, to: 260, duration: 0.2, volume: 0.2 * scale }); // 슉
    playTone({ wave: 'sine', from: 300, to: 900, duration: 0.16, volume: 0.12 * scale, delay: 0.1 }); // 톡
  },
  // 별의 눈을 끼움
  eyePlace(scale) {
    playNoise({ type: 'bandpass', frequency: 1700, q: 3, duration: 0.06, volume: 0.3 * scale }); // 딸깍
    [880, 1318].forEach((note, i) => playTone({ wave: 'sine', from: note, to: note, duration: 0.5, volume: 0.12 * scale, delay: 0.05 + i * 0.08 })); // 맑은 울림
  },
  // 점화석
  lighter(scale) {
    playNoise({ type: 'highpass', frequency: 3600, duration: 0.05, volume: 0.35 * scale }); // 탁
    playNoise({ type: 'bandpass', frequency: 1100, duration: 0.22, volume: 0.18 * scale, delay: 0.05 }); // 화륵
  },
  // 불덩이·별똥
  ballShoot(scale) {
    playNoise({ type: 'bandpass', frequency: 800, q: 1.2, duration: 0.3, volume: 0.35 * scale }); // 화륵
    playTone({ wave: 'sawtooth', from: 260, to: 90, duration: 0.25, volume: 0.1 * scale }); // 낮은 소리
  },
  // 도깨비
  goblinGrunt(scale) {
    [0, 0.2].forEach((delay, i) => playTone({ wave: 'sawtooth', from: 130 - i * 25, to: 95 - i * 15, duration: 0.17, volume: 0.15 * scale, delay })); // 흐흠
  },
  // 도깨비가 아픔
  goblinHurt(scale) {
    playTone({ wave: 'square', from: 210, to: 110, duration: 0.2, volume: 0.18 * scale }); // 억
  },
  // 불씨 정령
  emberHum(scale) {
    playNoise({ type: 'bandpass', frequency: 420, q: 2, duration: 0.9, volume: 0.16 * scale }); // 타닥
    playTone({ wave: 'triangle', from: 180, to: 240, duration: 0.8, volume: 0.06 * scale }); // 웅
  },
  // 불씨 정령이 아픔
  emberHurt(scale) {
    playNoise({ type: 'highpass', frequency: 2400, duration: 0.2, volume: 0.22 * scale }); // 치직
    playTone({ wave: 'square', from: 640, to: 300, duration: 0.15, volume: 0.08 * scale }); // 삑
  },
  // 용암 방울
  blobSquish(scale) {
    playNoise({ type: 'lowpass', frequency: 520, duration: 0.16, volume: 0.35 * scale }); // 철퍽
    playTone({ wave: 'sine', from: 170, to: 80, duration: 0.14, volume: 0.2 * scale }); // 물컹
  },
  // 그림자 방랑자
  wandererHum(scale) {
    playTone({ wave: 'sine', from: 210, to: 170, duration: 1.1, volume: 0.09 * scale }); // 낮은 콧노래
    playTone({ wave: 'sine', from: 316, to: 250, duration: 1.1, volume: 0.05 * scale }); // 겹친 소리
  },
  // 방랑자가 아픔
  wandererHurt(scale) {
    playTone({ wave: 'sine', from: 820, to: 380, duration: 0.22, volume: 0.18 * scale }); // 휘익
  },
  // 방랑자가 화냄
  wandererAngry(scale) {
    playTone({ wave: 'sawtooth', from: 240, to: 980, duration: 0.7, volume: 0.16 * scale }); // 높아지는 비명
    playNoise({ type: 'bandpass', frequency: 1500, q: 2, duration: 0.7, volume: 0.18 * scale }); // 거친 숨
  },
  // 공허 용의 울음 (낮게 으르렁)
  bossRoar(scale) {
    playTone({ wave: 'sine', from: 160, to: 70, duration: 1.8, volume: 0.4 * scale }); // 깊은 울림
    playTone({ wave: 'triangle', from: 330, to: 120, duration: 1.5, volume: 0.16 * scale, delay: 0.1 }); // 위쪽 소리
    playTone({ wave: 'sawtooth', from: 95, to: 42, duration: 1.4, volume: 0.2 * scale }); // 으르렁거리는 낮은 소리
  },
  // 보스가 아픔
  bossHurt(scale) {
    playTone({ wave: 'triangle', from: 300, to: 130, duration: 0.35, volume: 0.3 * scale }); // 짧은 울음
  },
  // 숨 방울이 줄어듦: 뽀글
  bubble(scale) {
    playTone({ wave: 'sine', from: 500, to: 900, duration: 0.06, volume: 0.06 * scale }); // 짧게 올라가는 음
  },
};
