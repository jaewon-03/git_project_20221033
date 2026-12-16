/**
 * boss-looks.js
 * 역할: 공허 용·공허 가오리·꼬마 가오리·보호 구슬의 모습을 상자로 만든다.
 * 사용처: mob-types.js의 build가 부른다.
 * NOTE: 모양과 이름은 직접 정했다. 상자만 조합했다.
 */

import { createBuilder } from './mob-looks.js'; // 몹 모습(mob-looks.js)에서 가져옵니다.

/** 공허 용의 색 재질을 만든다. */
function createDragonColors(material) {
  return {                                                      // 부위마다 색
    hide: material(0x2f5c8c),                              // 살갗 (남색)
    dark: material(0x213c68),                              // 날개 뼈·발 (짙은 남색)
    belly: material(0x9cc4cf),                             // 배 (옅은 하늘색)
    skin: material(0x7a5cc4),                              // 날개막 (보라)
    horn: material(0xe8dcc0),                              // 뿔·발톱 (상아색)
    glow: material(0x5af0d0, true),                        // 빛나는 수정과 눈 (청록)
  };
}

/** 용의 목 네 마디를 이어 붙인다. */
function buildDragonNeck(builder, body) {
  const { box, pivot } = builder;                               // 상자·관절 도구
  const { hide, glow } = builder.colors;                        // 쓸 색
  const neck = [];                                              // 목 마디
  let parent = body;                                            // 이어 붙일 곳
  for (let i = 0; i < 4; i++) {                                 // 네 마디
    const joint = pivot(parent, 0, i === 0 ? 0.3 : 0, i === 0 ? 1.5 : 0.62); // 앞 마디 끝에 이음
    box(joint, [0.82 - i * 0.08, 0.82 - i * 0.08, 0.78], hide, 0, 0, 0.32); // 점점 가늘게
    box(joint, [0.14, 0.34, 0.2], glow, 0, 0.5 - i * 0.03, 0.3).rotation.x = -0.45; // 목덜미 수정
    neck.push(joint);                                           // 목록에
    parent = joint;                                             // 다음은 여기에
  }
  return neck;                                                  // 움직일 마디
}

/** 용의 머리와 아래턱을 만든다. */
function buildDragonHead(builder, parent) {
  const { box, pivot } = builder;                               // 상자·관절 도구
  const { hide, dark, horn, glow } = builder.colors;            // 쓸 색
  const skull = pivot(parent, 0, 0.05, 0.75);                   // 머리
  box(skull, [0.95, 0.62, 0.9], hide, 0, 0.12, 0.35);           // 머리통
  box(skull, [0.62, 0.34, 0.85], hide, 0, 0.05, 1.15);          // 주둥이
  [-0.3, 0.3].forEach((x) => {                                  // 양쪽
    box(skull, [0.12, 0.14, 0.2], glow, x * 1.62, 0.22, 0.5);   // 빛나는 눈
    box(skull, [0.12, 0.1, 0.12], dark, x * 0.7, 0.24, 1.48);   // 콧구멍
    box(skull, [0.16, 0.16, 0.8], horn, x * 1.15, 0.55, -0.25).rotation.x = 0.5; // 뒤로 뻗은 뿔
    box(skull, [0.1, 0.1, 0.45], horn, x * 1.7, 0.1, -0.1).rotation.y = -x; // 볼의 작은 뿔
    box(skull, [0.06, 0.16, 0.06], horn, x * 0.8, -0.17, 1.45); // 송곳니
  });
  const jaw = pivot(skull, 0, -0.14, 0.7);                      // 아래턱 (벌어짐)
  box(jaw, [0.54, 0.16, 0.95], dark, 0, -0.06, 0.4);            // 턱
  return { skull, jaw };                                        // 움직일 머리와 턱
}

/**
 * 용의 한쪽 날개를 세 마디로 만든다.
 * @param {number} side - -1 왼쪽, 1 오른쪽
 */
function buildDragonWing(builder, body, side) {
  const { box, pivot } = builder;                               // 상자·관절 도구
  const { dark, skin, horn } = builder.colors;                  // 쓸 색
  const inner = pivot(body, side * 0.8, 0.5, 0.9);            // 어깨 마디
  box(inner, [2.1, 0.26, 0.3], dark, side * 1.05, 0.04, 0);   // 앞쪽 뼈
  box(inner, [2, 0.07, 2.3], skin, side * 1.05, 0, -1.2);     // 날개막
  const middle = pivot(inner, side * 2.1, 0, 0);              // 팔꿈치 마디
  box(middle, [1.9, 0.2, 0.24], dark, side * 0.95, 0.04, 0);  // 앞쪽 뼈
  box(middle, [1.8, 0.06, 1.95], skin, side * 0.95, 0, -1.02); // 날개막
  box(middle, [0.14, 0.14, 0.5], horn, side * 0.05, 0.05, 0.3); // 날개 발톱
  const outer = pivot(middle, side * 1.9, 0, 0);              // 끝 마디
  box(outer, [1.5, 0.14, 0.18], dark, side * 0.75, 0.04, 0);  // 앞쪽 뼈
  box(outer, [1.3, 0.05, 1.25], skin, side * 0.68, 0, -0.68); // 날개 끝막
  return { side, inner, middle, outer };                      // 움직일 마디
}

