/**
 * js/world.js
 * 역할: 지형 높이·블록 조회(물·강·꽃 포함), 나무, 블록 메시 만들기, 청크(무한 지형) 관리.
 * 사용처: index.html 에서 <script src="js/world.js"> 로 불러온다.
 * 의존: config.js, scene.js, noise.js (먼저 불러와야 함)
 *       getBlock 은 water-flow.js 의 flowingWater 도 쓴다 (게임이 시작된 뒤에만 불리므로 순서 문제 없음)
 */

// ===== 1. 지형 높이와 블록 조회 =====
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
  // 최소 높이보다 낮거나 최대 높이보다 높지 않게 자른다
  let height = Math.max(CONFIG.MIN_TERRAIN_HEIGHT, Math.min(CONFIG.MAX_TERRAIN_HEIGHT, Math.floor(rawHeight)));
  // 강이 지나가는 곳은 땅을 파낸다 (물은 getBlock 에서 물 높이까지 채운다)
  height = Math.min(height, getRiverCarveHeight(x, z));

  terrainHeightCache.set(key, height);
  return height;
}

/**
 * 강이 이 칸의 땅을 얼마나 낮추는지 구한다.
 * 강 노이즈 값이 0 근처인 곳을 따라 구불구불한 띠 모양의 강이 생긴다.
 * @returns {number} 이 칸 땅 높이의 최댓값 (강과 상관없는 곳은 아주 큰 값)
 */
function getRiverCarveHeight(x, z) {
  // 지형 노이즈와 겹치지 않도록 좌표를 멀리 옮겨서 같은 노이즈 함수를 다시 쓴다
  const riverValue = Math.abs(noise2D(x * CONFIG.RIVER_SCALE + 1000, z * CONFIG.RIVER_SCALE - 1000));
  const t = riverValue / CONFIG.RIVER_WIDTH; // 0 = 강 한가운데, 1 = 강가, 2 = 강둑 끝
  if (t < 1) {
    // 강 바닥: 가운데일수록 깊다 (물 높이보다 1~2칸 아래. 기반암 위에 흙·모래가 한 칸 이상 남게)
    return Math.max(CONFIG.MIN_TERRAIN_HEIGHT, CONFIG.WATER_LEVEL - 1 - Math.round(1 - t));
  }
  if (t < 2) {
    // 강둑: 강에서 멀어질수록 점점 원래 높이로 올라간다 (절벽이 생기지 않게)
    return CONFIG.WATER_LEVEL + Math.floor((t - 1) * 8);
  }
  return Infinity;
}

/**
 * 단단한 블록인가? (몸이 부딪히는 블록. 빈 칸·물·꽃은 false)
 * @param {string|null} blockType
 */
function isSolidBlock(blockType) {
  return blockType !== null && BLOCK_TYPES[blockType].isSolid !== false;
}

/**
 * 뒤가 안 비치는 블록인가? (옆 블록의 면을 가리는가) - 지금은 단단한 블록과 같다
 */
function isOpaqueBlock(blockType) {
  return isSolidBlock(blockType);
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
  const key = getBlockKey(x, y, z);
  // 흘러나온 물이 있는 칸이면 물 (flowingWater 는 water-flow.js 에 있다)
  if (flowingWater.has(key)) return 'water';
  // 플레이어가 바꾼 칸이면 바뀐 값을 먼저 돌려준다
  if (changedBlocks.has(key)) return changedBlocks.get(key);
  // 나무(줄기·잎) 자리면 나무 블록
  if (treeBlocks.has(key)) return treeBlocks.get(key);
  const terrainHeight = getTerrainHeight(x, z);
  if (y < terrainHeight) return getTerrainBlockType(y, terrainHeight);
  // 땅 위 빈 칸: 물 높이보다 낮으면 물이 차 있다
  if (y < CONFIG.WATER_LEVEL) return 'water';
  // 잔디 바로 위 칸에는 가끔 꽃이 핀다
  if (y === terrainHeight) return getFlowerType(x, y, z);
  return null;
}

// 꽃 종류 목록 (칸마다 이 중 하나)
const FLOWER_TYPES = ['flower-red', 'flower-yellow', 'flower-blue'];

