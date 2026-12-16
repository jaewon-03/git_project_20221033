/**
 * mob-types.js
 * 역할: 몬스터·동물 종류마다 다른 성질(체력·빠르기·공격·소리·떨어뜨리는 물건)을 표로 모아 둔다.
 * 사용처: mob-spawning.js가 몹을 만들 때 읽는다. 만든 뒤에는 mob.type으로 본다.
 */

import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { buildBoomcap, buildChicken, buildCow, buildEmber, buildGoblin, buildLavablob, buildPig, buildSheep, buildSkeleton, buildSpider, buildWanderer, buildZombie } from './mob-looks.js'; // 몹 모습(mob-looks.js)에서 가져옵니다.
import { buildDragon, buildManta, buildMantaOrb, buildMantaling } from './boss-looks.js'; // 보스 모습(boss-looks.js)에서 가져옵니다.
import { buildVillager } from './villagers.js'; // 마을 주민(villagers.js)에서 가져옵니다.

// 종류별 성질. hostile: 몬스터인지 / neutralByDay: 낮에는 먼저 때리지 않음 / burns: 햇빛에 탐 / drops: [이름, 최소, 최대, 확률]
export const MOB_TYPES = {
  zombie: { name: '좀비', hostile: true, burns: true, attack: 'melee', health: CONFIG.ZOMBIE_HEALTH, speed: CONFIG.ZOMBIE_SPEED, damage: CONFIG.ZOMBIE_DAMAGE, reach: CONFIG.ZOMBIE_HIT_DISTANCE, stop: CONFIG.ZOMBIE_STOP_DISTANCE, width: 0.6, height: 1.9, color: 0x7d9a6a, sounds: { idle: 'zombieGroan', hurt: 'zombieHurt', death: 'zombieDeath' }, drops: [['ironIngot', 1, 1, 0.06], ['coal', 1, 1, 0.2]], build: buildZombie }, // 느리게 따라와 때림
  skeleton: { name: '해골 궁수', hostile: true, burns: true, attack: 'ranged', health: 20, speed: 1.7, damage: CONFIG.SKELETON_ARROW_DAMAGE, width: 0.6, height: 1.9, color: 0xd8d6cc, sounds: { idle: 'skeletonRattle', hurt: 'skeletonHurt', death: 'mobDeath' }, drops: [['arrow', 1, 3, 1], ['stick', 0, 1, 1]], build: buildSkeleton }, // 거리를 두고 화살을 쏨
  spider: { name: '동굴 거미', hostile: true, neutralByDay: true, attack: 'melee', climbs: true, health: 16, speed: 2.6, damage: 8, reach: 1.25, stop: 1, width: 0.95, height: 0.8, color: 0x3a2f2a, sounds: { idle: 'spiderHiss', hurt: 'spiderHurt', death: 'mobDeath' }, drops: [['string', 0, 2, 1]], build: buildSpider }, // 빠르고 벽을 탐, 덮쳐 뛰어듦
  boomcap: { name: '폭탄 버섯', hostile: true, attack: 'explode', health: 20, speed: 2, stop: 1.2, width: 0.7, height: 1.35, color: 0xc0392b, sounds: { idle: 'boomcapIdle', hurt: 'boomcapHurt', death: 'mobDeath' }, drops: [['blastPowder', 1, 2, 1]], build: buildBoomcap }, // 가까이 오면 부풀어 터지는 버섯
  goblin: { name: '도깨비', hostile: true, neutral: true, fireproof: true, attack: 'melee', health: 24, speed: 2.3, damage: 13, reach: 1.4, stop: 1.1, width: 0.65, height: 1.95, color: 0xc4573a, sounds: { idle: 'goblinGrunt', hurt: 'goblinHurt', death: 'mobDeath' }, drops: [['goldNugget', 1, 4, 1], ['goldIngot', 1, 1, 0.12], ['rawMeat', 0, 1, 0.4]], build: buildGoblin }, // 건드리지 않으면 얌전함. 한 명을 때리면 떼로 화남. 금을 주면 물건으로 바꿔 줌
  ember: { name: '불씨 정령', hostile: true, fireproof: true, attack: 'fireball', flies: true, health: 20, speed: 1.8, damage: 10, width: 0.7, height: 1.6, color: 0xffa52a, sounds: { idle: 'emberHum', hurt: 'emberHurt', death: 'mobDeath' }, drops: [['flameRod', 0, 2, 1], ['glowDust', 0, 2, 0.6]], build: buildEmber }, // 떠다니며 불덩이를 세 발씩 쏨
  lavablob: { name: '용암 방울', hostile: true, fireproof: true, attack: 'melee', hops: true, health: 18, speed: 4.2, damage: 10, reach: 1.15, stop: 0.3, width: 0.9, height: 0.85, color: 0xd2480e, sounds: { idle: 'blobSquish', hurt: 'blobSquish', death: 'mobDeath' }, drops: [['emberJelly', 0, 2, 1]], build: buildLavablob }, // 통통 튀며 다가옴
  wanderer: { name: '그림자 방랑자', hostile: true, neutral: true, teleports: true, attack: 'melee', health: 40, speed: 3.6, damage: 16, reach: 1.6, stop: 1.1, width: 0.6, height: 2.75, color: 0x2a2440, sounds: { idle: 'wandererHum', hurt: 'wandererHurt', death: 'mobDeath' }, drops: [['voidPearl', 0, 1, 1]], build: buildWanderer }, // 눈을 마주치면 화를 냄. 순간 이동함
  dragon: { name: '공허 용', hostile: true, fireproof: true, attack: 'boss', health: CONFIG.BOSS_HEALTH, speed: 0, damage: 20, width: 4, height: 2.9, color: 0x5af0d0, sounds: { idle: 'bossRoar', hurt: 'bossHurt', death: 'bossRoar' }, drops: [], build: buildDragon }, // 공허의 섬 보스 (움직임은 boss.js)
  manta: { name: '공허 가오리', hostile: true, fireproof: true, attack: 'boss', health: CONFIG.MANTA_HEALTH, speed: 0, damage: 16, width: 3.6, height: 1.9, color: 0x5af0d0, sounds: { idle: 'bossRoar', hurt: 'bossHurt', death: 'bossRoar' }, drops: [], build: buildManta }, // 바깥 섬 보스 (움직임은 boss.js)
  mantaling: { name: '꼬마 가오리', hostile: true, attack: 'fireball', flies: true, isBossPart: true, ball: { color: 0x5af0d0, reason: '꼬마 가오리의 물빛 구슬에 맞았어요' }, health: 14, speed: 2.6, damage: 7, width: 0.9, height: 0.8, color: 0x3b3670, sounds: { idle: 'wandererHum', hurt: 'wandererHurt', death: 'mobDeath' }, drops: [['glowDust', 1, 2, 0.6]], build: buildMantaling }, // 공허 가오리가 부르는 부하
  mantaorb: { name: '보호 구슬', hostile: true, attack: 'orb', isBossPart: true, health: 8, speed: 0, width: 0.95, height: 0.95, color: 0x5af0d0, sounds: { idle: 'shieldBlock', hurt: 'shieldBlock', death: 'starHit' }, drops: [], build: buildMantaOrb }, // 가오리를 지키는 구슬 (움직임은 boss.js)
  villager: { name: '주민', hostile: false, health: 20, speed: 1, fleeSpeed: 2.7, width: 0.6, height: 1.9, color: 0xc98a5a, sounds: { idle: 'villagerHum', hurt: 'animalHurt', death: 'mobDeath' }, drops: [], build: buildVillager }, // 마을 주민 (거래)
  pig: { name: '돼지', hostile: false, health: 10, speed: 1.1, fleeSpeed: 2.8, width: 0.8, height: 0.9, color: 0xf0a3ab, sounds: { idle: 'pigOink', hurt: 'animalHurt', death: 'mobDeath' }, drops: [['rawMeat', 1, 3, 1]], build: buildPig }, // 날고기
  chicken: { name: '닭', hostile: false, slowFall: true, health: 4, speed: 1, fleeSpeed: 2.6, width: 0.45, height: 0.7, color: 0xf4f4f0, sounds: { idle: 'chickenCluck', hurt: 'animalHurt', death: 'mobDeath' }, drops: [['feather', 0, 2, 1], ['rawMeat', 1, 1, 1]], build: buildChicken }, // 깃털·날고기
  cow: { name: '소', hostile: false, health: 10, speed: 0.95, fleeSpeed: 2.4, width: 0.9, height: 1.4, color: 0x4a3426, sounds: { idle: 'cowMoo', hurt: 'animalHurt', death: 'mobDeath' }, drops: [['leather', 0, 2, 1], ['rawMeat', 1, 3, 1]], build: buildCow }, // 가죽·날고기
  sheep: { name: '양', hostile: false, health: 8, speed: 1, fleeSpeed: 2.5, width: 0.9, height: 1.25, color: 0xecece6, sounds: { idle: 'sheepBaa', hurt: 'animalHurt', death: 'mobDeath' }, drops: [['wool', 1, 2, 1], ['rawMeat', 0, 1, 1]], build: buildSheep }, // 양털
};
