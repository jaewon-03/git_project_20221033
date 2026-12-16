/**
 * boss-info.js
 * 역할: 보스마다 다른 값(이름·몸 크기·움직이는 함수)과 공략 안내 글을 모아 둔다.
 * 사용처: boss.js·boss-flight.js·warp.js가 읽는다.
 */

import { animateDragon } from './boss-dragon.js'; // 공허 용(boss-dragon.js)에서 가져옵니다.
import { animateManta } from './boss-manta.js'; // 공허 가오리(boss-manta.js)에서 가져옵니다.
import { getCrystals } from './boss-crystals.js'; // 회복 수정(boss-crystals.js)에서 가져옵니다.
import { mobs } from './mobs.js'; // 몬스터·동물(mobs.js)에서 가져옵니다.

// 보스마다 다른 값: 을/를을 붙인 이름, 몸 가운데 높이, 입까지 거리, 덮치는 거리, 움직이는 함수
export const BOSS_INFO = {
  dragon: { object: '공허 용을', subject: '공허 용이', center: 1.9, mouth: 5, reach: 3.6, animate: animateDragon }, // 공허 용
  manta: { object: '공허 가오리를', subject: '공허 가오리가', center: 1, mouth: 2.4, reach: 3.2, animate: animateManta }, // 공허 가오리
};

/** 지금 세계에 있는 보스. 없으면 undefined. kind를 빼면 아무 보스나 */
export function getBoss(kind = null) {
  return mobs.find((mob) => mob.type.attack === 'boss' && (kind === null || mob.kind === kind)); // 종류마다 한 마리뿐
}

/** 보스 이름에 을/를, 이/가를 붙인 글자를 돌려준다 */
export function getBossWords(kind) {
  return BOSS_INFO[kind];                                       // { object, subject }
}

/** 보스마다 다른 공략을 한 줄로 알려 준다 */
export function getBossAdvice(boss) {
  if (boss.kind === 'manta') return '보호 구슬을 깨고 → 이어지는 돌진을 피하면 → 지쳐 떨어졌을 때 공격!'; // 가오리
  return boss.isGuardian && getCrystals().length > 0 ? '기둥 위 회복 수정을 먼저 깨고 → 땅에 앉았을 때 옆에서 공격!' : '하늘에서는 잘 안 통해요 → 땅에 앉았을 때 옆에서 공격!'; // 용
}
