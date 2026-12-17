import { INNER_TRACK_TILES, OUTER_TRACK_TILES } from '/shared/constants.js';
import { playTone } from './audio.js';

export const GRAPHICS_PRESETS = {
  eco: {
    id: 'eco',
    label: '🔋 Tiết kiệm',
    shortLabel: 'Eco',
    texSize: 256,
    maxDpr: 1.0,
    minDpr: 1.0,
    shadows: false,
    shadowSize: 512,
    aniso: 1,
    vramNote: '~20 MB • DPR 1x • Tắt bóng (máy nhẹ/tiết kiệm pin)'
  },
  mobile: {
    id: 'mobile',
    label: '📱 Chuẩn Mobile',
    shortLabel: 'Mobile',
    texSize: 512,
    maxDpr: 1.5,
    minDpr: 1.0,
    shadows: true,
    shadowSize: 1024,
    aniso: 4,
    vramNote: '~80 MB • DPR ≤1.5x • Bóng 1K (smartphone tiêu chuẩn)'
  },
  ultra: {
    id: 'ultra',
    label: '✨ Ultra HD 2K',
    shortLabel: 'Ultra HD',
    texSize: 1024,
    maxDpr: 3.0,
    minDpr: 2.0,
    shadows: true,
    shadowSize: 2048,
    aniso: 16,
    vramNote: '~320 MB • DPR 2–3x • Bóng 2K (PC / flagship)'
  }
};

const STORAGE_GPU_KEY = 'vxdt_gpu_preset';

function detectInitialGraphicsPreset() {
  try {
    const params = new URLSearchParams(window.location.search);
    const gpuParam = params.get('gpu');
    if (gpuParam && GRAPHICS_PRESETS[gpuParam]) return gpuParam;
    const saved = localStorage.getItem(STORAGE_GPU_KEY);
    if (saved && GRAPHICS_PRESETS[saved]) return saved;
    const isCoarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    if (
      window.innerWidth < 1024 ||
      isCoarse ||
      params.get('mobile') === '1' ||
      params.get('embed') === 'phone'
    ) {
      return 'mobile';
    }
  } catch (e) {}
  return 'ultra';
}

let scene, camera, renderer, raycaster, mouse, sunLight;
let tileMeshes = [];
let playerTokens3D = [];
let floatingReactions = [];
let cameraAngle = Math.PI / 4;
let cameraZoom = 1.0;
let cameraMode = 'iso';

let currentPreset = detectInitialGraphicsPreset();
let currentTexSize = GRAPHICS_PRESETS[currentPreset].texSize;
let ultraHdEnabled = currentPreset === 'ultra';

let isDragging = false;
let prevMouse = { x: 0, y: 0 };

let lastTouchAt = 0;
let touchMode = 'none';
let touchStartPt = { x: 0, y: 0 };
let touchMovedPx = 0;
let touchStartTime = 0;
let prevPinchDist = 0;
let tooltipAutoHideTimer = null;

let latestPlayers = [];
let latestCurrentIdx = 0;
let latestMyPlayerId = null;
const hopAnimByPlayerId = new Map();

export function getInnerTileCoords(idx) {
  const half = 12.6;
  const step = (half * 2) / 9;
  const side = Math.floor(idx / 9);
  const offset = idx % 9;
  if (side === 0) return { x: half - offset * step, z: half };
  if (side === 1) return { x: -half, z: half - offset * step };
  if (side === 2) return { x: -half + offset * step, z: -half };
  return { x: half, z: -half + offset * step };
}

export function getOuterTileCoords(idx) {
  const half = 20.4;
  const step = (half * 2) / 6;
  const side = Math.floor(idx / 6);
  const offset = idx % 6;
  if (side === 0) return { x: half - offset * step, z: half };
  if (side === 1) return { x: -half, z: half - offset * step };
  if (side === 2) return { x: -half + offset * step, z: -half };
  return { x: half, z: -half + offset * step };
}

function getTileCoord(track, pos) {
  return track === 'OUTER' ? getOuterTileCoords(pos) : getInnerTileCoords(pos);
}

