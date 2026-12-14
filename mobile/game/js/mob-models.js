/**
 * js/mob-models.js
 * 역할: 몹(좀비·거미·해골·양·소·말·천마)의 모양을 상자 여러 개로 만든다. (모두 직접 디자인한 단순한 상자 인형)
 * 사용처: index.html 에서 <script src="js/mob-models.js"> 로 불러온다.
 * 의존: Three.js, config.js (먼저 불러와야 함)
 */

// ===== 1. 모양 만들기 도구 =====
/**
 * 상자 부품 하나를 만들어 그룹에 붙인다.
 * @param {THREE.Group} group - 부품을 붙일 그룹 (몹 하나)
 * @param {number[]} size - [가로, 높이, 세로]
 * @param {number[]} position - [x, y, z] 부품 가운데 위치 (발 = y 0, 얼굴 = +z 쪽)
 * @param {number} color - 색
 * @param {boolean} isGlowing - true 면 빛과 상관없이 밝게 보인다 (어둠 속에서 빛나는 눈 등)
 * @returns {THREE.Mesh} 만든 부품 (회전 등을 더 바꿀 때 쓴다)
 */
function addBoxPart(group, size, position, color, isGlowing = false) {
  const geometry = new THREE.BoxGeometry(size[0], size[1], size[2]);
  // Basic: 빛 계산 없이 항상 같은 밝기 / Lambert: 빛을 받으면 밝고 어두움이 생김
  const material = isGlowing
    ? new THREE.MeshBasicMaterial({ color })
    : new THREE.MeshLambertMaterial({ color });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(position[0], position[1], position[2]);
  group.add(mesh);
  return mesh;
}

/**
 * 네 다리를 붙인다. (양·소·말 공용)
 * @param {number} legHeight - 다리 길이
 * @param {number} spreadX - 가운데에서 좌우로 떨어진 거리
 * @param {number} spreadZ - 가운데에서 앞뒤로 떨어진 거리
 */
function addFourLegs(group, legHeight, spreadX, spreadZ, color) {
  for (const x of [-spreadX, spreadX]) {
    for (const z of [-spreadZ, spreadZ]) {
      addBoxPart(group, [0.16, legHeight, 0.16], [x, legHeight / 2, z], color);
    }
  }
}

// ===== 2. 몬스터 모양 =====
/** 좀비: 초록 몸통 + 머리 + 빛나는 빨간 눈 */
function buildZombieModel(group) {
  addBoxPart(group, [0.6, 1.3, 0.4], [0, 0.65, 0], 0x3b6e5a);
  addBoxPart(group, [0.5, 0.5, 0.5], [0, 1.55, 0], 0x6fa36a);
  // 앞으로 뻗은 두 팔
  addBoxPart(group, [0.15, 0.15, 0.6], [-0.38, 1.15, 0.25], 0x6fa36a);
  addBoxPart(group, [0.15, 0.15, 0.6], [0.38, 1.15, 0.25], 0x6fa36a);
  addBoxPart(group, [0.1, 0.08, 0.02], [-0.12, 1.6, 0.26], 0xff3030, true);
  addBoxPart(group, [0.1, 0.08, 0.02], [0.12, 1.6, 0.26], 0xff3030, true);
}

/** 거미: 낮고 넓은 몸 + 양옆 다리 4쌍 + 빨간 눈 4개 */
function buildSpiderModel(group) {
  addBoxPart(group, [0.8, 0.5, 0.7], [0, 0.5, -0.25], 0x2b2420); // 배
  addBoxPart(group, [0.5, 0.4, 0.45], [0, 0.45, 0.3], 0x3a302a); // 머리
  for (const [x, y] of [[-0.1, 0.52], [0.1, 0.52], [-0.18, 0.42], [0.18, 0.42]]) {
    addBoxPart(group, [0.07, 0.07, 0.02], [x, y, 0.53], 0xff2020, true);
  }
  // 다리: 몸 양옆으로 비스듬히 뻗는다 (rotation.z 로 기울임)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const leg = addBoxPart(group, [0.7, 0.08, 0.08], [side * 0.55, 0.3, 0.3 - i * 0.22], 0x1e1a17);
      leg.rotation.z = side * -0.5;
    }
  }
}

