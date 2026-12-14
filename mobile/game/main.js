/**
 * main.js
 * 역할: Voxel World 의 게임 로직. 화면 준비, 입력 처리, 게임 루프를 담당한다.
 * 사용처: index.html 에서 <script src="main.js"> 로 불러온다.
 * 의존: Three.js (index.html 에서 main.js 보다 먼저 불러와야 함)
 */

// ===== 1. 설정 (값은 여기서만 바꾼다) =====
const CONFIG = {
  SKY_COLOR: 0x87ceeb,      // 하늘색
  GROUND_COLOR: 0x4caf50,   // 평지(잔디) 색
  GROUND_SIZE: 100,         // 평지 한 변의 길이 (블록 단위)
  PLAYER_SPEED: 5,          // 초당 이동 블록 수
  PLAYER_EYE_HEIGHT: 1.6,   // 발에서 눈까지 높이 (블록 단위)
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
const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
scene.add(ambientLight);
// 햇빛: 한 방향에서 비추어 면마다 밝기가 달라 입체감이 생긴다
const sunLight = new THREE.DirectionalLight(0xffffff, 0.8);
sunLight.position.set(50, 100, 30);
scene.add(sunLight);

// ===== 4. 평지 =====
// 넓고 납작한 상자를 바닥으로 쓴다 (가로, 두께, 세로)
const groundGeometry = new THREE.BoxGeometry(CONFIG.GROUND_SIZE, 1, CONFIG.GROUND_SIZE);
// Lambert 재질: 빛을 받으면 밝고 어두움이 생기는 간단한 재질
const groundMaterial = new THREE.MeshLambertMaterial({ color: CONFIG.GROUND_COLOR });
// 모양 + 재질 = 화면에 보이는 물체(Mesh)
const ground = new THREE.Mesh(groundGeometry, groundMaterial);
// 윗면이 높이 0 에 오도록 두께의 절반만큼 내린다
ground.position.y = -0.5;
scene.add(ground);

// ===== 5. 플레이어 상태 =====
// 게임에서 바뀌는 값들은 state 한곳에 모은다
const state = {
  isPlaying: false,                         // 게임 진행 중인가 (마우스가 잠겼는가)
  yaw: 0,                                   // 좌우로 돈 각도(라디안)
  pitch: 0,                                 // 위아래로 든 각도(라디안)
  playerPosition: new THREE.Vector3(0, 0, 0), // 플레이어 발 위치
  pressedKeys: new Set(),                   // 지금 눌려 있는 키 목록
};

// ===== 6. 입력 처리 =====
// HTML 에서 시작 안내 화면을 찾는다 (id 철자가 index.html 과 같아야 함)
const startScreen = document.getElementById('start-screen');

// 안내 화면을 클릭하면 마우스를 화면에 잠근다 (포인터 잠금)
startScreen.addEventListener('click', () => {
  // 잠그면 마우스 커서가 사라지고 움직인 양만 알려 준다 → 시야 회전에 사용
  const lockRequest = renderer.domElement.requestPointerLock();
  // 최신 브라우저는 약속(Promise)을 돌려준다. 실패(예: iframe 안)하면 오류를 숨기지 않고 알린다
  if (lockRequest) {
    lockRequest.catch((error) => console.warn('마우스 잠금에 실패했습니다:', error));
  }
});

/**
 * 마우스 잠금 상태가 바뀌면 게임 시작/일시정지를 전환한다.
 */
function handlePointerLockChange() {
  // 지금 잠긴 대상이 우리 그림판이면 게임 중
  state.isPlaying = document.pointerLockElement === renderer.domElement;
  // 게임 중이면 안내 화면을 숨기고, 아니면 다시 보여 준다
  startScreen.classList.toggle('is-hidden', state.isPlaying);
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

// ===== 7. 갱신 (update) =====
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
  // 게임 중일 때만 움직인다
  if (state.isPlaying) {
    const direction = getMoveDirection();
    // 거리 = 속도 × 시간 → 컴퓨터가 빠르든 느리든 같은 속도로 움직인다
    state.playerPosition.addScaledVector(direction, CONFIG.PLAYER_SPEED * dt);
  }

  // 카메라를 플레이어 눈높이에 두고, 바라보는 각도를 적용한다
  camera.position.set(
    state.playerPosition.x,
    state.playerPosition.y + CONFIG.PLAYER_EYE_HEIGHT,
    state.playerPosition.z
  );
  camera.rotation.set(state.pitch, state.yaw, 0);
}

// ===== 8. 게임 루프 (입력 → 갱신 → 그리기) =====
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

// 게임 루프 시작
gameLoop();