function createTileLabelTexture(tile, isOuter = false, size = currentTexSize) {
  const preset = GRAPHICS_PRESETS[currentPreset] || GRAPHICS_PRESETS.mobile;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const s = size / 1024;
  ctx.save();
  ctx.scale(s, s);

  const hexColor = '#' + tile.color.toString(16).padStart(6, '0');

  const bgGrad = ctx.createLinearGradient(0, 0, 0, 1024);
  if (isOuter) {
    bgGrad.addColorStop(0, '#0f172a');
    bgGrad.addColorStop(1, '#1e293b');
  } else {
    bgGrad.addColorStop(0, '#ffffff');
    bgGrad.addColorStop(1, '#fef3c7');
  }
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 1024, 1024);

  ctx.lineWidth = 56;
  ctx.strokeStyle = hexColor;
  ctx.strokeRect(28, 28, 968, 968);

  ctx.lineWidth = 8;
  ctx.strokeStyle = isOuter ? '#facc15' : '#0f172a';
  ctx.strokeRect(64, 64, 896, 896);

  ctx.fillStyle = hexColor;
  ctx.fillRect(56, 56, 912, 176);

  ctx.fillStyle = '#0f172a';
  ctx.font = '800 84px "Be Vietnam Pro", -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText((isOuter ? 'CAO TỐC #' : 'Ô SỐ #') + (tile.idx + 1), 512, 146);

  ctx.beginPath();
  ctx.arc(512, 470, 175, 0, Math.PI * 2);
  ctx.fillStyle = isOuter ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.06)';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = hexColor;
  ctx.stroke();

  ctx.font = '240px sans-serif';
  ctx.fillText(tile.icon, 512, 485);

  ctx.fillStyle = isOuter ? '#ffffff' : '#0f172a';
  ctx.font = '800 86px "Be Vietnam Pro", -apple-system, sans-serif';
  const words = tile.name.split(' ');
  let line1 = '';
  let line2 = '';
  words.forEach(w => {
    if ((line1 + ' ' + w).trim().length <= 13) line1 = (line1 + ' ' + w).trim();
    else line2 = (line2 + ' ' + w).trim();
  });
  ctx.fillText(line1, 512, 745);
  if (line2) {
    ctx.font = '700 78px "Be Vietnam Pro", -apple-system, sans-serif';
    ctx.fillText(line2.slice(0, 18), 512, 855);
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  const maxAniso = (renderer && renderer.capabilities) ? renderer.capabilities.getMaxAnisotropy() : 16;
  tex.anisotropy = Math.max(1, Math.min(preset.aniso, maxAniso));
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function rebuildTileTextures(size) {
  tileMeshes.forEach(mesh => {
    const { tile, track } = mesh.userData || {};
    if (!tile || !Array.isArray(mesh.material) || !mesh.material[2]) return;
    const oldMap = mesh.material[2].map;
    mesh.material[2].map = createTileLabelTexture(tile, track === 'OUTER', size);
    mesh.material[2].needsUpdate = true;
    if (oldMap && typeof oldMap.dispose === 'function') oldMap.dispose();
  });
}

function disposeObject3D(obj) {
  if (!obj) return;
  obj.traverse(child => {
    if (child.geometry && typeof child.geometry.dispose === 'function') {
      child.geometry.dispose();
    }
    if (child.material) {
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      mats.forEach(mat => {
        if (!mat) return;
        if (mat.map && typeof mat.map.dispose === 'function') mat.map.dispose();
        if (typeof mat.dispose === 'function') mat.dispose();
      });
    }
  });
}

function markSceneMaterialsDirty() {
  if (!scene) return;
  scene.traverse(obj => {
    if (!obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach(m => {
      if (m) m.needsUpdate = true;
    });
  });
}

export function getGraphicsPreset() {
  return currentPreset;
}

export function getGraphicsPresetMeta(presetId = currentPreset) {
  return GRAPHICS_PRESETS[presetId] || GRAPHICS_PRESETS.mobile;
}

export function syncGraphicsButtonsUI() {
  const meta = getGraphicsPresetMeta(currentPreset);
  const hdBtn = document.getElementById('btn-hd-toggle');
  if (hdBtn) {
    hdBtn.textContent = currentPreset === 'ultra'
      ? '✨ 3D: Ultra HD'
      : currentPreset === 'eco'
        ? '🔋 3D: Tiết kiệm'
        : '📱 3D: Chuẩn Mobile';
  }
  document.querySelectorAll('[data-m-gpu]').forEach(btn => {
    const id = btn.getAttribute('data-m-gpu');
    btn.className = id === currentPreset
      ? 'py-1.5 px-2 rounded-lg text-[11px] font-extrabold bg-amber-500 text-slate-950 shadow transition'
      : 'py-1.5 px-2 rounded-lg text-[11px] font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition';
  });
  const specLabel = document.getElementById('m-gpu-spec-label');
  if (specLabel) {
    specLabel.textContent = `${meta.label} — ${meta.vramNote}`;
  }
}

export function setGraphicsPreset(presetId, { persist = true } = {}) {
  const preset = GRAPHICS_PRESETS[presetId] || GRAPHICS_PRESETS.mobile;
  const prevTexSize = currentTexSize;
  const prevShadows = renderer?.shadowMap?.enabled;
  currentPreset = preset.id;
  currentTexSize = preset.texSize;
  ultraHdEnabled = preset.id === 'ultra';

  if (persist) {
    try { localStorage.setItem(STORAGE_GPU_KEY, preset.id); } catch (e) {}
  }

  if (renderer) {
    const dpr = window.devicePixelRatio || 1;
    const targetPR = preset.id === 'ultra'
      ? Math.max(2.0, Math.min(dpr * 1.5, 3.0))
      : Math.min(dpr, preset.maxDpr);
    renderer.setPixelRatio(targetPR);
    renderer.setSize(window.innerWidth || 393, window.innerHeight || 852);

    renderer.shadowMap.enabled = !!preset.shadows;
    if (sunLight) {
      sunLight.castShadow = !!preset.shadows;
      if (preset.shadows && (sunLight.shadow.mapSize.width !== preset.shadowSize || sunLight.shadow.mapSize.height !== preset.shadowSize)) {
        if (sunLight.shadow.map) {
          sunLight.shadow.map.dispose();
          sunLight.shadow.map = null;
        }
        sunLight.shadow.mapSize.set(preset.shadowSize, preset.shadowSize);
      }
    }
    renderer.shadowMap.needsUpdate = true;
    if (prevShadows !== !!preset.shadows) {
      markSceneMaterialsDirty();
    }
  }

  if (prevTexSize !== currentTexSize && tileMeshes.length > 0) {
    rebuildTileTextures(currentTexSize);
  }

  syncGraphicsButtonsUI();
  return preset;
}

export function cycleGraphicsPreset() {
  const order = ['eco', 'mobile', 'ultra'];
  const next = order[(order.indexOf(currentPreset) + 1) % order.length];
  return setGraphicsPreset(next);
}

export function toggleUltraHD() {
  setGraphicsPreset(currentPreset === 'ultra' ? 'mobile' : 'ultra');
  return currentPreset === 'ultra';
}

function createPlayerNameSprite(p, isActive, myPlayerId) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');

  const hexColor = '#' + (p.color || 0x38bdf8).toString(16).padStart(6, '0');
  ctx.fillStyle = isActive ? '#f59e0b' : 'rgba(15, 23, 42, 0.92)';
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(16, 16, 480, 128, 48);
  else ctx.fillRect(16, 16, 480, 128);
  ctx.fill();

  ctx.lineWidth = 10;
  ctx.strokeStyle = isActive ? '#ffffff' : hexColor;
  ctx.stroke();

  ctx.fillStyle = isActive ? '#0f172a' : '#ffffff';
  ctx.font = '800 50px "Be Vietnam Pro", -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const label = p.id === myPlayerId
    ? `${p.avatar} BẠN (${p.name.slice(0, 10)})`
    : `${p.avatar} ${p.name.slice(0, 15)}`;
  ctx.fillText(label, 256, 80);

  const tex = new THREE.CanvasTexture(canvas);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(3.4, 1.06, 1);
  sprite.position.set(0, 2.35, 0);
  return sprite;
}

function buildVietnameseDioramaProps() {
  const dioramaGroup = new THREE.Group();

  const houseConfigs = [
    { x: -6.5, z: -6.5, w: 2.2, h: 3.4, d: 2.2, wall: 0xfde047, roof: 0xdc2626 },
    { x: -4.1, z: -6.5, w: 2.0, h: 4.2, d: 2.2, wall: 0xfef08a, roof: 0x0284c7 },
    { x: -1.8, z: -6.5, w: 2.2, h: 3.0, d: 2.2, wall: 0xfdba74, roof: 0xdc2626 },
    { x: -6.5, z: -3.8, w: 2.2, h: 3.8, d: 2.0, wall: 0xfde047, roof: 0x16a34a },
    { x:  5.8, z:  5.8, w: 2.4, h: 3.5, d: 2.2, wall: 0xfde68a, roof: 0xdc2626 },
    { x:  3.2, z:  5.8, w: 2.1, h: 4.4, d: 2.2, wall: 0xfed7aa, roof: 0xea580c }
  ];

  houseConfigs.forEach(hc => {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(hc.w, hc.h, hc.d),
      new THREE.MeshStandardMaterial({ color: hc.wall, roughness: 0.7 })
    );
    body.position.set(hc.x, hc.h / 2 + 0.35, hc.z);
    body.castShadow = true;
    body.receiveShadow = true;
    dioramaGroup.add(body);

    const shutter = new THREE.Mesh(
      new THREE.BoxGeometry(hc.w * 0.6, 0.9, hc.d + 0.08),
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.5 })
    );
    shutter.position.set(hc.x, hc.h * 0.62 + 0.35, hc.z);
    dioramaGroup.add(shutter);

    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(hc.w * 0.82, 1.1, 4),
      new THREE.MeshStandardMaterial({ color: hc.roof, roughness: 0.6 })
    );
    roof.position.set(hc.x, hc.h + 0.9, hc.z);
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    dioramaGroup.add(roof);
  });

  const marketHall = new THREE.Mesh(
    new THREE.BoxGeometry(5.2, 2.2, 5.2),
    new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.6 })
  );
  marketHall.position.set(0, 1.45, 0);
  marketHall.castShadow = true;
  dioramaGroup.add(marketHall);

  const marketRoof = new THREE.Mesh(
    new THREE.ConeGeometry(4.2, 1.6, 4),
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.6 })
  );
  marketRoof.position.set(0, 3.35, 0);
  marketRoof.rotation.y = Math.PI / 4;
  dioramaGroup.add(marketRoof);

  const clockTower = new THREE.Mesh(
    new THREE.BoxGeometry(1.7, 2.6, 1.7),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.5 })
  );
  clockTower.position.set(0, 3.4, 2.1);
  clockTower.castShadow = true;
  dioramaGroup.add(clockTower);

  const towerRoof = new THREE.Mesh(
    new THREE.ConeGeometry(1.4, 1.1, 4),
    new THREE.MeshStandardMaterial({ color: 0x991b1b })
  );
  towerRoof.position.set(0, 5.25, 2.1);
  towerRoof.rotation.y = Math.PI / 4;
  dioramaGroup.add(towerRoof);

  const towerGlassMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    metalness: 0.7,
    roughness: 0.2
  });
  const sky1 = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.5, 7.5, 16), towerGlassMat);
  sky1.position.set(6.0, 4.1, -5.8);
  sky1.castShadow = true;
  dioramaGroup.add(sky1);

  const helipad = new THREE.Mesh(
    new THREE.CylinderGeometry(1.2, 1.2, 0.2, 16),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.5 })
  );
  helipad.position.set(4.8, 6.0, -5.8);
  dioramaGroup.add(helipad);

  const treePositions = [
    [-7.5, 4.5], [-4.5, 7.0], [7.2, -1.5], [-2.0, 6.8], [6.8, 2.0], [-7.2, 1.0]
  ];
  treePositions.forEach(([tx, tz]) => {
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.24, 1.1, 8),
      new THREE.MeshStandardMaterial({ color: 0x78350f })
    );
    trunk.position.set(tx, 0.85, tz);
    dioramaGroup.add(trunk);

    const foliage = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.6 })
    );
    foliage.position.set(tx, 1.9, tz);
    foliage.castShadow = true;
    dioramaGroup.add(foliage);
  });

  scene.add(dioramaGroup);
}

