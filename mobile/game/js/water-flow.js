/**
 * js/water-flow.js
 * 역할: 흐르는 물. 물 옆이나 아래에 빈 칸이 생기면 물이 조금씩 흘러 들어가고,
 *       물길이 막히면 흘러나온 물이 다시 빠진다.
 * 사용처: index.html 에서 <script src="js/water-flow.js"> 로 불러온다.
 * 의존: config.js, world.js, block-editing.js (먼저 불러와야 함)
 *
 * [물이 흐르는 규칙]
 *  1. 원래 지형에 있던 물(호수·강)은 "물 샘"이다. 물 샘은 마르지 않는다.
 *  2. 물 아래 칸이 비어 있으면 물이 아래로 떨어진다.
 *  3. 물 샘이나, 바닥(블록, 또는 고여 있는 물) 위에 얹힌 물은 옆(앞뒤좌우)의 빈 칸으로 퍼진다.
 *     공중에서 떨어지는 중인 물은 옆으로 퍼지지 않는다.
 *  4. 옆으로 한 칸 퍼질 때마다 "흐름 단계"가 1씩 커지고,
 *     WATER_FLOW_DISTANCE 단계를 넘으면 더 퍼지지 않는다. (물이 끝없이 퍼지지 않게)
 *  5. 흘러온 물은 물을 대 주던 이웃이 사라지면 함께 사라진다.
 */

// ===== 1. 흐르는 물 데이터 =====
// 흘러나온 물이 있는 칸. 키: "x,y,z", 값: 흐름 단계 (1 = 물 샘 바로 옆, 클수록 멀리 흘러온 물)
// NOTE: 물 샘(원래 지형의 물)은 여기에 넣지 않는다. 여기에는 "흘러나온 물"만 기록한다
const flowingWater = new Map();
// 다음 차례에 물이 흘러야 하는지 검사할 칸 목록. 키: "x,y,z"
let cellsToCheck = new Set();
// 물이 바뀌어서 다시 그려야 하는 청크 목록. 키: "cx,cz"
const chunksToRebuild = new Set();
// 다음 물 흐름 차례까지 남은 시간(초)
let secondsUntilNextFlow = 0;

/**
 * (x, y, z) 칸이 원래 지형의 물(물 샘)인가?
 * 플레이어가 그 자리에 블록을 놓았거나 파냈으면 더 이상 물 샘이 아니다.
 */
function isWaterSource(x, y, z) {
  if (changedBlocks.has(getBlockKey(x, y, z))) return false;
  return y < CONFIG.WATER_LEVEL && y >= getTerrainHeight(x, z);
}

/**
 * (x, y, z) 칸 물의 흐름 단계를 알려 준다.
 * @returns {number|null} 물 샘이면 0, 흘러온 물이면 1 이상, 물이 아니면 null
 */
function getWaterFlowLevel(x, y, z) {
  const key = getBlockKey(x, y, z);
  if (flowingWater.has(key)) return flowingWater.get(key);
  if (isWaterSource(x, y, z)) return 0;
  return null;
}

/**
 * 물이 흘러 들어갈 수 있는 칸인가? (빈 칸이거나, 이미 흘러온 물이 있는 칸)
 */
function canWaterEnter(x, y, z) {
  if (flowingWater.has(getBlockKey(x, y, z))) return true;
  return getBlock(x, y, z) === null;
}

/**
 * (x, y, z) 의 물이 무언가 위에 얹혀 있는가? (아래로 떨어지는 중이 아닌가)
 * 아래로 물이 이어져 있으면 그 물기둥 맨 아래까지 내려가서, 그 밑이 막혀 있는지 본다.
 * 예) 구덩이를 채운 물 위의 물 → 얹혀 있다 / 절벽 아래로 쏟아지는 물 → 떨어지는 중
 */
function isWaterResting(x, y, z) {
  let belowY = y - 1;
  // 아래 칸이 물이면 계속 내려간다
  while (belowY >= 0 && getWaterFlowLevel(x, belowY, z) !== null) belowY -= 1;
  // 물기둥 밑이 빈 칸이면 아직 떨어지는 중
  return belowY < 0 || !canWaterEnter(x, belowY, z);
}

// ===== 2. 물이 흘러야 할 곳 찾기 =====
// 옆으로 퍼질 때 살펴볼 네 방향 (앞뒤좌우)
const SIDE_DIRECTIONS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/**
 * 어떤 칸 주변이 바뀌었을 때, 그 칸과 위아래·앞뒤좌우 칸을 다음 차례에 검사하도록 예약한다.
 * (블록을 부수거나 놓을 때, 그리고 물이 바뀔 때 부른다)
 */
