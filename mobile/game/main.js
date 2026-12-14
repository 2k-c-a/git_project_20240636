/**
 * main.js
 * 역할: Voxel World 의 게임 로직. 화면 준비, 입력 처리, 게임 루프를 담당한다.
 * 사용처: index.html 에서 <script src="main.js"> 로 불러온다.
 * 의존: Three.js (index.html 에서 main.js 보다 먼저 불러와야 함)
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
  STORAGE_KEY: 'voxelWorld:changedBlocks:v1', // localStorage 저장 이름 (형식을 바꾸면 v2 로 올린다)
  PARTICLE_COUNT: 12,       // 블록 하나를 부술 때 튀는 파편 수
  PARTICLE_SIZE: 0.15,      // 파편 한 변의 길이 (블록 단위)
  PARTICLE_SPEED: 3,        // 파편이 튀어 나가는 최대 속도 (초당 블록 수)
  PARTICLE_LIFETIME_SECONDS: 1, // 파편이 사라지기까지의 시간(초)
  MOUSE_SENSITIVITY: 0.002, // 마우스 1픽셀 움직일 때 도는 각도(라디안)
  MAX_FRAME_SECONDS: 0.05,  // 한 프레임 간격의 최댓값 (탭 전환 후 순간이동 방지)
};

// ===== 2. 화면 준비 (장면 · 카메라 · 렌더러) =====
// 장면(scene): 물체들을 올려 두는 무대
const scene = new THREE.Scene();
// 배경을 하늘색으로 칠한다
scene.background = new THREE.Color(CONFIG.SKY_COLOR);

// 카메라: 플레이어의 눈. (시야각 75도, 화면 비율, 가장 가까운/먼 거리)
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
// NOTE: 'YXZ' 순서로 돌려야 좌우(Y)를 먼저 돌고 위아래(X)를 나중에 돌아서 화면이 기울지 않는다
camera.rotation.order = 'YXZ';

// 렌더러: 장면을 카메라로 찍어서 화면(canvas)에 그려 주는 도구
const renderer = new THREE.WebGLRenderer({ antialias: true });
// 그림판 크기를 브라우저 창 크기에 맞춘다
renderer.setSize(window.innerWidth, window.innerHeight);
// 만들어진 그림판(canvas)을 웹 페이지에 붙인다
document.body.appendChild(renderer.domElement);

// ===== 3. 빛 =====
// 은은한 전체 빛: 그림자 쪽도 너무 까맣지 않게 한다
const ambientLight = new THREE.AmbientLight(0xffffff, CONFIG.AMBIENT_LIGHT_INTENSITY);
scene.add(ambientLight);
// 햇빛: 한 방향에서 비추어 면마다 밝기가 달라 입체감이 생긴다
const sunLight = new THREE.DirectionalLight(0xffffff, CONFIG.SUN_LIGHT_INTENSITY);
sunLight.position.set(50, 100, 30);
scene.add(sunLight);

// ===== 4. 블록 종류 =====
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
};

// 블록 종류마다 대표 색과, 윗면·옆면·아랫면에 붙일 텍스처 이름을 정한다 (키는 소문자 문자열)
const BLOCK_TYPES = {
  grass: { color: 0x5fa83a, faces: { top: 'grass-top', side: 'dirt-side', bottom: 'dirt-side' } },
  dirt: { color: 0x8b5a2b, faces: { top: 'dirt-side', side: 'dirt-side', bottom: 'dirt-side' } },
  wood: { color: 0xa0703c, faces: { top: 'wood', side: 'wood', bottom: 'wood' } },
  stone: { color: 0x8a8a8a, faces: { top: 'stone', side: 'stone', bottom: 'stone' } },
  brick: { color: 0xb5452f, faces: { top: 'brick', side: 'brick', bottom: 'brick' } },
  snow: { color: 0xf4f8fb, faces: { top: 'snow', side: 'snow', bottom: 'snow' } },
};

// ===== 5. 지형 생성 (심플렉스 노이즈) =====
/**
 * 씨앗값으로 항상 같은 순서의 난수를 만드는 함수를 돌려준다. (mulberry32 방식)
 * @param {number} seed - 씨앗값
 * @returns {function(): number} 호출할 때마다 0 이상 1 미만의 수를 돌려주는 함수
 */
function createRandom(seed) {
  let value = seed;
  return function getNextRandom() {
    // 비트 연산으로 값을 마구 섞는다 (원리는 몰라도 된다: "섞는 공식"이라고 생각하자)
    value = (value + 0x6d2b79f5) | 0;
    let mixed = Math.imul(value ^ (value >>> 15), 1 | value);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 2D 심플렉스 노이즈 함수를 만든다.
 * 노이즈: 가까운 좌표끼리는 비슷한 값, 먼 좌표는 다른 값을 주는 "부드러운 난수".
 * 이 값을 땅 높이로 쓰면 자연스러운 산과 계곡이 생긴다.
 * (Stefan Gustavson 의 공개 알고리즘을 따라 직접 구현 — 외부 라이브러리 없음)
 * @param {number} seed - 씨앗값
 * @returns {function(number, number): number} (x, z) 를 넣으면 -1 ~ 1 값을 돌려주는 함수
 */
function createNoise2D(seed) {
  const random = createRandom(seed);
  // 0~255 를 씨앗값에 따라 섞은 표 (각 격자점의 기울기를 고르는 데 쓴다)
  const shuffled = [];
  for (let i = 0; i < 256; i++) shuffled.push(i);
  for (let i = 255; i > 0; i--) {
    const swapIndex = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[i]];
  }
  // 범위를 넘지 않게 두 번 이어 붙인다 (512칸)
  const permutation = new Uint8Array(512);
  for (let i = 0; i < 512; i++) permutation[i] = shuffled[i & 255];

  // 격자점에서 고를 수 있는 기울기 방향 8가지
  const GRADIENTS = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];
  // 정사각형 격자 ↔ 삼각형 격자 변환 상수
  const SKEW = 0.5 * (Math.sqrt(3) - 1);
  const UNSKEW = (3 - Math.sqrt(3)) / 6;

  // 삼각형 꼭짓점 하나가 이 위치에 주는 영향
  function getCornerValue(gradientIndex, x, y) {
    let falloff = 0.5 - x * x - y * y; // 꼭짓점에서 멀수록 작아진다
    if (falloff < 0) return 0;         // 너무 멀면 영향 없음
    falloff *= falloff;
    const gradient = GRADIENTS[gradientIndex % 8];
    return falloff * falloff * (gradient[0] * x + gradient[1] * y);
  }

  return function noise2D(xInput, yInput) {
    // 1) 이 점이 들어 있는 삼각형을 찾는다
    const skewAmount = (xInput + yInput) * SKEW;
    const cellX = Math.floor(xInput + skewAmount);
    const cellY = Math.floor(yInput + skewAmount);
    const unskewAmount = (cellX + cellY) * UNSKEW;
    const x0 = xInput - (cellX - unskewAmount);
    const y0 = yInput - (cellY - unskewAmount);
    const stepX = x0 > y0 ? 1 : 0;
    const stepY = x0 > y0 ? 0 : 1;
    const x1 = x0 - stepX + UNSKEW;
    const y1 = y0 - stepY + UNSKEW;
    const x2 = x0 - 1 + 2 * UNSKEW;
    const y2 = y0 - 1 + 2 * UNSKEW;
    // 2) 세 꼭짓점의 영향을 더한다
    const ix = cellX & 255;
    const iy = cellY & 255;
    const total =
      getCornerValue(permutation[ix + permutation[iy]], x0, y0) +
      getCornerValue(permutation[ix + stepX + permutation[iy + stepY]], x1, y1) +
      getCornerValue(permutation[ix + 1 + permutation[iy + 1]], x2, y2);
    // 3) 결과가 대략 -1 ~ 1 이 되도록 늘린다
    return 70 * total;
  };
}