function build3DBoardDiorama() {
  tileMeshes = [];

  const waterMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(36, 36, 0.4, 64),
    new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.2, metalness: 0.3 })
  );
  waterMesh.position.set(0, -0.55, 0);
  waterMesh.receiveShadow = true;
  scene.add(waterMesh);

  const outerBase = new THREE.Mesh(
    new THREE.BoxGeometry(45.5, 0.5, 45.5),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 })
  );
  outerBase.position.set(0, -0.25, 0);
  outerBase.receiveShadow = true;
  scene.add(outerBase);

  const canal = new THREE.Mesh(
    new THREE.BoxGeometry(34.2, 0.55, 34.2),
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.25, metalness: 0.2 })
  );
  canal.position.set(0, -0.18, 0);
  scene.add(canal);

  const innerBase = new THREE.Mesh(
    new THREE.BoxGeometry(28.8, 0.65, 28.8),
    new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 })
  );
  innerBase.position.set(0, -0.1, 0);
  innerBase.receiveShadow = true;
  scene.add(innerBase);

  const courtyard = new THREE.Mesh(
    new THREE.BoxGeometry(21.2, 0.7, 21.2),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.85 })
  );
  courtyard.position.set(0, -0.02, 0);
  courtyard.receiveShadow = true;
  scene.add(courtyard);

  INNER_TRACK_TILES.forEach(tile => {
    const pos = getInnerTileCoords(tile.idx);
    const isCorner = (tile.idx % 9 === 0);
    const w = isCorner ? 2.65 : 2.35;
    const h = isCorner ? 0.55 : 0.42;
    const tex = createTileLabelTexture(tile, false, currentTexSize);
    const mats = [
      new THREE.MeshStandardMaterial({ color: tile.color }),
      new THREE.MeshStandardMaterial({ color: tile.color }),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4 }),
      new THREE.MeshStandardMaterial({ color: 0x334155 }),
      new THREE.MeshStandardMaterial({ color: tile.color }),
      new THREE.MeshStandardMaterial({ color: tile.color })
    ];
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), mats);
    mesh.position.set(pos.x, h / 2 + 0.2, pos.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData = { tile, track: 'INNER' };
    scene.add(mesh);
    tileMeshes.push(mesh);
  });

  OUTER_TRACK_TILES.forEach(tile => {
    const pos = getOuterTileCoords(tile.idx);
    const isDream = tile.type === 'FT_DREAM';
    const w = isDream ? 3.8 : 3.2;
    const h = isDream ? 0.75 : 0.52;
    const tex = createTileLabelTexture(tile, true, currentTexSize);
    const sideColor = isDream ? 0xf59e0b : 0x0284c7;
    const mats = [
      new THREE.MeshStandardMaterial({ color: sideColor, metalness: 0.4, roughness: 0.3 }),
      new THREE.MeshStandardMaterial({ color: sideColor, metalness: 0.4, roughness: 0.3 }),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.3 }),
      new THREE.MeshStandardMaterial({ color: 0x0f172a }),
      new THREE.MeshStandardMaterial({ color: sideColor, metalness: 0.4, roughness: 0.3 }),
      new THREE.MeshStandardMaterial({ color: sideColor, metalness: 0.4, roughness: 0.3 })
    ];
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), mats);
    mesh.position.set(pos.x, h / 2 + 0.05, pos.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData = { tile, track: 'OUTER' };
    scene.add(mesh);
    tileMeshes.push(mesh);
  });

  buildVietnameseDioramaProps();
}

