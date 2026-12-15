/**
 * items.js
 * 역할: 블록이 아닌 물건(무기·도구·재료·음식·화살)의 종류·성능·픽셀 그림을 정하고, 나무·돌·철 도구와 재료·음식 추가
 *       그림으로 인벤토리 아이콘과 손에 드는 입체 모양(픽셀마다 작은 상자)을 만든다.
 * 사용처: inventory.js(아이콘), hand.js·avatar.js(손에 든 모양), interaction.js(공격력·캐기 속도)
 * NOTE: 블록 번호(1~39)와 겹치지 않게 물건 번호는 100부터 쓴다. 도구 100~119, 재료·음식 120~, 갑옷 140~ 그림은 직접 정한 색으로 코드가 점을 찍어 만든다.
 */

import * as THREE from 'three'; // Three.js 전체를 THREE라는 이름으로 불러옵니다.
import { BLOCK_TYPES } from './blocks.js'; // 블록 종류(blocks.js)에서 가져옵니다.
import { CONFIG } from './config.js'; // [NEW] 설정 값(config.js)에서 가져옵니다.
import { useEntityLight, playerLight } from './lightShader.js'; // [NEW] 빛 재질(lightShader.js)에서 가져옵니다.

export const FIRST_ITEM_ID = 100;   // 물건 번호는 100부터 (100 미만은 블록)
const SPRITE_SIZE = 16;             // 물건 그림 크기 (16×16 픽셀)

// 도구 등급별 색: 1 나무, 2 돌, 3 철 (그림 색만 바꿔 같은 모양을 다시 씀)
const TIER_COLORS = {
  1: { light: '#c4925a', dark: '#7a5029' },   // 나무 등급 (밝은 갈색)
  2: { light: '#a9abaf', dark: '#6c6e73' },   // 돌 등급 (회색)
  3: { light: '#eef1f5', dark: '#a3abb6' },   // 철 등급 (밝은 은색)
  4: { light: '#7cf0e2', dark: '#2a9e98' },   // 다이아몬드 등급 (밝은 청록)
  leather: { light: '#b0703e', dark: '#6e3f1e' }, // 가죽 갑옷 (갈색)
  gold: { light: '#ffe070', dark: '#c9932a' },               // [NEW] 금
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
  156: { key: 'goldSword', name: '금 검', kind: 'sword', tier: 1, colorTier: 'gold', damage: 6, durability: 33 }, // [NEW] 금 도구: 아주 빨리 캐지만 잘 부서지고, 단단한 광석은 못 얻음(tier 1)
  157: { key: 'goldPickaxe', name: '금 곡괭이', kind: 'pickaxe', tier: 1, colorTier: 'gold', damage: 3, mineSpeed: 8, durability: 33 }, // [NEW] 가장 빠른 곡괭이
  158: { key: 'goldAxe', name: '금 도끼', kind: 'axe', tier: 1, colorTier: 'gold', damage: 5, mineSpeed: 8, durability: 33 }, // [NEW] 가장 빠른 도끼
  159: { key: 'goldShovel', name: '금 삽', kind: 'shovel', tier: 1, colorTier: 'gold', damage: 3, mineSpeed: 8, durability: 33 }, // [NEW] 가장 빠른 삽
  160: { key: 'goldHoe', name: '금 괭이', kind: 'hoe', tier: 1, colorTier: 'gold', damage: 2, durability: 33 }, // [NEW] 금 괭이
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
  136: { key: 'goldIngot', name: '금 주괴', kind: 'material' }, // [NEW] 금 광석을 화로에 구워서
  137: { key: 'goldenApple', name: '황금 사과', kind: 'food', food: 4, heal: CONFIG.GOLDEN_APPLE_HEAL }, // [NEW] 먹으면 바로 체력이 참 (배불러도 먹을 수 있음)
  138: { key: 'fenceGate', name: '울타리 문', kind: 'material', places: 'gate' }, // [NEW] 울타리 사이에 놓는 문
  139: { key: 'blastPowder', name: '불꽃 가루', kind: 'material' }, // [NEW] 폭탄 버섯이 떨어뜨림 (폭약 재료)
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
  152: { key: 'goldHelmet', name: '금 투구', kind: 'armor', tier: 'gold', armorSlot: 0, armor: 2, durability: 77 }, // [NEW] 금 갑옷
  153: { key: 'goldChestplate', name: '금 갑옷', kind: 'armor', tier: 'gold', armorSlot: 1, armor: 5, durability: 112 }, // [NEW]
  154: { key: 'goldLeggings', name: '금 바지', kind: 'armor', tier: 'gold', armorSlot: 2, armor: 3, durability: 105 }, // [NEW]
  155: { key: 'goldBoots', name: '금 신발', kind: 'armor', tier: 'gold', armorSlot: 3, armor: 1, durability: 91 }, // [NEW]
};
export const ARMOR_SLOT_NAMES = ['머리', '몸', '다리', '발']; // 갑옷 칸 이름 (가방 화면)
/**
 * [NEW] 마법부여 종류. fits: 걸 수 있는 물건인지 (물건 정보를 받아 true/false), max: 가장 높은 단계
 * NOTE: 마법은 물건 종류가 아니라 '칸에 든 물건 하나'(stack.enchants)에 붙습니다. 예: { sharpness: 2 }
 */
