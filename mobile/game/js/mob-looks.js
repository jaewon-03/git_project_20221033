/**
 * mob-looks.js
 * 역할: 몬스터·동물의 모습을 상자 몇 개로 만든다.
 * 사용처: mob-types.js의 build, boss-looks.js·villagers.js가 createBuilder()를 쓴다.
 * PERF: 상자 모양(geometry)은 크기별로 한 번만 만들어 모두 같이 쓴다.
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { ITEM_ID } from './items.js'; // 물건(items.js)에서 가져옵니다.
import { buildItemGeometry, toolMaterial } from './item-models.js'; // 물건 입체 모양(item-models.js)에서 가져옵니다.
import { createLightUniform, useEntityLight } from './light-shader.js'; // 빛 재질(light-shader.js)에서 가져옵니다.

const boxCache = new Map();                 // 크기 → 상자 모양 (한 번 만들면 다시 씀)

// ----- 모습 만들기 (발 위치가 원점, 얼굴이 +z 쪽) -----

/** 크기별 상자 모양을 한 번만 만든다. */
function getBox(width, height, depth) {
  const key = `${width},${height},${depth}`;                              // 크기 이름표
  if (!boxCache.has(key)) boxCache.set(key, new THREE.BoxGeometry(width, height, depth)); // 처음이면 만듭니다.
  return boxCache.get(key);                                               // 결과를 돌려줍니다.
}

/** 모습 만들기 도구: 재질을 몹마다 만들어 목록에 모으고, 상자를 붙인다. */
export function createBuilder() {
  const group = new THREE.Group();                                        // 몹 전체 묶음
  const materials = [];                                                   // 이 몹의 재질 (빨갛게·dispose 하려고 모음)
  const light = createLightUniform();                          // 이 몹이 서 있는 자리의 빛 (몹마다 하나)
  const material = (color, glow = false) => {                             // 재질 하나
    const made = glow ? new THREE.MeshBasicMaterial({ color }) : new THREE.MeshLambertMaterial({ color }); // 눈은 빛나게(빛 영향 없음)
    if (!glow) useEntityLight(made, light);                     // 빛나는 눈만 빼고 자리의 빛을 받습니다.
    materials.push(made);                                                 // 모아 두고
    return made;                                                          // 결과를 돌려줍니다.
  };
  const box = (parent, size, color, x, y, z) => {                         // 상자 하나 붙이기
    const mesh = new THREE.Mesh(getBox(...size), typeof color === 'number' ? material(color) : color); // 색이나 재질로
    mesh.position.set(x, y, z);                                           // 위치
    parent.add(mesh);                                                     // 붙이고
    return mesh;                                                          // 결과를 돌려줍니다.
  };
  const pivot = (parent, x, y, z) => {                                    // 돌아가는 축(어깨·엉덩이)
    const joint = new THREE.Group();                                      // 관절(돌아가는 축)
    joint.position.set(x, y, z);                                          // 관절 자리
    parent.add(joint);                                                    // 몸에 붙입니다.
    return joint;                                                         // 결과를 돌려줍니다.
  };
  return { group, materials, light, material, box, pivot };                      // 결과를 돌려줍니다.
}

