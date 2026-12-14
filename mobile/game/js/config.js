/**
 * js/config.js
 * 역할: 게임 설정값(CONFIG)과 텍스처·블록 종류 목록을 모아 둔다.
 * 사용처: index.html 에서 <script src="js/config.js"> 로 불러온다.
 * 의존: Three.js (먼저 불러와야 함)
 */

// ===== 1. 설정 (값은 여기서만 바꾼다) =====
const CONFIG = {
  DAY_SKY_COLOR: 0x8ec5f0,  // 한낮의 하늘색
  NIGHT_SKY_COLOR: 0x0b1026, // 한밤의 하늘색
  SUNSET_SKY_COLOR: 0xf08a4b, // 해 뜰 때·질 때 하늘에 섞이는 노을색
  DAY_AMBIENT_LIGHT: 0.55,  // 낮의 전체 빛 세기
  NIGHT_AMBIENT_LIGHT: 0.18, // 밤의 전체 빛 세기 (0이면 아무것도 안 보인다)
  SUN_LIGHT_INTENSITY: 0.65, // 햇빛(한 방향 빛) 세기 (면마다 밝기 차이를 만든다)
  MOON_LIGHT_INTENSITY: 0.12, // 달빛 세기
  DAY_LENGTH_SECONDS: 360,  // 낮+밤 한 바퀴 시간(초). 360 → 낮 3분, 밤 3분
  START_TIME_OF_DAY: 0.05,  // 처음 시작 시각 (0 = 해 뜸, 0.25 = 한낮, 0.5 = 해 짐, 0.75 = 한밤)
  SUN_DISTANCE: 300,        // 해·달을 카메라에서 이만큼 떨어진 하늘에 그린다
  STAR_COUNT: 400,          // 밤하늘 별 개수
  WATER_LEVEL: 4,           // 물 높이. 땅이 이보다 낮은 곳은 물이 찬다 (y < WATER_LEVEL 인 빈 칸 = 물)
  RIVER_SCALE: 0.008,       // 작을수록 강이 길고 완만하게 굽는다
  RIVER_WIDTH: 0.05,        // 클수록 강이 넓어진다 (노이즈 값 기준)
  WATER_FLOW_DISTANCE: 7,   // 물이 옆으로 퍼질 수 있는 최대 칸 수 (물 샘에서부터)
  WATER_FLOW_STEP_SECONDS: 0.25, // 물이 한 칸 흘러가는 데 걸리는 시간(초)
  FLOWING_WATER_STORAGE_KEY: 'voxelWorld:flowingWater:v1', // 흘러나온 물 저장 이름
  BEACH_HEIGHT: 1,          // 물 높이보다 이만큼 높은 곳까지는 모래 (물가 모래밭)
  CHERRY_BIOME_THRESHOLD: 0.35, // 벚꽃 지역 노이즈가 이 값보다 크면 그곳 나무는 벚꽃나무
  FLOWER_CHANCE: 0.05,      // 잔디 한 칸 위에 꽃이 필 확률
  SWIM_UP_SPEED: 3,         // 물속에서 스페이스를 누르면 떠오르는 속도
  SWIM_SINK_SPEED: 1.5,     // 물속에서 가라앉는 최대 속도 (물은 천천히 가라앉는다)
  SWIM_SPEED_FACTOR: 0.6,   // 물속 걷는 속도 비율
  SUN_DAMAGE_PER_SECOND: 5, // 햇빛을 받는 몬스터가 1초마다 잃는 체력
  SUN_DAMAGE_MIN_DAYLIGHT: 0.5, // 낮 밝기(0~1)가 이 값 이상일 때만 햇빛 피해를 준다
  WORLD_SEED: 20240636,     // 지형 모양을 정하는 씨앗값. 같은 값이면 항상 같은 지형이 나온다
  CHUNK_SIZE: 16,           // 한 청크의 가로/세로 블록 수
  RENDER_DISTANCE: 3,       // 청크 단위. 클수록 멀리 보이지만 느려짐
  CHUNKS_PER_FRAME: 1,      // 한 프레임에 새로 만드는 청크 수 (많으면 이동할 때 화면이 끊긴다)
  BASE_TERRAIN_HEIGHT: 8,   // 평균 땅 높이 (블록 수)
  MAX_TERRAIN_HEIGHT: 24,   // 지형 최대 높이 (블록 수)
  TERRAIN_SCALE: 0.03,      // 작을수록 산이 넓고 완만해진다
  TERRAIN_AMPLITUDE: 10,    // 클수록 산은 높고 계곡은 깊어진다
  SNOW_HEIGHT: 15,          // 표면 블록 높이가 이 값 이상이면 눈
  DIRT_DEPTH: 3,            // 표면 아래 흙 층 두께 (그 아래는 돌)
  MONSTER_COUNT: 6,         // 동시에 나오는 몬스터 수 (좀비·거미·해골을 섞어서)
  ANIMAL_COUNT: 8,          // 동시에 나오는 중립 동물 수 (양·소·말·천마)
  MOB_SPAWN_MIN_DISTANCE: 12, // 플레이어로부터 이 거리 ~ 아래 거리 사이에 나타난다
  MOB_SPAWN_MAX_DISTANCE: 20,
  MOB_DESPAWN_DISTANCE: 48,   // 이보다 멀어진 몹은 지우고 플레이어 근처에 새로 만든다 (친해진 말은 예외)
  MOB_STOP_DISTANCE: 0.5,     // 몬스터가 이만큼 가까우면 멈춘다 (플레이어 위치에서 떨리지 않게)
  MOB_RESPAWN_SECONDS: 10,    // 쓰러진 몹 대신 새 몹이 나타나기까지의 시간(초) → 몹 수가 유지된다
  MOB_KNOCKBACK_SPEED: 6,     // 맞은 몹이 뒤로 밀려나는 속도 (초당 블록 수)
  MOB_KNOCKBACK_SECONDS: 0.25, // 밀려나는 시간(초). 이동안은 스스로 걷지 않는다
  MOB_HIT_FLASH_SECONDS: 0.2, // 맞았을 때 빨갛게 번쩍이는 시간(초)
  MONSTER_ATTACK_COOLDOWN_SECONDS: 1, // 몬스터 한 마리가 근접 공격 후 다시 공격하기까지의 시간(초)
  SHIELD_DISTANCE: 2.5,     // 플레이어와 이 거리 안에 있는 중립 동물은 몬스터 공격을 대신 맞을 수 있다
  SHIELD_CHANCE: 0.5,       // 대신 맞을 확률 (0.5 = 절반)
  XP_PER_LEVEL: 100,        // 레벨 1 올리는 데 필요한 경험치 (좀비 경험치 10 × 10마리)
  PLAYER_STORAGE_KEY: 'voxelWorld:player:v1', // 레벨·경험치 저장 이름
  BOND_DISTANCE: 1.5,       // 말과 이 거리 안에 붙어 있으면 친해지는 시간이 쌓인다
  BOND_SECONDS: 5,          // 이 시간 동안 계속 붙어 있으면 친해진다 (떨어지면 처음부터)
  RIDE_DISTANCE: 2.5,       // 친해진 말과 이 거리 안이면 F 키로 탈 수 있다
  RIDE_EYE_OFFSET: 0.7,     // 말을 탔을 때 눈높이 = 말 키 + 이 값
  HORSE_JUMP_POWER: 10,     // 말을 타고 점프할 때의 시작 속도 (2칸 벽도 넘는다)
  FLY_SPEED: 6,             // 천마를 타고 스페이스를 누르고 있을 때 올라가는 속도
  BOW_USES: 10,             // 활 하나로 쏠 수 있는 화살 수 (다 쓰면 활이 사라지는 소모품)
  BOW_ARROW_SPEED: 30,      // 플레이어가 쏜 화살 속도 (초당 블록 수)
  BOW_DAMAGE: 15,           // 플레이어 화살 한 발의 피해
  ARROW_GRAVITY: 6,         // 화살이 아래로 휘는 정도 (일반 중력보다 약하게)
  ARROW_LIFETIME_SECONDS: 4, // 아무것도 안 맞은 화살이 사라지기까지의 시간(초)
  INVINCIBLE_SECONDS: 1,         // 피해를 입은 뒤 무적 시간 (없으면 체력이 순식간에 0이 된다)
  PLAYER_MAX_HEALTH: 100,
  HEALTH_REGEN_PER_SECOND: 2,    // 초당 회복하는 체력 (2 → 0에서 가득 찰 때까지 50초)
  HEALTH_REGEN_DELAY_SECONDS: 3, // 마지막으로 맞은 뒤 이 시간이 지나야 회복이 시작된다 (맞는 중에 회복되면 긴장감이 없음)
  HOTBAR_SIZE: 9,           // 화면 아래에 항상 보이는 칸 수 (숫자키 1~9)
  INVENTORY_SIZE: 36,       // 인벤토리 전체 칸 수 (핫바 9칸 + 창에서만 보이는 27칸)
  MAX_STACK_SIZE: 64,       // 한 칸에 쌓을 수 있는 같은 블록의 최대 개수
  INVENTORY_STORAGE_KEY: 'voxelWorld:inventory:v2', // 인벤토리 저장 이름 (v2: 칸에 블록뿐 아니라 활 같은 아이템도 들어감)
  OLD_INVENTORY_STORAGE_KEY: 'voxelWorld:inventory:v1', // 예전 형식. 있으면 v2 로 옮겨 읽는다
  REACH_DISTANCE: 5,        // 블록을 조준·설치할 수 있는 최대 거리 (블록 단위)
  PLAYER_SPEED: 5,          // 초당 이동 블록 수
  PLAYER_WIDTH: 0.6,        // 플레이어 몸 가로·세로 (1보다 작아야 한 칸 통로를 지나갈 수 있다)
  PLAYER_HEIGHT: 1.8,       // 플레이어 키 (2보다 작아야 두 칸 높이 굴을 지나갈 수 있다)
  PLAYER_EYE_HEIGHT: 1.6,   // 발에서 눈까지 높이 (블록 단위)
  GRAVITY: 20,              // 초당 아래로 빨라지는 정도
  JUMP_POWER: 8,            // 점프 시작 속도. 블록 약 1.5칸 높이까지 뛴다 (2칸 벽은 못 넘음)
  MAX_FALL_SPEED: 30,       // 아무리 오래 떨어져도 이보다 빨라지지 않는다 (초당 블록 수)
  PHYSICS_STEP_SECONDS: 0.01, // 물리 계산 한 걸음의 시간. 작을수록 정확하지만 계산이 많아진다
  FALL_LIMIT_Y: -20,        // 이보다 아래로 떨어지면 처음 위치로 되돌린다
  MIN_TERRAIN_HEIGHT: 2,    // 가장 낮은 땅 높이. 2 이상이어야 기반암(y=0) 위에 흙·잔디가 한 칸 이상 덮인다
  TREE_CHANCE: 0.02,        // 잔디 한 칸에 나무가 자랄 확률 (0.02 = 100칸 중 약 2그루)
  TREE_TRUNK_MIN_HEIGHT: 4, // 나무 줄기 높이 (4 ~ 5칸 중 무작위)
  TREE_LEAF_RADIUS: 2,      // 잎이 줄기에서 옆으로 퍼지는 칸 수
  PLAYER_ATTACK_DAMAGE: 10, // 몹을 한 번 때릴 때 깎는 체력
  STORAGE_KEY: 'voxelWorld:changedBlocks:v1', // localStorage 저장 이름 (형식을 바꾸면 v2 로 올린다)
  PARTICLE_COUNT: 12,       // 블록 하나를 부술 때 튀는 파편 수
  PARTICLE_SIZE: 0.15,      // 파편 한 변의 길이 (블록 단위)
  PARTICLE_SPEED: 3,        // 파편이 튀어 나가는 최대 속도 (초당 블록 수)
  PARTICLE_LIFETIME_SECONDS: 1, // 파편이 사라지기까지의 시간(초)
  MOUSE_SENSITIVITY: 0.002, // 마우스 1픽셀 움직일 때 도는 각도(라디안)
  MAX_FRAME_SECONDS: 0.05,  // 한 프레임 간격의 최댓값 (탭 전환 후 순간이동 방지)
};