export const ENCHANTMENTS = {
  sharpness: { name: '날카로움', max: 3, fits: (type) => type.kind === 'sword' || type.kind === 'axe' }, // [NEW] 더 아프게
  efficiency: { name: '빠른 손', max: 3, fits: (type) => Boolean(type.mineSpeed) }, // [NEW] 더 빨리 캐기
  unbreaking: { name: '튼튼함', max: 3, fits: () => true },       // [NEW] 덜 닳음 (모든 도구·갑옷)
  protection: { name: '보호', max: 3, fits: (type) => type.kind === 'armor' }, // [NEW] 피해를 더 막음
  power: { name: '힘', max: 3, fits: (type) => type.kind === 'bow' }, // [NEW] 화살이 셈
  featherFalling: { name: '가벼운 착지', max: 3, fits: (type) => type.armorSlot === 3 }, // [NEW] 떨어질 때 덜 다침 (신발)
  respiration: { name: '물속 호흡', max: 3, fits: (type) => type.armorSlot === 0 }, // [NEW] 숨을 오래 참음 (투구)
};
/** [NEW] 칸에 든 물건의 마법 단계를 돌려준다. 없으면 0 */
export function getEnchantLevel(stack, key) {
  return (stack && stack.enchants && stack.enchants[key]) || 0;    // [NEW]
}

/** [NEW] 물건 이름에 걸린 마법까지 붙인 글을 돌려준다. (예: 철 검 · 날카로움 2) */
export function getStackLabel(stack) {
  const names = Object.entries(stack.enchants || {}).map(([key, level]) => `${ENCHANTMENTS[key].name} ${level}`); // [NEW] 마법 이름과 단계
  return [getItemName(stack.id), ...names].join(' · ');           // [NEW] 점으로 이어 줍니다.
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
  return (itemId > 0 && itemId < BLOCK_TYPES.length) || ITEM_TYPES[itemId] !== undefined; //
}

/** 번호의 이름 (블록이면 블록 이름) */
export function getItemName(itemId) {
  return isItem(itemId) ? ITEM_TYPES[itemId].name : BLOCK_TYPES[itemId].name;    // 재료·음식도 물건 이름
}

/** 한 칸에 몇 개까지 쌓이는지 (무기·도구는 1개) */
export function getStackLimit(itemId, blockStack) {
  return isTool(itemId) ? 1 : blockStack;                                        // 재료·음식·화살은 블록처럼 64개
}

/** 물건의 처음 내구도 (닳지 않는 물건이면 undefined) */
export function getMaxDurability(itemId) {
  return isItem(itemId) ? ITEM_TYPES[itemId].durability : undefined;             // 결과를 돌려줍니다.
}

// ----- 픽셀 그림: 16×16 칸에 색을 찍어 만든다 -----
const COLORS = {                    // 그림에 쓰는 색 (직접 정함)
  outline: '#2b2b30',               // 테두리
  wood: '#8a5a2e',                  // 나무 손잡이
  woodDark: '#5c3a1c',              // 어두운 나무
  guard: '#c99a3c',                 // 칼 손잡이 막이 (황동색)
  string: '#e8e4d8',                // 활시위
};

/**
 * 빈 16×16 그림(칸마다 색 또는 null)을 만들고, 점·선을 찍는 도구를 준다.
 * @returns {{grid: (string|null)[][], dot: function, line: function}}
 */
function createSprite() {
  const grid = Array.from({ length: SPRITE_SIZE }, () => Array(SPRITE_SIZE).fill(null)); // 모두 투명
  const dot = (x, y, color) => {                                                // 점 하나
    if (x >= 0 && x < SPRITE_SIZE && y >= 0 && y < SPRITE_SIZE) grid[y][x] = color; // 그림 안이면 칠합니다.
  };
  const line = (x0, y0, x1, y1, color) => {                                     // 두 점을 잇는 선
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));               // 찍을 점 수
    for (let i = 0; i <= steps; i++) {                                          // 점마다
      const t = steps === 0 ? 0 : i / steps;                                    // 0~1 진행
      dot(Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t), color); // 가장 가까운 칸에 찍습니다.
    }
  };
  return { grid, dot, line };                                                   //
}