/**
 * 땅 바로 위 칸 (x, y, z) 에 꽃이 피었는지 정한다. (좌표로 정하므로 항상 같은 자리에 핀다)
 * @returns {string|null} 꽃 종류, 없으면 null
 */
function getFlowerType(x, y, z) {
  const random = getColumnRandom(x + 4513, z - 2711); // 나무와 다른 난수를 쓰려고 좌표를 옮긴다
  if (random >= CONFIG.FLOWER_CHANCE) return null;
  // 바로 아래가 잔디일 때만 (플레이어가 잔디를 부수면 꽃도 사라진다)
  if (getBlock(x, y - 1, z) !== 'grass') return null;
  // 0 ~ FLOWER_CHANCE 범위의 난수를 꽃 종류 수로 나눠 종류를 고른다
  return FLOWER_TYPES[Math.floor((random / CONFIG.FLOWER_CHANCE) * FLOWER_TYPES.length)];
}

/**
 * 원래 지형에서 높이 y 칸이 어떤 블록인지 정한다. (높이별 지형)
 * @param {number} y - 블록 높이
 * @param {number} terrainHeight - 이 기둥의 땅 높이 (맨 위 블록은 y = terrainHeight - 1)
 * @returns {string} 블록 종류
 */
function getTerrainBlockType(y, terrainHeight) {
  // 맨 아래 바닥은 깨지지 않는 기반암
  if (y === 0) return 'bedrock';
  // 위에서부터 몇 번째 칸인가 (0 = 맨 위 표면)
  const depth = terrainHeight - 1 - y;
  // 물가·물속 바닥은 모래 (위에서 3칸까지)
  if (terrainHeight <= CONFIG.WATER_LEVEL + CONFIG.BEACH_HEIGHT && depth <= 2) return 'sand';
  if (depth === 0) {
    // 표면: 높은 산꼭대기는 눈, 나머지는 잔디
    return y >= CONFIG.SNOW_HEIGHT ? 'snow' : 'grass';
  }
  // 표면 바로 아래 몇 칸은 흙, 그보다 깊으면 돌
  return depth <= CONFIG.DIRT_DEPTH ? 'dirt' : 'stone';
}

// ===== 2. 나무 =====
// 나무 블록(줄기·잎) 위치. 키: "x,y,z", 값: 'wood'·'leaves' 또는 벚꽃나무의 'cherry-log'·'cherry-leaves'
const treeBlocks = new Map();
// 청크별로 그 청크에서 자란 나무 블록 키 목록 (청크를 지울 때 함께 정리하기 위해). 키: "cx,cz"
const treeBlockKeysByChunk = new Map();

/**
 * (x, z) 칸마다 정해진 0 이상 1 미만의 수를 돌려준다. (같은 칸·같은 씨앗값이면 항상 같은 값)
 * NOTE: Math.random() 을 쓰면 청크를 다시 만들 때마다 나무 위치가 바뀌므로 좌표로 계산한다
 */
function getColumnRandom(x, z) {
  // 큰 소수를 곱하고 비트를 섞어서 좌표를 "무작위처럼 보이는" 수로 바꾼다
  let hash = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ CONFIG.WORLD_SEED;
  hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
  hash ^= hash >>> 16;
  return (hash >>> 0) / 4294967296;
}

/**
 * (x, z) 칸에 나무가 자라는지 정한다. 잔디(눈·모래 아님) 위에만 TREE_CHANCE 확률로 자란다.
 */
function isTreeColumn(x, z) {
  if (getColumnRandom(x, z) >= CONFIG.TREE_CHANCE) return false;
  const terrainHeight = getTerrainHeight(x, z);
  return getTerrainBlockType(terrainHeight - 1, terrainHeight) === 'grass';
}

/**
 * (x, z) 가 벚꽃 지역인가? 넓은 노이즈로 정해서 벚꽃나무가 한 지역에 모여 자란다.
 */
function isCherryBiome(x, z) {
  return noise2D(x * 0.01 - 3000, z * 0.01 + 3000) > CONFIG.CHERRY_BIOME_THRESHOLD;
}

/**
 * 나무 블록 하나를 기록한다. 이미 줄기·땅·다른 블록이 있는 자리에는 잎을 넣지 않는다.
 */