/** 좀비: 초록 피부, 낡은 갈색 웃옷, 노란 눈, 팔을 앞으로 내밂 */
export function buildZombie() {
  const { group, materials, light, material, box, pivot } = createBuilder();     // 상자 만들기 도구
  const skin = material(0x7d9a6a);                                        // 피부
  const pants = material(0x3b3f4a);                                       // 바지
  const legs = [-0.13, 0.13].map((x) => {                               // 다리 둘
    const leg = pivot(group, x, 0.7, 0);                                // 엉덩이 관절
    box(leg, [0.22, 0.7, 0.22], pants, 0, -0.35, 0);                    // 바지
    return leg;                                                         // 만든 다리를 돌려줌
  });
  box(group, [0.5, 0.7, 0.28], 0x6b4f3a, 0, 1.05, 0);                     // 몸통 (웃옷)
  const head = pivot(group, 0, 1.4, 0);                                   // 목 관절 (머리가 따로 돌아 플레이어를 봄)
  box(head, [0.5, 0.5, 0.5], skin, 0, 0.25, 0);                           // 머리 목 관절에 붙임
  const eye = material(0xffd23a, true);                                   // 빛나는 노란 눈
  [-0.11, 0.11].forEach((x) => box(head, [0.1, 0.07, 0.02], eye, x, 0.3, 0.26)); // 눈 둘 머리와 같이 움직임
  const arms = [-0.36, 0.36].map((x) => {                               // 팔 둘
    const arm = pivot(group, x, 1.35, 0);                               // 어깨 관절
    box(arm, [0.22, 0.7, 0.22], skin, 0, -0.35, 0);                     // 팔 살색
    return arm;                                                         // 만든 팔을 돌려줌
  });
  return { group, materials, light, legs, arms, head };                          // 결과를 돌려줍니다. 머리도
}

/** 폭탄 버섯: 크림색 기둥 몸에 점박이 빨간 갓, 짧은 발 두 개 */
export function buildBoomcap() {
  const { group, materials, light, material, box, pivot } = createBuilder(); // 조립 도구
  const stem = material(0xeadfc6);                              // 기둥 색
  const cap = material(0xc0392b);                               // 갓 색
  const dots = material(0xfff4dc);                              // 점 색
  const legs = [-0.14, 0.14].map((x) => {                               // 짧은 발
    const leg = pivot(group, x, 0.2, 0);                                // 낮은 관절
    box(leg, [0.2, 0.2, 0.26], 0x8a6a4c, 0, -0.1, 0.02);                // 발
    return leg;                                                         // 만든 다리를 돌려줌
  });
  box(group, [0.44, 0.6, 0.44], stem, 0, 0.5, 0);               // 기둥 몸
  const head = pivot(group, 0, 0.78, 0);                        // 갓이 붙는 자리 (까딱거림)
  box(head, [0.86, 0.24, 0.86], cap, 0, 0.12, 0);               // 넓은 갓
  box(head, [0.6, 0.18, 0.6], cap, 0, 0.32, 0);                 // 갓 윗단
  box(head, [0.16, 0.1, 0.16], 0x4a3a2c, 0, 0.45, 0);           // 심지
  [[0.28, 0.14, 0.43], [-0.22, 0.1, 0.43], [0.43, 0.12, -0.1], [-0.43, 0.14, 0.12], [0.1, 0.12, -0.43]].forEach(([x, y, z]) => box(head, [Math.abs(x) > 0.4 ? 0.03 : 0.14, 0.12, Math.abs(z) > 0.4 ? 0.03 : 0.14], dots, x, y, z)); // 옆면 점
  [[0.14, 0.42, 0.12], [-0.16, 0.42, -0.1]].forEach(([x, y, z]) => box(head, [0.14, 0.02, 0.14], dots, x, y, z)); // 윗면 점
  const eye = material(0x2a2030);                               // 눈
  [-0.1, 0.1].forEach((x) => box(group, [0.08, 0.14, 0.02], eye, x, 0.58, 0.225)); // 세로로 긴 눈
  box(group, [0.12, 0.04, 0.02], eye, 0, 0.42, 0.225);          // 작은 입
  return { group, materials, light, legs, arms: [], head, headLimit: 0.5, fuse: 0 }; // fuse: 부푼 시간
}