/** 검: 오른쪽 위로 뻗은 날, 가로 막이, 왼쪽 아래 손잡이 등급 색(p)을 받음 */
function drawSword(p) {
  const { grid, dot, line } = createSprite();                                   // 빈 그림
  line(5, 9, 14, 0, p.light);                                                   // 날 가운데 (밝게) 등급 색
  line(5, 10, 14, 1, p.dark);                                                   // 날 아래쪽 (어둡게)
  line(6, 9, 15, 0, p.dark);                                                    // 날 위쪽 모서리
  line(2, 8, 6, 12, COLORS.guard);                                              // 손잡이 막이
  line(4, 11, 1, 14, COLORS.wood);                                              // 손잡이
  dot(0, 15, COLORS.woodDark);                                                  // 손잡이 끝
  dot(1, 15, COLORS.woodDark);                                                  //
  return grid;                                                                  //
}

/** 활: 왼쪽 위에서 오른쪽 아래로 휜 나무 활대와 곧은 시위 */
function drawBow() {
  const { grid, dot, line } = createSprite();                                   // 빈 그림
  line(3, 13, 13, 3, COLORS.string);                                            // 시위 (곧은 선)
  for (let degree = 180; degree <= 270; degree += 3) {                          // 4분의 1 원으로 활대를 그립니다.
    const angle = (degree * Math.PI) / 180;                                     // 각도(라디안)
    const x = Math.round(14 + Math.cos(angle) * 11);                            // 원 위의 x
    const y = Math.round(14 + Math.sin(angle) * 11);                            // 원 위의 y
    dot(x, y, COLORS.wood);                                                     // 활대
    dot(x + 1, y + 1, COLORS.woodDark);                                         // 안쪽 그림자로 두께감
  }
  line(5, 6, 6, 5, COLORS.outline);                                             // 가운데 손잡이(감은 끈)
  dot(3, 14, COLORS.woodDark);                                                  // 아래 끝
  dot(14, 3, COLORS.woodDark);                                                  // 위 끝
  return grid;                                                                  //
}

/** 곡괭이: 왼쪽 아래에서 올라간 손잡이와 위쪽의 휜 머리 등급 색(p)을 받음 */
function drawPickaxe(p) {
  const { grid, line } = createSprite();                                        // 빈 그림
  line(1, 14, 10, 5, COLORS.wood);                                              // 손잡이
  line(2, 14, 10, 6, COLORS.woodDark);                                          // 손잡이 그림자
  line(4, 2, 8, 1, p.light);                                          // 머리 왼쪽 (끝이 살짝 아래로)
  line(8, 1, 12, 3, p.light);                                         // 머리 가운데
  line(12, 3, 14, 7, p.light);                                        // 머리 오른쪽
  line(4, 3, 8, 2, p.dark);                                           // 머리 아래쪽 그림자
  line(8, 2, 11, 4, p.dark);                                          //
  line(13, 4, 13, 8, p.dark);                                         //
  line(3, 3, 3, 4, p.dark);                                           // 왼쪽 끝
  return grid;                                                                  //
}

/** 도끼: 손잡이 위쪽 왼편에 넓은 날 */
function drawAxe(p) {
  const { grid, dot, line } = createSprite();                                   // 빈 그림
  line(2, 14, 11, 5, COLORS.wood);                                              // 손잡이
  line(3, 14, 11, 6, COLORS.woodDark);                                          // 손잡이 그림자
  for (let y = 1; y <= 6; y++) line(y === 1 || y === 6 ? 7 : 6, y, 10, y, p.light); // 넓은 날 (위아래 모서리는 조금 좁게)
  line(6, 2, 6, 5, p.dark);                                                     // 날 끝 그림자
  line(10, 1, 12, 3, p.dark);                                                   // 뒤쪽 머리
  dot(11, 4, p.dark);                                                           // 어두운 점 하나
  return grid;                                                                  // 결과를 돌려줍니다.
}