/** 해골: 가는 뼈 몸 + 머리 + 손에 든 활 */
function buildSkeletonModel(group) {
  const boneColor = 0xdedbd2;
  addBoxPart(group, [0.15, 0.8, 0.15], [-0.12, 0.4, 0], boneColor); // 다리
  addBoxPart(group, [0.15, 0.8, 0.15], [0.12, 0.4, 0], boneColor);
  addBoxPart(group, [0.45, 0.6, 0.22], [0, 1.1, 0], boneColor);     // 갈비뼈
  addBoxPart(group, [0.12, 0.6, 0.12], [-0.3, 1.1, 0], boneColor);  // 팔
  addBoxPart(group, [0.12, 0.6, 0.12], [0.3, 1.1, 0.1], boneColor);
  addBoxPart(group, [0.45, 0.45, 0.45], [0, 1.62, 0], 0xe8e5dc);    // 머리
  addBoxPart(group, [0.1, 0.08, 0.02], [-0.1, 1.65, 0.23], 0x111111, true); // 눈구멍
  addBoxPart(group, [0.1, 0.08, 0.02], [0.1, 1.65, 0.23], 0x111111, true);
  addBoxPart(group, [0.06, 0.8, 0.06], [0.36, 1.1, 0.3], 0x7a4a21); // 활
}

// ===== 3. 동물 모양 =====
/** 양: 하얀 털 몸통 + 회색 머리·다리 */
function buildSheepModel(group) {
  addFourLegs(group, 0.45, 0.25, 0.35, 0x8a8a8a);
  addBoxPart(group, [0.8, 0.6, 1.0], [0, 0.75, 0], 0xf2f2ee);
  addBoxPart(group, [0.38, 0.38, 0.38], [0, 0.95, 0.6], 0x9a9a9a);
  addBoxPart(group, [0.06, 0.06, 0.02], [-0.1, 1.0, 0.8], 0x111111, true);
  addBoxPart(group, [0.06, 0.06, 0.02], [0.1, 1.0, 0.8], 0x111111, true);
}

/** 소: 갈색 몸통에 흰 무늬 + 작은 뿔 */
function buildCowModel(group) {
  addFourLegs(group, 0.6, 0.28, 0.42, 0x3a2616);
  addBoxPart(group, [0.85, 0.7, 1.2], [0, 0.95, 0], 0x5a3b26);
  addBoxPart(group, [0.87, 0.3, 0.4], [0, 1.0, 0.1], 0xf0f0f0); // 흰 무늬 (몸보다 살짝 커서 겉에 보임)
  addBoxPart(group, [0.5, 0.5, 0.45], [0, 1.15, 0.78], 0x4a3020);
  addBoxPart(group, [0.08, 0.16, 0.08], [-0.2, 1.47, 0.78], 0xe8e0c8);
  addBoxPart(group, [0.08, 0.16, 0.08], [0.2, 1.47, 0.78], 0xe8e0c8);
  addBoxPart(group, [0.06, 0.06, 0.02], [-0.12, 1.22, 1.01], 0x111111, true);
  addBoxPart(group, [0.06, 0.06, 0.02], [0.12, 1.22, 1.01], 0x111111, true);
}

/**
 * 말: 긴 몸통 + 목 + 머리 + 갈기·꼬리. 천마도 이 모양에 뿔·날개를 더해 쓴다.
 * @param {number} bodyColor - 몸 색
 * @param {number} maneColor - 갈기·꼬리 색
 */