/** 해골 궁수: 가는 뼈, 남색 낡은 두건, 푸른 눈빛, 활을 듦 */
export function buildSkeleton() {
  const { group, materials, light, material, box, pivot } = createBuilder();     // 상자 만들기 도구
  const bone = material(0xd8d6cc);                                        // 뼈색
  const legs = [-0.1, 0.1].map((x) => {                                 // 가는 다리
    const leg = pivot(group, x, 0.7, 0);                                // 엉덩이 관절
    box(leg, [0.12, 0.7, 0.12], bone, 0, -0.35, 0);                     // 가는 뼈
    return leg;                                                         // 만든 다리를 돌려줌
  });
  box(group, [0.42, 0.7, 0.2], bone, 0, 1.05, 0);                         // 갈비뼈 몸통
  box(group, [0.46, 0.36, 0.24], 0x2c3550, 0, 1.25, -0.01);               // 남색 망토 (어깨)
  const head = pivot(group, 0, 1.42, 0);                                  // 목 관절
  box(head, [0.46, 0.46, 0.46], bone, 0, 0.23, 0);                        // 머리뼈 목 관절에 붙임
  box(head, [0.52, 0.2, 0.52], 0x2c3550, 0, 0.46, -0.02);                 // 두건 윗부분
  const eye = material(0x7fd4ff, true);                                   // 푸른 눈빛
  [-0.1, 0.1].forEach((x) => box(head, [0.1, 0.08, 0.02], eye, x, 0.26, 0.24)); // 눈 둘
  box(head, [0.2, 0.05, 0.02], 0x3a3a3a, 0, 0.11, 0.24);                  // 이 (어두운 줄)
  const arms = [-0.29, 0.29].map((x) => {                               // 가는 팔
    const arm = pivot(group, x, 1.35, 0);                               // 어깨 관절
    box(arm, [0.12, 0.7, 0.12], bone, 0, -0.35, 0);                     // 가는 뼈
    return arm;                                                         // 만든 팔을 돌려줌
  });
  const bowMaterial = toolMaterial.clone();                              // 손에 든 도구 재질을 베껴
  useEntityLight(bowMaterial, light);                                    // 해골이 선 자리의 빛을 받게 하고
  materials.push(bowMaterial);                                           // 없앨 때 같이 정리되게 넣습니다.
  const bow = new THREE.Mesh(buildItemGeometry(ITEM_ID.bow), bowMaterial); // 손에 든 활
  bow.position.set(0, -0.68, 0.08);                                       // 왼손 끝
  bow.rotation.set(0, -Math.PI / 2, Math.PI / 4);                         // 세워서 듦
  bow.scale.setScalar(0.8);                                               // 조금 작게
  arms[0].add(bow);                                                       // 왼팔에 붙입니다.
  return { group, materials, light, legs, arms, head };                          // 결과를 돌려줍니다. 머리도
}

/** 동굴 거미: 납작한 몸, 다리 8개, 빨간 눈 4개 */
export function buildSpider() {
  const { group, materials, light, material, box, pivot } = createBuilder();     // 상자 만들기 도구
  const shell = material(0x3a2f2a);                                       // 짙은 갈색 몸
  box(group, [0.9, 0.55, 0.85], shell, 0, 0.5, -0.45);                    // 뒤쪽 큰 배
  box(group, [0.5, 0.06, 0.7], 0x6a4a2a, 0, 0.78, -0.45);                 // 배 위 무늬 (밝은 줄)
  const head = pivot(group, 0, 0.45, 0);                                  // 머리가슴 관절
  box(head, [0.55, 0.42, 0.5], shell, 0, 0, 0.2);                         // 앞쪽 머리가슴 관절에 붙임
  const eye = material(0xff3030, true);                                   // 빛나는 빨간 눈
  [[-0.14, 0.1], [0.14, 0.1], [-0.08, 0.02], [0.08, 0.02]].forEach(([x, y]) => box(head, [0.07, 0.07, 0.02], eye, x, y, 0.46)); // 눈 넷 머리와 같이
  const legs = [];                                                        // 다리 8개
  [-1, 1].forEach((side) => {                                             // 왼쪽·오른쪽
    [0.35, 0.18, 0.01, -0.16].forEach((z, i) => {                         // 앞에서 뒤로 4쌍
      const leg = pivot(group, side * 0.26, 0.5, z);                      // 몸 옆 축
      const mesh = box(leg, [0.75, 0.07, 0.07], shell, side * 0.37, 0, 0); // 옆으로 뻗은 다리
      mesh.rotation.z = side * -0.55;                                     // 아래로 꺾어 땅을 짚음
      leg.rotation.y = side * (i - 1.5) * 0.35;                           // 앞다리는 앞으로, 뒷다리는 뒤로 퍼짐
      leg.userData.baseY = leg.rotation.y;                                // 원래 각도 기억 (걷는 동작)
      legs.push(leg);                                                     // 목록에 넣습니다.
    });
  });
  return { group, materials, light, legs, arms: [], head, headLimit: 0.35 };     // 결과를 돌려줍니다. 거미 머리는 조금만 돎
}