function addTreeBlock(x, y, z, blockType, keys) {
  if (y >= WORLD_HEIGHT_LIMIT) return;
  const key = getBlockKey(x, y, z);
  // 잎은 다른 나무의 블록이나 땅을 덮어쓰지 않는다 (줄기는 잎보다 우선)
  if (BLOCK_TYPES[blockType].isLeaves && (treeBlocks.has(key) || y < getTerrainHeight(x, z))) return;
  treeBlocks.set(key, blockType);
  keys.push(key);
}

/**
 * (x, z) 칸에 나무 한 그루를 만든다: 줄기(wood) 위에 잎(leaves) 덩어리.
 * @param {string[]} keys - 만든 블록 키를 모아 둘 배열
 */
function addTree(x, z, keys) {
  if (isCherryBiome(x, z)) {
    addCherryTree(x, z, keys);
    return;
  }
  const groundY = getTerrainHeight(x, z);
  // 줄기 높이도 좌표로 정한다 (4 또는 5칸)
  const trunkHeight = CONFIG.TREE_TRUNK_MIN_HEIGHT + (getColumnRandom(x + 7919, z) < 0.5 ? 0 : 1);
  const topY = groundY + trunkHeight - 1; // 줄기 맨 위 칸
  // 1) 줄기
  for (let y = groundY; y <= topY; y++) addTreeBlock(x, y, z, 'wood', keys);
  // 2) 잎: 줄기 위쪽 두 층은 넓게(반지름 2), 그 위 두 층은 좁게(반지름 1)
  const radius = CONFIG.TREE_LEAF_RADIUS;
  for (let y = topY - 1; y <= topY + 1; y++) {
    const layerRadius = y < topY ? radius : 1;
    for (let dx = -layerRadius; dx <= layerRadius; dx++) {
      for (let dz = -layerRadius; dz <= layerRadius; dz++) {
        // 네 모서리를 비워 둥그스름하게
        const isCorner = Math.abs(dx) === layerRadius && Math.abs(dz) === layerRadius;
        if (isCorner && layerRadius > 1) continue;
        addTreeBlock(x + dx, y, z + dz, 'leaves', keys);
      }
    }
  }
  // 맨 꼭대기 한 칸
  addTreeBlock(x, topY + 2, z, 'leaves', keys);
}

/**
 * 벚꽃나무 한 그루: 조금 더 높은 줄기 위에 넓고 납작한 분홍 잎 덩어리.
 * @param {string[]} keys - 만든 블록 키를 모아 둘 배열
 */
function addCherryTree(x, z, keys) {
  const groundY = getTerrainHeight(x, z);
  const trunkHeight = 5 + (getColumnRandom(x + 7919, z) < 0.5 ? 0 : 1);
  const topY = groundY + trunkHeight - 1;
  for (let y = groundY; y <= topY; y++) addTreeBlock(x, y, z, 'cherry-log', keys);
  // 잎: 아래층은 반지름 3(모서리 둥글게), 가운데 층은 반지름 2, 맨 위는 반지름 1
  const layers = [[topY - 1, 3], [topY, 3], [topY + 1, 2]];
  for (const [y, layerRadius] of layers) {
    for (let dx = -layerRadius; dx <= layerRadius; dx++) {
      for (let dz = -layerRadius; dz <= layerRadius; dz++) {
        // 원 모양에 가깝게 바깥 모서리를 깎는다
        if (dx * dx + dz * dz > layerRadius * layerRadius + 1) continue;
        addTreeBlock(x + dx, y, z + dz, 'cherry-leaves', keys);
      }
    }
  }
  // 잎 아래로 늘어진 꽃송이 몇 개 (좌표로 정한 자리)
  for (const [dx, dz] of [[2, 1], [-2, -1], [1, -2], [-1, 2]]) {
    if (getColumnRandom(x + dx * 31, z + dz * 17) < 0.6) addTreeBlock(x + dx, topY - 2, z + dz, 'cherry-leaves', keys);
  }
}

/**
 * 청크 하나 안에서 자라는 나무를 모두 만든다. 이미 만든 청크면 아무것도 안 한다.
 */
