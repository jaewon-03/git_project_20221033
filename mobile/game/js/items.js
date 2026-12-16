/**
 * items.js
 * 역할: 블록이 아닌 물건(무기·도구·재료·음식·화살)의 종류·성능·픽셀 그림을 정하고, 나무·돌·철 도구와 재료·음식 추가
 *       그림으로 인벤토리 아이콘과 손에 드는 입체 모양(픽셀마다 작은 상자)을 만든다.
 * 사용처: inventory.js(아이콘), hand.js·avatar.js(손에 든 모양), interaction.js(공격력·캐기 속도)
 * NOTE: 블록 번호(1~39)와 겹치지 않게 물건 번호는 100부터 쓴다. 도구 100~119, 재료·음식 120~, 갑옷 140~ 그림은 직접 정한 색으로 코드가 점을 찍어 만든다.
 */

import { CONFIG } from './config.js'; // 설정 값(config.js)에서 가져옵니다.
import { BLOCK_TYPES } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다.

export const FIRST_ITEM_ID = 100;   // 물건 번호는 100부터 (100 미만은 블록)

// 도구 등급별 색: 1 나무, 2 돌, 3 철 (그림 색만 바꿔 같은 모양을 다시 씀)
export const TIER_COLORS = {
  1: { light: '#c4925a', dark: '#7a5029' },   // 나무 등급 (밝은 갈색)
  2: { light: '#a9abaf', dark: '#6c6e73' },   // 돌 등급 (회색)
  3: { light: '#eef1f5', dark: '#a3abb6' },   // 철 등급 (밝은 은색)
  4: { light: '#7cf0e2', dark: '#2a9e98' },   // 다이아몬드 등급 (밝은 청록)
  leather: { light: '#b0703e', dark: '#6e3f1e' }, // 가죽 갑옷 (갈색)
  gold: { light: '#ffe070', dark: '#c9932a' },               // 금
  copper: { light: '#f0a070', dark: '#a8562e' },  // 구리
  5: { light: '#8a8094', dark: '#4a4452' },       // 흑강 (다이아몬드보다 단단함)
  star: { light: '#fff6c0', dark: '#e0a830' }, // 별조각: 노랗게 빛남
  wings: { light: '#b8a8e8', dark: '#6a58a8' },   // 활공 날개
};