// 이 게임에서 쓸 노이즈 함수 (씨앗값이 같으면 매번 같은 지형)
const noise2D = createNoise2D(CONFIG.WORLD_SEED);
// 이미 계산한 땅 높이를 기억해 두는 곳. 키: "x,z"
const terrainHeightCache = new Map();

/**
 * (x, z) 칸의 땅 높이(쌓인 블록 수)를 구한다.
 * @param {number} x - 블록 x 좌표(정수)
 * @param {number} z - 블록 z 좌표(정수)
 * @returns {number} 1 ~ MAX_TERRAIN_HEIGHT 사이의 정수
 */
function getTerrainHeight(x, z) {
  const key = `${x},${z}`;
  // PERF: 같은 칸을 여러 번 물어보므로 한 번 계산한 값은 저장해 두고 다시 쓴다
  if (terrainHeightCache.has(key)) return terrainHeightCache.get(key);

  // 큰 산(넓고 높게) + 작은 언덕(좁고 낮게)을 더해 자연스럽게 만든다
  const bigHills = noise2D(x * CONFIG.TERRAIN_SCALE, z * CONFIG.TERRAIN_SCALE);
  const smallHills = noise2D(x * CONFIG.TERRAIN_SCALE * 3, z * CONFIG.TERRAIN_SCALE * 3) * 0.3;
  const rawHeight = CONFIG.BASE_TERRAIN_HEIGHT + (bigHills + smallHills) * CONFIG.TERRAIN_AMPLITUDE;
  // 1 보다 낮거나 최대 높이보다 높지 않게 자른다
  const height = Math.max(1, Math.min(CONFIG.MAX_TERRAIN_HEIGHT, Math.floor(rawHeight)));

  terrainHeightCache.set(key, height);
  return height;
}

// 플레이어가 설치·파괴해서 원래 지형과 달라진 블록들. 키: "x,y,z", 값: 블록 종류 (부순 칸은 null)
// NOTE: 지형은 씨앗값으로 언제든 다시 만들 수 있으므로, 바뀐 블록만 기억하면 된다
const changedBlocks = new Map();

/**
 * 블록 좌표를 "x,y,z" 문자열 키로 바꾼다. (Map 의 키로 쓰기 위해)
 */
function getBlockKey(x, y, z) {
  return `${x},${y},${z}`;
}

/**
 * (x, y, z) 위치에 있는 블록 종류를 알려 준다.
 * @returns {string|null} 블록 종류 키 ('grass' 등). 비어 있으면 null
 */
function getBlock(x, y, z) {
  // 땅 아래(y < 0)나 쌓을 수 있는 높이 위는 비어 있다 (가로 방향으로는 끝이 없다)
  if (y < 0 || y >= WORLD_HEIGHT_LIMIT) return null;
  // 플레이어가 바꾼 칸이면 바뀐 값을 먼저 돌려준다
  const key = getBlockKey(x, y, z);
  if (changedBlocks.has(key)) return changedBlocks.get(key);
  // 땅 높이 이상은 공기(빈 칸)
  const terrainHeight = getTerrainHeight(x, z);
  if (y >= terrainHeight) return null;
  return getTerrainBlockType(y, terrainHeight);
}

/**
 * 원래 지형에서 높이 y 칸이 어떤 블록인지 정한다. (높이별 지형)
 * @param {number} y - 블록 높이
 * @param {number} terrainHeight - 이 기둥의 땅 높이 (맨 위 블록은 y = terrainHeight - 1)
 * @returns {string} 블록 종류
 */
function getTerrainBlockType(y, terrainHeight) {
  // 위에서부터 몇 번째 칸인가 (0 = 맨 위 표면)
  const depth = terrainHeight - 1 - y;
  if (depth === 0) {
    // 표면: 높은 산꼭대기는 눈, 나머지는 잔디
    return y >= CONFIG.SNOW_HEIGHT ? 'snow' : 'grass';
  }
  // 표면 바로 아래 몇 칸은 흙, 그보다 깊으면 돌
  return depth <= CONFIG.DIRT_DEPTH ? 'dirt' : 'stone';
}

