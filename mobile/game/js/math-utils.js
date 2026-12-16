/**
 * math-utils.js
 * 역할: 여러 파일이 같이 쓰는 짧은 계산(각도 차이, 부드럽게 따라가기)을 모아 둔다.
 * 사용처: 몹 동작(mob-animation.js), 손(hand.js), 3인칭 캐릭터(avatar.js), 보스의 날기(boss-flight.js) 등
 */

/**
 * 두 각도 사이 가장 짧게 도는 차이를 돌려준다. 350°→10°는 -340°가 아니라 +20°
 * @param {number} from - 지금 각도(라디안)
 * @param {number} to - 바라는 각도(라디안)
 * @returns {number} 차이 (-π~π)
 */
export function angleDifference(from, to) {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from)); // 사인·코사인으로 감싸서 짧은 쪽
}

/**
 * 값을 목표 쪽으로 부드럽게 옮긴다. (프레임 수와 관계없이 같은 빠르기)
 * @param {number} value - 지금 값
 * @param {number} target - 목표 값
 * @param {number} speed - 클수록 빨리 따라감
 * @param {number} dt - 흐른 시간(초)
 * @returns {number} 옮긴 값
 */
export function smoothTo(value, target, speed, dt) {
  return value + (target - value) * (1 - Math.exp(-speed * dt)); // 남은 거리를 조금씩 줄입니다.
}
