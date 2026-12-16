/**
 * recipes.js
 * 역할: 만들기 표(제작법) 목록. 무엇을 만들고, 재료가 무엇이고, 어느 작업 장소가 필요한지 적는다.
 * 사용처: crafting.js(가방·만들기 화면), main.js(시험용 window.game)
 */

// 제작법: result [이름, 개수], needs [[이름, 개수], ...], station 'craftingTable'(작업대) | 'furnace'(화로) | 없음(맨손)
export const RECIPES = [
  { result: ['planks', 4], needs: [['wood', 1]] },                                        // 나무 → 판자 4
  { result: ['stick', 4], needs: [['planks', 2]] },                                       // 판자 2 → 막대기 4
  { result: ['craftingTable', 1], needs: [['planks', 4]] },                               // 작업대
  { result: ['torch', 4], needs: [['coal', 1], ['stick', 1]] },                           // 횃불 4
  { result: ['woodSword', 1], needs: [['planks', 2], ['stick', 1]], station: 'craftingTable' },   // 나무 도구
  { result: ['woodPickaxe', 1], needs: [['planks', 3], ['stick', 2]], station: 'craftingTable' }, // 나무 곡괭이
  { result: ['woodAxe', 1], needs: [['planks', 3], ['stick', 2]], station: 'craftingTable' },     // 나무 도끼
  { result: ['woodShovel', 1], needs: [['planks', 1], ['stick', 2]], station: 'craftingTable' },  // 나무 삽
  { result: ['stoneSword', 1], needs: [['stone', 2], ['stick', 1]], station: 'craftingTable' },   // 돌 도구
  { result: ['stonePickaxe', 1], needs: [['stone', 3], ['stick', 2]], station: 'craftingTable' }, // 돌 곡괭이
  { result: ['stoneAxe', 1], needs: [['stone', 3], ['stick', 2]], station: 'craftingTable' },     // 돌 도끼
  { result: ['stoneShovel', 1], needs: [['stone', 1], ['stick', 2]], station: 'craftingTable' },  // 돌 삽
  { result: ['ironSword', 1], needs: [['ironIngot', 2], ['stick', 1]], station: 'craftingTable' },   // 철 도구
  { result: ['ironPickaxe', 1], needs: [['ironIngot', 3], ['stick', 2]], station: 'craftingTable' }, // 철 곡괭이
  { result: ['ironAxe', 1], needs: [['ironIngot', 3], ['stick', 2]], station: 'craftingTable' },     // 철 도끼
  { result: ['ironShovel', 1], needs: [['ironIngot', 1], ['stick', 2]], station: 'craftingTable' },  // 철 삽
  { result: ['bow', 1], needs: [['stick', 3], ['string', 3]], station: 'craftingTable' },  // 활
  { result: ['arrow', 4], needs: [['stick', 1], ['feather', 1], ['stone', 1]], station: 'craftingTable' }, // 화살 4 (돌 촉)
  { result: ['furnace', 1], needs: [['stone', 8]], station: 'craftingTable' },            // 화로
  { result: ['bed', 1], needs: [['planks', 3], ['wool', 3]], station: 'craftingTable' },  // 침대
  { result: ['glass', 1], needs: [['sand', 1]], station: 'furnace' },                     // 모래를 녹여 유리
  { result: ['ironIngot', 1], needs: [['ironOre', 1]], station: 'furnace' },              // 철 광석을 녹여 철 주괴
  { result: ['goldIngot', 1], needs: [['goldOre', 1]], station: 'furnace' }, // 금 광석 → 금 주괴
  { result: ['cookedMeat', 1], needs: [['rawMeat', 1]], station: 'furnace' },             // 고기 굽기
  { result: ['brick', 1], needs: [['dirt', 1]], station: 'furnace' },                     // 흙을 구워 벽돌
  { result: ['cookedFish', 1], needs: [['rawFish', 1]], station: 'furnace' }, // 구운 생선
  { result: ['coal', 1], needs: [['wood', 1]], station: 'furnace' }, // 나무 → 숯
  { result: ['copperIngot', 1], needs: [['copperOre', 1]], station: 'furnace' }, // 구리 광석 → 주괴
  { result: ['goldIngot', 1], needs: [['hellGoldOre', 1]], station: 'furnace' }, // 지옥 금 광석도
  { result: ['alloyScrap', 1], needs: [['ancientOre', 1]], station: 'furnace' }, // 고대 광석 → 고대 조각
  { result: ['hellBrick', 1], needs: [['hellRock', 1]], station: 'furnace' }, // 지옥암 → 지옥 벽돌
  { result: ['alloyIngot', 1], needs: [['alloyScrap', 4], ['goldIngot', 4]], station: 'craftingTable' }, // 고대 조각과 금을 섞은 흑강
  { result: ['bucket', 1], needs: [['ironIngot', 3]], station: 'craftingTable' }, // 양동이
  { result: ['lighter', 1], needs: [['ironIngot', 1], ['coal', 1]], station: 'craftingTable' }, // 점화석 (지옥문 열기)
  { result: ['compass', 1], needs: [['ironIngot', 4], ['redDust', 1]], station: 'craftingTable' }, // 나침반
  { result: ['flamePowder', 2], needs: [['flameRod', 1]] }, // 화염 막대를 빻음
  { result: ['starEye', 1], needs: [['voidPearl', 1], ['flamePowder', 1]] }, // 별의 눈
  { result: ['glowRock', 1], needs: [['glowDust', 4]] }, // 빛 가루를 뭉침
  { result: ['crystalLamp', 1], needs: [['glowRock', 1], ['quartz', 2], ['redDust', 2]], station: 'craftingTable' }, // 수정 등
  { result: ['voidBrick', 4], needs: [['voidStone', 4]], station: 'craftingTable' }, // 공허 벽돌
  { result: ['hotStone', 1], needs: [['emberJelly', 4]], station: 'craftingTable' }, // 뜨거운 돌
  { result: ['quartzBlock', 1], needs: [['quartz', 4]] }, // 석영 블록
  { result: ['goldIngot', 1], needs: [['goldNugget', 9]] }, // 금 조각 모으기
  { result: ['goldNugget', 9], needs: [['goldIngot', 1]] }, // 금 조각으로 나누기
  ...[['coalBlock', 'coal'], ['copperBlock', 'copperIngot'], ['ironBlock', 'ironIngot'], ['goldBlock', 'goldIngot'], ['diamondBlock', 'diamond'], ['emeraldBlock', 'emerald'], ['lapisBlock', 'lapis'], ['redBlock', 'redDust'], ['alloyBlock', 'alloyIngot']].flatMap(([block, material]) => [ // 보관 블록
    { result: [block, 1], needs: [[material, 9]], station: 'craftingTable' }, // 9개를 뭉침
    { result: [material, 9], needs: [[block, 1]] },             // 다시 나눔
  ]),
  { result: ['copperSword', 1], needs: [['copperIngot', 2], ['stick', 1]], station: 'craftingTable' }, // 구리 도구
  { result: ['copperPickaxe', 1], needs: [['copperIngot', 3], ['stick', 2]], station: 'craftingTable' }, // 곡괭이
  { result: ['copperAxe', 1], needs: [['copperIngot', 3], ['stick', 2]], station: 'craftingTable' }, // 도끼
  { result: ['copperShovel', 1], needs: [['copperIngot', 1], ['stick', 2]], station: 'craftingTable' }, // 삽
  { result: ['copperHoe', 1], needs: [['copperIngot', 2], ['stick', 2]], station: 'craftingTable' }, // 괭이
  ...['Sword', 'Pickaxe', 'Axe', 'Shovel', 'Helmet', 'Chestplate', 'Leggings', 'Boots'].map((part) => ( // 흑강: 다이아몬드 장비를 강화 (걸린 마법은 그대로)
    { result: [`alloy${part}`, 1], needs: [[`diamond${part}`, 1], ['alloyIngot', 1]], station: 'craftingTable', upgrades: `diamond${part}` })), // 부위마다
  { result: ['fishingRod', 1], needs: [['stick', 3], ['string', 2]], station: 'craftingTable' }, // 낚싯대
  { result: ['shield', 1], needs: [['planks', 6], ['ironIngot', 1]], station: 'craftingTable' }, // 방패
  { result: ['bottle', 3], needs: [['glass', 3]], station: 'craftingTable' }, // 빈 병
  { result: ['brewingStand', 1], needs: [['flameRod', 1], ['stone', 3]], station: 'craftingTable' }, // 물약 솥 (마을에서도 삼)
  { result: ['hayBlock', 1], needs: [['wheat', 9]], station: 'craftingTable' }, // 밀짚 더미
  { result: ['wheat', 9], needs: [['hayBlock', 1]] },            // 다시 밀로
  { result: ['starSword', 1], needs: [['starShard', 5], ['diamond', 1], ['stick', 1]], station: 'craftingTable' }, // 별빛 검
  { result: ['potionSpeed', 1], needs: [['bottle', 1], ['redDust', 2], ['wheat', 1]], station: 'brewingStand' }, // 빠름 물약
  { result: ['potionStrength', 1], needs: [['bottle', 1], ['flamePowder', 1], ['blastPowder', 1]], station: 'brewingStand' }, // 힘 물약
  { result: ['potionHeal', 1], needs: [['bottle', 1], ['apple', 1], ['goldNugget', 3]], station: 'brewingStand' }, // 회복 물약
  { result: ['potionNight', 1], needs: [['bottle', 1], ['lapis', 1], ['mushroom', 1]], station: 'brewingStand' }, // 밤눈 물약
  { result: ['potionFire', 1], needs: [['bottle', 1], ['emberJelly', 1]], station: 'brewingStand' }, // 불막이 물약
  { result: ['potionBreath', 1], needs: [['bottle', 1], ['rawFish', 1], ['lapis', 1]], station: 'brewingStand' }, // 물숨 물약
  { result: ['chest', 1], needs: [['planks', 8]], station: 'craftingTable' },             // 상자 (27칸 보관)
  { result: ['door', 3], needs: [['planks', 6]], station: 'craftingTable' },              // 나무 문 3개
  { result: ['ladder', 3], needs: [['stick', 7]], station: 'craftingTable' },             // 사다리 3개
  { result: ['fence', 3], needs: [['planks', 4], ['stick', 2]], station: 'craftingTable' }, // 울타리
  { result: ['fenceGate', 1], needs: [['planks', 2], ['stick', 4]], station: 'craftingTable' }, // 울타리 문
  { result: ['enchantingTable', 1], needs: [['diamond', 2], ['brick', 4], ['leather', 1]], station: 'craftingTable' }, // 마법부여대
  { result: ['blastBlock', 1], needs: [['blastPowder', 5], ['sand', 4]], station: 'craftingTable' }, // 폭약
  { result: ['goldenApple', 1], needs: [['apple', 1], ['goldIngot', 4]], station: 'craftingTable' }, // 황금 사과
  { result: ['goldSword', 1], needs: [['goldIngot', 2], ['stick', 1]], station: 'craftingTable' }, // 금 도구
  { result: ['goldPickaxe', 1], needs: [['goldIngot', 3], ['stick', 2]], station: 'craftingTable' }, // 금 곡괭이
  { result: ['goldAxe', 1], needs: [['goldIngot', 3], ['stick', 2]], station: 'craftingTable' }, // 금 도끼
  { result: ['goldShovel', 1], needs: [['goldIngot', 1], ['stick', 2]], station: 'craftingTable' }, // 금 삽
  { result: ['goldHoe', 1], needs: [['goldIngot', 2], ['stick', 2]], station: 'craftingTable' }, // 금 괭이
  { result: ['bread', 1], needs: [['wheat', 3]], station: 'craftingTable' },              // 밀 3개 → 빵
  { result: ['woodHoe', 1], needs: [['planks', 2], ['stick', 2]], station: 'craftingTable' },    // 괭이 (흙을 농지로)
  { result: ['stoneHoe', 1], needs: [['stone', 2], ['stick', 2]], station: 'craftingTable' },    // 돌 괭이
  { result: ['ironHoe', 1], needs: [['ironIngot', 2], ['stick', 2]], station: 'craftingTable' }, // 철 괭이
  { result: ['diamondSword', 1], needs: [['diamond', 2], ['stick', 1]], station: 'craftingTable' },   // 다이아몬드 도구
  { result: ['diamondPickaxe', 1], needs: [['diamond', 3], ['stick', 2]], station: 'craftingTable' }, // 다이아몬드 곡괭이
  { result: ['diamondAxe', 1], needs: [['diamond', 3], ['stick', 2]], station: 'craftingTable' },     // 다이아몬드 도끼
  { result: ['diamondShovel', 1], needs: [['diamond', 1], ['stick', 2]], station: 'craftingTable' },  // 다이아몬드 삽
  ...[['leather', 'leather'], ['copper', 'copperIngot'], ['iron', 'ironIngot'], ['gold', 'goldIngot'], ['diamond', 'diamond']].flatMap(([prefix, material]) => [ // 갑옷 3등급 × 4종
    { result: [`${prefix}Helmet`, 1], needs: [[material, 5]], station: 'craftingTable' },     // 투구·모자 (재료 5)
    { result: [`${prefix}Chestplate`, 1], needs: [[material, 8]], station: 'craftingTable' }, // 갑옷·옷 (재료 8)
    { result: [`${prefix}Leggings`, 1], needs: [[material, 7]], station: 'craftingTable' },   // 바지 (재료 7)
    { result: [`${prefix}Boots`, 1], needs: [[material, 4]], station: 'craftingTable' },      // 신발·장화 (재료 4)
  ]),
];