function hideTileTooltip() {
  if (tooltipAutoHideTimer) {
    clearTimeout(tooltipAutoHideTimer);
    tooltipAutoHideTimer = null;
  }
  document.getElementById('tile-tooltip')?.classList.add('hidden');
}

function inspectTileAt(clientX, clientY, fromTap = false) {
  if (!raycaster || !camera) return;
  const w = window.innerWidth || 1;
  const h = window.innerHeight || 1;
  mouse.x = (clientX / w) * 2 - 1;
  mouse.y = -(clientY / h) * 2 + 1;
  raycaster.setFromCamera(mouse, camera);
  const intersects = raycaster.intersectObjects(tileMeshes);
  const tooltip = document.getElementById('tile-tooltip');
  if (!tooltip) return;

  if (intersects.length > 0) {
    const { tile, track } = intersects[0].object.userData;
    tooltip.classList.remove('hidden');
    const maxLeft = Math.max(8, w - 250);
    const maxTop = Math.max(90, h - 170);
    const leftPx = fromTap
      ? Math.min(maxLeft, Math.max(8, clientX - 110))
      : Math.min(maxLeft, Math.max(8, clientX + 16));
    const topPx = fromTap
      ? Math.min(maxTop, Math.max(90, clientY - 125))
      : Math.min(maxTop, Math.max(90, clientY + 16));
    tooltip.style.left = leftPx + 'px';
    tooltip.style.top = topPx + 'px';
    document.getElementById('tt-title').textContent = `${tile.icon} ${tile.name} (Ô #${tile.idx + 1})`;
    document.getElementById('tt-track').textContent = track === 'OUTER' ? '🌟 Vòng ngoài: Đường Cao Tốc Tự Do' : '🏙️ Vòng trong: Vòng Xoáy Cơm Áo';
    document.getElementById('tt-desc').textContent = tile.desc;

    if (tooltipAutoHideTimer) {
      clearTimeout(tooltipAutoHideTimer);
      tooltipAutoHideTimer = null;
    }
    if (fromTap) {
      tooltipAutoHideTimer = setTimeout(() => {
        tooltip.classList.add('hidden');
        tooltipAutoHideTimer = null;
      }, 4500);
    }
  } else {
    hideTileTooltip();
  }
}

