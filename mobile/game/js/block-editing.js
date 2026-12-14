/**
 * js/block-editing.js
 * 역할: 조준(Raycaster)과 블록 설치·파괴, 몹 때리기, 활 쏘기.
 * 사용처: index.html 에서 <script src="js/block-editing.js"> 로 불러온다.
 * 의존: world.js, player.js (먼저 불러와야 함)
 */

// ===== 1. 블록 설치·파괴 =====
// 광선(Raycaster): 카메라에서 화면 가운데로 보이지 않는 레이저를 쏴서 처음 닿는 물체를 찾는 도구
const raycaster = new THREE.Raycaster();
// 화면 정가운데 좌표 (Three.js 화면 좌표는 가운데가 (0, 0))
const SCREEN_CENTER = new THREE.Vector2(0, 0);

/**
 * 한 칸의 블록을 바꾸고, 그 블록이 있는 청크를 다시 그린다.
 * @param {string|null} blockType - 놓을 블록 종류. null 이면 부수기
 */
function setBlock(x, y, z, blockType) {
  const key = getBlockKey(x, y, z);
  changedBlocks.set(key, blockType);
  // 흘러나온 물이 있던 자리에 블록을 놓으면 그 물은 밀려나 없어진다
  flowingWater.delete(key);
  // 바뀔 때마다 바로 저장해서 새로고침해도 남아 있게 한다
  saveChangedBlocks();
  // 주변 물이 이 칸으로 흘러 들어오거나, 물길이 막혀 빠지도록 검사를 예약한다
  scheduleWaterCheckAround(x, y, z);
  rebuildChunksAround(x, z);
}

/**
 * (x, z) 칸이 속한 청크와, 그 앞뒤좌우 칸이 속한 청크를 다시 그린다.
 */
function rebuildChunksAround(x, z) {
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
  // false: 자식(물 메시)은 검사하지 않는다 → 물은 조준이 통과해서 물속 블록도 부술 수 있다
  const hits = raycaster.intersectObjects([...chunkMeshes.values()], false);
  if (hits.length === 0) return null;

  const hitPoint = hits[0].point;      // 광선이 닿은 점 (블록 표면 위)
  // 꽃(X 자 그림)에 닿았으면: 닿은 점이 속한 칸이 그 꽃이고, 새 블록은 꽃 자리에 놓는다
  const hitMaterial = blockMaterials[hits[0].face.materialIndex];
  if (hitMaterial.userData.isCross) {
    // 판 위의 점은 칸 경계에 걸칠 수 있으므로 광선 방향으로 아주 조금 더 들어간 점을 쓴다
    const inside = hitPoint.clone().addScaledVector(raycaster.ray.direction, 0.01);
    const block = [Math.floor(inside.x), Math.floor(inside.y), Math.floor(inside.z)];
    return { block, outside: block, distance: hits[0].distance };
  }
  const normal = hits[0].face.normal;  // 닿은 면이 바라보는 방향 (바깥쪽)
  // 표면에서 면 안쪽으로 반 칸 들어간 점 → 그 점이 속한 칸이 조준한 블록
  const block = [
    Math.floor(hitPoint.x - normal.x * 0.5),
    Math.floor(hitPoint.y - normal.y * 0.5),
    Math.floor(hitPoint.z - normal.z * 0.5),
  ];
  // 조준한 면의 바깥쪽 칸 → 새 블록을 놓을 자리
  const outside = [block[0] + normal.x, block[1] + normal.y, block[2] + normal.z];
  // distance: 카메라에서 닿은 점까지의 거리 (몹과 어느 쪽이 더 가까운지 비교할 때 쓴다)
  return { block, outside, distance: hits[0].distance };
}

/**
 * 마우스 버튼을 누르면 몹을 때리거나 블록을 부수고(좌클릭), 블록을 놓거나 활을 쏜다(우클릭).
 * @param {MouseEvent} event
 */
function handleMouseDown(event) {
  // 인벤토리 창이 열려 있을 때의 클릭은 창의 칸을 고르는 것이므로 블록을 건드리지 않는다
  if (!state.isPlaying || state.isGameOver || state.isInventoryOpen) return;
  const target = getTargetBlock(); // 닿는 블록이 없으면 null

  const LEFT_BUTTON = 0;
  const RIGHT_BUTTON = 2;
  if (event.button === LEFT_BUTTON) {
    // 몹이 블록보다 가까이 조준되어 있으면 몹을 때린다 (블록 뒤에 숨은 몹은 못 때림)
    const aimed = getAimedMob();
    if (aimed !== null && (target === null || aimed.distance < target.distance)) {
      damageMob(aimed.mob, CONFIG.PLAYER_ATTACK_DAMAGE, state.player.position, true);
      return;
    }
    if (target === null) return; // 닿는 블록도 없으면 아무것도 안 함
    // 지우기 전에 종류를 알아 둔다 (파편 색과 인벤토리에 넣을 종류)
    // ...target.block : [x, y, z] 배열을 x, y, z 세 값으로 펼쳐서 넘긴다
    const brokenBlockType = getBlock(...target.block);
    // 기반암처럼 깨지지 않는 블록은 부술 수 없다
    if (BLOCK_TYPES[brokenBlockType].isUnbreakable) return;
    setBlock(...target.block, null);
    spawnBreakParticles(target.block, brokenBlockType);
    // 부순 블록은 인벤토리에 들어온다 (가득 차 있으면 못 줍고 사라진다)
    if (!addItemToInventory(brokenBlockType)) {
      console.warn('인벤토리가 가득 차서 블록을 줍지 못했습니다.');
    }
  } else if (event.button === RIGHT_BUTTON) {
    // 활을 고르고 있으면 블록 대신 화살을 쏜다 (한 발 쏠 때마다 1개씩 줄고, 다 쓰면 활이 사라진다)
    if (getSelectedType() === 'bow') {
      shootPlayerArrow();
      useSelectedItem();
      return;
    }
    if (target === null) return; // 블록을 붙일 곳이 없다
    // 쌓을 수 있는 높이를 넘으면 놓지 않는다 (놓아도 보이지 않고 블록만 사라지므로)
    if (target.outside[1] >= WORLD_HEIGHT_LIMIT) return;
    // 고른 핫바 칸이 비어 있으면 놓을 블록이 없다 (가진 블록만 놓을 수 있음)
    const blockType = getSelectedType();
    if (blockType === null || BLOCK_TYPES[blockType] === undefined) return; // 블록이 아닌 아이템은 놓을 수 없다
    // 꽃은 단단한 블록 위에만 심을 수 있다 (벽 옆이나 공중에 뜨지 않게)
    const [placeX, placeY, placeZ] = target.outside;
    if (BLOCK_TYPES[blockType].shape === 'cross' && !isSolidBlock(getBlock(placeX, placeY - 1, placeZ))) return;
    // 플레이어 몸이 있는 자리에 블록을 놓으면 블록 속에 갇히므로 막는다
    if (isBlockTouchingBody(target.outside, state.player)) return;
    // 블록을 놓고 인벤토리에서 1개 뺀다
    setBlock(...target.outside, blockType);
    useSelectedItem();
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

// 마우스 버튼을 누르면 handleMouseDown 이 불린다
document.addEventListener('mousedown', handleMouseDown);
// 우클릭 때 브라우저 기본 메뉴(뒤로 가기, 검사 등)가 뜨지 않게 막는다
document.addEventListener('contextmenu', (event) => event.preventDefault());