// 물건 종류: kind(sword 검 / bow 활 / pickaxe 곡괭이 / axe 도끼 / shovel 삽 / material 재료 / food 음식 / ammo 화살)
// hoe 괭이(흙을 농지로) / armor 갑옷(armorSlot 0 투구·1 갑옷·2 바지·3 신발, armor 막는 정도) / places: 우클릭하면 놓는 블록(씨앗·문·사다리)
// damage(때릴 때 몬스터 체력 감소), mineSpeed(맞는 블록을 캐는 속도 배수), tier(등급), durability(몇 번 쓰면 부서지는지), food(배고픔을 채우는 양)
// 숫자는 이 게임에 맞게 직접 정했습니다. 예전 저장이 깨지지 않게 100~102번은 그대로 둡니다.
export const ITEM_TYPES = {
  100: { key: 'stoneSword', name: '돌 검', kind: 'sword', tier: 2, damage: 10, durability: 130 },              // 2번에 좀비를 쓰러뜨림
  101: { key: 'bow', name: '활', kind: 'bow', damage: 2, durability: 200 },                                     // 우클릭을 꾹 눌렀다 떼면 화살 (가까이 때리면 약함) 화살이 있어야 쏨
  102: { key: 'stonePickaxe', name: '돌 곡괭이', kind: 'pickaxe', tier: 2, damage: 4, mineSpeed: 3, durability: 130 }, // 돌·벽돌·광석을 3배 빨리 캠
  103: { key: 'woodSword', name: '나무 검', kind: 'sword', tier: 1, damage: 6, durability: 60 },                // 가장 약한 검
  104: { key: 'woodPickaxe', name: '나무 곡괭이', kind: 'pickaxe', tier: 1, damage: 3, mineSpeed: 2, durability: 60 }, // 돌·석탄을 캘 수 있음
  105: { key: 'woodAxe', name: '나무 도끼', kind: 'axe', tier: 1, damage: 5, mineSpeed: 2, durability: 60 },    // 나무를 빨리 벰
  106: { key: 'woodShovel', name: '나무 삽', kind: 'shovel', tier: 1, damage: 3, mineSpeed: 2, durability: 60 }, // 흙·모래를 빨리 팜
  107: { key: 'stoneAxe', name: '돌 도끼', kind: 'axe', tier: 2, damage: 7, mineSpeed: 3, durability: 130 },    // 돌 도끼: 나무를 빨리 벰
  108: { key: 'stoneShovel', name: '돌 삽', kind: 'shovel', tier: 2, damage: 4, mineSpeed: 3, durability: 130 }, // 돌 삽: 흙·모래를 빨리 팜
  109: { key: 'ironSword', name: '철 검', kind: 'sword', tier: 3, damage: 14, durability: 250 },               // 가장 센 검
  110: { key: 'ironPickaxe', name: '철 곡괭이', kind: 'pickaxe', tier: 3, damage: 5, mineSpeed: 4.5, durability: 250 }, // 철 곡괭이: 가장 빠름
  111: { key: 'ironAxe', name: '철 도끼', kind: 'axe', tier: 3, damage: 9, mineSpeed: 4.5, durability: 250 },   // 철 도끼
  112: { key: 'ironShovel', name: '철 삽', kind: 'shovel', tier: 3, damage: 5, mineSpeed: 4.5, durability: 250 }, // 철 삽
  113: { key: 'diamondSword', name: '다이아몬드 검', kind: 'sword', tier: 4, damage: 18, durability: 800 },   // 가장 센 검
  114: { key: 'diamondPickaxe', name: '다이아몬드 곡괭이', kind: 'pickaxe', tier: 4, damage: 6, mineSpeed: 6, durability: 800 }, // 가장 빠른 곡괭이
  115: { key: 'diamondAxe', name: '다이아몬드 도끼', kind: 'axe', tier: 4, damage: 11, mineSpeed: 6, durability: 800 }, // 다이아몬드 도끼
  116: { key: 'diamondShovel', name: '다이아몬드 삽', kind: 'shovel', tier: 4, damage: 6, mineSpeed: 6, durability: 800 }, // 다이아몬드 삽
  117: { key: 'woodHoe', name: '나무 괭이', kind: 'hoe', tier: 1, damage: 2, durability: 60 },                 // 흙·잔디를 농지로 감
  118: { key: 'stoneHoe', name: '돌 괭이', kind: 'hoe', tier: 2, damage: 2, durability: 130 },                 // 돌 괭이
  119: { key: 'ironHoe', name: '철 괭이', kind: 'hoe', tier: 3, damage: 2, durability: 250 },                  // 철 괭이
  156: { key: 'goldSword', name: '금 검', kind: 'sword', tier: 1, colorTier: 'gold', damage: 6, durability: 33 }, // 금 도구: 아주 빨리 캐지만 잘 부서지고, 단단한 광석은 못 얻음(tier 1)
  157: { key: 'goldPickaxe', name: '금 곡괭이', kind: 'pickaxe', tier: 1, colorTier: 'gold', damage: 3, mineSpeed: 8, durability: 33 }, // 가장 빠른 곡괭이
  158: { key: 'goldAxe', name: '금 도끼', kind: 'axe', tier: 1, colorTier: 'gold', damage: 5, mineSpeed: 8, durability: 33 }, // 가장 빠른 도끼
  159: { key: 'goldShovel', name: '금 삽', kind: 'shovel', tier: 1, colorTier: 'gold', damage: 3, mineSpeed: 8, durability: 33 }, // 가장 빠른 삽
  160: { key: 'goldHoe', name: '금 괭이', kind: 'hoe', tier: 1, colorTier: 'gold', damage: 2, durability: 33 }, // 금 괭이
  // 5단계: 구리·흑강 도구와 갑옷, 다른 세계의 재료
  161: { key: 'copperSword', name: '구리 검', kind: 'sword', tier: 2, colorTier: 'copper', damage: 11, durability: 190 }, // 구리 검
  162: { key: 'copperPickaxe', name: '구리 곡괭이', kind: 'pickaxe', tier: 2, colorTier: 'copper', damage: 4, mineSpeed: 3.6, durability: 190 }, // 구리 곡괭이
  163: { key: 'copperAxe', name: '구리 도끼', kind: 'axe', tier: 2, colorTier: 'copper', damage: 8, mineSpeed: 3.6, durability: 190 }, // 구리 도끼
  164: { key: 'copperShovel', name: '구리 삽', kind: 'shovel', tier: 2, colorTier: 'copper', damage: 4, mineSpeed: 3.6, durability: 190 }, // 구리 삽
  165: { key: 'copperHoe', name: '구리 괭이', kind: 'hoe', tier: 2, colorTier: 'copper', damage: 2, durability: 190 }, // 구리 괭이
  166: { key: 'alloySword', name: '흑강 검', kind: 'sword', tier: 5, damage: 22, fireproof: true, durability: 1400 }, // 흑강 검
  167: { key: 'alloyPickaxe', name: '흑강 곡괭이', kind: 'pickaxe', tier: 5, damage: 7, mineSpeed: 8, fireproof: true, durability: 1400 }, // 흑강 곡괭이
  168: { key: 'alloyAxe', name: '흑강 도끼', kind: 'axe', tier: 5, damage: 13, mineSpeed: 8, fireproof: true, durability: 1400 }, // 흑강 도끼
  169: { key: 'alloyShovel', name: '흑강 삽', kind: 'shovel', tier: 5, damage: 7, mineSpeed: 8, fireproof: true, durability: 1400 }, // 흑강 삽
  170: { key: 'alloyHoe', name: '흑강 괭이', kind: 'hoe', tier: 5, damage: 3, fireproof: true, durability: 1400 }, // 흑강 괭이
  171: { key: 'copperHelmet', name: '구리 투구', kind: 'armor', tier: 'copper', armorSlot: 0, armor: 2, durability: 121 }, // 구리 투구
  172: { key: 'copperChestplate', name: '구리 갑옷', kind: 'armor', tier: 'copper', armorSlot: 1, armor: 4, durability: 176 }, // 구리 갑옷
  173: { key: 'copperLeggings', name: '구리 바지', kind: 'armor', tier: 'copper', armorSlot: 2, armor: 3, durability: 165 }, // 구리 바지
  174: { key: 'copperBoots', name: '구리 신발', kind: 'armor', tier: 'copper', armorSlot: 3, armor: 1, durability: 143 }, // 구리 신발
  175: { key: 'alloyHelmet', name: '흑강 투구', kind: 'armor', tier: 5, armorSlot: 0, armor: 3, fireproof: true, durability: 480 }, // 흑강 투구
  176: { key: 'alloyChestplate', name: '흑강 갑옷', kind: 'armor', tier: 5, armorSlot: 1, armor: 8, fireproof: true, durability: 700 }, // 흑강 갑옷
  177: { key: 'alloyLeggings', name: '흑강 바지', kind: 'armor', tier: 5, armorSlot: 2, armor: 6, fireproof: true, durability: 650 }, // 흑강 바지
  178: { key: 'alloyBoots', name: '흑강 신발', kind: 'armor', tier: 5, armorSlot: 3, armor: 3, fireproof: true, durability: 570 }, // 흑강 신발
  179: { key: 'glideWings', name: '활공 날개', kind: 'armor', tier: 'wings', armorSlot: 1, armor: 0, glides: true, durability: 432 }, // 공중에서 Space를 누르면 미끄러지듯 날기 (보스를 이기면 나옴)
  180: { key: 'copperIngot', name: '구리 주괴', kind: 'material' }, // 구리 광석을 녹임
  181: { key: 'redDust', name: '붉은 가루', kind: 'material' }, // 붉은 수정 광석 → 수정등·나침반
  182: { key: 'lapis', name: '청금석', kind: 'material' }, // 마법부여에 씀
  183: { key: 'emerald', name: '에메랄드', kind: 'material' }, // 도깨비와 바꾸기
  184: { key: 'quartz', name: '석영', kind: 'material' }, // 지옥 석영 광석
  185: { key: 'goldNugget', name: '금 조각', kind: 'material' }, // 9개면 금 주괴
  186: { key: 'glowDust', name: '빛 가루', kind: 'material' }, // 4개면 빛나는 돌
  187: { key: 'flameRod', name: '화염 막대', kind: 'material' }, // 불씨 정령이 떨어뜨림
  188: { key: 'flamePowder', name: '화염 가루', kind: 'material' }, // 화염 막대를 빻음
  189: { key: 'voidPearl', name: '공허 구슬', kind: 'pearl' }, // 그림자 방랑자가 떨어뜨림, 던지면 그 자리로 이동
  190: { key: 'starEye', name: '별의 눈', kind: 'eye' }, // 우클릭하면 별의 제단 쪽으로 날아감, 별의 틀에 끼움
  191: { key: 'alloyScrap', name: '고대 조각', kind: 'material', fireproof: true }, // 고대 광석을 녹임
  192: { key: 'alloyIngot', name: '흑강 주괴', kind: 'material', fireproof: true }, // 고대 조각 4 + 금 주괴 4
  193: { key: 'lighter', name: '점화석', kind: 'lighter', damage: 2, durability: 64 }, // 흑요석 틀에 불을 붙여 지옥문을 엶
  194: { key: 'bucket', name: '양동이', kind: 'bucket' }, // 물·용암을 뜸
  195: { key: 'waterBucket', name: '물 양동이', kind: 'bucket', pours: 'water' }, // 물을 부음 (용암에 부으면 흑요석)
  196: { key: 'lavaBucket', name: '용암 양동이', kind: 'bucket', pours: 'lava' }, // 용암을 부음
  197: { key: 'voidFruit', name: '공허 열매', kind: 'food', food: 4, teleports: true }, // 먹으면 근처 아무 곳으로 순간 이동
  198: { key: 'compass', name: '나침반', kind: 'compass' }, // 들고 있으면 다시 태어나는 곳 방향을 알려 줌
  199: { key: 'emberJelly', name: '용암 젤리', kind: 'material' }, // 용암 방울이 떨어뜨림 → 뜨거운 돌
  // 6단계 새 물건 (220번부터. 200~214번은 소환 알). effect: 마시면 생기는 효과(effects.js의 EFFECTS)와 시간(초)
  220: { key: 'rawFish', name: '날생선', kind: 'food', food: 2 },             // 낚시로 얻음
  221: { key: 'cookedFish', name: '구운 생선', kind: 'food', food: 6 },       // 화로에서 구움
  222: { key: 'fishingRod', name: '낚싯대', kind: 'rod', damage: 1, durability: 64 }, // 물을 보고 우클릭
  223: { key: 'shield', name: '방패', kind: 'shield', damage: 2, durability: 336 }, // 우클릭을 누르고 있으면 앞에서 오는 공격을 막음
  224: { key: 'bottle', name: '빈 병', kind: 'material' },                    // 유리로 만들어 물약을 담음
  225: { key: 'potionSpeed', name: '빠름 물약', kind: 'potion', effect: 'speed', seconds: 90, liquid: '#58c8f0' }, // 빨리 달림
  226: { key: 'potionStrength', name: '힘 물약', kind: 'potion', effect: 'strength', seconds: 90, liquid: '#d8483a' }, // 세게 때림
  227: { key: 'potionHeal', name: '회복 물약', kind: 'potion', effect: 'heal', seconds: 0, liquid: '#ff6a9a' }, // 바로 체력이 참
  228: { key: 'potionNight', name: '밤눈 물약', kind: 'potion', effect: 'night', seconds: 180, liquid: '#4a62e0' }, // 어두운 곳이 환하게
  229: { key: 'potionFire', name: '불막이 물약', kind: 'potion', effect: 'fire', seconds: 120, liquid: '#ff9a2a' }, // 불·용암에 안 다침
  230: { key: 'potionBreath', name: '물숨 물약', kind: 'potion', effect: 'breath', seconds: 180, liquid: '#3ad0b8' }, // 물속에서 숨이 안 줄음
  231: { key: 'starShard', name: '별조각', kind: 'material' },                // 유성 구덩이의 광석에서 나옴
  232: { key: 'starSword', name: '별빛 검', kind: 'sword', tier: 4, colorTier: 'star', damage: 18, callsStar: true, durability: 900 }, // 때리면 적 머리 위로 별이 떨어짐
  233: { key: 'starStaff', name: '용의 별 지팡이', kind: 'staff', damage: 4, durability: 180 }, // 공허 용의 보상: 우클릭하면 별똥을 쏨
  234: { key: 'waveBoomerang', name: '가오리 부메랑', kind: 'boomerang', damage: 6, durability: 240 }, // 공허 가오리의 보상: 던지면 돌아옴
  235: { key: 'treasureMap', name: '유적 지도', kind: 'compass', pointsTo: 'dungeon' }, // 들고 있으면 가까운 지하 유적 방향을 알려 줌
  120: { key: 'stick', name: '막대기', kind: 'material' },                // 판자 2개로 만듦 (도구 손잡이)
  121: { key: 'coal', name: '석탄', kind: 'material' },                   // 석탄 광석에서 나옴 (횃불·화로 연료)
  122: { key: 'ironIngot', name: '철 주괴', kind: 'material' },           // 철 광석을 화로에서 녹임
  123: { key: 'string', name: '실', kind: 'material' },                   // 거미가 떨어뜨림 (활)
  124: { key: 'feather', name: '깃털', kind: 'material' },                // 닭이 떨어뜨림 (화살)
  125: { key: 'arrow', name: '화살', kind: 'ammo' },                      // 활로 쏠 때 하나씩 씀
  126: { key: 'rawMeat', name: '날고기', kind: 'food', food: 3 },         // 돼지·닭이 떨어뜨림
  127: { key: 'cookedMeat', name: '구운 고기', kind: 'food', food: 8 },   // 화로에서 구움 (배가 많이 참)
  128: { key: 'apple', name: '사과', kind: 'food', food: 4 },             // 나뭇잎을 부수면 가끔 나옴
  129: { key: 'diamond', name: '다이아몬드', kind: 'material' },           // 다이아몬드 광석에서 나옴
  130: { key: 'leather', name: '가죽', kind: 'material' },                 // 소가 떨어뜨림 (가죽 갑옷)
  131: { key: 'seeds', name: '밀 씨앗', kind: 'material', places: 'wheat0' }, // 풀을 베면 가끔 나옴, 농지에 심음
  132: { key: 'wheat', name: '밀', kind: 'material' },                    // 다 자란 밀을 베면 나옴 (빵)
  133: { key: 'bread', name: '빵', kind: 'food', food: 6 },               // 밀 3개로 만듦
  134: { key: 'door', name: '나무 문', kind: 'material', places: 'door' }, // 두 칸 높이로 놓임, 우클릭으로 여닫음
  135: { key: 'ladder', name: '사다리', kind: 'material', places: 'ladder' }, // 벽에 붙여 놓고 타고 오름
  136: { key: 'goldIngot', name: '금 주괴', kind: 'material' }, // 금 광석을 화로에 구워서
  137: { key: 'goldenApple', name: '황금 사과', kind: 'food', food: 4, heal: CONFIG.GOLDEN_APPLE_HEAL }, // 먹으면 바로 체력이 참 (배불러도 먹을 수 있음)
  138: { key: 'fenceGate', name: '울타리 문', kind: 'material', places: 'gate' }, // 울타리 사이에 놓는 문
  139: { key: 'blastPowder', name: '불꽃 가루', kind: 'material' }, // 폭탄 버섯이 떨어뜨림 (폭약 재료)
  140: { key: 'leatherHelmet', name: '가죽 모자', kind: 'armor', tier: 'leather', armorSlot: 0, armor: 1, durability: 55 },  // 가죽 갑옷 4종
  141: { key: 'leatherChestplate', name: '가죽 옷', kind: 'armor', tier: 'leather', armorSlot: 1, armor: 3, durability: 80 }, // 가죽 웃옷
  142: { key: 'leatherLeggings', name: '가죽 바지', kind: 'armor', tier: 'leather', armorSlot: 2, armor: 2, durability: 75 }, // 가죽 바지
  143: { key: 'leatherBoots', name: '가죽 장화', kind: 'armor', tier: 'leather', armorSlot: 3, armor: 1, durability: 65 },    // 가죽 장화
  144: { key: 'ironHelmet', name: '철 투구', kind: 'armor', tier: 3, armorSlot: 0, armor: 2, durability: 165 },             // 철 갑옷 4종
  145: { key: 'ironChestplate', name: '철 갑옷', kind: 'armor', tier: 3, armorSlot: 1, armor: 6, durability: 240 },         // 철 갑옷
  146: { key: 'ironLeggings', name: '철 바지', kind: 'armor', tier: 3, armorSlot: 2, armor: 5, durability: 225 },           // 철 바지
  147: { key: 'ironBoots', name: '철 신발', kind: 'armor', tier: 3, armorSlot: 3, armor: 2, durability: 195 },              // 철 신발
  148: { key: 'diamondHelmet', name: '다이아몬드 투구', kind: 'armor', tier: 4, armorSlot: 0, armor: 3, durability: 363 },   // 다이아몬드 갑옷 4종
  149: { key: 'diamondChestplate', name: '다이아몬드 갑옷', kind: 'armor', tier: 4, armorSlot: 1, armor: 8, durability: 528 }, // 다이아몬드 갑옷
  150: { key: 'diamondLeggings', name: '다이아몬드 바지', kind: 'armor', tier: 4, armorSlot: 2, armor: 6, durability: 495 }, // 다이아몬드 바지
  151: { key: 'diamondBoots', name: '다이아몬드 신발', kind: 'armor', tier: 4, armorSlot: 3, armor: 3, durability: 429 },   // 다이아몬드 신발
  152: { key: 'goldHelmet', name: '금 투구', kind: 'armor', tier: 'gold', armorSlot: 0, armor: 2, durability: 77 }, // 금 갑옷
  153: { key: 'goldChestplate', name: '금 갑옷', kind: 'armor', tier: 'gold', armorSlot: 1, armor: 5, durability: 112 }, // 금 갑옷
  154: { key: 'goldLeggings', name: '금 바지', kind: 'armor', tier: 'gold', armorSlot: 2, armor: 3, durability: 105 }, // 금 바지
  155: { key: 'goldBoots', name: '금 신발', kind: 'armor', tier: 'gold', armorSlot: 3, armor: 1, durability: 91 }, // 금 신발
};