// ===== 2. 블록 종류 =====
// 블록 종류마다 기본 색을 정해 둔다 (키는 소문자 문자열)
// 텍스처(그림) 목록. 그림 파일을 못 읽으면 fallbackColor 로 칠한다
// 파일 위치: assets/textures/<이름>.png
const TEXTURES = {
  'grass-top': { fallbackColor: 0x6aa84f },
  'grass-side': { fallbackColor: 0x8a5a36 },
  'dirt-side': { fallbackColor: 0x8a5a36 },
  'wood': { fallbackColor: 0x6e4a2a },
  'wood-top': { fallbackColor: 0xb48a55 },
  'stone': { fallbackColor: 0x8a8a8a },
  'brick': { fallbackColor: 0xb5452f },
  'snow': { fallbackColor: 0xf4f8fb },
  'leaves': { fallbackColor: 0x2f7d32 },
  'bedrock': { fallbackColor: 0x1e1e24 },
  'sand': { fallbackColor: 0xdcce97 },
  'water': { fallbackColor: 0x2f6fd0, isWater: true },      // 반투명하게 그린다
  'cherry-log': { fallbackColor: 0x4a2b2e },
  'cherry-log-top': { fallbackColor: 0xd49a8c },
  'cherry-leaves': { fallbackColor: 0xf2a7c3 },
  // 꽃 그림은 배경이 투명하다 (isCutout: 투명한 픽셀은 그리지 않음)
  'flower-red': { fallbackColor: 0xd8343a, isCutout: true },
  'flower-yellow': { fallbackColor: 0xf2c230, isCutout: true },
  'flower-blue': { fallbackColor: 0x5b8def, isCutout: true },
};