function generateTreesInChunk(chunkX, chunkZ) {
  const chunkKey = getChunkKey(chunkX, chunkZ);
  if (treeBlockKeysByChunk.has(chunkKey)) return;
  const keys = [];
  const size = CONFIG.CHUNK_SIZE;
  for (let x = chunkX * size; x < (chunkX + 1) * size; x++) {
    for (let z = chunkZ * size; z < (chunkZ + 1) * size; z++) {
      if (isTreeColumn(x, z)) addTree(x, z, keys);
    }
  }
  treeBlockKeysByChunk.set(chunkKey, keys);
}

/**
 * 청크와 그 주변 8개 청크의 나무를 준비한다.
 * NOTE: 옆 청크에서 자란 나무의 잎이 경계를 넘어 이 청크까지 뻗을 수 있으므로 주변까지 만들어야 한다
 *       (벚꽃나무 잎은 반지름 3 이라 청크 크기 16 보다 작으므로 주변 한 줄이면 충분하다)
 */
function generateTreesAround(chunkX, chunkZ) {
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) generateTreesInChunk(chunkX + dx, chunkZ + dz);
  }
}

/**
 * 청크에서 자란 나무 기록을 지운다. (멀어진 청크의 메모리 정리)
 */
function forgetTreesInChunk(chunkX, chunkZ) {
  const chunkKey = getChunkKey(chunkX, chunkZ);
  const keys = treeBlockKeysByChunk.get(chunkKey);
  if (keys === undefined) return;
  for (const key of keys) treeBlocks.delete(key);
  treeBlockKeysByChunk.delete(chunkKey);
}

// ===== 3. 지형을 화면에 그리기 (메시 만들기) =====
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
  const textureInfo = TEXTURES[textureName];
  const material = new THREE.MeshLambertMaterial({ color: textureInfo.fallbackColor });
  if (textureInfo.isWater) {
    // 물: 반투명. depthWrite 를 끄면 물 뒤(물속 바닥)가 물에 가려 사라지지 않는다
    material.transparent = true;
    material.opacity = 0.72;
    material.depthWrite = false;
    material.side = THREE.DoubleSide; // 물속에서 올려다봐도 수면이 보이게
  }
  if (textureInfo.isCutout) {
    // 꽃: 그림의 투명한 픽셀(알파 0.5 미만)은 그리지 않는다. 얇은 판이라 앞뒤 모두 그린다
    material.alphaTest = 0.5;
    material.side = THREE.DoubleSide;
    material.userData.isCross = true; // 조준할 때 X 자 그림인지 알아보기 위한 표시
  }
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
  // 물 면은 반투명이라 따로 모아 별도 메시로 만든다
  const waterFaces = { positions: [], normals: [], uvs: [] };

  for (let x = startX; x < startX + size; x++) {
    for (let z = startZ; z < startZ + size; z++) {
      for (let y = 0; y < WORLD_HEIGHT_LIMIT; y++) {
        const blockType = getBlock(x, y, z);
        if (blockType === null) continue; // 빈 칸은 그릴 것이 없다
        const shape = BLOCK_TYPES[blockType].shape;
        if (shape === 'cross') {
          addCrossFaces(facesByMaterial[getFaceMaterialIndex(blockType, 'side')], x, y, z);
          continue;
        }
        const isWater = shape === 'liquid';
        const topOffset = isWater ? getWaterTopOffset(x, y, z) : 0;
        for (const face of BLOCK_FACES) {
          const [nx, ny, nz] = face.normal;
          const neighbor = getBlock(x + nx, y + ny, z + nz);
          // 이 면 바로 바깥이 막힌 블록이면 가려져서 안 보이므로 건너뛴다
          // (물끼리 맞닿은 면도 그리지 않는다 → 물속에 벽이 보이지 않게)
          if (isOpaqueBlock(neighbor)) continue;
          if (isWater && neighbor === 'water') continue;
          // 보이는 면이면 꼭짓점 4개를 추가한다
          const faceData = isWater ? waterFaces : facesByMaterial[getFaceMaterialIndex(blockType, face.name)];
          face.corners.forEach((corner, cornerIndex) => {
            const cornerY = corner[1] === 1 ? 1 + topOffset : 0;
            faceData.positions.push(x + corner[0], y + cornerY, z + corner[2]);
            faceData.normals.push(nx, ny, nz);
            faceData.uvs.push(...FACE_UVS[cornerIndex]);
          });
        }
      }
    }
  }
  const mesh = createMeshFromFaces(facesByMaterial, blockMaterials);
  // 물 메시는 지형 메시의 자식으로 붙인다 (청크를 지울 때 함께 정리된다)
  if (waterFaces.positions.length > 0) {
    const waterMaterial = blockMaterials[materialIndexByName.water];
    const waterMesh = createMeshFromFaces([waterFaces], [waterMaterial]);
    mesh.add(waterMesh);
  }
  return mesh;
}

