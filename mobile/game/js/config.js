/**
 * js/config.js
 * 역할: 게임 설정값(CONFIG)과 텍스처·블록 종류 목록을 모아 둔다.
 * 사용처: index.html 에서 <script src="js/config.js"> 로 불러온다.
 * 의존: Three.js (먼저 불러와야 함)
 */

// ===== 1. 설정 (값은 여기서만 바꾼다) =====
const CONFIG = {
  SKY_COLOR: 0x3d5a80,      // 하늘색 (좀비가 나오는 밤 분위기라 조금 어두운 파랑)
  AMBIENT_LIGHT_INTENSITY: 0.45, // 전체를 은은하게 비추는 빛 세기 (낮을수록 어둡다)
  SUN_LIGHT_INTENSITY: 0.6,  // 한 방향에서 비추는 빛 세기 (면마다 밝기 차이를 만든다)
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
  ZOMBIE_COUNT: 5,          // 동시에 나오는 좀비 수
  ZOMBIE_SPEED: 1.5,        // 좀비 걷는 속도 (초당 블록 수, 플레이어보다 느리게)
  ZOMBIE_SPAWN_MIN_DISTANCE: 12, // 플레이어로부터 이 거리 ~ 아래 거리 사이에 나타난다
  ZOMBIE_SPAWN_MAX_DISTANCE: 20,
  ZOMBIE_DESPAWN_DISTANCE: 48,   // 이보다 멀어진 좀비는 플레이어 근처로 다시 보낸다
  ZOMBIE_STOP_DISTANCE: 0.5,     // 이만큼 가까우면 멈춘다 (플레이어 위치에서 떨리지 않게)
  ZOMBIE_HIT_DISTANCE: 0.8,      // 좀비와 플레이어의 가로 거리가 이보다 가까우면 닿은 것 (몸 너비 0.6 + 여유)
  ZOMBIE_DAMAGE: 10,             // 좀비에 한 번 닿을 때 줄어드는 체력
  INVINCIBLE_SECONDS: 1,         // 피해를 입은 뒤 무적 시간 (없으면 체력이 순식간에 0이 된다)
  PLAYER_MAX_HEALTH: 100,
  HEALTH_REGEN_PER_SECOND: 2,    // 초당 회복하는 체력 (2 → 0에서 가득 찰 때까지 50초)
  HEALTH_REGEN_DELAY_SECONDS: 3, // 마지막으로 맞은 뒤 이 시간이 지나야 회복이 시작된다 (맞는 중에 회복되면 긴장감이 없음)
  HOTBAR_SIZE: 9,           // 화면 아래에 항상 보이는 칸 수 (숫자키 1~9)
  INVENTORY_SIZE: 36,       // 인벤토리 전체 칸 수 (핫바 9칸 + 창에서만 보이는 27칸)
  MAX_STACK_SIZE: 64,       // 한 칸에 쌓을 수 있는 같은 블록의 최대 개수
  INVENTORY_STORAGE_KEY: 'voxelWorld:inventory:v1', // 인벤토리 저장 이름 (블록 저장과 따로)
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
  PLAYER_ATTACK_DAMAGE: 10, // 좀비를 한 번 때릴 때 깎는 체력
  ZOMBIE_MAX_HEALTH: 30,    // 좀비 체력 (30 ÷ 10 = 3대 맞으면 죽음)
  ZOMBIE_KNOCKBACK_SPEED: 6,     // 맞은 좀비가 뒤로 밀려나는 속도 (초당 블록 수)
  ZOMBIE_KNOCKBACK_SECONDS: 0.25, // 밀려나는 시간(초). 이동안은 플레이어 쪽으로 걷지 않는다
  ZOMBIE_HIT_FLASH_SECONDS: 0.2,  // 맞았을 때 빨갛게 번쩍이는 시간(초)
  ZOMBIE_RESPAWN_SECONDS: 10,     // 죽은 좀비가 다시 나타나기까지의 시간(초) → 좀비 수가 유지된다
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
  'grass-top': { fallbackColor: 0x5fa83a },
  'dirt-side': { fallbackColor: 0x8b5a2b },
  'wood': { fallbackColor: 0xa0703c },
  'stone': { fallbackColor: 0x8a8a8a },
  'brick': { fallbackColor: 0xb5452f },
  'snow': { fallbackColor: 0xf4f8fb },
  'leaves': { fallbackColor: 0x2f7d32 },
  'bedrock': { fallbackColor: 0x1e1e24 },
};

// 블록 종류마다 대표 색과, 윗면·옆면·아랫면에 붙일 텍스처 이름을 정한다 (키는 소문자 문자열)
const BLOCK_TYPES = {
  grass: { color: 0x5fa83a, faces: { top: 'grass-top', side: 'dirt-side', bottom: 'dirt-side' } },
  dirt: { color: 0x8b5a2b, faces: { top: 'dirt-side', side: 'dirt-side', bottom: 'dirt-side' } },
  wood: { color: 0xa0703c, faces: { top: 'wood', side: 'wood', bottom: 'wood' } },
  stone: { color: 0x8a8a8a, faces: { top: 'stone', side: 'stone', bottom: 'stone' } },
  brick: { color: 0xb5452f, faces: { top: 'brick', side: 'brick', bottom: 'brick' } },
  snow: { color: 0xf4f8fb, faces: { top: 'snow', side: 'snow', bottom: 'snow' } },
  leaves: { color: 0x2f7d32, faces: { top: 'leaves', side: 'leaves', bottom: 'leaves' } },
  // 기반암: 세상 맨 아래(y = 0) 바닥. isUnbreakable 이 true 인 블록은 부술 수 없다 (밑으로 뚫고 떨어지는 것을 막음)
  bedrock: { color: 0x1e1e24, faces: { top: 'bedrock', side: 'bedrock', bottom: 'bedrock' }, isUnbreakable: true },
};
