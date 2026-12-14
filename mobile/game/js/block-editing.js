/**
 * js/block-editing.js
 * 역할: 조준(Raycaster)과 블록 설치·파괴.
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
  // 인벤토리 창이 열려 있을 때의 클릭은 창의 칸을 고르는 것이므로 블록을 건드리지 않는다
  if (!state.isPlaying || state.isGameOver || state.isInventoryOpen) return;
  const target = getTargetBlock();
  if (target === null) return; // 닿는 블록이 없으면 아무것도 안 함

  const LEFT_BUTTON = 0;
  const RIGHT_BUTTON = 2;
  if (event.button === LEFT_BUTTON) {
    // 지우기 전에 종류를 알아 둔다 (파편 색을 정하기 위해)
    const brokenBlockType = getBlock(...target.block);
    setBlock(...target.block, null);
    spawnBreakParticles(target.block, brokenBlockType);
    // 부순 블록은 인벤토리에 들어온다 (가득 차 있으면 못 줍고 사라진다)
    if (!addBlockToInventory(brokenBlockType)) {
      console.warn('인벤토리가 가득 차서 블록을 줍지 못했습니다.');
    }
  } else if (event.button === RIGHT_BUTTON) {
    // 고른 핫바 칸이 비어 있으면 놓을 블록이 없다 (가진 블록만 놓을 수 있음)
    const blockType = getSelectedBlockType();
    if (blockType === null) return;
    // 플레이어 몸이 있는 자리에 블록을 놓으면 블록 속에 갇히므로 막는다
    if (isBlockTouchingBody(target.outside, state.player)) return;
    // 블록을 놓고 인벤토리에서 1개 뺀다
    setBlock(...target.outside, blockType);
    useSelectedBlock();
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
