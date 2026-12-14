/**
 * js/riding.js
 * 역할: 친해진 말 타기·내리기(F 키)와, 탄 채로 움직이기(천마는 하늘을 난다).
 * 사용처: index.html 에서 <script src="js/riding.js"> 로 불러온다.
 * 의존: config.js, player.js, mobs.js (먼저 불러와야 함)
 */

// ===== 1. 타기·내리기 =====
// 지금 타고 있는 말 (안 타고 있으면 null)
state.riddenMob = null;

/**
 * 가까이 있는 친해진 말에 올라탄다.
 * @returns {boolean} 탔으면 true
 */
function tryMountNearbyMob() {
  let nearest = null;
  let nearestDistance = CONFIG.RIDE_DISTANCE;
  for (const mob of mobs) {
    if (!mob.isTamed) continue;
    const distance = mob.body.position.distanceTo(state.player.position);
    if (distance < nearestDistance) {
      nearest = mob;
      nearestDistance = distance;
    }
  }
  if (nearest === null) return false;
  state.riddenMob = nearest;
  nearest.knockbackSeconds = 0;
  const flyHelp = nearest.info.canFly ? ' · 스페이스: 날아오르기 · Shift: 내려가기' : '';
  showMessage(`말에 탔습니다 (F: 내리기${flyHelp})`, 3);
  return true;
}

/**
 * 말에서 내린다. 말 바로 옆(같은 자리)에 내리고, 블록에 묻히면 위로 올린다.
 */
function dismountMob() {
  const mob = state.riddenMob;
  if (mob === null) return;
  state.riddenMob = null;
  const player = state.player;
  player.position.copy(mob.body.position);
  player.velocity.set(0, 0, 0);
  while (isBodyColliding(player) && player.position.y < WORLD_HEIGHT_LIMIT) {
    player.position.y += 1;
  }
  mob.body.velocity.set(0, 0, 0);
}

/**
 * F 키: 말을 타고 있으면 내리고, 안 타고 있으면 가까운 친해진 말에 올라탄다.
 * @param {KeyboardEvent} event
 */
function handleRideKey(event) {
  if (event.code !== 'KeyF') return;
  if (!state.isPlaying || state.isGameOver || state.isInventoryOpen) return;
  if (state.riddenMob !== null) {
    dismountMob();
  } else if (!tryMountNearbyMob()) {
    showMessage('가까이에 탈 수 있는 말이 없습니다 (말에 5초 동안 딱 붙어 있으면 친해집니다)', 2);
  }
}
document.addEventListener('keydown', handleRideKey);

// ===== 2. 탄 채로 움직이기 =====
/**
 * 말을 WASD 로 움직이고, 플레이어를 말 위에 둔다. (update 에서 플레이어 물리 대신 부른다)
 * @param {THREE.Vector3} moveDirection - 키 입력으로 구한 가로 방향 (길이 1 또는 0)
 * @param {number} dt
 */
function updateRiding(moveDirection, dt) {
  const mob = state.riddenMob;
  const body = mob.body;
  body.velocity.x = moveDirection.x * mob.info.rideSpeed;
  body.velocity.z = moveDirection.z * mob.info.rideSpeed;

  if (mob.info.canFly) {
    // 천마: 스페이스 = 위로, Shift = 아래로, 아무것도 안 누르면 그 높이에 떠 있는다
    let verticalSpeed = 0;
    if (state.pressedKeys.has('Space')) verticalSpeed += CONFIG.FLY_SPEED;
    if (state.pressedKeys.has('ShiftLeft') || state.pressedKeys.has('ShiftRight')) verticalSpeed -= CONFIG.FLY_SPEED;
    // updateBody 가 이번 프레임 동안 더하는 중력(GRAVITY × dt)의 절반을 미리 더해 둔다
    // → 프레임 평균 세로 속도가 verticalSpeed 가 되어 가만히 있을 때 거의 가라앉지 않는다
    body.velocity.y = verticalSpeed + (CONFIG.GRAVITY * dt) / 2;
  } else if (state.pressedKeys.has('Space') && body.isOnGround) {
    // 보통 말: 사람보다 높이 뛰어 2칸 벽도 넘는다
    body.velocity.y = CONFIG.HORSE_JUMP_POWER;
  }
  updateBody(body, dt);

  // 말이 카메라가 보는 방향을 바라보게 한다 (말 얼굴 = +z, 카메라 앞 = -z 이므로 반 바퀴 돌림)
  mob.mesh.rotation.y = state.yaw + Math.PI;
  mob.mesh.position.copy(body.position);
  // 플레이어 몸은 말과 같은 자리에 둔다 (몬스터가 플레이어를 쫓을 때 이 위치를 쓴다)
  state.player.position.copy(body.position);
  state.player.velocity.set(0, 0, 0);
  updateHitFlash(mob, dt);
}

/**
 * 지금 카메라 눈높이 (발 위치로부터). 말을 타면 더 높아진다.
 */
function getEyeHeight() {
  if (state.riddenMob === null) return CONFIG.PLAYER_EYE_HEIGHT;
  return state.riddenMob.info.height + CONFIG.RIDE_EYE_OFFSET;
}