/** 삽: 손잡이 끝에 마름모 날 */
function drawShovel(p) {
  const { grid, dot, line } = createSprite();                                   // 빈 그림
  line(1, 14, 9, 6, COLORS.wood);                                               // 손잡이
  line(2, 14, 9, 7, COLORS.woodDark);                                           // 손잡이 그림자
  for (let y = 0; y < 8; y++) {                                                 // 날 부분
    for (let x = 8; x < 16; x++) {                                              // 하나씩 돌며
      const far = Math.abs(x - 12) + Math.abs(y - 3);                           // 날 가운데(12,3)에서 떨어진 정도
      if (far <= 2) dot(x, y, p.light);                                         // 가운데는 밝게
      else if (far === 3) dot(x, y, p.dark);                                    // 가장자리는 어둡게
    }
  }
  return grid;                                                                  // 결과를 돌려줍니다.
}

/** 괭이: 손잡이 끝에 짧게 꺾인 날 */
function drawHoe(p) {
  const { grid, line } = createSprite();                                        // 빈 16×16 그림판
  line(1, 14, 11, 4, COLORS.wood);                                              // 손잡이
  line(2, 14, 11, 5, COLORS.woodDark);                                          // 손잡이 그림자
  line(8, 2, 12, 2, p.light);                                                   // 날 윗줄
  line(8, 3, 12, 3, p.dark);                                                    // 날 아랫줄
  line(12, 2, 13, 4, p.dark);                                                   // 손잡이와 이어지는 부분
  return grid;                                                                  // 결과를 돌려줍니다.
}

/** 갑옷 4종: 칸 번호(0 투구, 1 갑옷, 2 바지, 3 신발)마다 모양을 정해 등급 색으로 칠한다 */
function drawArmor(p, slot) {
  const { grid, dot } = createSprite();                                         // 빈 16×16 그림판
  const shapes = [                                                              // 줄마다 [y, 시작 x, 끝 x] 모양
    [[3, 4, 11], [4, 3, 12], [5, 3, 12], [6, 3, 5], [6, 10, 12], [7, 3, 5], [7, 10, 12], [8, 3, 4], [8, 11, 12]], // 투구 (얼굴 구멍)
    [[2, 2, 5], [2, 10, 13], [3, 1, 14], [4, 1, 14], [5, 1, 14], [6, 3, 12], [7, 3, 12], [8, 3, 12], [9, 3, 12], [10, 3, 12], [11, 3, 12], [12, 4, 11]], // 갑옷 (어깨와 몸통)
    [[2, 3, 12], [3, 3, 12], [4, 3, 12], [5, 3, 7], [5, 8, 12], [6, 3, 6], [6, 9, 12], [7, 3, 6], [7, 9, 12], [8, 3, 6], [8, 9, 12], [9, 3, 6], [9, 9, 12], [10, 3, 6], [10, 9, 12], [11, 3, 6], [11, 9, 12]], // 바지 (두 다리)
    [[7, 2, 5], [7, 10, 13], [8, 2, 5], [8, 10, 13], [9, 2, 5], [9, 10, 13], [10, 1, 6], [10, 9, 14], [11, 1, 6], [11, 9, 14]], // 신발 (두 짝)
  ];
  shapes[slot].forEach(([y, x0, x1]) => {                                       // 줄마다
    for (let x = x0; x <= x1; x++) dot(x, y, x === x0 || x === x1 ? p.dark : p.light); // 가장자리는 어둡게, 안쪽은 밝게
  });
  return grid;                                                                  // 결과를 돌려줍니다.
}

/** 다이아몬드: 반짝이는 보석 */
function drawGem() {
  const { grid, dot } = createSprite();                                         // 빈 16×16 그림판
  for (let y = 3; y <= 12; y++) {                                               // 줄마다
    const half = y <= 6 ? y - 1 : 12 - y + 1;                                   // 위는 넓어지고 아래는 뾰족하게
    for (let x = 8 - half; x <= 7 + half; x++) dot(x, y, y <= 6 ? '#9cf6ec' : '#3cc4b8'); // 윗면은 밝고 아래는 진하게
  }
  dot(6, 4, '#ffffff'); dot(7, 4, '#ffffff'); dot(5, 5, '#e8fffc');             // 반짝이는 점
  return grid;                                                                  // 결과를 돌려줍니다.
}

/** 밀 씨앗: 작은 노란 알갱이 여러 개 */
function drawSeeds() {
  const { grid, dot } = createSprite();                                         // 빈 16×16 그림판
  [[5, 6], [9, 5], [7, 8], [11, 9], [4, 10], [8, 11], [10, 12], [6, 13]].forEach(([x, y]) => { // 알갱이 자리
    dot(x, y, '#d6c25a'); dot(x + 1, y, '#a8902e');                             // 밝은 쪽과 그림자
  });
  return grid;                                                                  // 결과를 돌려줍니다.
}