/** 용의 꼬리 일곱 마디와 끝의 수정을 만든다. */
function buildDragonTail(builder, body) {
  const { box, pivot } = builder;                               // 상자·관절 도구
  const { hide, glow } = builder.colors;                        // 쓸 색
  const tail = [];                                              // 꼬리 마디
  let parent = body;                                            // 몸에서 시작
  for (let i = 0; i < 7; i++) {                                 // 일곱 마디
    const joint = pivot(parent, 0, i === 0 ? 0.1 : 0, i === 0 ? -1.65 : -0.72); // 앞 마디 끝에 이음
    box(joint, [0.8 - i * 0.1, 0.7 - i * 0.085, 0.8], hide, 0, 0, -0.36); // 점점 가늘게
    if (i < 6) box(joint, [0.12, 0.3 - i * 0.02, 0.18], glow, 0, 0.45 - i * 0.05, -0.3).rotation.x = -0.45; // 꼬리 수정
    tail.push(joint);                                           // 목록에
    parent = joint;                                             // 다음은 여기에
  }
  box(parent, [0.5, 0.5, 0.5], glow, 0, 0, -0.85).rotation.set(0.6, 0, 0.8); // 꼬리 끝의 큰 수정
  return tail;                                                  // 움직일 마디
}

/** 용의 네 다리를 만든다. */
function buildDragonFeet(builder, body) {
  const { box, pivot } = builder;                               // 상자·관절 도구
  const { hide, dark, horn } = builder.colors;                  // 쓸 색
  const feet = [[-0.75, 0.95], [0.75, 0.95], [-0.7, -1.1], [0.7, -1.1]].map(([x, z]) => { // 네 다리
    const leg = pivot(body, x, -0.35, z);                       // 엉덩이·어깨 관절
    box(leg, [0.46, 1.1, 0.55], hide, 0, -0.5, 0);              // 다리
    box(leg, [0.5, 0.26, 0.8], dark, 0, -1.12, 0.14);           // 발
    [-0.15, 0.15].forEach((clawX) => box(leg, [0.1, 0.12, 0.2], horn, clawX, -1.18, 0.6)); // 발톱
    return leg;                                                 // 움직일 다리
  });
  return feet;                                                  // 움직일 다리
}

/** 공허 용 모양: 남색 몸, 긴 목과 꼬리, 보랏빛 날개막, 등을 따라 돋은 청록 수정, 네 다리 */
export function buildDragon() {
  const builder = createBuilder();                              // 상자 도구
  builder.colors = createDragonColors(builder.material);        // 부위마다 색
  const { group, materials, light, box, pivot } = builder;      // 자주 쓰는 것만 꺼냄
  const { hide, belly, glow } = builder.colors;                 // 쓸 색
  const body = pivot(group, 0, 1.9, 0);                         // 몸 (기울기를 주는 축)
  box(body, [1.5, 1.35, 3.4], hide, 0, 0, 0);                   // 몸통
  box(body, [1.1, 0.2, 3.1], belly, 0, -0.72, 0);               // 배 비늘
  box(body, [1.75, 1, 1.2], hide, 0, 0.05, 0.9);                // 떡 벌어진 어깨
  for (let i = 0; i < 4; i++) box(body, [0.22, 0.75 - i * 0.1, 0.3], glow, 0, 0.95 - i * 0.05, 1.2 - i * 0.85).rotation.x = -0.45; // 등의 수정 (뒤로 누움)
  const neck = buildDragonNeck(builder, body);                  // 목
  const { skull, jaw } = buildDragonHead(builder, neck[neck.length - 1]); // 목 끝에 머리
  const wings = [-1, 1].map((side) => buildDragonWing(builder, body, side)); // 양쪽 날개
  const tail = buildDragonTail(builder, body);                  // 꼬리
  const feet = buildDragonFeet(builder, body);                  // 네 다리
  return { group, materials, light, legs: [], arms: [], head: null, body, neck, skull, jaw, wings, tail, feet }; // 조각
}

