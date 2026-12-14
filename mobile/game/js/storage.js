/**
 * js/storage.js
 * 역할: 바뀐 블록과 인벤토리를 localStorage 에 저장·불러오기·초기화(R 키).
 * 사용처: index.html 에서 <script src="js/storage.js"> 로 불러온다.
 * 의존: config.js, world.js (먼저 불러와야 함)
 */

// ===== 1. 저장·불러오기 (localStorage) =====
// 저장 형식 (v1): { "x,y,z": "블록종류" 또는 null(부순 칸), ... }  — 바뀐 블록만 저장한다
// NOTE: 이 형식을 바꾸면 예전 저장을 못 읽으므로, 바꿀 때는 STORAGE_KEY 의 버전(v1 → v2)도 올린다
// 블록 좌표 키 모양 검사용: 정수 3개를 쉼표로 이은 글자 (예: "10,5,-3")
const BLOCK_KEY_PATTERN = /^-?\d+,-?\d+,-?\d+$/;

/**
 * 바뀐 블록 목록을 localStorage 에 저장한다.
 */
function saveChangedBlocks() {
  // Map 은 JSON 으로 바로 바꿀 수 없으므로 일반 객체로 옮긴다
  const savedData = Object.fromEntries(changedBlocks);
  try {
    localStorage.setItem(CONFIG.STORAGE_KEY, JSON.stringify(savedData));
  } catch (error) {
    // 저장 공간이 가득 찼거나(QuotaExceededError) 저장이 막힌 경우
    console.error('블록 변경 내용을 저장하지 못했습니다:', error);
  }
}

/**
 * 저장 항목 하나가 올바른 모양인지 검사한다. (사용자가 고친 데이터나 깨진 데이터를 믿지 않는다)
 * @param {string} key - "x,y,z"
 * @param {*} blockType - 블록 종류 문자열 또는 null
 * @returns {boolean}
 */
function isValidSavedEntry(key, blockType) {
  if (!BLOCK_KEY_PATTERN.test(key)) return false;
  return blockType === null || BLOCK_TYPES[blockType] !== undefined;
}

/**
 * localStorage 에서 바뀐 블록 목록을 읽어 온다. 데이터가 깨져 있어도 게임은 멈추지 않는다.
 */
function loadChangedBlocks() {
  try {
    const savedText = localStorage.getItem(CONFIG.STORAGE_KEY);
    if (savedText === null) return; // 저장한 적이 없으면 새 세상으로 시작
    const savedData = JSON.parse(savedText);
    // 객체가 아니면(숫자, 배열 등) 잘못된 데이터
    if (typeof savedData !== 'object' || savedData === null || Array.isArray(savedData)) {
      throw new Error('저장 데이터가 객체 모양이 아닙니다.');
    }
    let skippedCount = 0;
    for (const [key, blockType] of Object.entries(savedData)) {
      if (isValidSavedEntry(key, blockType)) {
        changedBlocks.set(key, blockType);
      } else {
        skippedCount++;
      }
    }
    if (skippedCount > 0) console.warn(`잘못된 저장 항목 ${skippedCount}개를 건너뛰었습니다.`);
  } catch (error) {
    console.warn('저장 데이터를 읽지 못해 새로 시작합니다:', error);
    changedBlocks.clear();
  }
}

/**
 * 저장 데이터를 지우고 지형을 처음 상태로 되돌린다. (R 키)
 */
function resetSavedWorld() {
  localStorage.removeItem(CONFIG.STORAGE_KEY);
  changedBlocks.clear();
  // 흘러나온 물도 지운다 (원래 지형의 강·호수만 남는다)
  clearFlowingWater();
  // 인벤토리도 비운다 (안 비우면 초기화 → 다시 부수기로 블록을 끝없이 불릴 수 있다)
  clearInventory();
  // 화면에 있는 청크를 모두 다시 그려 원래 지형으로 돌린다
  for (const key of [...chunkMeshes.keys()]) {
    const [chunkX, chunkZ] = key.split(',').map(Number);
    buildChunk(chunkX, chunkZ);
  }
}

