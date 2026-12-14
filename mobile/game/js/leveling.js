/**
 * js/leveling.js
 * 역할: 경험치와 레벨. 몬스터를 쓰러뜨리면 경험치를 얻고, XP_PER_LEVEL 만큼 모이면 레벨이 오른다.
 * 사용처: index.html 에서 <script src="js/leveling.js"> 로 불러온다.
 * 의존: config.js, player.js, particles.js (먼저 불러와야 함)
 */

// ===== 1. 경험치·레벨 데이터 =====
state.level = 1; // 지금 레벨 (1부터)
state.xp = 0;    // 이번 레벨에서 모은 경험치 (0 ~ XP_PER_LEVEL-1)

/**
 * 경험치를 더한다. 다 차면 레벨을 올린다. (한 번에 여러 레벨이 오를 수도 있다)
 * @param {number} amount - 얻은 경험치
 */
function addXp(amount) {
  state.xp += amount;
  let gainedLevels = 0;
  while (state.xp >= CONFIG.XP_PER_LEVEL) {
    state.xp -= CONFIG.XP_PER_LEVEL;
    state.level += 1;
    gainedLevels += 1;
  }
  if (gainedLevels > 0) {
    // 레벨 업 보상: 체력을 가득 채운다
    state.health = CONFIG.PLAYER_MAX_HEALTH;
    updateHealthBar();
    const center = state.player.position.clone();
    center.y += CONFIG.PLAYER_HEIGHT + 0.3;
    spawnParticles(center, 0xffd54a); // 머리 위로 금빛 파편
    showMessage(`레벨 업! Lv ${state.level} (체력 회복)`, 3);
  } else {
    showMessage(`경험치 +${amount}`, 1);
  }
  savePlayerProgress();
  updateXpBar();
}

// ===== 2. 화면에 그리기 =====
// HTML 요소들 (id 철자가 index.html 과 같아야 함)
const levelLabel = document.getElementById('level-label');
const xpBarFill = document.getElementById('xp-bar-fill');

/**
 * 레벨 숫자와 경험치 막대를 지금 값대로 그린다.
 */
function updateXpBar() {
  levelLabel.textContent = `Lv ${state.level}`;
  const percent = (state.xp / CONFIG.XP_PER_LEVEL) * 100;
  xpBarFill.style.width = `${percent}%`;
}

// ===== 3. 저장·불러오기 =====
// 저장 형식 (v1): { "level": 2, "xp": 30 }

/**
 * 레벨·경험치를 localStorage 에 저장한다.
 */
function savePlayerProgress() {
  try {
    const savedData = { level: state.level, xp: state.xp };
    localStorage.setItem(CONFIG.PLAYER_STORAGE_KEY, JSON.stringify(savedData));
  } catch (error) {
    console.error('레벨을 저장하지 못했습니다:', error);
  }
}

/**
 * localStorage 에서 레벨·경험치를 읽어 온다. 잘못된 값이면 Lv 1 로 시작한다.
 */
function loadPlayerProgress() {
  try {
    const savedText = localStorage.getItem(CONFIG.PLAYER_STORAGE_KEY);
    if (savedText === null) return; // 저장한 적이 없으면 Lv 1
    const savedData = JSON.parse(savedText);
    const isValidLevel = Number.isInteger(savedData.level) && savedData.level >= 1;
    const isValidXp = Number.isInteger(savedData.xp) && savedData.xp >= 0 && savedData.xp < CONFIG.XP_PER_LEVEL;
    if (!isValidLevel || !isValidXp) throw new Error('레벨 저장 데이터의 값이 잘못되었습니다.');
    state.level = savedData.level;
    state.xp = savedData.xp;
  } catch (error) {
    console.warn('레벨 저장 데이터를 읽지 못해 Lv 1 로 시작합니다:', error);
    state.level = 1;
    state.xp = 0;
  }
}