function setupMouseControls() {
  const dom = renderer.domElement;
  dom.addEventListener('mousedown', (e) => {
    if (performance.now() - lastTouchAt < 500) return;
    isDragging = true;
    prevMouse = { x: e.clientX, y: e.clientY };
  });
  window.addEventListener('mouseup', () => { isDragging = false; });
  window.addEventListener('mousemove', (e) => {
    if (performance.now() - lastTouchAt < 500) return;
    if (isDragging) {
      const dx = e.clientX - prevMouse.x;
      cameraAngle -= dx * 0.0065;
      prevMouse = { x: e.clientX, y: e.clientY };
    }
    inspectTileAt(e.clientX, e.clientY, false);
  });
  dom.addEventListener('wheel', (e) => {
    cameraZoom = Math.min(2.2, Math.max(0.55, cameraZoom + e.deltaY * 0.0008));
  }, { passive: true });
}

function setupTouchControls() {
  const dom = renderer.domElement;
  dom.style.touchAction = 'none';

  dom.addEventListener('touchstart', (e) => {
    lastTouchAt = performance.now();
    if (e.touches.length === 1) {
      const t = e.touches[0];
      touchMode = 'orbit';
      prevMouse = { x: t.clientX, y: t.clientY };
      touchStartPt = { x: t.clientX, y: t.clientY };
      touchMovedPx = 0;
      touchStartTime = performance.now();
    } else if (e.touches.length === 2) {
      touchMode = 'pinch';
      const t0 = e.touches[0];
      const t1 = e.touches[1];
      prevPinchDist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
      e.preventDefault();
    }
  }, { passive: false });

  dom.addEventListener('touchmove', (e) => {
    lastTouchAt = performance.now();
    if (touchMode === 'orbit' && e.touches.length === 1) {
      const t = e.touches[0];
      const dx = t.clientX - prevMouse.x;
      const dy = t.clientY - prevMouse.y;
      touchMovedPx += Math.hypot(dx, dy);
      if (touchMovedPx > 6) hideTileTooltip();
      cameraAngle -= dx * 0.0085;
      prevMouse = { x: t.clientX, y: t.clientY };
      e.preventDefault();
    } else if (touchMode === 'pinch' && e.touches.length === 2) {
      const t0 = e.touches[0];
      const t1 = e.touches[1];
      const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
      if (prevPinchDist > 10 && dist > 10) {
        cameraZoom = Math.min(2.2, Math.max(0.55, cameraZoom * (prevPinchDist / Math.max(10, dist))));
      }
      prevPinchDist = dist;
      hideTileTooltip();
      e.preventDefault();
    }
  }, { passive: false });

  const onTouchEndOrCancel = (e) => {
    lastTouchAt = performance.now();
    if (e.touches.length === 0) {
      if (touchMode === 'orbit' && touchMovedPx < 10 && (performance.now() - touchStartTime) < 350) {
        inspectTileAt(touchStartPt.x, touchStartPt.y, true);
      }
      touchMode = 'none';
    } else if (e.touches.length === 1) {
      const t = e.touches[0];
      touchMode = 'orbit';
      prevMouse = { x: t.clientX, y: t.clientY };
      touchMovedPx = 20;
    }
  };

  dom.addEventListener('touchend', onTouchEndOrCancel, { passive: true });
  dom.addEventListener('touchcancel', onTouchEndOrCancel, { passive: true });
}