/** 밀 다발: 줄기 셋과 이삭 */
function drawWheat() {
  const { grid, line } = createSprite();                                        // 빈 16×16 그림판
  [[4, 0], [7, 1], [10, 0]].forEach(([x, lean]) => {                            // 줄기마다
    line(x, 14, x + lean + 2, 6, '#b89a3a');                                    // 줄기
    line(x + lean + 2, 6, x + lean + 3, 1, '#e6c654');                          // 이삭
  });
  line(3, 11, 12, 11, '#8a6a22');                                               // 묶은 끈
  return grid;                                                                  // 결과를 돌려줍니다.
}

/** 빵: 갈색 덩어리와 칼집 */
function drawBread() {
  const { grid, dot } = drawLump(8, 9, 6.5, 4, '#c88a40', '#8e5a22', '#ecc27a'); // 빵 몸통
  [5, 8, 11].forEach((x) => { dot(x, 7, '#f0d49a'); dot(x + 1, 8, '#f0d49a'); }); // 칼집 자국
  return grid;                                                                  // 결과를 돌려줍니다.
}

/** 가죽: 넓적한 갈색 조각 */
function drawLeather() {
  const { grid, dot } = drawLump(8, 8, 6, 5, '#a8683a', '#6e3f1e', '#c88a5a');  // 가죽 조각
  dot(4, 4, null); dot(12, 12, null);                                           // 귀퉁이를 조금 파서 가죽 모양
  return grid;                                                                  // 결과를 돌려줍니다.
}

/** 나무 문 아이콘: 판자 문과 위쪽 창 */
function drawDoorIcon() {
  const { grid, line, dot } = createSprite();                                   // 빈 16×16 그림판
  for (let y = 1; y <= 14; y++) line(4, y, 11, y, y === 1 || y === 14 || y === 8 ? '#68461f' : '#a07440'); // 문짝
  for (let y = 3; y <= 6; y++) line(6, y, 9, y, '#c4e2ec');                     // 창
  dot(10, 10, '#3a3a40');                                                       // 손잡이
  return grid;                                                                  // 결과를 돌려줍니다.
}

/** [NEW] 울타리 문: 양쪽 기둥과 가로대 두 줄 */
function drawGateIcon() {
  const { grid, line } = createSprite();                        // [NEW] 그림 도구
  [2, 3, 12, 13].forEach((x) => line(x, 3, x, 13, x % 2 ? '#8a6436' : '#b08652')); // [NEW] 기둥 두 개
  [5, 6, 10, 11].forEach((y) => line(4, y, 11, y, y % 2 ? '#b08652' : '#8a6436')); // [NEW] 가로대 두 줄
  line(7, 7, 7, 9, '#b08652'); line(8, 7, 8, 9, '#8a6436');      // [NEW] 가운데 이음
  return grid;                                                  // [NEW]
}

/** [NEW] 불꽃 가루: 주황·노랑 알갱이 더미 */
function drawPowder() {
  const { grid, dot } = createSprite();                         // [NEW] 그림 도구
  for (let y = 8; y <= 13; y++) {                               // [NEW] 아래로 갈수록 넓은 더미
    for (let x = 8 - (y - 7); x <= 7 + (y - 7); x++) dot(x, y, ['#e2622a', '#ffb13a', '#8a3a1c'][(x * 7 + y * 5) % 3]); // [NEW] 세 가지 색 섞기
  }
  [[5, 4], [10, 5], [8, 2]].forEach(([x, y]) => dot(x, y, '#ffd86a')); // [NEW] 튀는 불티
  return grid;                                                  // [NEW]
}
/** [NEW] 물건 재질의 밝은색·어두운색을 돌려준다. (3인칭 캐릭터가 입은 갑옷 색) */
export function getTierColors(itemId) {
  const type = ITEM_TYPES[itemId];                              // [NEW] 물건 정보
  return TIER_COLORS[type.colorTier ?? type.tier];              // [NEW] 재질 색
}
/** 사다리 아이콘: 양쪽 기둥과 가로대 */
function drawLadderIcon() {
  const { grid, line } = createSprite();                                        // 빈 16×16 그림판
  line(4, 1, 4, 14, '#8a5e30'); line(11, 1, 11, 14, '#8a5e30');                 // 양쪽 기둥
  [3, 6, 9, 12].forEach((y) => line(5, y, 10, y, '#b07a44'));                   // 가로대
  return grid;                                                                  // 결과를 돌려줍니다.
}