/** 도깨비: 붉은 살갗, 이마의 뿔 하나, 줄무늬 바지, 울퉁불퉁한 방망이 */
export function buildGoblin() {
  const { group, materials, light, material, box, pivot } = createBuilder(); // 상자 만들기 도구
  const skin = material(0xc4573a);                              // 붉은 살갗
  const pants = material(0xd8a832);                             // 노란 바지
  const stripe = material(0x3a2a1a);                            // 바지 줄무늬·머리카락
  const legs = [-0.14, 0.14].map((x) => {                       // 다리 둘
    const leg = pivot(group, x, 0.7, 0);                        // 엉덩이 관절
    box(leg, [0.25, 0.4, 0.27], pants, 0, -0.18, 0);            // 바지
    box(leg, [0.26, 0.06, 0.28], stripe, 0, -0.2, 0);           // 줄무늬
    box(leg, [0.2, 0.34, 0.22], skin, 0, -0.53, 0);             // 종아리
    return leg;                                                 // 결과
  });
  box(group, [0.56, 0.68, 0.34], skin, 0, 1.04, 0);             // 몸통
  box(group, [0.58, 0.12, 0.36], pants, 0, 0.74, 0);            // 허리춤
  const head = pivot(group, 0, 1.4, 0);                         // 목 관절
  box(head, [0.5, 0.48, 0.48], skin, 0, 0.24, 0);               // 머리
  box(head, [0.54, 0.16, 0.52], stripe, 0, 0.48, -0.02);        // 더벅머리
  box(head, [0.12, 0.24, 0.12], 0xf2e6c4, 0, 0.64, 0.12);       // 이마의 뿔
  const eye = material(0xfff2a0, true);                         // 빛나는 눈
  [-0.12, 0.12].forEach((x) => {                                        // 눈과 아래 엄니
    box(head, [0.1, 0.08, 0.02], eye, x, 0.28, 0.25);                   // 눈
    box(head, [0.06, 0.1, 0.04], 0xf2e6c4, x * 0.9, 0.06, 0.25);        // 엄니
  });
  const arms = [-0.39, 0.39].map((x) => {                               // 팔 둘
    const arm = pivot(group, x, 1.34, 0);                               // 어깨 관절
    box(arm, [0.21, 0.68, 0.22], skin, 0, -0.32, 0);                    // 팔 살색
    return arm;                                                         // 만든 팔을 돌려줌
  });
  const club = pivot(arms[1], 0, -0.62, 0.1);                   // 오른손의 방망이
  club.rotation.x = Math.PI / 2;                                // 앞으로 듦
  box(club, [0.1, 0.4, 0.1], 0x7a5230, 0, 0.1, 0);              // 손잡이
  box(club, [0.2, 0.46, 0.2], 0x94683e, 0, 0.5, 0);             // 굵은 끝
  [[0.12, 0.42, 0], [-0.12, 0.58, 0], [0, 0.5, 0.12], [0, 0.6, -0.12]].forEach(([x, y, z]) => box(club, [0.06, 0.06, 0.06], 0xd8d2c0, x, y, z)); // 혹
  return { group, materials, light, legs, arms, head };         // 결과
}

