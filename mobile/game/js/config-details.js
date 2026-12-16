/**
 * config-details.js
 * 역할: 몹·보스·무기·날씨의 세부 값(거리·시간·빠르기·확률)을 모은다. 자주 바꾸는 큰 값은 config.js에 있다.
 * 사용처: config.js가 CONFIG에 합친다. 다른 파일은 이 파일을 직접 쓰지 않고 CONFIG.이름으로 읽는다.
 */

export const DETAIL_CONFIG = { // 세부 값 (CONFIG에 합쳐짐)
  // ----- 동물 세부 값 -----
  BABY_FEED_RATIO: 0.8,           // 새끼에게 먹이를 주면 남은 자랄 시간에 곱하는 값
  MATE_SEARCH_DISTANCE: 10,       // 짝을 찾는 거리(블록)
  FEED_FOLLOW_DISTANCE: 8,        // 손에 든 먹이를 보고 따라오는 거리(블록)
  VILLAGER_CHECK_SECONDS: 1.5,    // 주민이 있어야 할 마을을 살피는 간격(초)
  VILLAGER_SEARCH_DISTANCE: 50,   // 주민을 만들 마을을 찾는 거리(블록)
  VILLAGER_SPAWN_DISTANCE: 40,    // 마을이 이 거리 안이면 주민을 만듦(블록)
  VILLAGER_HOME_DISTANCE: 9,      // 집에서 이만큼 멀어지면 돌아감(블록)
  VILLAGER_GREET_DISTANCE: 2.2,   // 주민이 멈춰 서서 바라보는 거리(블록)

  // ----- 화살·던진 것·무기 세부 값 -----
  ARROW_PICKUP_DISTANCE: 1.4,     // 박힌 화살을 줍는 거리(블록)
  ARROW_STEP: 0.2,                // 화살을 나눠 움직이는 길이(블록). 빨라도 벽을 뚫지 않게
  SHOT_STEP: 0.25,                // 구슬·불덩이를 나눠 움직이는 길이(블록)
  SHOT_LIFETIME: 8,               // 던진 구슬·불덩이가 사라지는 시간(초)
  FIREBALL_BURN_SECONDS: 4,       // 불덩이에 맞으면 불이 붙는 시간(초)
  STAR_EYE_FLY_SECONDS: 2.6,      // 별의 눈이 날아가다 멈추는 시간(초)
  STAR_EYE_KEEP_CHANCE: 0.8,      // 별의 눈이 깨지지 않고 떨어질 확률
  TELEPORT_TRIES: 24,             // 순간 이동할 자리를 찾아보는 횟수
  STAFF_STAR_SPEED: 26,           // 지팡이 별이 나는 속도(블록/초)
  STAFF_STAR_LIFETIME: 3,         // 지팡이 별이 사라지는 시간(초)
  BOOMERANG_TURN_SECONDS: 0.55,   // 부메랑이 돌아서는 때(초)
  BOOMERANG_BACK_SPEED: 24,       // 부메랑이 돌아오는 속도(블록/초)
  BOOMERANG_CATCH_DISTANCE: 1.1,  // 돌아온 부메랑을 잡는 거리(블록)
  SHIELD_WEAR_RATIO: 4,           // 막은 피해를 이 수로 나눈 만큼 방패가 닳음
  CRITICAL_MULTIPLIER: 1.5,       // 떨어지며 때릴 때 피해 배수
  WRONG_TOOL_SLOWDOWN: 3.3,       // 알맞은 도구가 아니면 캐는 시간이 이만큼 길어짐
  WATER_DIG_RATIO: 0.5,           // 물속에서 캐는 빠르기 배수
  AIR_DIG_RATIO: 0.4,             // 공중에 떠서 캐는 빠르기 배수
  DIG_SOUND_SECONDS: 0.25,        // 캐는 소리 간격(초)

  // ----- 공허 용 세부 값 -----
  DRAGON_ANGRY_PACE: 1.3,         // 화난 용의 빠르기 배수
  DRAGON_CIRCLE_SPEED: 0.42,      // 하늘을 도는 빠르기(라디안/초)
  DRAGON_FLY_SPEED: 12,           // 하늘을 돌 때 속도(블록/초)
  DRAGON_DIVE_SPEED: 15,          // 덮칠 때 속도(블록/초)
  DRAGON_SPIT_SECONDS: 2.6,       // 별똥을 쏘는 가장 짧은 간격(초)
  DRAGON_ANGRY_CIRCLE_SECONDS: 8, // 화났을 때 하늘을 도는 시간(초)
  DRAGON_CIRCLE_SECONDS: 11,      // 하늘을 도는 시간(초)
  DRAGON_REST_CHANCE: 0.4,        // 수정이 남았을 때 땅에 앉을 확률
  DRAGON_REST_CHANCE_NO_CRYSTAL: 0.65,// 수정을 다 깼을 때 땅에 앉을 확률
  DRAGON_DIVE_DAMAGE: 20,         // 덮치기 피해
  DRAGON_DIVE_SECONDS: 5,         // 덮치기를 그만두는 시간(초)
  DRAGON_LAND_LIMIT_SECONDS: 9,   // 내려앉기를 기다리는 가장 긴 시간(초)
  DRAGON_BREATH_START: 1,         // 앉은 지 몇 초 뒤 숨결을 뿜기 시작하는지
  DRAGON_BREATH_END: 3.4,         // 숨결을 멈추는 때(초)
  DRAGON_GUST_TIME: 4.4,          // 돌풍을 일으키는 때(초). 그 뒤로는 지쳐서 앉아 있음
  DRAGON_SIT_SECONDS: 9,          // 다시 날아오르는 때(초)
  DRAGON_POOL_SECONDS: 0.42,      // 별불 웅덩이를 까는 간격(초)
  STAR_BALL_SPEED: 15,            // 별똥이 나는 속도(블록/초)
  STAR_BALL_DAMAGE: 14,           // 별똥 피해
  STAR_BALL_SPLASH: 1.6,          // 별똥이 터지는 범위(블록)
  BOSS_TOUCH_SECONDS: 1.5,        // 몸에 부딪혀 다친 뒤 다시 다칠 때까지 시간(초)

  // ----- 공허 가오리 세부 값 -----
  MANTA_CIRCLE_SPEED: 0.75,       // 하늘을 도는 빠르기(라디안/초)
  MANTA_ORB_SPEED: 1.5,           // 보호 구슬이 도는 빠르기(라디안/초)
  MANTA_FLY_SPEED: 13,            // 하늘을 돌 때 속도(블록/초)
  MANTA_RAIN_SECONDS: 4.2,        // 별비를 내리는 간격(초)
  MANTA_RAIN_COUNT: 5,            // 한 번에 떨어지는 별 수
  MANTA_CIRCLE_SECONDS: 9,        // 하늘을 돌다 돌진을 준비하는 시간(초)
  MANTA_AIM_DISTANCE: 13,         // 돌진하기 전에 물러서는 거리(블록)
  MANTA_FIRST_AIM_SECONDS: 2,     // 첫 돌진을 겨누는 시간(초)
  MANTA_NEXT_AIM_SECONDS: 1.35,   // 이어지는 돌진을 겨누는 시간(초)
  MANTA_LINE_SECONDS: 0.75,       // 돌진 몇 초 전에 바닥 줄을 긋는지
  MANTA_HIT_DISTANCE: 2.7,        // 돌진에 부딪히는 거리(블록)
  MANTA_GUARDED_PUSH: 5,          // 방패로 막았을 때 밀리는 세기
  MANTA_PUSH: 13,                 // 돌진에 부딪혀 밀리는 세기
  MANTA_DASH_DISTANCE: 26,        // 한 번에 돌진하는 거리(블록)
  MANTA_CALL_HEALTH: [0.6, 0.3],  // 체력이 이 비율 아래로 내려가면 꼬마 가오리를 부름

  // ----- 보스 바닥 공격·등장 세부 값 -----
  GUST_DAMAGE: 6,                 // 돌풍 피해
  GUST_PUSH: 17,                  // 돌풍이 옆으로 미는 세기
  POOL_TICK_SECONDS: 0.5,         // 별불 위에서 다치는 간격(초)
  MANTA_APPEAR_MARGIN: 12,        // 바깥 섬에 이만큼 들어서면 가오리가 나타남(블록)
  GUARD_NOTICE_MS: 6000,          // "보호 구슬이 막고 있어요" 안내 간격(1000분의 1초)
  BOSS_DEATH_SECONDS: 4.5,        // 보스가 쓰러지는 시간(초)
  CRYSTAL_BREAK_DAMAGE: 10,       // 회복 수정이 깨질 때 용이 받는 피해
  CRYSTAL_HEAL_DISTANCE: 30,      // 회복 수정이 용을 치료하는 거리(블록)

  // ----- 폭발 세부 값 -----
  EXPLOSION_SHIELD_RATIO: 0.25,   // 벽 뒤에 있을 때 폭발 피해 배수
  BLAST_CHECK_STEP: 0.4,          // 폭발을 벽이 막는지 확인하는 간격(블록)
  FIREBALL_PUFFS: 12,             // 폭발할 때 피어나는 불덩이 수

  // ----- 낚시 세부 값 -----
  FISH_CAST_SPEED: 13,            // 찌를 던지는 속도(블록/초)
  FISH_WAIT_EXTRA: 6,             // 입질까지 기다리는 시간에 더해지는 무작위 시간(초)
  FISH_RAIN_SPEED: 1.5,           // 비 올 때 입질이 빨라지는 배수
  FISH_LIMIT_SECONDS: 90,         // 낚싯줄을 저절로 거두는 시간(초)

  // ----- 유성 세부 값 -----
  METEOR_TRIES: 30,               // 유성이 떨어질 자리를 찾아보는 횟수
  METEOR_HIT_DISTANCE: 5,         // 유성에 맞는 거리(블록)
  METEOR_MOB_DAMAGE: 30,          // 유성에 맞은 몹의 피해
  METEOR_PLAYER_DAMAGE: 40,       // 유성에 맞은 플레이어의 피해
  METEOR_FOUND_DISTANCE: 4,       // 이만큼 가까이 가면 유성 자리를 찾은 것으로 봄(블록)

  // ----- 몹 움직임·공격 세부 값 -----
  WANDERER_LOOK_DISTANCE: 26,     // 그림자 방랑자가 눈을 마주치는 거리(블록)
  WANDERER_LOOK_ANGLE: 0.992,     // 눈이 마주쳤다고 보는 정도 (1이면 정확히 가운데)
  MOB_HURT_SECONDS: 0.3,          // 몹이 맞고 빨개지는 시간(초)
  MOB_HIT_JUMP: 4,                // 맞았을 때 튀어 오르는 속도(블록/초)
  ANIMAL_FLEE_SECONDS: 5,         // 맞은 동물이 도망치는 시간(초)
  GOBLIN_HELP_DISTANCE: 16,       // 맞은 도깨비를 도우러 오는 거리(블록)
  MOB_ANGRY_SECONDS: 30,          // 화난 몹이 화를 푸는 시간(초)
  BARTER_SECONDS: 1.8,            // 도깨비가 금을 살펴보는 시간(초)
  MOB_LAVA_DAMAGE: 8,             // 용암에 빠진 몹의 피해
  SHOOTER_FAR_DISTANCE: 12,       // 쏘는 몹이 다가오기 시작하는 거리(블록)
  SHOOTER_NEAR_DISTANCE: 6,       // 쏘는 몹이 물러나는 거리(블록)
  MOB_SLOW_RATIO: 0.6,            // 옆걸음·어슬렁거릴 때 빠르기 배수
  MOB_NIGHT_SPEED: 1.2,           // 밤에 쫓아오는 빠르기 배수
  ANIMAL_FOLLOW_SPEED: 1.4,       // 먹이나 짝을 따라가는 빠르기 배수
  MOB_IDLE_CHANCE: 0.4,           // 어슬렁거리다 가만히 있을 확률
  WANDERER_DODGE_SECONDS: 2.5,    // 맞은 방랑자가 다시 피할 수 있는 간격(초)
  MOB_DEATH_SECONDS: 0.7,         // 쓰러진 몹이 사라지는 시간(초)
  MOB_WATER_SPEED: 0.6,           // 물속에서 몹의 빠르기 배수
  MOB_FLY_UP_SPEED: 2.2,          // 떠다니는 몹이 막혔을 때 떠오르는 속도(블록/초)
  MOB_CLIMB_SPEED: 3,             // 거미가 벽을 타는 속도(블록/초)
  MOB_TURN_SPEED: 9,              // 몬스터가 몸을 돌리는 빠르기
  ANIMAL_TURN_SPEED: 5,           // 동물이 몸을 돌리는 빠르기
  SPIDER_LEAP_DISTANCE: 4,        // 거미가 뛰어드는 거리(블록)
  SPIDER_LEAP_POWER: 6,           // 거미가 뛰어드는 속도(블록/초)
  SPIDER_LEAP_SECONDS: 2.5,       // 거미가 다시 뛰어들 때까지 시간(초)
  SKELETON_SHOOT_DISTANCE: 16,    // 해골 궁수가 쏘는 거리(블록)
  EMBER_REST_SECONDS: 3.4,        // 불씨 정령이 세 발을 쏘고 쉬는 시간(초)
  EMBER_SHOT_SECONDS: 0.38,       // 이어서 쏘는 간격(초)
  EMBER_BALL_SPEED: 13,           // 불씨 정령의 불덩이 속도(블록/초)
  EMBER_SHOOT_DISTANCE: 20,       // 불씨 정령이 쏘는 거리(블록)
  MOB_SPAWN_HEIGHT: 40,           // [NEW] 플레이어와 위아래로 이보다 멀면 땅 위에 몹을 만들지 않음(블록)
  MOB_SPAWN_TRIES: 6,             // 몹이 설 자리를 찾아보는 횟수

  // ----- 플레이어 몸 세부 값 -----
  LAVA_SPEED_MULTIPLIER: 0.6,     // 용암 속에서 걷는 속도 배수
  GLIDE_DIVE_SPEED: 14,           // 활공하며 아래를 볼 때 빨라지는 정도
  PUSH_FADE_SPEED: 2.6,           // 밀려난 힘이 줄어드는 빠르기
  SPRINT_MIN_HUNGER: 6,           // 배고픔이 이 값보다 많아야 달릴 수 있음
  GUARD_INVINCIBLE_RATIO: 0.6,    // 방패로 막은 뒤 안 다치는 시간 배수
  SPRINT_HUNGER_PACE: 3,          // 달릴 때 배고파지는 빠르기 배수
  IDLE_HUNGER_PACE: 0.5,          // 가만히 있을 때 배고파지는 빠르기 배수
  ARMOR_MAX_REDUCTION: 0.85,      // 갑옷과 마법으로 줄일 수 있는 피해의 한도
  HEAT_DAMAGE_SECONDS: 0.5,       // 용암·뜨거운 돌에서 다치는 간격(초)
  XP_PICKUP_DISTANCE: 0.6,        // 경험치 구슬을 먹는 거리(블록)
  DEATH_XP_LIMIT: 100,            // 쓰러졌을 때 떨어뜨리는 경험치 한도
  DEATH_XP_PER_LEVEL: 7,          // 쓰러졌을 때 레벨마다 떨어뜨리는 경험치
  DROP_DELAY: 0.5,                // 떨어진 물건을 주울 수 있을 때까지 시간(초)

  // ----- 날씨 세부 값 -----
  THUNDER_DARKNESS: 0.6,          // 천둥칠 때 하늘이 어두워지는 정도
  RAIN_DARKNESS: 0.42,            // 비 올 때 하늘이 어두워지는 정도
  BOLT_SECONDS: 0.25,             // 번개가 보이는 시간(초)
  WEATHER_FADE_SECONDS: 6,        // 비가 서서히 오고 그치는 시간(초)
  RAIN_VISIBLE_LEVEL: 0.3,        // 비가 온다고 보는 세기 (0~1)

  // ----- 지하 유적 소환석 세부 값 -----
  SPAWNER_TRIES: 8,               // 소환할 자리를 찾아보는 횟수
  SPAWNER_HEIGHT_DISTANCE: 8,     // 위아래로 이만큼 가까워야 소환석이 움직임(블록)
};
