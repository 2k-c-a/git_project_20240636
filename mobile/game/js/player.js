/**
 * js/player.js
 * 역할: 플레이어 상태, 중력·충돌 물리(좀비와 공용), 마우스·키보드 입력.
 * 사용처: index.html 에서 <script src="js/player.js"> 로 불러온다.
 * 의존: config.js, scene.js, world.js (먼저 불러와야 함)
 */

// ===== 1. 플레이어 상태 =====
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
  isInventoryOpen: false,                   // I 키 인벤토리 창이 열려 있는가 (열려 있는 동안 게임은 멈춤)
  health: CONFIG.PLAYER_MAX_HEALTH,         // 남은 체력
  invincibleSeconds: 0,                     // 남은 무적 시간(초). 0보다 크면 피해를 받지 않는다
  secondsSinceDamage: 0,                    // 마지막으로 피해를 입은 뒤 흐른 시간(초). 회복 시작 판단에 쓴다
  isGameOver: false,                        // 체력이 0이 되어 게임이 끝났는가
};

// ===== 2. 중력과 충돌 =====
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
        if (isSolidBlock(getBlock(x, y, z))) return true; // 물·꽃은 통과한다
      }
    }
  }
  return false;
}

/**
 * 몸 높이의 ratio 지점(0 = 발, 1 = 머리 꼭대기)이 물속인가?
 * @param {object} body - 몸체
 * @param {number} ratio - 0 ~ 1
 */
function isBodyInWater(body, ratio) {
  const checkY = body.position.y + body.height * ratio;
  return getBlock(Math.floor(body.position.x), Math.floor(checkY), Math.floor(body.position.z)) === 'water';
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

// ===== 3. 입력 처리 =====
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
  // 게임 중이 아니면 안내 화면을 보여 준다 (단, 게임 오버 화면이나 인벤토리 창이 떠 있으면 그것이 대신 보인다)
  startScreen.classList.toggle('is-hidden', state.isPlaying || state.isGameOver || state.isInventoryOpen);
}
// 마우스 잠금이 걸리거나 풀릴 때마다 handlePointerLockChange 가 불린다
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
// 마우스를 움직일 때마다 handleMouseMove 가 불린다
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