function scheduleWaterCheckAround(x, y, z) {
  cellsToCheck.add(getBlockKey(x, y, z));
  cellsToCheck.add(getBlockKey(x, y + 1, z));
  cellsToCheck.add(getBlockKey(x, y - 1, z));
  for (const [dx, dz] of SIDE_DIRECTIONS) {
    cellsToCheck.add(getBlockKey(x + dx, y, z + dz));
  }
}

/**
 * 이 칸 위로 이어진 물기둥의 각 칸마다 옆 칸을 다시 검사하도록 예약한다.
 * 왜? 아래 칸이 물로 차면, 그 위의 물들이 "떨어지는 중"에서 "얹혀 있음"으로 바뀌어
 *     이제 옆으로 퍼질 수 있게 되기 때문이다. (반대로 아래 물이 빠지면 퍼지던 물이 멈춘다)
 */
function scheduleSidesOfWaterAbove(x, y, z) {
  for (let aboveY = y + 1; getWaterFlowLevel(x, aboveY, z) !== null; aboveY++) {
    for (const [dx, dz] of SIDE_DIRECTIONS) {
      cellsToCheck.add(getBlockKey(x + dx, aboveY, z + dz));
    }
  }
}

/**
 * 이 칸에 물이 있어야 한다면 몇 단계 물이어야 하는지 계산한다.
 * @returns {number|null} 있어야 할 흐름 단계, 물이 없어야 하면 null
 */
function getWantedFlowLevel(x, y, z) {
  // 규칙 2: 바로 위에 물이 있으면 떨어지는 물이 찬다 (떨어지는 물은 항상 1단계)
  if (getWaterFlowLevel(x, y + 1, z) !== null) return 1;

  // 규칙 3: 옆 칸의 물이 퍼져 들어온다. 여러 옆 칸 중 가장 가까운(단계가 낮은) 물을 따른다
  let bestLevel = null;
  for (const [dx, dz] of SIDE_DIRECTIONS) {
    const sideLevel = getWaterFlowLevel(x + dx, y, z + dz);
    if (sideLevel === null) continue; // 옆 칸이 물이 아님
    // 옆 칸의 물이 공중에서 떨어지는 중이면 옆으로 퍼지지 않는다 (물 샘은 항상 퍼진다)
    if (sideLevel !== 0 && !isWaterResting(x + dx, y, z + dz)) continue;
    const newLevel = sideLevel + 1;
    if (bestLevel === null || newLevel < bestLevel) bestLevel = newLevel;
  }
  // 규칙 4: 너무 멀리 흘러왔으면 더 퍼지지 않는다
  if (bestLevel !== null && bestLevel > CONFIG.WATER_FLOW_DISTANCE) return null;
  return bestLevel;
}

/**
 * 한 칸의 물이 어떻게 바뀌어야 하는지 계산한다. (아직 바꾸지는 않는다)
 * @returns {{x:number, y:number, z:number, level:number|null} | null} 바뀌어야 하면 새 상태, 그대로면 null
 */
function getWaterChange(x, y, z) {
  if (y < 0 || y >= WORLD_HEIGHT_LIMIT) return null;
  // 물 샘이거나 막힌 칸(블록·꽃)은 흐르는 물이 바꿀 수 없다
  if (isWaterSource(x, y, z) || !canWaterEnter(x, y, z)) return null;

  const key = getBlockKey(x, y, z);
  const currentLevel = flowingWater.has(key) ? flowingWater.get(key) : null;
  const wantedLevel = getWantedFlowLevel(x, y, z);
  if (currentLevel === wantedLevel) return null; // 이미 알맞은 상태
  return { x, y, z, level: wantedLevel };
}

/**
 * 계산해 둔 변화 하나를 실제로 적용한다. 주변 칸은 다음 차례에 다시 검사하도록 예약한다.
 */
function applyWaterChange(change) {
  const { x, y, z, level } = change;
  const key = getBlockKey(x, y, z);
  if (level === null) {
    flowingWater.delete(key); // 규칙 5: 물을 대 주던 이웃이 없어져서 물이 빠진다
  } else {
    flowingWater.set(key, level);
  }
  // 이 칸이 바뀌었으니 이 칸에서 물을 받던 이웃도 다음 차례에 다시 계산해야 한다
  scheduleWaterCheckAround(x, y, z);
  scheduleSidesOfWaterAbove(x, y, z);
  chunksToRebuild.add(getChunkKey(getChunkCoordinate(x), getChunkCoordinate(z)));
}