// 블록 종류마다 대표 색과, 윗면·옆면·아랫면에 붙일 텍스처 이름을 정한다 (키는 소문자 문자열)
// 선택 속성:
//   isUnbreakable: 부술 수 없다
//   isSolid: false 면 몸이 통과한다 (물·꽃). 없으면 단단한 블록
//   shape: 'liquid' = 반투명 물, 'cross' = X 자로 엇갈린 두 장의 그림 (꽃)
//   isLeaves: 나무 잎 (나무를 만들 때 땅·줄기를 덮어쓰지 않는다)
const BLOCK_TYPES = {
  grass: { color: 0x6aa84f, faces: { top: 'grass-top', side: 'grass-side', bottom: 'dirt-side' } },
  dirt: { color: 0x8a5a36, faces: { top: 'dirt-side', side: 'dirt-side', bottom: 'dirt-side' } },
  wood: { color: 0x6e4a2a, faces: { top: 'wood-top', side: 'wood', bottom: 'wood-top' } },
  stone: { color: 0x8a8a8a, faces: { top: 'stone', side: 'stone', bottom: 'stone' } },
  brick: { color: 0xb5452f, faces: { top: 'brick', side: 'brick', bottom: 'brick' } },
  snow: { color: 0xf4f8fb, faces: { top: 'snow', side: 'snow', bottom: 'snow' } },
  leaves: { color: 0x3f8a34, faces: { top: 'leaves', side: 'leaves', bottom: 'leaves' }, isLeaves: true },
  sand: { color: 0xdcce97, faces: { top: 'sand', side: 'sand', bottom: 'sand' } },
  'cherry-log': { color: 0x4a2b2e, faces: { top: 'cherry-log-top', side: 'cherry-log', bottom: 'cherry-log-top' } },
  'cherry-leaves': { color: 0xf2a7c3, faces: { top: 'cherry-leaves', side: 'cherry-leaves', bottom: 'cherry-leaves' }, isLeaves: true },
  // 꽃: 몸이 통과하고, 부수면 인벤토리에 들어와서 다시 심을 수 있다
  'flower-red': { color: 0xd8343a, faces: { top: 'flower-red', side: 'flower-red', bottom: 'flower-red' }, isSolid: false, shape: 'cross' },
  'flower-yellow': { color: 0xf2c230, faces: { top: 'flower-yellow', side: 'flower-yellow', bottom: 'flower-yellow' }, isSolid: false, shape: 'cross' },
  'flower-blue': { color: 0x5b8def, faces: { top: 'flower-blue', side: 'flower-blue', bottom: 'flower-blue' }, isSolid: false, shape: 'cross' },
  // 물: 몸이 통과하고 헤엄칠 수 있다. 조준이 통과하므로 부수거나 주울 수 없다
  water: { color: 0x2f6fd0, faces: { top: 'water', side: 'water', bottom: 'water' }, isSolid: false, shape: 'liquid' },
  // 기반암: 세상 맨 아래(y = 0) 바닥. isUnbreakable 이 true 인 블록은 부술 수 없다 (밑으로 뚫고 떨어지는 것을 막음)
  bedrock: { color: 0x1e1e24, faces: { top: 'bedrock', side: 'bedrock', bottom: 'bedrock' }, isUnbreakable: true },
};