/** 불씨 정령: 빛나는 불씨 둘레를 부러진 쇠고리 조각이 돎 */
export function buildEmber() {
  const { group, materials, light, material, box, pivot } = createBuilder(); // 상자 만들기 도구
  const glow = material(0xffc23a, true);                        // 빛나는 노랑
  const core = material(0xff7a1a, true);                        // 주황 불씨
  const iron = material(0x4a3430);                              // 그을린 쇠
  const head = pivot(group, 0, 1.15, 0);                        // 불씨 (머리)
  box(head, [0.5, 0.5, 0.5], core, 0, 0, 0);                    // 겉
  box(head, [0.34, 0.2, 0.34], glow, 0, 0.32, 0);               // 위로 타는 불꽃
  box(head, [0.16, 0.16, 0.16], glow, 0.05, 0.48, 0);           // 불꽃 끝
  [-0.12, 0.12].forEach((x) => box(head, [0.1, 0.12, 0.03], iron, x, 0.04, 0.25)); // 검은 눈
  const rings = [[0.95, 0.42, 1], [0.5, 0.3, -1]].map(([y, radius, spin]) => { // 위아래 두 고리
    const ring = pivot(group, 0, y, 0);                         // 고리 축
    for (let i = 0; i < 4; i++) {                               // 네 조각
      const angle = (i / 4) * Math.PI * 2;                      // 각도
      const piece = box(ring, [0.14, 0.34, 0.1], i % 2 ? glow : iron, Math.sin(angle) * radius, 0, Math.cos(angle) * radius); // 조각
      piece.rotation.y = angle;                                 // 바깥을 보게
    }
    return { ring, spin };                                      // 돌 방향
  });
  return { group, materials, light, legs: [], arms: [], head, rings }; // 결과
}

/** 용암 방울: 검은 껍질 사이로 주황빛이 새는 말랑한 덩어리 */
export function buildLavablob() {
  const { group, materials, light, material, box, pivot } = createBuilder(); // 상자 만들기 도구
  const crust = material(0x3a1a14);                             // 식은 껍질
  const glow = material(0xff7a1a, true);                        // 안쪽 빛
  const body = pivot(group, 0, 0, 0);                           // 눌렸다 펴지는 몸
  [0.12, 0.41, 0.7].forEach((y) => box(body, [0.88, 0.22, 0.88], crust, 0, y, 0)); // 껍질 세 겹
  box(body, [0.76, 0.78, 0.76], glow, 0, 0.42, 0);              // 틈으로 보이는 빛
  [-0.2, 0.2].forEach((x) => box(body, [0.16, 0.12, 0.04], 0xffe48a, x, 0.56, 0.44)); // 눈
  return { group, materials, light, legs: [], arms: [], head: null, body }; // 결과
}

/** 그림자 방랑자: 키 큰 두건 망토, 푸른빛 외눈, 바닥에 끌리는 옷자락 */
export function buildWanderer() {
  const { group, materials, light, material, box, pivot } = createBuilder(); // 상자 만들기 도구
  const cloak = material(0x2a2440);                             // 망토
  const dark = material(0x171226);                              // 안쪽 그늘
  const legs = [-0.12, 0.12].map((x) => {                               // 긴 다리
    const leg = pivot(group, x, 1.15, 0);                               // 높은 관절
    box(leg, [0.18, 1.15, 0.18], dark, 0, -0.57, 0);                    // 길고 검은 다리
    return leg;                                                         // 만든 다리를 돌려줌
  });
  box(group, [0.5, 0.95, 0.32], cloak, 0, 1.6, 0);              // 몸통
  box(group, [0.6, 0.5, 0.4], cloak, 0, 1.02, 0);               // 퍼진 옷자락
  box(group, [0.08, 0.5, 0.02], 0x6a5a9a, 0, 1.6, 0.17);        // 가슴의 보랏빛 줄
  const head = pivot(group, 0, 2.08, 0);                        // 목 관절
  box(head, [0.5, 0.56, 0.5], cloak, 0, 0.3, -0.02);            // 두건
  box(head, [0.38, 0.38, 0.04], dark, 0, 0.26, 0.24);           // 얼굴 그늘
  box(head, [0.3, 0.2, 0.3], cloak, 0, 0.62, -0.1);             // 뾰족한 두건 끝
  box(head, [0.16, 0.1, 0.03], material(0x5af0d0, true), 0, 0.3, 0.265); // 외눈
  const arms = [-0.34, 0.34].map((x) => {                               // 긴 팔
    const arm = pivot(group, x, 2, 0);                                  // 높은 어깨 관절
    box(arm, [0.17, 1.1, 0.18], cloak, 0, -0.52, 0);                    // 망토 소매
    box(arm, [0.12, 0.16, 0.12], dark, 0, -1.12, 0);                    // 검은 손
    return arm;                                                         // 만든 팔을 돌려줌
  });
  return { group, materials, light, legs, arms, head };         // 결과
}