/** 공허 가오리 모양: 납작한 몸, 세 마디 날개, 빛나는 점, 긴 꼬리 */
export function buildManta() {
  const { group, materials, light, material, box, pivot } = createBuilder(); // 상자 도구
  const back = material(0x232046);                              // 등 (남보라)
  const belly = material(0x8f88c8);                             // 배 (연보라)
  const glow = material(0x5af0d0, true);                        // 빛나는 점 (청록)
  const body = pivot(group, 0, 1, 0);                           // 몸 (기울기를 주는 축)
  box(body, [1.8, 0.7, 3.2], back, 0, 0.1, 0);                  // 등
  box(body, [1.5, 0.3, 2.8], belly, 0, -0.35, 0);               // 배
  const head = pivot(body, 0, 0, 1.6);                          // 머리
  box(head, [1.4, 0.55, 0.8], back, 0, 0.05, 0.35);             // 얼굴
  [-0.5, 0.5].forEach((x) => {                                  // 앞지느러미와 눈
    box(head, [0.2, 0.3, 0.9], back, x, -0.05, 1);              // 앞지느러미
    box(head, [0.16, 0.16, 0.06], glow, x * 1.1, 0.15, 0.77);   // 빛나는 눈
  });
  for (let i = 0; i < 5; i++) box(body, [0.22, 0.06, 0.22], glow, i % 2 ? 0.3 : -0.3, 0.48, 1.1 - i * 0.55); // 등의 별무늬
  const wings = [-1, 1].map((side) => {                         // 양쪽 날개
    const inner = pivot(body, side * 0.85, 0.05, 0.1);          // 안쪽 마디
    box(inner, [1.5, 0.3, 2.5], back, side * 0.75, 0, 0);       // 날개판
    box(inner, [1.3, 0.1, 2.1], belly, side * 0.75, -0.18, 0);  // 아래쪽
    const middle = pivot(inner, side * 1.5, 0, 0);              // 가운데 마디
    box(middle, [1.3, 0.22, 1.7], back, side * 0.65, 0, -0.15); // 날개판
    box(middle, [0.25, 0.05, 0.25], glow, side * 0.6, 0.13, 0); // 무늬
    const outer = pivot(middle, side * 1.3, 0, -0.2);           // 끝 마디
    box(outer, [1, 0.14, 0.9], back, side * 0.5, 0, -0.2);      // 날개 끝
    return { side, inner, middle, outer };                      // 움직일 마디
  });
  const tail = [];                                              // 꼬리 마디
  let parent = body;                                            // 이어 붙일 곳
  for (let i = 0; i < 5; i++) {                                 // 다섯 마디
    const joint = pivot(parent, 0, 0, i === 0 ? -1.6 : -0.9);   // 앞 마디 끝에 이음
    box(joint, [0.34 - i * 0.05, 0.28 - i * 0.04, 0.9], i === 4 ? glow : back, 0, 0, -0.45); // 점점 가늘게
    tail.push(joint);                                           // 목록에
    parent = joint;                                             // 다음은 여기에
  }
  return { group, materials, light, legs: [], arms: [], head: null, body, wings, tail }; // 조각
}

/** 꼬마 가오리 모양: 공허 가오리가 불러내는 작은 부하 */
export function buildMantaling() {
  const { group, materials, light, material, box, pivot } = createBuilder(); // 부품 상자
  const back = material(0x3b3670);                              // 등·빛
  const glow = material(0x5af0d0, true);                        // 스스로 빛나는 무늬
  const head = pivot(group, 0, 0.5, 0);                         // 몸 전체 (나를 바라봄)
  box(head, [0.5, 0.22, 0.8], back, 0, 0, 0);                   // 몸통
  [-0.14, 0.14].forEach((x) => box(head, [0.07, 0.07, 0.03], glow, x, 0.04, 0.41)); // 눈
  box(head, [0.07, 0.07, 0.6], back, 0, 0, -0.6);               // 꼬리
  const arms = [-1, 1].map((side) => {                          // 날개 둘
    const wing = pivot(head, side * 0.25, 0.02, 0);             // 어깨 관절
    box(wing, [0.6, 0.08, 0.55], back, side * 0.3, 0, 0);       // 날개 판
    box(wing, [0.08, 0.04, 0.4], glow, side * 0.6, 0.03, 0);    // 날개 끝 빛줄
    return wing;                                                // 만든 날개를 돌려줌
  });
  return { group, materials, light, legs: [], arms, head };     // 몹 모양
}

/** 가오리를 지키는 보호 구슬 모양: 빛나는 마름모와 둘레 고리 */
export function buildMantaOrb() {
  const { group, materials, light, material, box, pivot } = createBuilder(); // 부품 상자
  const core = pivot(group, 0, 0.45, 0);                        // 가운데
  box(core, [0.5, 0.5, 0.5], material(0x5af0d0, true), 0, 0, 0).rotation.set(0.6, 0.8, 0); // 빛나는 알맹이
  for (let i = 0; i < 4; i++) box(core, [0.14, 0.14, 0.14], material(0xffffff, true), Math.cos(i * Math.PI / 2) * 0.55, 0, Math.sin(i * Math.PI / 2) * 0.55); // 도는 조각
  return { group, materials, light, legs: [], arms: [], head: null, core }; // 몹 모양
}