// 크리에이티브 소환 알: [몬스터 종류, 이름, 바탕색, 무늬색]. 우클릭하면 그 자리에 나타납니다.
const SPAWN_EGGS = [
  ['pig', '돼지', '#f0a3ab', '#d97b88'], ['cow', '소', '#4a3426', '#f0ece4'],         // 동물
  ['sheep', '양', '#ecece6', '#8a7d70'], ['chicken', '닭', '#f4f4f0', '#d02a2a'],      // 동물
  ['zombie', '좀비', '#7d9a6a', '#3b3f4a'], ['skeleton', '해골 궁수', '#d8d6cc', '#2c3550'], // 지상 몬스터
  ['spider', '동굴 거미', '#3a2f2a', '#ff3030'], ['boomcap', '폭탄 버섯', '#c0392b', '#fff4dc'], // 지상 몬스터
  ['goblin', '도깨비', '#b8443a', '#f0c040'], ['ember', '불씨 정령', '#ffb040', '#e0501a'],   // 지옥 몬스터
  ['lavablob', '용암 방울', '#5a1e14', '#ff8a20'], ['wanderer', '그림자 방랑자', '#1c1a2c', '#5af0d0'], // 지옥·공허 몬스터
  ['dragon', '공허 용', '#2f5c8c', '#5af0d0'], ['manta', '공허 가오리', '#232046', '#8f88c8'], // 보스
  ['villager', '마을 주민', '#c98a5a', '#4a7a4a'], // 마을 주민
];