// ===== 4. 아이템 종류 (블록이 아닌 것) =====
// 인벤토리에는 블록과 아이템이 함께 들어간다. icon 은 assets/textures/<icon>.png
const ITEM_TYPES = {
  // 활: 오른쪽 클릭으로 화살을 쏜다. 칸의 숫자 = 남은 화살 수 (0이 되면 활이 사라짐)
  bow: { icon: 'bow' },
};

// ===== 5. 몹(움직이는 생물) 종류 =====
// category: 'monster' 는 플레이어를 공격, 'animal' 은 공격하지 않는 중립 몹
// width·height: 충돌 상자 크기, speed: 걷는 속도(초당 블록), spawnWeight: 같은 category 안에서 나올 비율
// xp: 플레이어가 쓰러뜨리면 얻는 경험치, particleColor: 쓰러질 때 튀는 파편 색
const MOB_TYPES = {
  zombie: {
    category: 'monster', spawnWeight: 50, maxHealth: 30, speed: 1.5, width: 0.6, height: 1.8,
    attack: 'melee', damage: 10, xp: 10, particleColor: 0x3b6e5a,
  },
  spider: {
    // 납작하고 빠르며 높이 뛴다. 키가 작아 한 칸 높이 틈도 지나간다
    category: 'monster', spawnWeight: 25, maxHealth: 20, speed: 2.8, width: 0.9, height: 0.9,
    attack: 'melee', damage: 6, xp: 15, jumpPower: 10, particleColor: 0x2b2420,
  },
  skeleton: {
    // 거리를 두고 화살을 쏜다. 쓰러뜨리면 dropChance 확률로 활(drop)을 준다
    category: 'monster', spawnWeight: 25, maxHealth: 24, speed: 1.3, width: 0.6, height: 1.8,
    attack: 'ranged', damage: 8, xp: 20, particleColor: 0xdedbd2,
    keepDistance: 8,       // 이 거리쯤을 유지하려 한다
    shootRange: 16,        // 이 거리 안이면 쏜다
    shootCooldownSeconds: 2.5,
    arrowSpeed: 18,
    drop: 'bow', dropChance: 0.5,
  },
  sheep: { category: 'animal', spawnWeight: 35, maxHealth: 16, speed: 1.0, width: 0.8, height: 1.1, particleColor: 0xf2f2ee },
  cow: { category: 'animal', spawnWeight: 35, maxHealth: 20, speed: 0.9, width: 0.9, height: 1.4, particleColor: 0x5a3b26 },
  horse: {
    category: 'animal', spawnWeight: 27, maxHealth: 30, speed: 1.2, width: 0.9, height: 1.6, particleColor: 0x8b5a2b,
    isRideable: true, rideSpeed: 9,
  },
  skyHorse: {
    // 천마: 뿔과 날개가 달린 희귀한 말 (spawnWeight 가 작아 잘 안 나옴). 타면 하늘을 난다
    category: 'animal', spawnWeight: 3, maxHealth: 40, speed: 1.4, width: 0.9, height: 1.6, particleColor: 0xf4f1ff,
    isRideable: true, rideSpeed: 11, canFly: true,
  },
};