/** 네 발 동물 몸통·다리 공통 (돼지·양) */
function buildQuadruped(builder, bodySize, { bodyColor, legColor, legHeight }) {
  const { group, box, pivot } = builder;                                  // 만들기 도구에서 꺼냅니다.
  box(group, bodySize, bodyColor, 0, legHeight + bodySize[1] / 2, 0);     // 몸통
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz]) => {   // 앞왼·앞오·뒤왼·뒤오
    const leg = pivot(group, sx * (bodySize[0] / 2 - 0.12), legHeight, sz * (bodySize[2] / 2 - 0.14)); // 몸 네 모서리
    box(leg, [0.18, legHeight, 0.18], legColor, 0, -legHeight / 2, 0);    // 다리
    return leg;                                                           // 결과를 돌려줍니다.
  });
  return legs;                                                            // 결과를 돌려줍니다.
}

/** 돼지: 분홍 몸, 납작한 코 */
export function buildPig() {
  const builder = createBuilder();                                        // 상자 만들기 도구
  const { group, materials, light, box } = builder;                              // 만들기 도구에서 꺼냅니다.
  const legs = buildQuadruped(builder, [0.62, 0.5, 0.95], { bodyColor: 0xf0a3ab, legColor: 0xe0909a, legHeight: 0.32 }); // 몸·다리
  const head = builder.pivot(group, 0, 0.72, 0.42);                       // 목 관절 (머리 뒤쪽)
  box(head, [0.5, 0.46, 0.42], 0xf0a3ab, 0, 0, 0.18);                     // 머리 목 관절에 붙임
  box(head, [0.26, 0.17, 0.06], 0xd97b88, 0, -0.06, 0.41);                // 코
  box(head, [0.08, 0.06, 0.02], 0x2a2a2a, -0.13, 0.1, 0.395);             // 왼눈
  box(head, [0.08, 0.06, 0.02], 0x2a2a2a, 0.13, 0.1, 0.395);              // 오른눈
  return { group, materials, light, legs, arms: [], head };                      // 결과를 돌려줍니다. 머리도
}

/** 양: 두툼한 흰 털, 회갈색 얼굴 */
export function buildSheep() {
  const builder = createBuilder();                                        // 상자 만들기 도구
  const { group, materials, light, box } = builder;                              // 만들기 도구에서 꺼냅니다.
  const legs = buildQuadruped(builder, [0.78, 0.66, 1.05], { bodyColor: 0xecece6, legColor: 0x8a7d70, legHeight: 0.42 }); // 털 몸통·다리
  const head = builder.pivot(group, 0, 0.98, 0.46);                       // 목 관절
  box(head, [0.36, 0.38, 0.4], 0x8a7d70, 0, 0, 0.18);                     // 얼굴 목 관절에 붙임
  box(head, [0.46, 0.2, 0.3], 0xecece6, 0, 0.2, 0.12);                    // 머리 위 털
  box(head, [0.07, 0.06, 0.02], 0x1e1e1e, -0.1, 0.04, 0.385);             // 왼눈
  box(head, [0.07, 0.06, 0.02], 0x1e1e1e, 0.1, 0.04, 0.385);              // 오른눈
  return { group, materials, light, legs, arms: [], head, grazes: true };        // 결과를 돌려줍니다. 머리도, 가끔 풀을 뜯음
}