SPAWN_EGGS.forEach(([kind, name, main, dots], index) => { // 하나씩
  ITEM_TYPES[200 + index] = { key: `${kind}Egg`, name: `${name} 소환 알`, kind: 'egg', spawns: kind, eggColors: [main, dots] }; // 200번부터 물건으로 등록
});
export const ARMOR_SLOT_NAMES = ['머리', '몸', '다리', '발']; // 갑옷 칸 이름 (가방 화면)

/**
 * 마법부여 종류. fits: 걸 수 있는 물건인지 (물건 정보를 받아 true/false), max: 가장 높은 단계
 * NOTE: 마법은 물건 종류가 아니라 '칸에 든 물건 하나'(stack.enchants)에 붙습니다. 예: { sharpness: 2 }
 */
export const ENCHANTMENTS = {
  sharpness: { name: '날카로움', max: 3, fits: (type) => type.kind === 'sword' || type.kind === 'axe' }, // 더 아프게
  efficiency: { name: '빠른 손', max: 3, fits: (type) => Boolean(type.mineSpeed) }, // 더 빨리 캐기
  unbreaking: { name: '튼튼함', max: 3, fits: () => true },       // 덜 닳음 (모든 도구·갑옷)
  protection: { name: '보호', max: 3, fits: (type) => type.kind === 'armor' }, // 피해를 더 막음
  power: { name: '힘', max: 3, fits: (type) => type.kind === 'bow' }, // 화살이 셈
  featherFalling: { name: '가벼운 착지', max: 3, fits: (type) => type.armorSlot === 3 }, // 떨어질 때 덜 다침 (신발)
  respiration: { name: '물속 호흡', max: 3, fits: (type) => type.armorSlot === 0 }, // 숨을 오래 참음 (투구)
  fortune: { name: '행운', max: 3, fits: (type) => type.kind === 'pickaxe' },                     // 광석에서 더 많이 나옴
  fireProtection: { name: '불 보호', max: 3, fits: (type) => type.kind === 'armor' },            // 용암·불 피해가 줄어듦
};