export function updateCameraProjection() {
  if (!camera || !renderer) return;
  const w = window.innerWidth || 393;
  const h = window.innerHeight || 852;
  const aspect = w / h;
  camera.aspect = aspect;
  camera.fov = aspect < 0.85 ? 50 : 40;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  if (scene?.fog) {
    scene.fog.density = aspect < 1 ? 0.0032 : 0.0085;
  }
}

export function init3DScene() {
  if (typeof THREE === 'undefined') return;
  const container = document.getElementById('canvas-container');
  const preset = GRAPHICS_PRESETS[currentPreset] || GRAPHICS_PRESETS.mobile;

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b1120);
  const initAspect = (window.innerWidth || 393) / (window.innerHeight || 852);
  scene.fog = new THREE.FogExp2(0x0b1120, initAspect < 1 ? 0.0032 : 0.0085);

  camera = new THREE.PerspectiveCamera(initAspect < 0.85 ? 50 : 40, initAspect, 0.1, 360);
  renderer = new THREE.WebGLRenderer({
    antialias: currentPreset !== 'eco',
    powerPreference: currentPreset === 'eco' ? 'low-power' : 'high-performance',
    precision: 'highp'
  });
  renderer.setSize(window.innerWidth || 393, window.innerHeight || 852);
  const dpr = window.devicePixelRatio || 1;
  const targetPR = preset.id === 'ultra'
    ? Math.max(2.0, Math.min(dpr * 1.5, 3.0))
    : Math.min(dpr, preset.maxDpr);
  renderer.setPixelRatio(targetPR);
  if (THREE.ACESFilmicToneMapping !== undefined) {
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
  }
  renderer.shadowMap.enabled = !!preset.shadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  renderer.domElement.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
  });
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    updateCameraProjection();
  });

  raycaster = new THREE.Raycaster();
  mouse = new THREE.Vector2();

  const ambientLight = new THREE.AmbientLight(0xfff7ed, 0.78);
  scene.add(ambientLight);

  sunLight = new THREE.DirectionalLight(0xfef08a, 1.15);
  sunLight.position.set(28, 45, 24);
  sunLight.castShadow = !!preset.shadows;
  sunLight.shadow.mapSize.width = preset.shadowSize;
  sunLight.shadow.mapSize.height = preset.shadowSize;
  sunLight.shadow.camera.near = 5;
  sunLight.shadow.camera.far = 120;
  const d = 35;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.45);
  rimLight.position.set(-30, 20, -25);
  scene.add(rimLight);

  build3DBoardDiorama();
  setupMouseControls();
  setupTouchControls();
  syncGraphicsButtonsUI();

  window.addEventListener('resize', updateCameraProjection);

  animate3D();
}