// ===== 2. 인벤토리 저장·불러오기 =====
// 저장 형식 (v2): 칸 목록 배열. 칸 하나 = null 또는 { "type": "grass", "count": 3 } (type 은 블록 또는 아이템)
// 예전 형식 (v1): 칸 하나 = null 또는 { "blockType": "grass", "count": 3 } → 읽을 때 v2 로 바꿔서 옮긴다
// NOTE: 블록 저장(STORAGE_KEY)과 다른 키를 써서, 예전 블록 저장 형식은 그대로 둔다

/**
 * 인벤토리를 localStorage 에 저장한다.
 */
function saveInventory() {
  try {
    localStorage.setItem(CONFIG.INVENTORY_STORAGE_KEY, JSON.stringify(inventory));
  } catch (error) {
    console.error('인벤토리를 저장하지 못했습니다:', error);
  }
}

/**
 * 저장된 칸 하나가 올바른 모양인지 검사한다.
 * @param {*} slot - null 또는 { type, count }
 * @returns {boolean}
 */
function isValidSavedSlot(slot) {
  if (slot === null) return true;
  if (typeof slot !== 'object') return false;
  const isKnownType = BLOCK_TYPES[slot.type] !== undefined || ITEM_TYPES[slot.type] !== undefined;
  const isValidCount = Number.isInteger(slot.count) && slot.count >= 1 && slot.count <= CONFIG.MAX_STACK_SIZE;
  return isKnownType && isValidCount;
}

/**
 * 저장된 인벤토리 글자를 읽는다. v2 가 없고 예전 v1 만 있으면 v1 칸을 v2 모양으로 바꿔 준다.
 * @returns {Array|null} 칸 목록, 저장한 적이 없으면 null
 */
function readSavedInventorySlots() {
  const savedText = localStorage.getItem(CONFIG.INVENTORY_STORAGE_KEY);
  if (savedText !== null) return JSON.parse(savedText);
  const oldText = localStorage.getItem(CONFIG.OLD_INVENTORY_STORAGE_KEY);
  if (oldText === null) return null;
  const oldSlots = JSON.parse(oldText);
  if (!Array.isArray(oldSlots)) return oldSlots; // 아래에서 "배열이 아님" 오류로 처리된다
  // { blockType, count } → { type, count }
  return oldSlots.map((slot) => (
    slot !== null && typeof slot === 'object' ? { type: slot.blockType, count: slot.count } : slot
  ));
}

/**
 * localStorage 에서 인벤토리를 읽어 온다. 깨진 칸은 빈 칸으로 둔다.
 */
function loadInventory() {
  try {
    const savedSlots = readSavedInventorySlots();
    if (savedSlots === null) return; // 저장한 적이 없으면 빈 인벤토리로 시작
    if (!Array.isArray(savedSlots)) throw new Error('인벤토리 저장 데이터가 배열이 아닙니다.');
    // 칸 수만큼만 읽는다 (더 길면 나머지는 버림)
    for (let i = 0; i < CONFIG.INVENTORY_SIZE && i < savedSlots.length; i++) {
      const slot = savedSlots[i];
      if (isValidSavedSlot(slot)) {
        inventory[i] = slot === null ? null : { type: slot.type, count: slot.count };
      } else {
        console.warn(`인벤토리 ${i}번 칸의 저장 데이터가 잘못되어 빈 칸으로 둡니다.`);
      }
    }
  } catch (error) {
    console.warn('인벤토리 저장 데이터를 읽지 못해 빈 인벤토리로 시작합니다:', error);
    inventory.fill(null);
  }
}

/**
 * R 키를 누르면 세상을 처음 지형으로 되돌린다.
 * 게임 중일 때만 동작한다 (안내 화면에서 실수로 누르는 것을 막기 위해).
 * @param {KeyboardEvent} event
 */
function handleResetKey(event) {
  if (event.code === 'KeyR' && state.isPlaying) resetSavedWorld();
}
document.addEventListener('keydown', handleResetKey);
