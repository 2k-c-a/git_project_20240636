/**
 * js/inventory.js
 * 역할: 인벤토리. 부순 블록과 아이템(활)을 모으고, 가진 블록만 놓게 하며, 하단 핫바와 I 키 인벤토리 창을 그린다.
 * 사용처: index.html 에서 <script src="js/inventory.js"> 로 불러온다.
 * 의존: config.js, player.js, storage.js (먼저 불러와야 함)
 */

// ===== 1. 인벤토리 데이터 =====
// 인벤토리 칸 목록. 칸 하나 = null(빈 칸) 또는 { type: 'grass', count: 3 }
// type 은 BLOCK_TYPES 의 키(블록) 또는 ITEM_TYPES 의 키(아이템, 예: 'bow')
// 0 ~ HOTBAR_SIZE-1 번 칸이 화면 아래에 항상 보이는 핫바, 나머지는 인벤토리 창에서만 보인다
const inventory = new Array(CONFIG.INVENTORY_SIZE).fill(null);
// 지금 고른 핫바 칸 번호 (0부터). 우클릭하면 이 칸의 블록을 놓는다
let selectedHotbarIndex = 0;
// 인벤토리 창에서 옮기려고 집어 든 칸 번호 (없으면 null)
let heldSlotIndex = null;

/**
 * 블록 또는 아이템 1개를 인벤토리에 넣는다. 같은 종류가 있는 칸에 먼저 쌓고, 없으면 빈 칸에 넣는다.
 * @param {string} type - 블록 종류 또는 아이템 종류
 * @returns {boolean} 넣었으면 true, 인벤토리가 가득 차서 못 넣었으면 false
 */
function addItemToInventory(type) {
  // 1) 같은 종류이고 아직 덜 찬 칸을 찾는다 (핫바부터 차례로)
  let slotIndex = inventory.findIndex(
    (slot) => slot !== null && slot.type === type && slot.count < CONFIG.MAX_STACK_SIZE
  );
  // 2) 없으면 첫 번째 빈 칸
  if (slotIndex === -1) slotIndex = inventory.indexOf(null);
  // 3) 빈 칸도 없으면 가득 참
  if (slotIndex === -1) return false;

  if (inventory[slotIndex] === null) {
    inventory[slotIndex] = { type, count: 0 };
  }
  inventory[slotIndex].count += 1;
  handleInventoryChanged();
  return true;
}

/**
 * 지금 고른 핫바 칸에 든 것의 종류를 알려 준다. (블록일 수도, 아이템일 수도 있다)
 * @returns {string|null} 빈 칸이면 null
 */
function getSelectedType() {
  const slot = inventory[selectedHotbarIndex];
  return slot === null ? null : slot.type;
}

/**
 * 고른 핫바 칸에서 1개를 뺀다. (블록을 놓거나 활을 쏠 때) 0개가 되면 빈 칸이 된다.
 */
function useSelectedItem() {
  const slot = inventory[selectedHotbarIndex];
  if (slot === null) return;
  slot.count -= 1;
  if (slot.count <= 0) inventory[selectedHotbarIndex] = null;
  handleInventoryChanged();
}

/**
 * 인벤토리를 모두 비운다. (R 키로 세상을 초기화할 때)
 */
function clearInventory() {
  inventory.fill(null);
  heldSlotIndex = null;
  handleInventoryChanged();
}

/**
 * 인벤토리가 바뀌면 저장하고 화면을 다시 그린다.
 */
function handleInventoryChanged() {
  saveInventory();
  renderInventory();
}

// ===== 2. 화면에 그리기 =====
// HTML 요소들 (id 철자가 index.html 과 같아야 함)
const inventoryBar = document.getElementById('inventory-bar');       // 하단 핫바
const inventoryWindow = document.getElementById('inventory-window'); // I 키로 여는 창
const inventoryGrid = document.getElementById('inventory-grid');     // 창 안의 칸들이 들어갈 곳