/** 소: 갈색 몸에 흰 얼룩, 짧은 뿔, 연한 주둥이 (직접 정한 모양·색) */
export function buildCow() {
  const builder = createBuilder();                                        // 상자 만들기 도구
  const { group, materials, light, box } = builder;                              // 만들기 도구에서 꺼냅니다.
  const legs = buildQuadruped(builder, [0.8, 0.7, 1.15], { bodyColor: 0x4a3426, legColor: 0x3a2a1e, legHeight: 0.5 }); // 몸·다리 (몸통은 높이 0.5~1.2)
  box(group, [0.82, 0.3, 0.36], 0xf0ece4, 0, 0.95, 0.12);                 // 흰 얼룩 (앞)
  box(group, [0.82, 0.24, 0.28], 0xf0ece4, 0, 0.78, -0.32);               // 흰 얼룩 (뒤)
  box(group, [0.26, 0.12, 0.2], 0xe8a8a8, 0, 0.46, -0.25);                // 배 아래 분홍 부분
  const head = builder.pivot(group, 0, 1.05, 0.55);                       // 목 관절
  box(head, [0.5, 0.45, 0.36], 0x4a3426, 0, 0, 0.18);                     // 머리
  box(head, [0.36, 0.2, 0.06], 0xd9b7a0, 0, -0.12, 0.38);                 // 연한 주둥이
  [-1, 1].forEach((side) => box(head, [0.08, 0.14, 0.06], 0xe8e2d0, side * 0.21, 0.27, 0.1)); // 짧은 뿔 둘
  [-1, 1].forEach((side) => box(head, [0.07, 0.06, 0.02], 0x141414, side * 0.14, 0.07, 0.365)); // 눈 둘
  return { group, materials, light, legs, arms: [], head, grazes: true };        // 결과를 돌려줍니다. (가끔 풀을 뜯음)
}

/** 닭: 작은 흰 몸, 주황 부리, 빨간 볏, 날개 */
export function buildChicken() {
  const { group, materials, light, box, pivot } = createBuilder();               // 상자 만들기 도구
  const legs = [-0.08, 0.08].map((x) => {                               // 가는 노란 다리
    const leg = pivot(group, x, 0.28, 0);                               // 낮은 관절
    box(leg, [0.05, 0.28, 0.05], 0xe8b030, 0, -0.14, 0);                // 노란 다리
    return leg;                                                         // 만든 다리를 돌려줌
  });
  box(group, [0.34, 0.3, 0.44], 0xf4f4f0, 0, 0.43, 0);                    // 몸통
  const head = pivot(group, 0, 0.6, 0.15);                                // 목 관절
  box(head, [0.22, 0.3, 0.2], 0xf4f4f0, 0, 0.06, 0.05);                   // 머리 목 관절에 붙임
  box(head, [0.12, 0.07, 0.1], 0xf09a20, 0, 0.06, 0.19);                  // 부리
  box(head, [0.06, 0.1, 0.05], 0xd02a2a, 0, -0.02, 0.16);                 // 턱 아래 빨간 살
  box(head, [0.05, 0.08, 0.12], 0xd02a2a, 0, 0.24, 0.05);                 // 볏
  const arms = [-1, 1].map((side) => {                                  // 날개 둘 (팔 자리)
    const wing = pivot(group, side * 0.18, 0.55, 0);                    // 어깨 관절
    box(wing, [0.05, 0.24, 0.34], 0xe6e6e0, 0, -0.1, 0);                // 날개 깃
    return wing;                                                        // 만든 날개를 돌려줌
  });
  return { group, materials, light, legs, arms, head, pecks: true };             // 결과를 돌려줍니다. 머리도, 가끔 땅을 쪼음
}