export function sync3DTokens(players, currentPlayerIndex, myPlayerId) {
  if (!scene || !players) return;
  latestPlayers = players;
  latestCurrentIdx = currentPlayerIndex;
  latestMyPlayerId = myPlayerId;

  playerTokens3D.forEach(m => {
    disposeObject3D(m);
    scene.remove(m);
  });
  playerTokens3D = [];

  const offsets = [
    { dx: -0.55, dz: -0.55 },
    { dx:  0.55, dz: -0.55 },
    { dx: -0.55, dz:  0.55 },
    { dx:  0.55, dz:  0.55 }
  ];

  players.forEach((p, idx) => {
    const group = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.68, 0.35, 20),
      new THREE.MeshStandardMaterial({ color: p.color || 0x38bdf8, metalness: 0.35, roughness: 0.3 })
    );
    base.castShadow = true;
    group.add(base);

    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.50, 1.1, 20),
      new THREE.MeshStandardMaterial({ color: p.color || 0x38bdf8, metalness: 0.25, roughness: 0.35 })
    );
    body.position.y = 0.7;
    body.castShadow = true;
    group.add(body);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 20, 20),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 })
    );
    head.position.y = 1.45;
    head.castShadow = true;
    group.add(head);

    if (idx === currentPlayerIndex) {
      const halo = new THREE.Mesh(
        new THREE.RingGeometry(0.75, 0.98, 24),
        new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
      );
      halo.rotation.x = Math.PI / 2;
      halo.position.y = -0.12;
      group.add(halo);
    }

    const nameSprite = createPlayerNameSprite(p, idx === currentPlayerIndex, myPlayerId);
    group.add(nameSprite);

    const activeHop = hopAnimByPlayerId.get(p.id);
    const coord = getTileCoord(p.track, p.pos);
    const off = offsets[idx % 4];
    const yBase = p.track === 'OUTER' ? 0.85 : 0.92;
    if (activeHop && activeHop.curPos) {
      group.position.set(activeHop.curPos.x, activeHop.curPos.y, activeHop.curPos.z);
    } else {
      group.position.set(coord.x + off.dx, yBase, coord.z + off.dz);
    }

    scene.add(group);
    playerTokens3D.push(group);
  });
}

export function playStepPathAnimation(anim, stepDelayMs, onDone) {
  if (!anim || !anim.stepPath || anim.stepPath.length === 0) {
    if (onDone) onDone();
    return;
  }

  const offsets = [
    { dx: -0.55, dz: -0.55 },
    { dx:  0.55, dz: -0.55 },
    { dx: -0.55, dz:  0.55 },
    { dx:  0.55, dz:  0.55 }
  ];
  const off = offsets[(anim.playerIndex || 0) % 4];
  let prevTrack = anim.startTrack;
  let prevPos = anim.startPos;
  let idx = 0;

  function stepNext() {
    if (idx >= anim.stepPath.length) {
      hopAnimByPlayerId.delete(anim.playerId);
      if (onDone) onDone();
      return;
    }
    const target = anim.stepPath[idx++];
    const fromC = getTileCoord(prevTrack, prevPos);
    const toC = getTileCoord(target.track, target.pos);
    prevTrack = target.track;
    prevPos = target.pos;

    hopAnimByPlayerId.set(anim.playerId, {
      fromX: fromC.x + off.dx,
      fromZ: fromC.z + off.dz,
      toX: toC.x + off.dx,
      toZ: toC.z + off.dz,
      yBase: target.track === 'OUTER' ? 0.85 : 0.92,
      startTime: performance.now(),
      duration: Math.max(20, stepDelayMs * 0.92),
      curPos: null
    });

    playTone(400 + idx * 35, 0.06, 'sine', 0.09);
    setTimeout(stepNext, stepDelayMs);
  }

  stepNext();
}

export function spawn3DEmojiReaction(playerIndex, emoji) {
  if (!scene || !playerTokens3D[playerIndex]) return;
  const tok = playerTokens3D[playerIndex];

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.beginPath();
  ctx.arc(128, 128, 108, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#facc15';
  ctx.stroke();
  ctx.font = '132px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(emoji, 128, 136);

  const tex = new THREE.CanvasTexture(canvas);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.4, 2.4, 1);
  sprite.position.set(tok.position.x, tok.position.y + 3.2, tok.position.z);
  scene.add(sprite);

  floatingReactions.push({
    sprite,
    startY: tok.position.y + 3.2,
    startTime: performance.now(),
    duration: 2400
  });
}