/**
 * 인벤토리 칸 하나의 HTML 요소를 만든다.
 * @param {number} slotIndex - 인벤토리 칸 번호
 * @returns {HTMLDivElement}
 */
function createSlotElement(slotIndex) {
  const slot = inventory[slotIndex];
  const element = document.createElement('div');
  element.className = 'inventory-slot';
  element.dataset.slotIndex = slotIndex; // 클릭했을 때 몇 번 칸인지 알기 위해

  if (slot !== null) {
    // 그림: 블록이면 윗면 텍스처, 아이템이면 아이콘을 쓴다
    const image = document.createElement('img');
    const textureName = BLOCK_TYPES[slot.type] !== undefined
      ? BLOCK_TYPES[slot.type].faces.top
      : ITEM_TYPES[slot.type].icon;
    image.src = `assets/textures/${textureName}.png`;
    image.alt = slot.type;
    element.appendChild(image);
    // 가진 개수 (오른쪽 아래)
    const countLabel = document.createElement('span');
    countLabel.className = 'slot-count';
    countLabel.textContent = slot.count;
    element.appendChild(countLabel);
  }
  return element;
}

/**
 * 핫바와 인벤토리 창을 지금 데이터대로 다시 그린다.
 */
function renderInventory() {
  // --- 하단 핫바 (0 ~ 8번 칸) ---
  inventoryBar.innerHTML = ''; // 예전 칸을 모두 지우고 새로 만든다
  for (let i = 0; i < CONFIG.HOTBAR_SIZE; i++) {
    const element = createSlotElement(i);
    // 왼쪽 위에 숫자키 번호 표시 (화면 번호는 1부터)
    const numberLabel = document.createElement('span');
    numberLabel.className = 'slot-number';
    numberLabel.textContent = i + 1;
    element.appendChild(numberLabel);
    // 고른 칸에는 빨간 테두리
    element.classList.toggle('is-selected', i === selectedHotbarIndex);
    inventoryBar.appendChild(element);
  }

  // --- 인벤토리 창 (모든 칸) ---
  inventoryGrid.innerHTML = '';
  for (let i = 0; i < CONFIG.INVENTORY_SIZE; i++) {
    const element = createSlotElement(i);
    // 핫바에 해당하는 칸은 구분되게 표시
    element.classList.toggle('is-hotbar', i < CONFIG.HOTBAR_SIZE);
    // 집어 든 칸은 강조
    element.classList.toggle('is-held', i === heldSlotIndex);
    inventoryGrid.appendChild(element);
  }
}

// ===== 3. 핫바 선택 (숫자키 1~9) =====
/**
 * 핫바의 index 번째 칸을 고른다.
 * @param {number} index - 0부터 시작하는 칸 번호
 */
function selectHotbarSlot(index) {
  if (index < 0 || index >= CONFIG.HOTBAR_SIZE) return; // 없는 칸이면 무시
  selectedHotbarIndex = index;
  renderInventory();
}

/**
 * 숫자키 1~9 를 누르면 그 번호의 핫바 칸을 고른다.
 * @param {KeyboardEvent} event
 */
function handleHotbarNumberKey(event) {
  // event.code 예: 'Digit1' → 끝의 숫자만 떼어 낸다 ('Digit0' 은 핫바에 없으므로 무시된다)
  if (!event.code.startsWith('Digit')) return;
  const slotNumber = Number(event.code.slice('Digit'.length));
  // 화면의 번호는 1부터, 배열 번호는 0부터 시작하므로 1을 뺀다
  selectHotbarSlot(slotNumber - 1);
}
document.addEventListener('keydown', handleHotbarNumberKey);

// ===== 4. 인벤토리 창 (I 키) =====
/**
 * 인벤토리 창을 연다. 마우스 잠금을 풀어 커서로 칸을 클릭할 수 있게 한다. (그동안 게임은 멈춘다)
 */