/** 막대기 */
function drawStick() {
  const { grid, line } = createSprite();                                        // 빈 16×16 그림판
  line(4, 12, 12, 4, COLORS.wood);                                              // 막대
  line(5, 12, 12, 5, COLORS.woodDark);                                          // 그림자
  return grid;                                                                  // 결과를 돌려줍니다.
}

/** 둥근 덩어리 (석탄·고기·사과에 씀): 가운데(cx,cy)에서 반지름 r 안을 칠하고 밝은 점을 찍는다 */
function drawLump(cx, cy, rx, ry, main, shade, light) {
  const { grid, dot } = createSprite();                                         // 빈 16×16 그림판
  for (let y = 0; y < SPRITE_SIZE; y++) {                                       // 칸마다
    for (let x = 0; x < SPRITE_SIZE; x++) {                                     // 하나씩 돌며
      const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;                    // 타원 안쪽 정도 (1 이하가 안)
      if (d <= 1) dot(x, y, d > 0.6 && x + y > cx + cy ? shade : main);         // 오른쪽 아래 가장자리는 어둡게
    }
  }
  dot(Math.round(cx - rx / 2), Math.round(cy - ry / 2), light);                 // 반짝이는 점
  dot(Math.round(cx - rx / 2) + 1, Math.round(cy - ry / 2), light);             // 밝은 점 (반짝임)
  return { grid, dot };                                                         // 결과를 돌려줍니다.
}

/** 철 주괴: 납작한 사다리꼴 */
function drawIngot(light = '#eef1f5', middle = '#c3c9d2', dark = '#8e96a1') {
  const { grid, line } = createSprite();                                        // 빈 16×16 그림판
  for (let y = 6; y <= 10; y++) line(4 - (y - 6), y, 12 - (y - 6) + 2, y, y < 8 ? light : middle); // [NEW] 윗면은 밝고 옆면은 어둡게
  line(1, 11, 11, 11, dark);                                               // [NEW] 바닥 그림자
  return grid;                                                                  // 결과를 돌려줍니다.
}

/** 실: 구불구불한 흰 줄 */
function drawString() {
  const { grid, dot } = createSprite();                                         // 빈 16×16 그림판
  for (let x = 2; x < 14; x++) dot(x, Math.round(8 + Math.sin(x * 0.9) * 3), COLORS.string); // 물결 모양
  return grid;                                                                  // 결과를 돌려줍니다.
}

/** 깃털: 가운데 줄기와 양옆 깃 */
function drawFeather() {
  const { grid, line } = createSprite();                                        // 빈 16×16 그림판
  for (let i = 0; i < 8; i++) {                                                 // 깃을 비스듬히 여러 줄
    line(5 + i, 11 - i, 4 + i, 8 - i, '#f4f4f4');                               // 왼쪽 깃
    line(5 + i, 11 - i, 8 + i, 12 - i, '#dcdcdc');                              // 오른쪽 깃 (조금 어둡게)
  }
  line(2, 14, 13, 3, '#b8b0a0');                                                // 가운데 줄기
  return grid;                                                                  // 결과를 돌려줍니다.
}

/** 화살: 막대·돌 촉·깃 */
function drawArrow() {
  const { grid, dot, line } = createSprite();                                   // 빈 16×16 그림판
  line(3, 12, 12, 3, COLORS.wood);                                              // 화살대
  line(12, 1, 14, 3, '#9aa3ad');                                                // 촉
  line(11, 2, 13, 4, '#9aa3ad');                                                // 화살촉 (회색)
  dot(14, 1, '#6c6e73');                                                        // 촉 끝
  line(1, 12, 3, 14, '#f2f2f2');                                                // 깃
  line(2, 11, 4, 13, '#dcdcdc');                                                // 깃털 (흰색)
  return grid;                                                                  // 결과를 돌려줍니다.
}

/** 고기: 둥근 살코기와 하얀 기름 줄 (구우면 갈색) */
function drawMeat(main, shade, fat) {
  const { grid, dot } = drawLump(8, 8, 6, 4.5, main, shade, fat);              // 살코기
  for (let x = 4; x <= 11; x++) dot(x, Math.round(7 + Math.sin(x) * 0.8), fat); // 기름 줄
  return grid;                                                                  // 결과를 돌려줍니다.
}

/** 사과: 빨간 공·꼭지·잎 */
function drawApple(main = '#d0302a', shade = '#9a1e1a', light = '#ff8a7a') {
  const { grid, dot } = drawLump(8, 9.5, 5.5, 5, main, shade, light); // [NEW] 빨간 몸
  dot(8, 3, COLORS.woodDark); dot(8, 4, COLORS.woodDark);                       // 꼭지
  dot(9, 3, '#4c9a2a'); dot(10, 3, '#4c9a2a'); dot(10, 2, '#4c9a2a');           // 잎
  return grid;                                                                  // 결과를 돌려줍니다.
}

