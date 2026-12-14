/**
 * state.js
 * 역할: 게임 중에 바뀌는 값(위치, 체력, 고른 블록 등)을 한곳에 모은다.
 * 사용처: 다른 js 파일이 import 해서 쓴다. (시작은 main.js)
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.

export const state = {
  isPlaying: false,                       // 게임이 진행 중인지 (마우스가 잠겼는지)
  isPointerFallback: false,               // 마우스 잠금을 못 써서 잠금 없이 하는 중인지
  yaw: 0,                                 // 좌우로 돌아간 각도(라디안)
  pitch: 0,                               // 위아래로 숙인 각도(라디안)
  position: new THREE.Vector3(0, 0, 0),   // 플레이어 발 위치 (x 좌우, y 높이, z 앞뒤)
  pressedKeys: new Set(),                 // 지금 눌려 있는 키 목록
  velocityY: 0,                           // 위아래 속도(블록/초). +면 올라가고 -면 떨어진다
  isOnGround: false,                      // 발이 땅에 닿아 있는지 (닿아 있어야 점프할 수 있다)
  selectedBlock: 'grass',                 // 우클릭으로 놓을 블록 종류 (숫자키 1~4로 고른다)
  selectedSlot: 0,                        // 고른 인벤토리 칸 번호 (0부터 시작, 화면에는 1번 칸)
  target: null,                           // 지금 조준한 블록 { x, y, z, normal } (없으면 null)
  resetAskedAt: -Infinity,                // R을 처음 누른 시각(초). 두 번째 누름이 이 시간 안이면 초기화한다
  health: CONFIG.MAX_HEALTH,              // 지금 체력
  invincibleUntil: 0,                     // 이 시각(초)까지는 맞지 않는다
  isGameOver: false,                      // 체력이 0이 되어 게임이 끝났는지
  surviveTime: 0,                         // 이번 판에서 버틴 시간(초). 게임 오버 화면에 보여 준다
};