function openInventoryWindow() {
  state.isInventoryOpen = true;
  heldSlotIndex = null;
  renderInventory();
  inventoryWindow.classList.remove('is-hidden');
  // 잠금이 풀리면 pointerlockchange 에서 isPlaying 이 false 가 되어 게임이 멈춘다
  document.exitPointerLock();
}

/**
 * 인벤토리 창을 닫는다.
 * @param {boolean} shouldResume - true 면 바로 게임으로 돌아가고, false 면 시작(일시정지) 화면을 보여 준다
 */
function closeInventoryWindow(shouldResume) {
  state.isInventoryOpen = false;
  heldSlotIndex = null;
  inventoryWindow.classList.add('is-hidden');
  // 일단 시작 화면을 보여 두고, 마우스 잠금에 성공하면 pointerlockchange 가 다시 숨긴다
  // NOTE: 브라우저가 잠금을 거절해도(예: ESC 직후) 시작 화면을 클릭해서 다시 시작할 수 있다
  startScreen.classList.remove('is-hidden');
  if (shouldResume) lockPointer();
}

/**
 * I 키로 인벤토리 창을 열고 닫는다. 창이 열린 채로 ESC 를 누르면 닫고 일시정지 화면으로 간다.
 * @param {KeyboardEvent} event
 */
function handleInventoryKey(event) {
  if (event.code === 'KeyI') {
    if (state.isInventoryOpen) {
      closeInventoryWindow(true);
    } else if (state.isPlaying && !state.isGameOver) {
      openInventoryWindow();
    }
  } else if (event.code === 'Escape' && state.isInventoryOpen) {
    // 창이 열린 채로 ESC 를 누르면 창을 닫고 일시정지 화면으로
    closeInventoryWindow(false);
  }
}
document.addEventListener('keydown', handleInventoryKey);

/**
 * 인벤토리 창에서 칸을 클릭하면: 처음 클릭은 집어 들고, 두 번째 클릭한 칸과 자리를 바꾼다.
 * 같은 종류끼리는 한 칸에 합친다(최대 개수까지).
 * @param {MouseEvent} event
 */
function handleInventoryGridClick(event) {
  // 클릭한 곳(그림·숫자일 수도 있음)에서 가장 가까운 칸 요소를 찾는다
  const slotElement = event.target.closest('.inventory-slot');
  if (slotElement === null) return;
  const clickedIndex = Number(slotElement.dataset.slotIndex);

  if (heldSlotIndex === null) {
    // 빈 칸은 집을 것이 없다
    if (inventory[clickedIndex] !== null) heldSlotIndex = clickedIndex;
  } else {
    moveInventorySlot(heldSlotIndex, clickedIndex);
    heldSlotIndex = null;
  }
  handleInventoryChanged();
}
// 인벤토리 창의 칸을 클릭하면 handleInventoryGridClick 이 불린다
inventoryGrid.addEventListener('click', handleInventoryGridClick);

/**
 * fromIndex 칸의 아이템을 toIndex 칸으로 옮긴다. 같은 종류면 합치고, 아니면 자리를 바꾼다.
 */
function moveInventorySlot(fromIndex, toIndex) {
  if (fromIndex === toIndex) return; // 같은 칸을 다시 누르면 내려놓기만 한다
  const fromSlot = inventory[fromIndex];
  const toSlot = inventory[toIndex];
  if (toSlot !== null && toSlot.type === fromSlot.type) {
    // 합치기: 받는 칸이 가득 차면 남은 것은 원래 칸에 둔다
    const movedCount = Math.min(fromSlot.count, CONFIG.MAX_STACK_SIZE - toSlot.count);
    toSlot.count += movedCount;
    fromSlot.count -= movedCount;
    if (fromSlot.count === 0) inventory[fromIndex] = null;
    return;
  }
  // 자리 바꾸기 (빈 칸으로 옮기는 것도 같은 방법)
  inventory[fromIndex] = toSlot;
  inventory[toIndex] = fromSlot;
}