/** 칸에 든 물건의 마법 단계를 돌려준다. 없으면 0 */
export function getEnchantLevel(stack, key) {
  return (stack && stack.enchants && stack.enchants[key]) || 0;    // 없으면 0단계
}

/** 물건 이름에 걸린 마법까지 붙인 글을 돌려준다. (예: 철 검 · 날카로움 2) */
export function getStackLabel(stack) {
  const names = Object.entries(stack.enchants || {}).map(([key, level]) => `${ENCHANTMENTS[key].name} ${level}`); // 마법 이름과 단계
  return [getItemName(stack.id), ...names].join(' · ');           // 점으로 이어 줍니다.
}

export const ITEM_ID = {};                                                       // 이름 → 번호 (예: ITEM_ID.bow → 101)
Object.entries(ITEM_TYPES).forEach(([id, type]) => { ITEM_ID[type.key] = Number(id); }); // 표를 채웁니다.

/** 블록이 아닌 물건인지 (100 이상) */
export function isItem(itemId) {
  return itemId >= FIRST_ITEM_ID;                                                // 100 이상이면 물건
}

/** 갑옷인지 */
export function isArmor(itemId) {
  return isItem(itemId) && ITEM_TYPES[itemId].kind === 'armor';                  // 종류가 갑옷이면
}