function buildHorseModel(group, bodyColor, maneColor) {
  addFourLegs(group, 0.75, 0.2, 0.5, bodyColor);
  addBoxPart(group, [0.6, 0.65, 1.3], [0, 1.05, 0], bodyColor);    // 몸통
  addBoxPart(group, [0.32, 0.6, 0.35], [0, 1.5, 0.6], bodyColor);  // 목
  addBoxPart(group, [0.3, 0.32, 0.6], [0, 1.72, 0.85], bodyColor); // 머리
  addBoxPart(group, [0.08, 0.6, 0.3], [0, 1.6, 0.45], maneColor);  // 갈기
  addBoxPart(group, [0.12, 0.55, 0.12], [0, 0.95, -0.72], maneColor); // 꼬리
  addBoxPart(group, [0.05, 0.05, 0.02], [-0.1, 1.78, 1.16], 0x111111, true);
  addBoxPart(group, [0.05, 0.05, 0.02], [0.1, 1.78, 1.16], 0x111111, true);
}

// 보통 말의 털 색 후보 (나타날 때마다 하나를 고른다)
const HORSE_COLORS = [0x8b5a2b, 0x5b3a1f, 0xc9a26b, 0x3b2a20];

/** 천마: 하얀 말 + 금빛 뿔 + 양옆 날개 */
function buildSkyHorseModel(group) {
  buildHorseModel(group, 0xf4f1ff, 0xc8b6ff);
  addBoxPart(group, [0.07, 0.35, 0.07], [0, 2.02, 1.0], 0xffd54a, true); // 뿔 (빛나게)
  for (const side of [-1, 1]) {
    const wing = addBoxPart(group, [0.06, 0.5, 0.9], [side * 0.42, 1.5, 0.05], 0xffffff);
    wing.rotation.z = side * -0.6; // 위로 펼친 모양
  }
}

// ===== 4. 몹 모양 만들기 =====
/**
 * 몹 종류에 맞는 모양(Group)을 만든다. 발 위치가 (0, 0, 0)이고 얼굴은 +z 쪽을 본다.
 * NOTE: 부품의 모양·재질은 몹마다 새로 만든다 → 맞은 몹만 번쩍일 수 있고, 몹이 사라질 때 disposeMobMesh 로 정리한다
 * @param {string} mobType - MOB_TYPES 의 키
 * @returns {THREE.Group}
 */
function createMobMesh(mobType) {
  const group = new THREE.Group();
  if (mobType === 'zombie') buildZombieModel(group);
  else if (mobType === 'spider') buildSpiderModel(group);
  else if (mobType === 'skeleton') buildSkeletonModel(group);
  else if (mobType === 'sheep') buildSheepModel(group);
  else if (mobType === 'cow') buildCowModel(group);
  else if (mobType === 'horse') {
    const bodyColor = HORSE_COLORS[Math.floor(Math.random() * HORSE_COLORS.length)];
    buildHorseModel(group, bodyColor, 0x2a1a10);
  } else if (mobType === 'skyHorse') buildSkyHorseModel(group);
  else console.warn(`모양이 정해지지 않은 몹 종류입니다: ${mobType}`);
  return group;
}

/**
 * 친해진 말의 등에 안장을 얹어 표시한다.
 */
function addSaddle(group) {
  addBoxPart(group, [0.64, 0.12, 0.5], [0, 1.42, 0], 0x7a1f1f);
}

/**
 * 몹 모양의 그래픽 메모리를 모두 정리한다. (몹이 사라질 때)
 */
function disposeMobMesh(group) {
  // traverse: 그룹 안의 모든 부품을 하나씩 방문한다
  group.traverse((part) => {
    if (part.isMesh) {
      part.geometry.dispose();
      part.material.dispose();
    }
  });
}

/**
 * 몹을 빨갛게 빛나게 하거나(true) 원래대로(false) 한다.
 * emissive: 빛과 상관없이 스스로 내는 색. 검은색(0x000000)이면 효과 없음 (Basic 재질에는 없어서 건너뜀)
 */
function setMobFlash(group, isFlashing) {
  const flashColor = isFlashing ? 0xaa0000 : 0x000000;
  group.traverse((part) => {
    if (part.isMesh && part.material.emissive) part.material.emissive.setHex(flashColor);
  });
}
