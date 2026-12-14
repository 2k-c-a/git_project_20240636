/**
 * js/ui.js
 * 역할: 화면 표시(HUD): 체력바, 게임 오버 화면. (인벤토리는 inventory.js)
 * 사용처: index.html 에서 <script src="js/ui.js"> 로 불러온다.
 * 의존: player.js, zombies.js (먼저 불러와야 함)
 */

// ===== 1. 체력과 게임 오버 =====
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
    if (zombie.isDead) continue; // 쓰러진 좀비는 때리지 못한다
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
  // 맞았으니 회복 대기 시간을 처음부터 다시 센다
  state.secondsSinceDamage = 0;
  updateHealthBar();
  if (state.health === 0) showGameOver();
}

/**
 * 마지막으로 맞은 뒤 조금 지나면 체력을 천천히 회복한다.
 * @param {number} dt - 흐른 시간(초)
 */
function regenerateHealth(dt) {
  state.secondsSinceDamage += dt;
  // 아직 회복 대기 중이거나 이미 가득 찼으면 할 일 없음
  if (state.secondsSinceDamage < CONFIG.HEALTH_REGEN_DELAY_SECONDS) return;
  if (state.health >= CONFIG.PLAYER_MAX_HEALTH) return;
  // 회복량 = 초당 회복량 × 흐른 시간. 최대 체력을 넘지 않게 자른다
  state.health = Math.min(CONFIG.PLAYER_MAX_HEALTH, state.health + CONFIG.HEALTH_REGEN_PER_SECOND * dt);
  updateHealthBar();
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
  state.secondsSinceDamage = 0;
  state.isGameOver = false;
  state.player.position.copy(SPAWN_POSITION);
  state.player.velocity.set(0, 0, 0);
  for (const zombie of zombies) respawnZombie(zombie);
  updateHealthBar();
  gameOverScreen.classList.add('is-hidden');
  lockPointer();
}
// 게임 오버 화면을 클릭하면 다시 시작
gameOverScreen.addEventListener('click', restartGame);