// ===== 3. 매 프레임: 정해진 간격마다 물을 한 칸씩 흘려보낸다 =====
/**
 * 물 흐름 차례가 되면 예약된 칸을 검사해서 물을 한 걸음 흘려보낸다.
 * NOTE: 한 번에 끝까지 흘려보내지 않고 WATER_FLOW_STEP_SECONDS 마다 한 걸음씩 해야
 *       물이 흘러가는 모습이 보이고, 한 프레임에 계산이 몰려 화면이 멈추지 않는다.
 * @param {number} dt - 흐른 시간(초)
 */
function updateWaterFlow(dt) {
  secondsUntilNextFlow -= dt;
  if (secondsUntilNextFlow > 0) return;
  secondsUntilNextFlow = CONFIG.WATER_FLOW_STEP_SECONDS;
  if (cellsToCheck.size === 0) return; // 흐를 물이 없음

  // 이번 차례에 검사할 칸을 꺼낸다. 검사 중에 새로 예약되는 칸은 다음 차례로 미룬다
  const cellsThisStep = cellsToCheck;
  cellsToCheck = new Set();

  // 1) 먼저 모든 칸이 어떻게 바뀔지 계산만 한다
  // NOTE: 계산하면서 바로 바꾸면, 바로 옆 칸이 방금 바뀐 물을 보고 또 퍼져서
  //       물이 한 차례에 끝까지 퍼져 버린다 (한 차례에 한 칸씩만 흘러야 흐르는 모습이 보인다)
  const changes = [];
  for (const key of cellsThisStep) {
    const [x, y, z] = key.split(',').map(Number);
    const change = getWaterChange(x, y, z);
    if (change !== null) changes.push(change);
  }
  // 2) 계산이 끝난 뒤 한꺼번에 바꾼다
  for (const change of changes) applyWaterChange(change);

  // 물이 바뀐 청크를 다시 그린다 (화면에 있는 청크만)
  for (const chunkKey of chunksToRebuild) {
    if (!chunkMeshes.has(chunkKey)) continue;
    const [chunkX, chunkZ] = chunkKey.split(',').map(Number);
    buildChunk(chunkX, chunkZ);
  }
  if (chunksToRebuild.size > 0) saveFlowingWater();
  chunksToRebuild.clear();
}

// ===== 4. 저장·불러오기 =====
// 저장 형식 (v1): { "x,y,z": 흐름 단계 }   예: { "10,3,-4": 2 }

/**
 * 흘러나온 물을 localStorage 에 저장한다. (새로고침해도 물이 그대로 있게)
 */
function saveFlowingWater() {
  try {
    const savedData = Object.fromEntries(flowingWater); // Map → 일반 객체
    localStorage.setItem(CONFIG.FLOWING_WATER_STORAGE_KEY, JSON.stringify(savedData));
  } catch (error) {
    console.error('흐르는 물을 저장하지 못했습니다:', error);
  }
}

/**
 * localStorage 에서 흘러나온 물을 읽어 온다. 잘못된 칸은 건너뛴다.
 */
function loadFlowingWater() {
  try {
    const savedText = localStorage.getItem(CONFIG.FLOWING_WATER_STORAGE_KEY);
    if (savedText === null) return; // 저장한 적이 없음
    const savedData = JSON.parse(savedText);
    for (const [key, level] of Object.entries(savedData)) {
      const isValidKey = /^-?\d+,-?\d+,-?\d+$/.test(key); // "정수,정수,정수" 모양인가
      const isValidLevel = Number.isInteger(level) && level >= 1 && level <= CONFIG.WATER_FLOW_DISTANCE;
      if (isValidKey && isValidLevel) flowingWater.set(key, level);
    }
  } catch (error) {
    console.warn('흐르는 물 저장 데이터를 읽지 못해 무시합니다:', error);
    flowingWater.clear();
  }
}

/**
 * 흘러나온 물을 모두 지운다. (R 키로 세상을 초기화할 때)
 */
function clearFlowingWater() {
  flowingWater.clear();
  cellsToCheck.clear();
  localStorage.removeItem(CONFIG.FLOWING_WATER_STORAGE_KEY);
}