/** 닳는 무기·도구인지 (검·활·곡괭이·도끼·삽) 재료·음식은 아님 갑옷도 내구도가 있어 true */
export function isTool(itemId) {
  return isItem(itemId) && ITEM_TYPES[itemId].durability !== undefined;         // 내구도가 있는 물건만
}

/** 이름(블록 이름이나 물건 이름)으로 번호를 찾는다. 만들기 표(crafting.js)가 쓴다. */
export function getIdByKey(key) {
  if (ITEM_ID[key] !== undefined) return ITEM_ID[key];                           // 물건 이름이면 물건 번호
  const blockIndex = BLOCK_TYPES.findIndex((type) => type.key === key);          // 블록 이름이면
  return blockIndex > 0 ? blockIndex : null;                                     // 블록 번호 (없으면 null)
}

/** 저장된 번호가 블록이나 물건으로 올바른지 (공기 0은 아님) */
export function isValidItemId(itemId) {
  return (itemId > 0 && itemId < BLOCK_TYPES.length) || ITEM_TYPES[itemId] !== undefined; // 블록 번호이거나 물건 번호
}

/** 번호의 이름 (블록이면 블록 이름) */
export function getItemName(itemId) {
  return isItem(itemId) ? ITEM_TYPES[itemId].name : BLOCK_TYPES[itemId].name;    // 재료·음식도 물건 이름
}

/** 한 칸에 몇 개까지 쌓이는지 (무기·도구는 1개) */
export function getStackLimit(itemId, blockStack) {
  return isTool(itemId) || (isItem(itemId) && ITEM_TYPES[itemId].pours) ? 1 : blockStack; // 물·용암이 든 양동이도 1개                                        // 재료·음식·화살은 블록처럼 64개
}

/** 물건의 처음 내구도 (닳지 않는 물건이면 undefined) */
export function getMaxDurability(itemId) {
  return isItem(itemId) ? ITEM_TYPES[itemId].durability : undefined;             // 결과를 돌려줍니다.
}

/** 물건 재질의 밝은색·어두운색을 돌려준다. (3인칭 캐릭터가 입은 갑옷 색) */
export function getTierColors(itemId) {
  const type = ITEM_TYPES[itemId];                              // 물건 정보
  return TIER_COLORS[type.colorTier ?? type.tier];              // 재질 색
}