// ===== 6. 지형을 화면에 그리기 (메시 만들기) =====
// 블록 한 칸의 여섯 면. corners 는 바깥에서 봤을 때 반시계 방향(좌하 → 우하 → 우상 → 좌상)
// NOTE: 꼭짓점 순서를 바꾸면 면이 뒤집혀 안 보이게 된다
const BLOCK_FACES = [
  { name: 'right', normal: [1, 0, 0], corners: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]] },
  { name: 'left', normal: [-1, 0, 0], corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
  { name: 'top', normal: [0, 1, 0], corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { name: 'bottom', normal: [0, -1, 0], corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { name: 'front', normal: [0, 0, 1], corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { name: 'back', normal: [0, 0, -1], corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] },
];
// 면 하나의 네 꼭짓점에 붙일 텍스처 좌표 (좌하, 우하, 우상, 좌상)
const FACE_UVS = [[0, 0], [1, 0], [1, 1], [0, 1]];
// 블록을 쌓을 수 있는 최대 높이 (지형 최대 높이 위로 여유를 둔다)
const WORLD_HEIGHT_LIMIT = CONFIG.MAX_TERRAIN_HEIGHT + 16;

// 텍스처 하나당 재질 하나를 만든다. 재질 목록과, 텍스처 이름 → 목록 번호 표
const blockMaterials = [];
const materialIndexByName = {};
// 그림 파일을 읽어 오는 도구
const textureLoader = new THREE.TextureLoader();

/**
 * 텍스처 재질을 만든다. 처음에는 기본 색으로 칠해 두고, 그림을 다 읽으면 그림으로 바꾼다.
 * NOTE: 그림 읽기는 시간이 걸리고 실패할 수도 있으므로(파일 없음, file:// 로 열기 등)
 *       실패해도 블록이 기본 색으로 보이게 한다.
 * @param {string} textureName - TEXTURES 의 키 (파일 이름)
 * @returns {THREE.MeshLambertMaterial}
 */
function createTextureMaterial(textureName) {
  const material = new THREE.MeshLambertMaterial({ color: TEXTURES[textureName].fallbackColor });
  textureLoader.load(
    `assets/textures/${textureName}.png`,
    // 성공: 그림을 붙이고, 그림 색이 그대로 보이도록 재질 색을 흰색으로 바꾼다
    (texture) => {
      // 픽셀 그림을 확대할 때 번지지 않고 또렷한 네모로 보이게 한다
      texture.magFilter = THREE.NearestFilter;
      texture.minFilter = THREE.NearestFilter;
      material.map = texture;
      material.color.set(0xffffff);
      // 재질 설정이 바뀌었으니 다시 준비하라고 알린다
      material.needsUpdate = true;
    },
    undefined, // 진행률은 쓰지 않는다
    // 실패: 기본 색을 그대로 쓰고, 개발자가 알 수 있게 경고를 남긴다
    (error) => console.warn(`텍스처 ${textureName}.png 를 읽지 못해 기본 색을 씁니다.`, error)
  );
  return material;
}

for (const textureName of Object.keys(TEXTURES)) {
  materialIndexByName[textureName] = blockMaterials.length;
  blockMaterials.push(createTextureMaterial(textureName));
}

/**
 * 블록의 한 면을 어떤 재질로 그릴지 정한다.
 * @param {string} blockType - 블록 종류
 * @param {string} faceName - 면 이름 ('top', 'right' 등)
 * @returns {number} blockMaterials 안의 번호
 */
function getFaceMaterialIndex(blockType, faceName) {
  const faces = BLOCK_TYPES[blockType].faces;
  // 윗면·아랫면이 아니면 모두 옆면 그림을 쓴다
  let textureName = faces.side;
  if (faceName === 'top') textureName = faces.top;
  if (faceName === 'bottom') textureName = faces.bottom;
  return materialIndexByName[textureName];
}

/**
 * 정사각형 구역의 블록들을 하나의 메시로 만든다.
 * PERF: 블록마다 Mesh 를 만들면 수만 개가 되어 매우 느리다.
 *       그래서 ① 다른 블록에 가려진 면은 버리고 ② 보이는 면만 한 덩어리로 합쳐서 그린다.
 * @param {number} startX - 구역의 가장 작은 x
 * @param {number} startZ - 구역의 가장 작은 z
 * @param {number} size - 구역 한 변의 블록 수
 * @returns {THREE.Mesh} 합쳐진 메시
 */
function buildTerrainMesh(startX, startZ, size) {
  // 재질 번호별로 면 데이터를 따로 모은다 (나중에 재질별 그룹으로 나누기 위해)
  const facesByMaterial = blockMaterials.map(() => ({ positions: [], normals: [], uvs: [] }));

  for (let x = startX; x < startX + size; x++) {
    for (let z = startZ; z < startZ + size; z++) {
      for (let y = 0; y < WORLD_HEIGHT_LIMIT; y++) {
        const blockType = getBlock(x, y, z);
        if (blockType === null) continue; // 빈 칸은 그릴 것이 없다
        for (const face of BLOCK_FACES) {
          // 이 면 바로 바깥에 블록이 있으면 가려져서 안 보이므로 건너뛴다
          const [nx, ny, nz] = face.normal;
          if (getBlock(x + nx, y + ny, z + nz) !== null) continue;
          // 보이는 면이면 꼭짓점 4개를 추가한다
          const faceData = facesByMaterial[getFaceMaterialIndex(blockType, face.name)];
          face.corners.forEach((corner, cornerIndex) => {
            faceData.positions.push(x + corner[0], y + corner[1], z + corner[2]);
            faceData.normals.push(nx, ny, nz);
            faceData.uvs.push(...FACE_UVS[cornerIndex]);
          });
        }
      }
    }
  }
  return createMeshFromFaces(facesByMaterial);
}

/**
 * 재질별로 모은 면 데이터를 하나의 BufferGeometry 로 합쳐 메시를 만든다.
 * @param {Array<{positions:number[], normals:number[], uvs:number[]}>} facesByMaterial
 * @returns {THREE.Mesh}
 */
function createMeshFromFaces(facesByMaterial) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  const geometry = new THREE.BufferGeometry();

  facesByMaterial.forEach((faceData, materialIndex) => {
    const groupStart = indices.length;
    const firstVertex = positions.length / 3;
    const faceCount = faceData.positions.length / 12; // 면 하나 = 꼭짓점 4개 × 좌표 3개
    for (let i = 0; i < faceCount; i++) {
      // 사각형 하나 = 삼각형 두 개 (0,1,2) + (0,2,3)
      const base = firstVertex + i * 4;
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    // NOTE: push(...큰배열) 은 수만 개를 한 번에 넘겨 "Maximum call stack" 오류가 나므로 하나씩 옮긴다
    for (const value of faceData.positions) positions.push(value);
    for (const value of faceData.normals) normals.push(value);
    for (const value of faceData.uvs) uvs.push(value);
    // 이 범위의 삼각형은 materialIndex 번 재질로 그리라고 알려 준다
    geometry.addGroup(groupStart, indices.length - groupStart, materialIndex);
  });

  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return new THREE.Mesh(geometry, blockMaterials);
}

// ===== 7. 무한 지형 (청크) =====
// 청크: 지형을 16×16 칸 기둥으로 잘라 놓은 조각. 플레이어 주변 조각만 만들어 두고, 멀어지면 지운다
// 지금 화면에 있는 청크 메시들. 키: "cx,cz"
// NOTE: 이 표로 이미 만든 청크를 기억해야 같은 청크를 두 번 만들지 않는다
const chunkMeshes = new Map();

/**
 * 블록 좌표(x 또는 z)가 몇 번째 청크에 속하는지 구한다. (블록 → 청크 변환은 이 함수로만 한다)
 * 예: CHUNK_SIZE 가 16 이면 0~15 → 0, 16~31 → 1, -1~-16 → -1
 */
function getChunkCoordinate(blockCoordinate) {
  return Math.floor(blockCoordinate / CONFIG.CHUNK_SIZE);
}

/**
 * 청크 좌표를 "cx,cz" 문자열 키로 바꾼다.
 */
function getChunkKey(chunkX, chunkZ) {
  return `${chunkX},${chunkZ}`;
}

/**
 * 청크 하나를 만들어 장면에 올린다. 이미 있으면 새로 만들어 바꿔 끼운다.
 */
function buildChunk(chunkX, chunkZ) {
  removeChunk(chunkX, chunkZ); // 옛 메시가 있으면 먼저 정리
  const size = CONFIG.CHUNK_SIZE;
  const mesh = buildTerrainMesh(chunkX * size, chunkZ * size, size);
  chunkMeshes.set(getChunkKey(chunkX, chunkZ), mesh);
  scene.add(mesh);
}

/**
 * 청크 하나를 장면에서 빼고 메모리를 정리한다.
 */
function removeChunk(chunkX, chunkZ) {
  const key = getChunkKey(chunkX, chunkZ);
  const mesh = chunkMeshes.get(key);
  if (mesh === undefined) return; // 없는 청크면 할 일 없음
  scene.remove(mesh);
  // 모양 데이터는 그래픽 메모리에서 직접 지워야 한다 (재질은 모든 청크가 같이 쓰므로 지우지 않는다)
  mesh.geometry.dispose();
  chunkMeshes.delete(key);
}

/**
 * 플레이어 주변에 필요한 청크를 만들고, 멀어진 청크를 정리한다. 매 프레임 호출한다.
 * @param {number} maxBuildCount - 이번에 새로 만들 수 있는 최대 청크 수
 */
function updateChunks(maxBuildCount) {
  const playerChunkX = getChunkCoordinate(Math.floor(state.player.position.x));
  const playerChunkZ = getChunkCoordinate(Math.floor(state.player.position.z));
  const distance = CONFIG.RENDER_DISTANCE;

  // 1) 렌더 거리 안에서 아직 없는 청크를 찾는다
  const missingChunks = [];
  for (let dx = -distance; dx <= distance; dx++) {
    for (let dz = -distance; dz <= distance; dz++) {
      const chunkX = playerChunkX + dx;
      const chunkZ = playerChunkZ + dz;
      if (!chunkMeshes.has(getChunkKey(chunkX, chunkZ))) {
        missingChunks.push({ chunkX, chunkZ, distanceSquared: dx * dx + dz * dz });
      }
    }
  }
  // 가까운 청크부터 만든다 (발밑이 먼저 보이도록)
  missingChunks.sort((a, b) => a.distanceSquared - b.distanceSquared);
  // PERF: 한 프레임에 전부 만들면 화면이 멈칫하므로 몇 개씩 나눠서 만든다
  for (const chunk of missingChunks.slice(0, maxBuildCount)) {
    buildChunk(chunk.chunkX, chunk.chunkZ);
  }

  // 2) 렌더 거리보다 1칸 더 멀어진 청크는 지운다 (경계에서 왔다 갔다 할 때 계속 지웠다 만들지 않도록 1칸 여유)
  for (const key of chunkMeshes.keys()) {
    const [chunkX, chunkZ] = key.split(',').map(Number);
    const isFar = Math.abs(chunkX - playerChunkX) > distance + 1 || Math.abs(chunkZ - playerChunkZ) > distance + 1;
    if (isFar) {
      removeChunk(chunkX, chunkZ);
      forgetTerrainHeights(chunkX, chunkZ);
    }
  }
}

/**
 * 지운 청크의 땅 높이 기억을 지운다. (멀리 여행할수록 기억이 끝없이 쌓이는 것을 막는다)
 */
function forgetTerrainHeights(chunkX, chunkZ) {
  const size = CONFIG.CHUNK_SIZE;
  for (let x = chunkX * size; x < (chunkX + 1) * size; x++) {
    for (let z = chunkZ * size; z < (chunkZ + 1) * size; z++) {
      terrainHeightCache.delete(`${x},${z}`);
    }
  }
}

// 하늘색 안개: 멀리 있는 청크가 갑자기 생기거나 사라지는 경계를 자연스럽게 가린다
const fogEndDistance = CONFIG.RENDER_DISTANCE * CONFIG.CHUNK_SIZE;
scene.fog = new THREE.Fog(CONFIG.SKY_COLOR, fogEndDistance * 0.5, fogEndDistance);

// ===== 8. 플레이어 상태 =====
// 처음 나타나는 위치 (블록 한가운데, 가장 높은 산보다 위 → 떨어지면서 땅에 내려선다)
const SPAWN_POSITION = new THREE.Vector3(0.5, CONFIG.MAX_TERRAIN_HEIGHT + 2, 0.5);

/**
 * 중력과 충돌을 받는 몸체(플레이어·좀비 공용)를 만든다.
 * 몸체는 바닥이 정사각형인 세워진 상자로 생각한다.
 * @param {THREE.Vector3} position - 발(상자 바닥 가운데) 위치
 * @param {number} width - 상자 가로·세로 길이 (블록 단위)
 * @param {number} height - 상자 높이 (블록 단위)
 */
function createBody(position, width, height) {
  return {
    position: position.clone(),      // 발 위치
    velocity: new THREE.Vector3(),   // 초당 이동량 (x, y, z)
    width,
    height,
    isOnGround: false,               // 바닥에 서 있는가 (점프 가능 여부)
  };
}

// 게임에서 바뀌는 값들은 state 한곳에 모은다
const state = {
  isPlaying: false,                         // 게임 진행 중인가 (마우스가 잠겼는가)
  yaw: 0,                                   // 좌우로 돈 각도(라디안)
  pitch: 0,                                 // 위아래로 든 각도(라디안)
  player: createBody(SPAWN_POSITION, CONFIG.PLAYER_WIDTH, CONFIG.PLAYER_HEIGHT),
  pressedKeys: new Set(),                   // 지금 눌려 있는 키 목록
  selectedBlockType: 'grass',               // 우클릭으로 놓을 블록 종류 (인벤토리에서 고름)
  health: CONFIG.PLAYER_MAX_HEALTH,         // 남은 체력
  invincibleSeconds: 0,                     // 남은 무적 시간(초). 0보다 크면 피해를 받지 않는다
  isGameOver: false,                        // 체력이 0이 되어 게임이 끝났는가
};

// ===== 9. 중력과 충돌 =====
// 경계에 딱 붙어 있을 때 옆 칸과 겹친다고 잘못 판단하지 않도록 빼 주는 아주 작은 값
const COLLISION_EPSILON = 0.001;

/**
 * 몸체가 블록과 겹쳐 있는지 검사한다.
 * @param {object} body - createBody 로 만든 몸체
 * @returns {boolean} 하나라도 겹치면 true
 */
function isBodyColliding(body) {
  const halfWidth = body.width / 2;
  // 몸체가 걸쳐 있는 블록 칸의 범위 (가장 작은 칸 ~ 가장 큰 칸)
  const minX = Math.floor(body.position.x - halfWidth);
  const maxX = Math.floor(body.position.x + halfWidth - COLLISION_EPSILON);
  const minY = Math.floor(body.position.y);
  const maxY = Math.floor(body.position.y + body.height - COLLISION_EPSILON);
  const minZ = Math.floor(body.position.z - halfWidth);
  const maxZ = Math.floor(body.position.z + halfWidth - COLLISION_EPSILON);
  // 범위 안의 칸을 모두 확인해서 블록이 하나라도 있으면 충돌
  for (let x = minX; x <= maxX; x++) {
    for (let y = minY; y <= maxY; y++) {
      for (let z = minZ; z <= maxZ; z++) {
        if (getBlock(x, y, z) !== null) return true;
      }
    }
  }
  return false;
}

/**
 * 몸체를 한 축(x, y, z 중 하나)으로만 움직이고, 블록에 부딪히면 되돌린다.
 * NOTE: 세 축을 따로 움직여야 벽에 비스듬히 부딪혀도 벽을 따라 미끄러질 수 있다.
 * @param {object} body - 몸체
 * @param {'x'|'y'|'z'} axis - 움직일 축
 * @param {number} distance - 움직일 거리
 */
function moveBodyOnAxis(body, axis, distance) {
  const oldValue = body.position[axis];
  body.position[axis] += distance;
  if (!isBodyColliding(body)) return; // 안 부딪혔으면 끝

  if (axis === 'y') {
    if (distance < 0) {
      // 떨어지다 부딪힘 → 발을 블록 윗면에 딱 맞추고 "땅에 섰다"로 표시
      body.position.y = Math.floor(body.position.y) + 1;
      body.isOnGround = true;
    } else {
      // 올라가다 머리를 부딪힘 → 머리를 블록 아랫면에 맞춘다
      body.position.y = Math.floor(body.position.y + body.height) - body.height;
    }
    body.velocity.y = 0;
  }
  // 맞춘 위치도 겹치거나, 옆으로 부딪힌 경우에는 원래 자리로 되돌린다
  if (axis !== 'y' || isBodyColliding(body)) {
    body.position[axis] = oldValue;
  }
}

/**
 * 중력을 적용하고 몸체를 속도만큼 움직인다.
 * @param {object} body - 몸체
 * @param {number} dt - 흐른 시간(초)
 */
function updateBody(body, dt) {
  // NOTE: 한 번에 너무 멀리 움직이면 얇은 바닥을 뚫고 지나가므로 작은 걸음 여러 번으로 나눈다
  const stepCount = Math.ceil(dt / CONFIG.PHYSICS_STEP_SECONDS);
  const stepDt = dt / stepCount;
  for (let i = 0; i < stepCount; i++) {
    // 중력: 매 순간 아래쪽 속도가 커진다 (단, 최대 낙하 속도까지만)
    body.velocity.y = Math.max(body.velocity.y - CONFIG.GRAVITY * stepDt, -CONFIG.MAX_FALL_SPEED);
    // 이번 걸음에서 다시 땅에 닿는지 확인하기 위해 일단 false 로 둔다
    body.isOnGround = false;
    moveBodyOnAxis(body, 'x', body.velocity.x * stepDt);
    moveBodyOnAxis(body, 'y', body.velocity.y * stepDt);
    moveBodyOnAxis(body, 'z', body.velocity.z * stepDt);
  }
}

// ===== 10. 입력 처리 =====
// HTML 에서 시작 안내 화면을 찾는다 (id 철자가 index.html 과 같아야 함)
const startScreen = document.getElementById('start-screen');

/**
 * 마우스를 화면에 잠근다(포인터 잠금). 잠기면 pointerlockchange 이벤트로 게임이 시작된다.
 */
function lockPointer() {
  // 잠그면 마우스 커서가 사라지고 움직인 양만 알려 준다 → 시야 회전에 사용
  const lockRequest = renderer.domElement.requestPointerLock();
  // 최신 브라우저는 약속(Promise)을 돌려준다. 실패(예: iframe 안)하면 오류를 숨기지 않고 알린다
  if (lockRequest) {
    lockRequest.catch((error) => console.warn('마우스 잠금에 실패했습니다:', error));
  }
}
// 안내 화면을 클릭하면 게임 시작
startScreen.addEventListener('click', lockPointer);

/**
 * 마우스 잠금 상태가 바뀌면 게임 시작/일시정지를 전환한다.
 */
function handlePointerLockChange() {
  // 지금 잠긴 대상이 우리 그림판이면 게임 중
  state.isPlaying = document.pointerLockElement === renderer.domElement;
  // 게임 중이 아니면 안내 화면을 보여 준다 (단, 게임 오버 중에는 게임 오버 화면이 대신 보인다)
  startScreen.classList.toggle('is-hidden', state.isPlaying || state.isGameOver);
}
document.addEventListener('pointerlockchange', handlePointerLockChange);

/**
 * 마우스를 움직인 만큼 시야를 돌린다.
 * @param {MouseEvent} event - 마우스 이동 이벤트
 */
function handleMouseMove(event) {
  // 게임 중이 아니면 무시
  if (!state.isPlaying) return;
  // 오른쪽으로 움직이면(movementX > 0) 오른쪽을 보도록 yaw 를 줄인다
  state.yaw -= event.movementX * CONFIG.MOUSE_SENSITIVITY;
  // 위로 움직이면(movementY < 0) 위를 보도록 pitch 를 키운다
  state.pitch -= event.movementY * CONFIG.MOUSE_SENSITIVITY;
  // 고개가 뒤로 넘어가지 않게 위아래 각도를 약 ±89도로 제한한다
  const maxPitch = Math.PI / 2 - 0.01;
  state.pitch = Math.max(-maxPitch, Math.min(maxPitch, state.pitch));
}
document.addEventListener('mousemove', handleMouseMove);

// 키를 누르면 목록에 넣고, 떼면 뺀다 (event.code: 'KeyW', 'Space' 처럼 자판 위치 이름)
document.addEventListener('keydown', (event) => state.pressedKeys.add(event.code));
document.addEventListener('keyup', (event) => state.pressedKeys.delete(event.code));

// 창 크기가 바뀌면 카메라 비율과 그림판 크기를 다시 맞춘다
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  // 비율을 바꾼 뒤에는 반드시 이 함수를 불러야 반영된다
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ===== 11. 블록 설치·파괴 =====
// 광선(Raycaster): 카메라에서 화면 가운데로 보이지 않는 레이저를 쏴서 처음 닿는 물체를 찾는 도구
const raycaster = new THREE.Raycaster();
// 화면 정가운데 좌표 (Three.js 화면 좌표는 가운데가 (0, 0))
const SCREEN_CENTER = new THREE.Vector2(0, 0);

/**
 * 한 칸의 블록을 바꾸고, 그 블록이 있는 청크를 다시 그린다.
 * @param {string|null} blockType - 놓을 블록 종류. null 이면 부수기
 */
function setBlock(x, y, z, blockType) {
  changedBlocks.set(getBlockKey(x, y, z), blockType);
  // 바뀔 때마다 바로 저장해서 새로고침해도 남아 있게 한다
  saveChangedBlocks();
  // 이 블록 + 앞뒤좌우 칸이 속한 청크를 모두 다시 그린다
  // NOTE: 청크 경계의 블록을 부수면 옆 청크의 가려졌던 면이 드러나므로 옆 청크도 다시 그려야 한다
  const chunkKeysToRebuild = new Set();
  for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const chunkX = getChunkCoordinate(x + dx);
    const chunkZ = getChunkCoordinate(z + dz);
    chunkKeysToRebuild.add(getChunkKey(chunkX, chunkZ));
  }
  for (const key of chunkKeysToRebuild) {
    // 화면에 있는 청크만 다시 그린다 (없는 청크는 나중에 만들 때 반영된다)
    if (!chunkMeshes.has(key)) continue;
    const [chunkX, chunkZ] = key.split(',').map(Number);
    buildChunk(chunkX, chunkZ);
  }
}

/**
 * 조준점이 가리키는 블록과, 그 블록의 바깥쪽 빈 칸을 찾는다.
 * @returns {{block: number[], outside: number[]} | null} 도달 거리 안에 블록이 없으면 null
 */
function getTargetBlock() {
  // 카메라 위치·각도를 방금 바꿨을 수 있으므로 최신 값으로 계산해 둔다
  camera.updateMatrixWorld();
  raycaster.setFromCamera(SCREEN_CENTER, camera);
  raycaster.far = CONFIG.REACH_DISTANCE; // 이보다 먼 블록은 무시
  // 화면에 있는 모든 청크 메시를 대상으로 광선을 쏜다
  const hits = raycaster.intersectObjects([...chunkMeshes.values()]);
  if (hits.length === 0) return null;

  const hitPoint = hits[0].point;      // 광선이 닿은 점 (블록 표면 위)
  const normal = hits[0].face.normal;  // 닿은 면이 바라보는 방향 (바깥쪽)
  // 표면에서 면 안쪽으로 반 칸 들어간 점 → 그 점이 속한 칸이 조준한 블록
  const block = [
    Math.floor(hitPoint.x - normal.x * 0.5),
    Math.floor(hitPoint.y - normal.y * 0.5),
    Math.floor(hitPoint.z - normal.z * 0.5),
  ];
  // 조준한 면의 바깥쪽 칸 → 새 블록을 놓을 자리
  const outside = [block[0] + normal.x, block[1] + normal.y, block[2] + normal.z];
  return { block, outside };
}

/**
 * 마우스 버튼을 누르면 블록을 부수거나(좌클릭) 놓는다(우클릭).
 * @param {MouseEvent} event
 */
function handleMouseDown(event) {
  if (!state.isPlaying || state.isGameOver) return;
  const target = getTargetBlock();
  if (target === null) return; // 닿는 블록이 없으면 아무것도 안 함

  const LEFT_BUTTON = 0;
  const RIGHT_BUTTON = 2;
  if (event.button === LEFT_BUTTON) {
    // 지우기 전에 종류를 알아 둔다 (파편 색을 정하기 위해)
    const brokenBlockType = getBlock(...target.block);
    setBlock(...target.block, null);
    spawnBreakParticles(target.block, brokenBlockType);
  } else if (event.button === RIGHT_BUTTON) {
    // 플레이어 몸이 있는 자리에 블록을 놓으면 블록 속에 갇히므로 막는다
    if (isBlockTouchingBody(target.outside, state.player)) return;
    // 인벤토리에서 고른 종류의 블록을 놓는다
    setBlock(...target.outside, state.selectedBlockType);
  }
}

/**
 * 블록 한 칸이 몸체(상자)와 겹치는지 검사한다.
 * @param {number[]} blockPosition - [x, y, z] 블록 좌표
 * @param {object} body - 몸체
 * @returns {boolean}
 */
function isBlockTouchingBody(blockPosition, body) {
  const [x, y, z] = blockPosition;
  const halfWidth = body.width / 2;
  // 두 상자가 x, y, z 세 방향 모두에서 겹쳐야 "겹친다"
  const isOverlapX = x < body.position.x + halfWidth && x + 1 > body.position.x - halfWidth;
  const isOverlapY = y < body.position.y + body.height && y + 1 > body.position.y;
  const isOverlapZ = z < body.position.z + halfWidth && z + 1 > body.position.z - halfWidth;
  return isOverlapX && isOverlapY && isOverlapZ;
}
document.addEventListener('mousedown', handleMouseDown);
// 우클릭 때 브라우저 기본 메뉴(뒤로 가기, 검사 등)가 뜨지 않게 막는다
document.addEventListener('contextmenu', (event) => event.preventDefault());

// ===== 12. 인벤토리 =====
// HTML 의 인벤토리 막대와 칸들 (id 'inventory-bar' ↔ 변수 inventoryBar)
const inventoryBar = document.getElementById('inventory-bar');
const inventorySlots = inventoryBar.querySelectorAll('.inventory-slot');

/**
 * 인벤토리의 index 번째 칸을 선택한다.
 * @param {number} index - 0부터 시작하는 칸 번호
 */
function selectInventorySlot(index) {
  const slot = inventorySlots[index];
  if (slot === undefined) return; // 없는 칸이면 무시
  // HTML 의 data-block-type 값이 블록 종류 키
  const blockType = slot.dataset.blockType;
  // HTML 과 main.js 의 이름이 어긋났을 때 조용히 넘어가지 않고 알려 준다
  if (BLOCK_TYPES[blockType] === undefined) {
    console.warn(`인벤토리 칸의 블록 종류 '${blockType}' 가 BLOCK_TYPES 에 없습니다.`);
    return;
  }
  state.selectedBlockType = blockType;
  // 선택된 칸에만 is-selected 클래스를 붙인다 (CSS 가 빨간 테두리를 그림)
  inventorySlots.forEach((otherSlot, otherIndex) => {
    otherSlot.classList.toggle('is-selected', otherIndex === index);
  });
}

/**
 * 숫자키(1, 2, 3 ...)를 누르면 해당 칸을 선택한다.
 * @param {KeyboardEvent} event
 */
function handleInventoryKey(event) {
  // event.code 예: 'Digit1' → 끝의 숫자만 떼어 낸다
  if (!event.code.startsWith('Digit')) return;
  const slotNumber = Number(event.code.slice('Digit'.length));
  // 화면의 번호는 1부터, 배열 번호는 0부터 시작하므로 1을 뺀다
  selectInventorySlot(slotNumber - 1);
}
document.addEventListener('keydown', handleInventoryKey);

// ===== 13. 저장·불러오기 (localStorage) =====
// 저장 형식 (v1): { "x,y,z": "블록종류" 또는 null(부순 칸), ... }  — 바뀐 블록만 저장한다
// NOTE: 이 형식을 바꾸면 예전 저장을 못 읽으므로, 바꿀 때는 STORAGE_KEY 의 버전(v1 → v2)도 올린다
// 블록 좌표 키 모양 검사용: 정수 3개를 쉼표로 이은 글자 (예: "10,5,-3")
const BLOCK_KEY_PATTERN = /^-?\d+,-?\d+,-?\d+$/;

/**
 * 바뀐 블록 목록을 localStorage 에 저장한다.
 */
function saveChangedBlocks() {
  // Map 은 JSON 으로 바로 바꿀 수 없으므로 일반 객체로 옮긴다
  const savedData = Object.fromEntries(changedBlocks);
  try {
    localStorage.setItem(CONFIG.STORAGE_KEY, JSON.stringify(savedData));
  } catch (error) {
    // 저장 공간이 가득 찼거나(QuotaExceededError) 저장이 막힌 경우
    console.error('블록 변경 내용을 저장하지 못했습니다:', error);
  }
}

/**
 * 저장 항목 하나가 올바른 모양인지 검사한다. (사용자가 고친 데이터나 깨진 데이터를 믿지 않는다)
 * @param {string} key - "x,y,z"
 * @param {*} blockType - 블록 종류 문자열 또는 null
 * @returns {boolean}
 */
function isValidSavedEntry(key, blockType) {
  if (!BLOCK_KEY_PATTERN.test(key)) return false;
  return blockType === null || BLOCK_TYPES[blockType] !== undefined;
}

/**
 * localStorage 에서 바뀐 블록 목록을 읽어 온다. 데이터가 깨져 있어도 게임은 멈추지 않는다.
 */
function loadChangedBlocks() {
  try {
    const savedText = localStorage.getItem(CONFIG.STORAGE_KEY);
    if (savedText === null) return; // 저장한 적이 없으면 새 세상으로 시작
    const savedData = JSON.parse(savedText);
    // 객체가 아니면(숫자, 배열 등) 잘못된 데이터
    if (typeof savedData !== 'object' || savedData === null || Array.isArray(savedData)) {
      throw new Error('저장 데이터가 객체 모양이 아닙니다.');
    }
    let skippedCount = 0;
    for (const [key, blockType] of Object.entries(savedData)) {
      if (isValidSavedEntry(key, blockType)) {
        changedBlocks.set(key, blockType);
      } else {
        skippedCount++;
      }
    }
    if (skippedCount > 0) console.warn(`잘못된 저장 항목 ${skippedCount}개를 건너뛰었습니다.`);
  } catch (error) {
    console.warn('저장 데이터를 읽지 못해 새로 시작합니다:', error);
    changedBlocks.clear();
  }
}

/**
 * 저장 데이터를 지우고 지형을 처음 상태로 되돌린다. (R 키)
 */
function resetSavedWorld() {
  localStorage.removeItem(CONFIG.STORAGE_KEY);
  changedBlocks.clear();
  // 화면에 있는 청크를 모두 다시 그려 원래 지형으로 돌린다
  for (const key of [...chunkMeshes.keys()]) {
    const [chunkX, chunkZ] = key.split(',').map(Number);
    buildChunk(chunkX, chunkZ);
  }
}

document.addEventListener('keydown', (event) => {
  // 게임 중일 때만 R 키로 초기화한다 (안내 화면에서 실수로 누르는 것을 막기 위해)
  if (event.code === 'KeyR' && state.isPlaying) resetSavedWorld();
});

// ===== 14. 파괴 파편 =====
// 지금 날아다니는 파편 목록
const particles = [];
// PERF: 파편 모양은 모두 같으므로 하나만 만들어 같이 쓴다
const particleGeometry = new THREE.BoxGeometry(CONFIG.PARTICLE_SIZE, CONFIG.PARTICLE_SIZE, CONFIG.PARTICLE_SIZE);
// 블록 종류별 파편 재질 (한 번 만든 재질은 다시 쓴다). 키: 블록 종류
const particleMaterialByBlockType = {};

/**
 * 블록 종류에 맞는 색의 파편 재질을 돌려준다.
 */
function getParticleMaterial(blockType) {
  if (particleMaterialByBlockType[blockType] === undefined) {
    particleMaterialByBlockType[blockType] = new THREE.MeshLambertMaterial({ color: BLOCK_TYPES[blockType].color });
  }
  return particleMaterialByBlockType[blockType];
}

/**
 * 부서진 블록 자리에서 같은 색 파편을 사방으로 튀긴다.
 * @param {number[]} blockPosition - [x, y, z] 부서진 블록 좌표
 * @param {string|null} blockType - 부서진 블록 종류
 */
function spawnBreakParticles(blockPosition, blockType) {
  if (blockType === null) return;
  const material = getParticleMaterial(blockType);
  for (let i = 0; i < CONFIG.PARTICLE_COUNT; i++) {
    const mesh = new THREE.Mesh(particleGeometry, material);
    // 블록 한가운데(+0.5)에서 시작
    mesh.position.set(blockPosition[0] + 0.5, blockPosition[1] + 0.5, blockPosition[2] + 0.5);
    scene.add(mesh);
    // 옆으로는 아무 방향, 위로는 조금 더 세게 튀도록 무작위 속도를 준다
    const speed = CONFIG.PARTICLE_SPEED;
    const velocity = new THREE.Vector3(
      (Math.random() - 0.5) * 2 * speed,
      Math.random() * speed,
      (Math.random() - 0.5) * 2 * speed
    );
    particles.push({ mesh, velocity, ageSeconds: 0 });
  }
}

/**
 * 파편을 움직이고, 오래된 파편은 지운다.
 * @param {number} dt - 흐른 시간(초)
 */
function updateParticles(dt) {
  // NOTE: 배열에서 지우면서 돌 때는 뒤에서부터 돌아야 순서가 꼬이지 않는다
  for (let i = particles.length - 1; i >= 0; i--) {
    const particle = particles[i];
    particle.ageSeconds += dt;
    if (particle.ageSeconds >= CONFIG.PARTICLE_LIFETIME_SECONDS) {
      // 장면에서 빼고 목록에서도 지운다 (모양·재질은 다른 파편과 같이 쓰므로 dispose 하지 않는다)
      scene.remove(particle.mesh);
      particles.splice(i, 1);
      continue;
    }
    // 파편에도 중력을 준다 (블록 충돌은 계산하지 않음: 1초 뒤 사라지므로 단순하게)
    particle.velocity.y -= CONFIG.GRAVITY * dt;
    particle.mesh.position.addScaledVector(particle.velocity, dt);
  }
}

// ===== 15. 좀비 =====
// 지금 세상에 있는 좀비 목록. 각 좀비 = { body: 몸체(물리), mesh: 화면에 보이는 모양 }
const zombies = [];

// PERF: 좀비들은 모양·재질이 같으므로 하나씩만 만들어 모두 같이 쓴다
// 좀비 모양 (직접 디자인한 단순한 상자 인형): 몸통 + 머리 + 눈 두 개
const ZOMBIE_PARTS = {
  bodyGeometry: new THREE.BoxGeometry(0.6, 1.3, 0.4),
  headGeometry: new THREE.BoxGeometry(0.5, 0.5, 0.5),
  eyeGeometry: new THREE.BoxGeometry(0.1, 0.08, 0.02),
  bodyMaterial: new THREE.MeshLambertMaterial({ color: 0x3b6e5a }),
  headMaterial: new THREE.MeshLambertMaterial({ color: 0x6fa36a }),
  eyeMaterial: new THREE.MeshBasicMaterial({ color: 0xff3030 }), // Basic: 빛과 상관없이 밝게 보여 어둠 속에서도 눈이 빛남
};

/**
 * 좀비 한 마리의 모양(Group)을 만든다. 발 위치가 (0, 0, 0)이고 얼굴은 +z 쪽을 본다.
 * @returns {THREE.Group}
 */
function createZombieMesh() {
  // Group: 여러 Mesh 를 하나로 묶어 함께 움직이게 하는 상자
  const group = new THREE.Group();
  const body = new THREE.Mesh(ZOMBIE_PARTS.bodyGeometry, ZOMBIE_PARTS.bodyMaterial);
  body.position.y = 0.65; // 몸통 높이의 절반 → 몸통 바닥이 발 위치
  const head = new THREE.Mesh(ZOMBIE_PARTS.headGeometry, ZOMBIE_PARTS.headMaterial);
  head.position.y = 1.55; // 몸통(1.3) 위에 머리 절반(0.25)
  group.add(body, head);
  // 눈 두 개를 얼굴 앞면(+z)에 붙인다
  for (const eyeX of [-0.12, 0.12]) {
    const eye = new THREE.Mesh(ZOMBIE_PARTS.eyeGeometry, ZOMBIE_PARTS.eyeMaterial);
    eye.position.set(eyeX, 1.6, 0.26);
    group.add(eye);
  }
  return group;
}

/**
 * 좀비를 플레이어 주변의 무작위 위치(땅 위)로 보낸다.
 * @param {{body: object, mesh: THREE.Group}} zombie
 */
function placeZombieNearPlayer(zombie) {
  const player = state.player;
  // 무작위 방향과 거리
  const angle = Math.random() * Math.PI * 2;
  const minDistance = CONFIG.ZOMBIE_SPAWN_MIN_DISTANCE;
  const distance = minDistance + Math.random() * (CONFIG.ZOMBIE_SPAWN_MAX_DISTANCE - minDistance);
  const x = Math.floor(player.position.x + Math.cos(angle) * distance);
  const z = Math.floor(player.position.z + Math.sin(angle) * distance);
  // 그 칸의 땅 위에 세운다. 플레이어가 쌓은 블록에 묻히면 빠져나올 때까지 한 칸씩 올린다
  const body = zombie.body;
  body.position.set(x + 0.5, getTerrainHeight(x, z), z + 0.5);
  while (isBodyColliding(body) && body.position.y < WORLD_HEIGHT_LIMIT) {
    body.position.y += 1;
  }
  body.velocity.set(0, 0, 0);
  zombie.mesh.position.copy(body.position);
}

/**
 * 설정한 수만큼 좀비를 만든다. (게임 시작 시 한 번)
 */
function initZombies() {
  for (let i = 0; i < CONFIG.ZOMBIE_COUNT; i++) {
    const zombie = {
      // 몸 크기는 플레이어와 같게 → 플레이어가 지나가는 곳은 좀비도 지나간다
      body: createBody(new THREE.Vector3(), CONFIG.PLAYER_WIDTH, CONFIG.PLAYER_HEIGHT),
      mesh: createZombieMesh(),
    };
    placeZombieNearPlayer(zombie);
    scene.add(zombie.mesh);
    zombies.push(zombie);
  }
}

/**
 * 좀비들을 플레이어 쪽으로 걷게 한다. (중력·충돌은 플레이어와 같은 updateBody 사용)
 * @param {number} dt - 흐른 시간(초)
 */
function updateZombies(dt) {
  const playerPosition = state.player.position;
  for (const zombie of zombies) {
    const body = zombie.body;
    // 플레이어까지의 가로 방향 (높이 차이는 무시)
    const toPlayer = new THREE.Vector3(playerPosition.x - body.position.x, 0, playerPosition.z - body.position.z);
    const distance = toPlayer.length();

    // 너무 멀어지거나 세상 밖으로 떨어진 좀비는 근처로 다시 보낸다 (좀비 수가 늘지 않게 재사용)
    if (distance > CONFIG.ZOMBIE_DESPAWN_DISTANCE || body.position.y < CONFIG.FALL_LIMIT_Y) {
      placeZombieNearPlayer(zombie);
      continue;
    }

    // 플레이어 쪽으로 걷는다 (아주 가까우면 멈춤)
    const direction = toPlayer.normalize();
    const speed = distance > CONFIG.ZOMBIE_STOP_DISTANCE ? CONFIG.ZOMBIE_SPEED : 0;
    body.velocity.x = direction.x * speed;
    body.velocity.z = direction.z * speed;

    const oldX = body.position.x;
    const oldZ = body.position.z;
    updateBody(body, dt);
    // 걸으려 했는데 거의 못 움직였으면 블록에 막힌 것 → 땅에 있을 때 점프해서 넘어간다
    const movedDistance = Math.hypot(body.position.x - oldX, body.position.z - oldZ);
    const isBlocked = speed > 0 && movedDistance < speed * dt * 0.5;
    if (isBlocked && body.isOnGround) {
      body.velocity.y = CONFIG.JUMP_POWER;
    }

    // 화면 속 모양을 몸체 위치로 옮기고, 얼굴(+z)이 플레이어를 보게 돌린다
    zombie.mesh.position.copy(body.position);
    zombie.mesh.rotation.y = Math.atan2(direction.x, direction.z);
  }
}

// ===== 16. 체력과 게임 오버 =====
// HTML 요소들 (id 철자가 index.html 과 같아야 함)
const healthBarFill = document.getElementById('health-bar-fill');
const gameOverScreen = document.getElementById('game-over-screen');

/**
 * 남은 체력에 맞게 빨간 막대 길이를 바꾼다.
 */
function updateHealthBar() {
  const percent = (state.health / CONFIG.PLAYER_MAX_HEALTH) * 100;
  healthBarFill.style.width = `${percent}%`;
}

/**
 * 좀비에 닿았는지 검사하고, 닿았으면 체력을 깎는다.
 * @param {number} dt - 흐른 시간(초)
 */
function checkZombieHits(dt) {
  // 무적 시간이 남아 있으면 줄이기만 하고 피해는 받지 않는다
  if (state.invincibleSeconds > 0) {
    state.invincibleSeconds -= dt;
    return;
  }
  const player = state.player;
  for (const zombie of zombies) {
    const zombiePosition = zombie.body.position;
    const horizontalDistance = Math.hypot(
      zombiePosition.x - player.position.x,
      zombiePosition.z - player.position.z
    );
    // 높이 차이가 키보다 크면(블록 위·아래에 있으면) 닿지 않은 것으로 본다
    const heightDifference = Math.abs(zombiePosition.y - player.position.y);
    if (horizontalDistance < CONFIG.ZOMBIE_HIT_DISTANCE && heightDifference < CONFIG.PLAYER_HEIGHT) {
      takeDamage(CONFIG.ZOMBIE_DAMAGE);
      return; // 한 번에 여러 마리에게 맞아도 한 번만 피해
    }
  }
}

/**
 * 체력을 깎고 무적 시간을 시작한다. 0이 되면 게임 오버.
 * @param {number} amount - 깎을 체력
 */
function takeDamage(amount) {
  state.health = Math.max(0, state.health - amount);
  state.invincibleSeconds = CONFIG.INVINCIBLE_SECONDS;
  updateHealthBar();
  if (state.health === 0) showGameOver();
}

/**
 * 게임 오버 화면을 띄우고 게임을 멈춘다.
 */
function showGameOver() {
  state.isGameOver = true;
  state.pressedKeys.clear(); // 누르고 있던 키가 재시작 후에도 눌린 것으로 남지 않게
  gameOverScreen.classList.remove('is-hidden');
  // 마우스 잠금을 풀어서 커서로 게임 오버 화면을 클릭할 수 있게 한다
  document.exitPointerLock();
}

/**
 * 체력·위치·좀비를 처음 상태로 돌리고 게임을 다시 시작한다. (설치한 블록은 그대로 둔다)
 */
function restartGame() {
  state.health = CONFIG.PLAYER_MAX_HEALTH;
  state.invincibleSeconds = 0;
  state.isGameOver = false;
  state.player.position.copy(SPAWN_POSITION);
  state.player.velocity.set(0, 0, 0);
  for (const zombie of zombies) placeZombieNearPlayer(zombie);
  updateHealthBar();
  gameOverScreen.classList.add('is-hidden');
  lockPointer();
}
// 게임 오버 화면을 클릭하면 다시 시작
gameOverScreen.addEventListener('click', restartGame);

// ===== 17. 갱신 (update) =====
/**
 * WASD 입력에 따라 이번 프레임에 움직일 가로 방향을 구한다.
 * @returns {THREE.Vector3} 길이 1(또는 0)인 이동 방향 (y 는 항상 0)
 */
function getMoveDirection() {
  // 앞으로 얼마나, 옆으로 얼마나 갈지 (-1, 0, 1)
  let forward = 0;
  let right = 0;
  if (state.pressedKeys.has('KeyW')) forward += 1;
  if (state.pressedKeys.has('KeyS')) forward -= 1;
  if (state.pressedKeys.has('KeyD')) right += 1;
  if (state.pressedKeys.has('KeyA')) right -= 1;

  // 카메라가 바라보는 앞쪽 방향 (yaw 가 0 이면 -z 쪽이 앞)
  const forwardVector = new THREE.Vector3(-Math.sin(state.yaw), 0, -Math.cos(state.yaw));
  // 오른쪽 방향은 앞쪽을 90도 돌린 방향
  const rightVector = new THREE.Vector3(Math.cos(state.yaw), 0, -Math.sin(state.yaw));

  // 두 방향을 섞고, 대각선이 더 빠르지 않도록 길이를 1로 맞춘다(normalize)
  const direction = new THREE.Vector3();
  direction.addScaledVector(forwardVector, forward);
  direction.addScaledVector(rightVector, right);
  return direction.normalize();
}

/**
 * 한 프레임 동안의 게임 상태를 갱신한다.
 * @param {number} dt - 지난 프레임부터 흐른 시간(초)
 */
function update(dt) {
  const player = state.player;
  // 게임 중일 때만 움직인다 (게임 오버면 멈춤)
  if (state.isPlaying && !state.isGameOver) {
    const direction = getMoveDirection();
    // 가로 속도는 키 입력으로 바로 정한다 (실제 이동은 updateBody 에서 속도 × 시간으로 계산)
    player.velocity.x = direction.x * CONFIG.PLAYER_SPEED;
    player.velocity.z = direction.z * CONFIG.PLAYER_SPEED;
    // 점프: 바닥에 서 있을 때만 위로 튀어 오른다 (공중 점프 금지)
    if (state.pressedKeys.has('Space') && player.isOnGround) {
      player.velocity.y = CONFIG.JUMP_POWER;
    }
    // 중력·충돌을 적용해 실제로 움직인다
    updateBody(player, dt);
    // 혹시 세상 밖으로 떨어지면 처음 자리로 되돌린다
    if (player.position.y < CONFIG.FALL_LIMIT_Y) {
      player.position.copy(SPAWN_POSITION);
      player.velocity.set(0, 0, 0);
    }
    // 좀비가 플레이어를 쫓아온다
    updateZombies(dt);
    // 좀비에 닿았으면 체력이 준다
    checkZombieHits(dt);
  }

  // 플레이어 주변 청크를 만들고 먼 청크를 정리한다
  updateChunks(CONFIG.CHUNKS_PER_FRAME);
  // 파편 움직이기·정리
  updateParticles(dt);

  // 카메라를 플레이어 눈높이에 두고, 바라보는 각도를 적용한다
  camera.position.set(
    player.position.x,
    player.position.y + CONFIG.PLAYER_EYE_HEIGHT,
    player.position.z
  );
  camera.rotation.set(state.pitch, state.yaw, 0);
}

// ===== 18. 게임 루프 (입력 → 갱신 → 그리기) =====
// 시계: 프레임 사이에 흐른 시간을 재는 도구
const clock = new THREE.Clock();

/**
 * 매 프레임 호출되는 게임 루프.
 */
function gameLoop() {
  // 다음 프레임에도 이 함수를 다시 부르도록 예약한다 (보통 1초에 60번)
  requestAnimationFrame(gameLoop);
  // 흐른 시간(초). 너무 크면 잘라서 순간이동·벽 뚫기를 막는다
  const dt = Math.min(clock.getDelta(), CONFIG.MAX_FRAME_SECONDS);
  // 갱신
  update(dt);
  // 그리기
  renderer.render(scene, camera);
}

// 저장해 둔 블록 변경 내용을 먼저 불러온다 (청크를 만들기 전에 해야 반영된다)
loadChangedBlocks();
// 좀비를 만든다
initZombies();
// 시작 전에 발밑과 바로 옆 청크(3×3 = 9개)는 미리 만들어 둔다 (나머지는 게임 루프에서 조금씩)
updateChunks(9);
// 게임 루프 시작
gameLoop();