// 종류(kind) → 그림 그리는 함수. 도구는 등급 색을 넘깁니다.
const TOOL_DRAWERS = { sword: drawSword, pickaxe: drawPickaxe, axe: drawAxe, shovel: drawShovel, hoe: drawHoe }; // 도구 종류별 그리는 함수 괭이
const OTHER_DRAWERS = {                                                         // 이름 → 그림 함수
  bow: drawBow,                                                                 // 활
  stick: drawStick,                                                             // 막대기
  coal: () => drawLump(8, 8, 5.5, 5, '#2c2c31', '#1a1a1d', '#5a5a64').grid,     // 검은 덩어리
  ironIngot: drawIngot,                                                         // 철 주괴
  string: drawString,                                                           // 실
  feather: drawFeather,                                                         // 깃털
  arrow: drawArrow,                                                             // 화살
  rawMeat: () => drawMeat('#e0707a', '#b04a55', '#f6d8d8'),                     // 분홍 날고기
  cookedMeat: () => drawMeat('#8a4a28', '#5e3018', '#c98a55'),                  // 갈색 구운 고기
  apple: drawApple,                                                             // 사과
  diamond: drawGem,                                                             // 다이아몬드
  leather: drawLeather,                                                         // 가죽
  seeds: drawSeeds,                                                             // 밀 씨앗
  wheat: drawWheat,                                                             // 밀
  bread: drawBread,                                                             // 빵
  door: drawDoorIcon,                                                           // 나무 문
  ladder: drawLadderIcon,                                                       // 사다리
  goldIngot: () => drawIngot('#ffe884', '#f0c040', '#b98a24'),  // [NEW] 금 주괴
  goldenApple: () => drawApple('#f2c53a', '#b98420', '#fff3b0'), // [NEW] 황금 사과
  fenceGate: drawGateIcon,                                      // [NEW] 울타리 문
  blastPowder: drawPowder,                                      // [NEW] 불꽃 가루
};
const SPRITES = {};                                                             // 물건 번호 → 그림 (처음 한 번만 그림)
Object.entries(ITEM_TYPES).forEach(([id, type]) => {                            // 물건마다
  if (type.kind === 'armor') { SPRITES[id] = drawArmor(TIER_COLORS[type.tier], type.armorSlot); return; } // 갑옷은 칸 모양 + 등급 색
  SPRITES[id] = TOOL_DRAWERS[type.kind] ? TOOL_DRAWERS[type.kind](TIER_COLORS[type.colorTier ?? type.tier]) : OTHER_DRAWERS[type.key](); // [NEW] 그림을 한 번 그려 둡니다.
});

/**
 * 인벤토리 칸에 물건 그림을 그린다.
 * @param {CanvasRenderingContext2D} ctx - 그림판 도구
 * @param {number} itemId - 물건 번호
 * @param {number} size - 그림판 크기(픽셀)
 */
export function drawItemIcon(ctx, itemId, size) {
  ctx.clearRect(0, 0, size, size);                                             // 비우고
  const pixel = size / SPRITE_SIZE;                                            // 그림 1칸의 화면 크기
  SPRITES[itemId].forEach((row, y) => row.forEach((color, x) => {              // 칸마다
    if (!color) return;                                                        // 투명이면 건너뜀
    ctx.fillStyle = color;                                                     // 그 색으로
    ctx.fillRect(Math.floor(x * pixel), Math.floor(y * pixel), Math.ceil(pixel), Math.ceil(pixel)); // 네모를 칠합니다.
  }));
}

