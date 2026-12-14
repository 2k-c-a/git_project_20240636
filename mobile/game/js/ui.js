/**
 * js/ui.js
 * 역할: 화면 표시(HUD): 체력바, 게임 오버 화면. (인벤토리는 inventory.js)
 * 사용처: index.html 에서 <script src="js/ui.js"> 로 불러온다.
 * 의존: player.js, mobs.js, riding.js (먼저 불러와야 함)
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
 * 무적 시간을 줄인다. (매 프레임)
 * @param {number} dt - 흐른 시간(초)
 */
function updateInvincibility(dt) {
  state.invincibleSeconds = Math.max(0, state.invincibleSeconds - dt);
}

/**
 * 몬스터의 공격이 플레이어에게 닿았을 때 부른다. 무적 시간 중이면 피해를 받지 않는다.
 * @param {number} amount - 깎을 체력
 */
function tryDamagePlayer(amount) {
  if (state.invincibleSeconds > 0 || state.isGameOver) return;
  takeDamage(amount);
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
 * 체력·위치·몬스터를 처음 상태로 돌리고 게임을 다시 시작한다. (설치한 블록은 그대로 둔다)
 */
function restartGame() {
  state.health = CONFIG.PLAYER_MAX_HEALTH;
  state.invincibleSeconds = 0;
  state.secondsSinceDamage = 0;
  state.isGameOver = false;
  dismountMob(); // 말을 타고 있었다면 내린다 (말은 그 자리에 남는다)
  state.player.position.copy(SPAWN_POSITION);
  state.player.velocity.set(0, 0, 0);
  resetMonstersForRestart();
  updateHealthBar();
  gameOverScreen.classList.add('is-hidden');
  lockPointer();
}
// 게임 오버 화면을 클릭하면 다시 시작
gameOverScreen.addEventListener('click', restartGame);

// ===== 2. 알림 메시지 =====
// 화면 위쪽 가운데에 잠깐 보이는 글자 (경험치, 레벨 업, 말과 친해짐 등)
const messageBox = document.getElementById('message');
let messageSecondsLeft = 0; // 메시지가 사라지기까지 남은 시간(초)

/**
 * 메시지를 잠깐 보여 준다. 새 메시지가 오면 예전 메시지를 바로 바꾼다.
 * @param {string} text - 보여 줄 글자
 * @param {number} seconds - 보여 줄 시간(초)
 */
function showMessage(text, seconds) {
  messageBox.textContent = text;
  messageBox.classList.remove('is-hidden');
  messageSecondsLeft = seconds;
}

/**
 * 메시지 시간을 줄이고, 다 되면 숨긴다. (매 프레임)
 */
function updateMessage(dt) {
  if (messageSecondsLeft <= 0) return;
  messageSecondsLeft -= dt;
  if (messageSecondsLeft <= 0) messageBox.classList.add('is-hidden');
}