export function setCameraMode(mode) {
  cameraMode = mode;
  ['iso', 'follow', 'top'].forEach(m => {
    const btn = document.getElementById('cam-' + m);
    if (btn) {
      if (m === mode) {
        btn.className = 'px-1.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-bold transition whitespace-nowrap';
      } else {
        btn.className = 'px-1.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-semibold transition whitespace-nowrap';
      }
    }
  });
  document.querySelectorAll('[data-m-cam]').forEach(btn => {
    const m = btn.getAttribute('data-m-cam');
    btn.className = m === mode
      ? 'py-1.5 px-2 rounded-lg text-[11px] font-extrabold bg-amber-500 text-slate-950 shadow transition'
      : 'py-1.5 px-2 rounded-lg text-[11px] font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition';
  });
  const quickBtn = document.getElementById('m-quick-cam-btn');
  if (quickBtn) {
    const icons = { iso: '🎥', follow: '🏃', top: '🗺️' };
    const titles = { iso: 'Camera: Toàn Cảnh', follow: 'Camera: Theo Chân', top: 'Camera: Bản Đồ' };
    quickBtn.textContent = icons[mode] || '🎥';
    quickBtn.title = titles[mode] || 'Đổi góc nhìn Camera';
  }
}

export function cycleCameraMode() {
  const order = ['iso', 'follow', 'top'];
  const next = order[(order.indexOf(cameraMode) + 1) % order.length];
  setCameraMode(next);
  return next;
}

function animate3D() {
  if (!renderer || !scene || !camera) return;
  requestAnimationFrame(animate3D);
  if (document.hidden) return;

  const t = performance.now() * 0.001;

  latestPlayers.forEach((pl, idx) => {
    const tok = playerTokens3D[idx];
    if (!tok) return;
    const hop = hopAnimByPlayerId.get(pl.id);
    const yBase = pl.track === 'OUTER' ? 0.85 : 0.92;
    if (hop) {
      const elapsed = performance.now() - hop.startTime;
      const prog = Math.min(1, elapsed / Math.max(16, hop.duration));
      const smooth = prog * prog * (3 - 2 * prog);
      const curX = hop.fromX + (hop.toX - hop.fromX) * smooth;
      const curZ = hop.fromZ + (hop.toZ - hop.fromZ) * smooth;
      const hopY = hop.yBase + Math.sin(prog * Math.PI) * 1.45;
      tok.position.set(curX, hopY, curZ);
      tok.rotation.z = Math.sin(prog * Math.PI * 2) * 0.14;
      hop.curPos = { x: curX, y: hopY, z: curZ };
      if (prog >= 1) {
        tok.rotation.z = 0;
      }
    } else if (idx === latestCurrentIdx) {
      tok.position.y = yBase + Math.abs(Math.sin(t * 4.2)) * 0.38;
    }
  });

  for (let i = floatingReactions.length - 1; i >= 0; i--) {
    const fr = floatingReactions[i];
    const prog = (performance.now() - fr.startTime) / fr.duration;
    if (prog >= 1) {
      scene.remove(fr.sprite);
      fr.sprite.material.map?.dispose();
      fr.sprite.material.dispose();
      floatingReactions.splice(i, 1);
    } else {
      fr.sprite.position.y = fr.startY + prog * 3.0;
      fr.sprite.material.opacity = prog > 0.7 ? (1 - prog) / 0.3 : 1;
    }
  }

  const aspect = camera.aspect || 1;
  const tanHalfV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const tanHalfH = Math.max(0.1, tanHalfV * aspect);
  const isoBoost = aspect < 1.1
    ? Math.min(2.3, Math.max(1.0, (22 / tanHalfH) / 45.8))
    : ((window.innerHeight || 800) < 460 ? 1.12 : 1.0);

  if (cameraMode === 'iso') {
    const dist = 37 * isoBoost * cameraZoom;
    const height = 28 * isoBoost * cameraZoom;
    camera.position.x = Math.cos(cameraAngle) * dist;
    camera.position.z = Math.sin(cameraAngle) * dist;
    camera.position.y = height;
    camera.lookAt(0, 0.5, 0);
  } else if (cameraMode === 'top') {
    const topY = Math.max(48, 25 / tanHalfH) * cameraZoom;
    camera.position.set(0, topY, 0.01);
    camera.lookAt(0, 0, 0);
  } else if (cameraMode === 'follow' && playerTokens3D[latestCurrentIdx]) {
    const curTok = playerTokens3D[latestCurrentIdx];
    const targetX = curTok.position.x;
    const targetZ = curTok.position.z;
    const followBoost = Math.min(1.5, Math.max(1.0, isoBoost * 0.68));
    const radius = 14 * followBoost * cameraZoom;
    const height = 12 * followBoost * cameraZoom;
    camera.position.x += (targetX + Math.cos(cameraAngle) * radius - camera.position.x) * 0.08;
    camera.position.z += (targetZ + Math.sin(cameraAngle) * radius - camera.position.z) * 0.08;
    camera.position.y += (height - camera.position.y) * 0.08;
    camera.lookAt(targetX, 1.0, targetZ);
  }

  renderer.render(scene, camera);
}