// 물건 입체 모양 재질: 꼭짓점마다 색을 넣으므로 하나를 모든 물건이 같이 씁니다.
export const toolMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
useEntityLight(toolMaterial, playerLight);                  // [NEW] 동굴에 들어가면 손에 든 도구도 같이 어두워짐
export const enchantedMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x7a3cff }); // [NEW] 마법이 걸린 물건: 보라색으로 반짝임
useEntityLight(enchantedMaterial, playerLight);             // [NEW] 빛은 보통 물건과 똑같이 받음
enchantedMaterial.emissiveIntensity = 0.3;                  // [NEW] 반짝임 세기 (updateEnchantGlow가 물결치게 함)
let glowTime = 0;                                           // [NEW] 반짝임 시간(초)
/** [NEW] 마법 걸린 물건의 보라색 반짝임을 천천히 물결치게 한다. (매 프레임) */
export function updateEnchantGlow(dt) {
  glowTime += dt;                                           // [NEW] 시간을 모읍니다.
  enchantedMaterial.emissiveIntensity = 0.28 + Math.sin(glowTime * 3) * 0.16; // [NEW] 0.12~0.44
}
const geometryCache = new Map();    // 물건 번호 → 입체 모양 (한 번 만들면 다시 씀)
const PIXEL_FACES = [               // 픽셀 상자의 6면: 방향과 꼭짓점 4개 (0~1)
  { dir: [0, 0, 1], shade: 1.0, corners: [[0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]] },   // 앞
  { dir: [0, 0, -1], shade: 0.75, corners: [[1, 0, 0], [0, 0, 0], [1, 1, 0], [0, 1, 0]] }, // 뒤
  { dir: [-1, 0, 0], shade: 0.8, corners: [[0, 0, 0], [0, 0, 1], [0, 1, 0], [0, 1, 1]] },  // 왼쪽
  { dir: [1, 0, 0], shade: 0.8, corners: [[1, 0, 1], [1, 0, 0], [1, 1, 1], [1, 1, 0]] },   // 오른쪽
  { dir: [0, 1, 0], shade: 0.95, corners: [[0, 1, 1], [1, 1, 1], [0, 1, 0], [1, 1, 0]] },  // 위
  { dir: [0, -1, 0], shade: 0.6, corners: [[0, 0, 0], [1, 0, 0], [0, 0, 1], [1, 0, 1]] },  // 아래
];

/**
 * 물건 그림을 두께 있는 입체로 만든다. 색이 있는 픽셀마다 작은 상자를 놓고, 옆 픽셀과 맞닿은 옆면은 뺀다.
 * 크기는 가로·세로 1, 두께 1/16이고 가운데가 원점이다.
 * PERF: 픽셀 상자를 물체 하나로 합쳐서 그리기 한 번에 끝난다. 물건마다 한 번만 만든다.
 * @param {number} itemId - 물건 번호
 * @returns {THREE.BufferGeometry} 입체 모양
 */
export function buildItemGeometry(itemId) {
  if (geometryCache.has(itemId)) return geometryCache.get(itemId);            // 이미 만들었으면 그대로
  const grid = SPRITES[itemId];                                                // 그림
  const positions = []; const normals = []; const colors = []; const indices = []; // 꼭짓점 목록들
  const unit = 1 / SPRITE_SIZE;                                                // 픽셀 한 칸 크기
  const color = new THREE.Color();                                             // 색 계산용 (계속 다시 씀)
  const isFilled = (x, y) => x >= 0 && x < SPRITE_SIZE && y >= 0 && y < SPRITE_SIZE && grid[y][x] !== null; // 색이 있는 칸인지
  grid.forEach((row, y) => row.forEach((hex, x) => {                           // 칸마다
    if (!hex) return;                                                          // 투명이면 건너뜀
    color.set(hex).convertSRGBToLinear();                                      // 화면 색 → 계산용 색
    PIXEL_FACES.forEach((face) => {                                            // 6면 중
      if (face.dir[0] !== 0 && isFilled(x + face.dir[0], y)) return;           // 옆 픽셀과 붙은 면은 안 보이므로 뺍니다.
      if (face.dir[1] !== 0 && isFilled(x, y - face.dir[1])) return;           // (그림은 y가 아래로 커서 위아래를 뒤집어 봅니다)
      const first = positions.length / 3;                                      // 이번 면 첫 꼭짓점 번호
      face.corners.forEach(([cx, cy, cz]) => {                                 // 꼭짓점 4개
        positions.push((x + cx) * unit - 0.5, (SPRITE_SIZE - 1 - y + cy) * unit - 0.5, (cz - 0.5) * unit); // 가운데가 원점, 위가 +y
        normals.push(face.dir[0], face.dir[1], face.dir[2]);                   // 면 방향
        colors.push(color.r * face.shade, color.g * face.shade, color.b * face.shade); // 면마다 밝기를 달리해 입체감
      });
      indices.push(first, first + 1, first + 2, first + 2, first + 1, first + 3); // 삼각형 2개
    });
  }));
  const geometry = new THREE.BufferGeometry();                                 // 빈 모양
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); // 위치
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3)); // 방향
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));  // 색
  geometry.setIndex(indices);                                                  // 삼각형 순서
  geometryCache.set(itemId, geometry);                                         // 기억해 두고
  return geometry;                                                             // 돌려줍니다.
}