/**
 * 물 블록 윗면을 얼마나 낮춰 그릴지 정한다.
 * 물 샘은 살짝(0.1) 낮추고, 멀리 흘러온 물일수록 더 낮게 그려서 물이 얕아지는 것처럼 보이게 한다.
 * 바로 위에도 물이 있으면 낮추지 않는다 (위아래 물이 이어져 보이게).
 * @returns {number} 0 또는 음수 (윗면을 내릴 양)
 */
function getWaterTopOffset(x, y, z) {
  if (getBlock(x, y + 1, z) === 'water') return 0;
  const flowLevel = getWaterFlowLevel(x, y, z); // 0 = 물 샘, 1 이상 = 흘러온 물
  return -0.1 - flowLevel * 0.1;
}

// X 자로 엇갈린 두 장의 판 (꽃 그림용). 블록 안쪽 대각선 두 개
const CROSS_QUADS = [
  [[0.15, 0, 0.15], [0.85, 0, 0.85], [0.85, 1, 0.85], [0.15, 1, 0.15]],
  [[0.85, 0, 0.15], [0.15, 0, 0.85], [0.15, 1, 0.85], [0.85, 1, 0.15]],
];

/**
 * 꽃처럼 X 자 모양으로 그리는 블록의 면을 추가한다.
 */
function addCrossFaces(faceData, x, y, z) {
  for (const quad of CROSS_QUADS) {
    quad.forEach((corner, cornerIndex) => {
      faceData.positions.push(x + corner[0], y + corner[1], z + corner[2]);
      // 빛은 위에서 받은 것처럼 계산한다 (대각선 방향으로 하면 한쪽 면이 너무 어둡다)
      faceData.normals.push(0, 1, 0);
      faceData.uvs.push(...FACE_UVS[cornerIndex]);
    });
  }
}

/**
 * 재질별로 모은 면 데이터를 하나의 BufferGeometry 로 합쳐 메시를 만든다.
 * @param {Array<{positions:number[], normals:number[], uvs:number[]}>} facesByMaterial
 * @param {THREE.Material[]} materials - facesByMaterial 과 같은 순서의 재질 목록
 * @returns {THREE.Mesh}
 */
function createMeshFromFaces(facesByMaterial, materials) {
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
  return new THREE.Mesh(geometry, materials);
}

// ===== 4. 무한 지형 (청크) =====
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
  // 그리기 전에 이 청크와 주변의 나무 위치를 준비한다
  generateTreesAround(chunkX, chunkZ);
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
  for (const child of mesh.children) child.geometry.dispose(); // 물 메시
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
      forgetTreesInChunk(chunkX, chunkZ);
    }
  }

  // 3) 화면 청크 바깥 한 줄은 나무 잎 때문에 나무만 미리 계산해 둔다. 이것도 멀어지면 정리한다
  // NOTE: 이 정리가 없으면 화면에 그린 적 없는 청크의 나무·땅 높이 기록이 이동할수록 끝없이 쌓인다
  for (const key of treeBlockKeysByChunk.keys()) {
    const [chunkX, chunkZ] = key.split(',').map(Number);
    const isFar = Math.abs(chunkX - playerChunkX) > distance + 2 || Math.abs(chunkZ - playerChunkZ) > distance + 2;
    if (isFar) {
      forgetTreesInChunk(chunkX, chunkZ);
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
// (안개 색은 daycycle.js 가 하늘색에 맞춰 매 프레임 바꾼다)
const fogEndDistance = CONFIG.RENDER_DISTANCE * CONFIG.CHUNK_SIZE;
scene.fog = new THREE.Fog(CONFIG.DAY_SKY_COLOR, fogEndDistance * 0.5, fogEndDistance);
