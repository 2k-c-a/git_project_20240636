/**
 * js/main.js
 * 역할: 프로그램의 시작점. 매 프레임 갱신(update)과 게임 루프를 담당한다.
 * 사용처: index.html 에서 <script src="js/main.js"> 로 불러온다.
 * 의존: 위의 모든 js 파일 (index.html 에서 맨 마지막에 불러온다) (먼저 불러와야 함)
 */

// ===== 1. 갱신 (update) =====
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
  // 게임 중일 때만 움직인다 (게임 오버거나 인벤토리 창이 열려 있으면 멈춤)
  if (state.isPlaying && !state.isGameOver && !state.isInventoryOpen) {
    const direction = getMoveDirection();
    if (state.riddenMob !== null) {
      // 말을 타고 있으면 플레이어 대신 말이 움직인다
      updateRiding(direction, dt);
    } else {
      updatePlayerOnFoot(direction, dt);
    }
    // 몬스터는 쫓아오고 동물은 어슬렁거린다 (말과 친해지기도 여기서)
    updateMobs(dt);
    // 화살 날리기·맞히기
    updateArrows(dt);
    // 물 흘려보내기
    updateWaterFlow(dt);
    // 맞은 뒤 무적 시간 줄이기
    updateInvincibility(dt);
    // 맞은 지 조금 지나면 체력이 천천히 찬다
    regenerateHealth(dt);
  }

  // 플레이어 주변 청크를 만들고 먼 청크를 정리한다
  updateChunks(CONFIG.CHUNKS_PER_FRAME);
  // 파편 움직이기·정리
  updateParticles(dt);
  // 알림 메시지 시간 줄이기
  updateMessage(dt);

  // 카메라를 플레이어 눈높이에 두고, 바라보는 각도를 적용한다 (말을 타면 더 높다)
  camera.position.set(
    player.position.x,
    player.position.y + getEyeHeight(),
    player.position.z
  );
  camera.rotation.set(state.pitch, state.yaw, 0);
  // 해·달·하늘색·빛을 시각에 맞게 바꾼다 (카메라 위치를 쓰므로 카메라를 옮긴 뒤에)
  updateDayCycle(state.isPlaying && !state.isGameOver && !state.isInventoryOpen ? dt : 0);
  // 눈이 물속이면 화면을 파랗게 덮는다
  const eyeBlock = getBlock(Math.floor(camera.position.x), Math.floor(camera.position.y), Math.floor(camera.position.z));
  underwaterOverlay.classList.toggle('is-hidden', eyeBlock !== 'water');
}
// 물속 화면 덮개 (id 철자가 index.html 과 같아야 함)
const underwaterOverlay = document.getElementById('underwater-overlay');

/**
 * 걸어 다닐 때 플레이어를 움직인다. (말을 타지 않았을 때)
 * @param {THREE.Vector3} direction - 키 입력으로 구한 가로 방향
 * @param {number} dt - 흐른 시간(초)
 */
function updatePlayerOnFoot(direction, dt) {
  const player = state.player;
  // 허리(몸 높이의 40%)가 물에 잠겼으면 헤엄친다
  const isSwimming = isBodyInWater(player, 0.4);
  // 가로 속도는 키 입력으로 바로 정한다 (실제 이동은 updateBody 에서 속도 × 시간으로 계산)
  const speed = CONFIG.PLAYER_SPEED * (isSwimming ? CONFIG.SWIM_SPEED_FACTOR : 1);
  player.velocity.x = direction.x * speed;
  player.velocity.z = direction.z * speed;
  if (isSwimming) {
    // 물속: 스페이스를 누르면 떠오르고, 아니면 천천히 가라앉는다
    if (state.pressedKeys.has('Space')) {
      player.velocity.y = CONFIG.SWIM_UP_SPEED;
    } else {
      player.velocity.y = Math.max(player.velocity.y, -CONFIG.SWIM_SINK_SPEED);
    }
  } else if (state.pressedKeys.has('Space') && player.isOnGround) {
    // 점프: 바닥에 서 있을 때만 위로 튀어 오른다 (공중 점프 금지)
    player.velocity.y = CONFIG.JUMP_POWER;
  }
  // 중력·충돌을 적용해 실제로 움직인다
  updateBody(player, dt);
  // 혹시 세상 밖으로 떨어지면 처음 자리로 되돌린다
  if (player.position.y < CONFIG.FALL_LIMIT_Y) {
    player.position.copy(SPAWN_POSITION);
    player.velocity.set(0, 0, 0);
  }
}

// ===== 2. 게임 루프 (입력 → 갱신 → 그리기) =====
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
// 흘러나온 물도 불러온다
loadFlowingWater();
// 저장해 둔 인벤토리를 불러와 핫바를 그린다
loadInventory();
renderInventory();
// 저장해 둔 레벨·경험치를 불러와 경험치 막대를 그린다
loadPlayerProgress();
updateXpBar();
// 몬스터와 동물을 만든다
initMobs();
// 시작 전에 발밑과 바로 옆 청크(3×3 = 9개)는 미리 만들어 둔다 (나머지는 게임 루프에서 조금씩)
updateChunks(9);
// 게임 루프 시작
gameLoop();
