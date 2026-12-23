import { INNER_TRACK_TILES, OUTER_TRACK_TILES } from '/shared/constants.js';
import { playTone } from './audio.js';

export const GRAPHICS_PRESETS = {
  eco: {
    id: 'eco',
    label: '🚀 Siêu mượt',
    shortLabel: 'Siêu mượt',
    atlasSize: 1024,
    maxDpr: 1.0,
    shadows: false,
    shadowSize: 512,
    aniso: 1,
    toneMapping: false,
    vramNote: '~5 MB • DPR 1x • Tắt bóng & khử răng cưa (ưu tiên 60–120 FPS)'
  },
  mobile: {
    id: 'mobile',
    label: '📱 Cân bằng',
    shortLabel: 'Cân bằng',
    atlasSize: 2048,
    maxDpr: 1.25,
    shadows: false,
    shadowSize: 1024,
    aniso: 2,
    toneMapping: false,
    vramNote: '~21 MB • DPR ≤1.25x • Atlas 2K • 0 bóng đổ (mượt 60–120 FPS)'
  },
  ultra: {
    id: 'ultra',
    label: '✨ Sắc nét',
    shortLabel: 'Sắc nét',
    atlasSize: 4096,
    maxDpr: 2.0,
    shadows: true,
    shadowSize: 1024,
    aniso: 8,
    toneMapping: true,
    vramNote: '~85 MB • DPR ≤2x • Atlas 4K • Bóng đổ nhẹ (PC / flagship)'
  }
};

const STORAGE_GPU_KEY = 'vxdt_gpu_preset';

function detectInitialGraphicsPreset() {
  try {
    const params = new URLSearchParams(window.location.search);
    const gpuParam = params.get('gpu');
    if (gpuParam && GRAPHICS_PRESETS[gpuParam]) return { preset: gpuParam, explicit: true };
    const saved = localStorage.getItem(STORAGE_GPU_KEY);
    if (saved && GRAPHICS_PRESETS[saved]) return { preset: saved, explicit: true };
    const isCoarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    if (
      window.innerWidth < 1024 ||
      isCoarse ||
      params.get('mobile') === '1' ||
      params.get('embed') === 'phone'
    ) {
      return { preset: 'mobile', explicit: false };
    }
  } catch (e) {}
  return { preset: 'ultra', explicit: false };
}

const initialGpuCfg = detectInitialGraphicsPreset();

let scene, camera, renderer, raycaster, mouse, sunLight;
let tileTopMesh = null;
let tileInstancedMesh = null;
let tileMetaList = [];
let playerTokens3D = [];
const tokenCacheById = new Map();
const lambertMatCache = new Map();
let floatingReactions = [];

let cameraAngle = Math.PI / 4;
let targetCameraAngle = Math.PI / 4;
let cameraZoom = 1.0;
let targetCameraZoom = 1.0;
let cameraMode = (window.__VXDT_FORCE_MOBILE__ || window.innerWidth < 1024) ? 'follow' : 'iso';

let currentPreset = initialGpuCfg.preset;
let currentAtlasSize = GRAPHICS_PRESETS[currentPreset].atlasSize;
let maxGpuTexSize = 4096;

let isDragging = false;
let prevMouse = { x: 0, y: 0 };
let lastHoverCheckAt = 0;
let lastHoveredSlot = -1;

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

let lastFrameTime = performance.now();
let perfLastSampleAt = performance.now();
let perfFrameCount = 0;
let perfCallback = null;

// Shared lightweight geometries for player tokens
let sharedTokenGeos = null;
function getSharedTokenGeos() {
  if (sharedTokenGeos) return sharedTokenGeos;
  sharedTokenGeos = {
    base: new THREE.CylinderGeometry(0.55, 0.68, 0.35, 14),
    body: new THREE.CylinderGeometry(0.32, 0.50, 1.1, 14),
    head: new THREE.SphereGeometry(0.42, 12, 10),
    halo: new THREE.RingGeometry(0.75, 0.98, 18)
  };
  return sharedTokenGeos;
}

function getLambertMat(colorHex, extra = {}) {
  const key = `${colorHex}_${extra.emissive || 0}`;
  if (lambertMatCache.has(key)) return lambertMatCache.get(key);
  const mat = new THREE.MeshLambertMaterial({ color: colorHex, ...extra });
  lambertMatCache.set(key, mat);
  return mat;
}

export function setPerfCallback(fn) {
  perfCallback = typeof fn === 'function' ? fn : null;
}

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

function drawTileLabel1024(ctx, tile, isOuter) {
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
}

function createTileAtlasTexture(requestedSize) {
  const preset = GRAPHICS_PRESETS[currentPreset] || GRAPHICS_PRESETS.mobile;
  const atlasSize = Math.min(requestedSize, maxGpuTexSize);
  const canvas = document.createElement('canvas');
  canvas.width = atlasSize;
  canvas.height = atlasSize;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, atlasSize, atlasSize);

  const cell = atlasSize / 8;
  const pad = Math.max(2, Math.round(cell * 0.02));
  const innerCell = cell - pad * 2;
  const scale = innerCell / 1024;

  tileMetaList.forEach((meta, slot) => {
    const col = slot % 8;
    const row = Math.floor(slot / 8);
    const hexColor = '#' + meta.tile.color.toString(16).padStart(6, '0');
    // Gutter bleed fill prevents mipmap bleeding across neighboring atlas tiles
    ctx.fillStyle = hexColor;
    ctx.fillRect(col * cell, row * cell, cell, cell);

    ctx.save();
    ctx.translate(col * cell + pad, row * cell + pad);
    ctx.scale(scale, scale);
    drawTileLabel1024(ctx, meta.tile, meta.track === 'OUTER');
    ctx.restore();
  });

  const tex = new THREE.CanvasTexture(canvas);
  const maxAniso = (renderer && renderer.capabilities) ? renderer.capabilities.getMaxAnisotropy() : 8;
  tex.anisotropy = Math.max(1, Math.min(preset.aniso, maxAniso));
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function rebuildTileAtlas(requestedSize) {
  if (!tileTopMesh || !tileTopMesh.material) return;
  const oldMap = tileTopMesh.material.map;
  tileTopMesh.material.map = createTileAtlasTexture(requestedSize);
  tileTopMesh.material.needsUpdate = true;
  if (oldMap && typeof oldMap.dispose === 'function') oldMap.dispose();
}

function disposeObject3D(obj) {
  if (!obj) return;
  obj.traverse(child => {
    if (child.geometry && typeof child.geometry.dispose === 'function') {
      const shared = sharedTokenGeos && Object.values(sharedTokenGeos).includes(child.geometry);
      if (!shared) child.geometry.dispose();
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
      ? '✨ 3D: Sắc nét'
      : currentPreset === 'eco'
        ? '🚀 3D: Siêu mượt'
        : '📱 3D: Cân bằng';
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
  const clampedAtlas = Math.min(preset.atlasSize, maxGpuTexSize);
  const prevAtlasSize = currentAtlasSize;
  const prevShadows = renderer?.shadowMap?.enabled;
  const prevTone = renderer?.toneMapping;

  currentPreset = preset.id;
  currentAtlasSize = clampedAtlas;

  if (persist) {
    try { localStorage.setItem(STORAGE_GPU_KEY, preset.id); } catch (e) {}
  }

  if (renderer) {
    const dpr = window.devicePixelRatio || 1;
    const targetPR = Math.min(dpr, preset.maxDpr);
    renderer.setPixelRatio(targetPR);
    renderer.setSize(window.innerWidth || 393, window.innerHeight || 852);

    const newTone = (preset.toneMapping && THREE.ACESFilmicToneMapping !== undefined)
      ? THREE.ACESFilmicToneMapping
      : THREE.NoToneMapping;
    renderer.toneMapping = newTone;
    renderer.toneMappingExposure = preset.toneMapping ? 1.22 : 1.0;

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
    if (prevShadows !== !!preset.shadows || prevTone !== newTone) {
      markSceneMaterialsDirty();
    }
  }

  if (prevAtlasSize !== currentAtlasSize && tileTopMesh) {
    rebuildTileAtlas(currentAtlasSize);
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

function createNameSpriteMaterial(p, isActive, myPlayerId) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 80;
  const ctx = canvas.getContext('2d');

  const hexColor = '#' + (p.color || 0x38bdf8).toString(16).padStart(6, '0');
  ctx.fillStyle = isActive ? '#f59e0b' : 'rgba(15, 23, 42, 0.92)';
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(8, 8, 240, 64, 24);
  else ctx.fillRect(8, 8, 240, 64);
  ctx.fill();

  ctx.lineWidth = 5;
  ctx.strokeStyle = isActive ? '#ffffff' : hexColor;
  ctx.stroke();

  ctx.fillStyle = isActive ? '#0f172a' : '#ffffff';
  ctx.font = '800 25px "Be Vietnam Pro", -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const label = p.id === myPlayerId
    ? `${p.avatar} BẠN (${p.name.slice(0, 10)})`
    : `${p.avatar} ${p.name.slice(0, 15)}`;
  ctx.fillText(label, 128, 40);

  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
}

function buildVietnameseDioramaProps() {
  const dioramaGroup = new THREE.Group();
  const dummy = new THREE.Object3D();

  // 6 shophouses batched into 3 InstancedMeshes (body, shutter, roof)
  const houseConfigs = [
    { x: -6.5, z: -6.5, w: 2.2, h: 3.4, d: 2.2, wall: 0xfde047, roof: 0xdc2626 },
    { x: -4.1, z: -6.5, w: 2.0, h: 4.2, d: 2.2, wall: 0xfef08a, roof: 0x0284c7 },
    { x: -1.8, z: -6.5, w: 2.2, h: 3.0, d: 2.2, wall: 0xfdba74, roof: 0xdc2626 },
    { x: -6.5, z: -3.8, w: 2.2, h: 3.8, d: 2.0, wall: 0xfde047, roof: 0x16a34a },
    { x:  5.8, z:  5.8, w: 2.4, h: 3.5, d: 2.2, wall: 0xfde68a, roof: 0xdc2626 },
    { x:  3.2, z:  5.8, w: 2.1, h: 4.4, d: 2.2, wall: 0xfed7aa, roof: 0xea580c }
  ];

  const bodiesInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshLambertMaterial({ color: 0xffffff }),
    houseConfigs.length
  );
  const shuttersInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    getLambertMat(0x15803d),
    houseConfigs.length
  );
  const roofsInst = new THREE.InstancedMesh(
    new THREE.ConeGeometry(0.82, 1.1, 4),
    new THREE.MeshLambertMaterial({ color: 0xffffff }),
    houseConfigs.length
  );

  houseConfigs.forEach((hc, i) => {
    dummy.position.set(hc.x, hc.h / 2 + 0.35, hc.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(hc.w, hc.h, hc.d);
    dummy.updateMatrix();
    bodiesInst.setMatrixAt(i, dummy.matrix);
    bodiesInst.setColorAt(i, new THREE.Color(hc.wall));

    dummy.position.set(hc.x, hc.h * 0.62 + 0.35, hc.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(hc.w * 0.6, 0.9, hc.d + 0.08);
    dummy.updateMatrix();
    shuttersInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(hc.x, hc.h + 0.9, hc.z);
    dummy.rotation.set(0, Math.PI / 4, 0);
    dummy.scale.set(hc.w, 1, hc.w);
    dummy.updateMatrix();
    roofsInst.setMatrixAt(i, dummy.matrix);
    roofsInst.setColorAt(i, new THREE.Color(hc.roof));
  });

  bodiesInst.instanceMatrix.needsUpdate = true;
  if (bodiesInst.instanceColor) bodiesInst.instanceColor.needsUpdate = true;
  bodiesInst.castShadow = true;
  bodiesInst.receiveShadow = true;
  bodiesInst.matrixAutoUpdate = false;

  shuttersInst.instanceMatrix.needsUpdate = true;
  shuttersInst.castShadow = false;
  shuttersInst.matrixAutoUpdate = false;

  roofsInst.instanceMatrix.needsUpdate = true;
  if (roofsInst.instanceColor) roofsInst.instanceColor.needsUpdate = true;
  roofsInst.castShadow = true;
  roofsInst.matrixAutoUpdate = false;

  dioramaGroup.add(bodiesInst, shuttersInst, roofsInst);

  // Cho Ben Thanh Market Centerpiece
  const marketHall = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.2, 5.2), getLambertMat(0xfde68a));
  marketHall.position.set(0, 1.45, 0);
  marketHall.castShadow = true;
  marketHall.matrixAutoUpdate = false;
  marketHall.updateMatrix();
  dioramaGroup.add(marketHall);

  const marketRoof = new THREE.Mesh(new THREE.ConeGeometry(4.2, 1.6, 4), getLambertMat(0xb91c1c));
  marketRoof.position.set(0, 3.35, 0);
  marketRoof.rotation.y = Math.PI / 4;
  marketRoof.matrixAutoUpdate = false;
  marketRoof.updateMatrix();
  dioramaGroup.add(marketRoof);

  const clockTower = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.6, 1.7), getLambertMat(0xfef3c7));
  clockTower.position.set(0, 3.4, 2.1);
  clockTower.castShadow = true;
  clockTower.matrixAutoUpdate = false;
  clockTower.updateMatrix();
  dioramaGroup.add(clockTower);

  const towerRoof = new THREE.Mesh(new THREE.ConeGeometry(1.4, 1.1, 4), getLambertMat(0x991b1b));
  towerRoof.position.set(0, 5.25, 2.1);
  towerRoof.rotation.y = Math.PI / 4;
  towerRoof.matrixAutoUpdate = false;
  towerRoof.updateMatrix();
  dioramaGroup.add(towerRoof);

  // Bitexco-inspired skyscraper
  const sky1 = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.5, 7.5, 14), getLambertMat(0x38bdf8));
  sky1.position.set(6.0, 4.1, -5.8);
  sky1.castShadow = true;
  sky1.matrixAutoUpdate = false;
  sky1.updateMatrix();
  dioramaGroup.add(sky1);

  const helipad = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.2, 14), getLambertMat(0xf59e0b));
  helipad.position.set(4.8, 6.0, -5.8);
  helipad.matrixAutoUpdate = false;
  helipad.updateMatrix();
  dioramaGroup.add(helipad);

  // 6 trees batched into 2 InstancedMeshes
  const treePositions = [
    [-7.5, 4.5], [-4.5, 7.0], [7.2, -1.5], [-2.0, 6.8], [6.8, 2.0], [-7.2, 1.0]
  ];
  const trunksInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.18, 0.24, 1.1, 8),
    getLambertMat(0x78350f),
    treePositions.length
  );
  const foliageInst = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.95, 10, 8),
    getLambertMat(0x16a34a),
    treePositions.length
  );

  treePositions.forEach(([tx, tz], i) => {
    dummy.position.set(tx, 0.85, tz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    trunksInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 1.9, tz);
    dummy.updateMatrix();
    foliageInst.setMatrixAt(i, dummy.matrix);
  });

  trunksInst.instanceMatrix.needsUpdate = true;
  trunksInst.castShadow = false;
  trunksInst.matrixAutoUpdate = false;

  foliageInst.instanceMatrix.needsUpdate = true;
  foliageInst.castShadow = true;
  foliageInst.matrixAutoUpdate = false;

  dioramaGroup.add(trunksInst, foliageInst);
  dioramaGroup.matrixAutoUpdate = false;
  dioramaGroup.updateMatrix();
  scene.add(dioramaGroup);
}

function build3DBoardDiorama() {
  tileMetaList = [];

  const waterMesh = new THREE.Mesh(new THREE.CylinderGeometry(36, 36, 0.4, 48), getLambertMat(0x0369a1));
  waterMesh.position.set(0, -0.55, 0);
  waterMesh.receiveShadow = true;
  waterMesh.matrixAutoUpdate = false;
  waterMesh.updateMatrix();
  scene.add(waterMesh);

  const outerBase = new THREE.Mesh(new THREE.BoxGeometry(45.5, 0.5, 45.5), getLambertMat(0x1e293b));
  outerBase.position.set(0, -0.25, 0);
  outerBase.receiveShadow = true;
  outerBase.matrixAutoUpdate = false;
  outerBase.updateMatrix();
  scene.add(outerBase);

  const canal = new THREE.Mesh(new THREE.BoxGeometry(34.2, 0.55, 34.2), getLambertMat(0x0284c7));
  canal.position.set(0, -0.18, 0);
  canal.matrixAutoUpdate = false;
  canal.updateMatrix();
  scene.add(canal);

  const innerBase = new THREE.Mesh(new THREE.BoxGeometry(28.8, 0.65, 28.8), getLambertMat(0x78350f));
  innerBase.position.set(0, -0.1, 0);
  innerBase.receiveShadow = true;
  innerBase.matrixAutoUpdate = false;
  innerBase.updateMatrix();
  scene.add(innerBase);

  const courtyard = new THREE.Mesh(new THREE.BoxGeometry(21.2, 0.7, 21.2), getLambertMat(0xfef3c7));
  courtyard.position.set(0, -0.02, 0);
  courtyard.receiveShadow = true;
  courtyard.matrixAutoUpdate = false;
  courtyard.updateMatrix();
  scene.add(courtyard);

  // Collect all 60 tiles metadata (36 inner + 24 outer)
  INNER_TRACK_TILES.forEach(tile => {
    const pos = getInnerTileCoords(tile.idx);
    const isCorner = (tile.idx % 9 === 0);
    const w = isCorner ? 2.65 : 2.35;
    const h = isCorner ? 0.55 : 0.42;
    const yBaseOffset = 0.2;
    tileMetaList.push({
      tile,
      track: 'INNER',
      x: pos.x,
      z: pos.z,
      w,
      h,
      yCenter: yBaseOffset + h / 2,
      yTop: yBaseOffset + h,
      sideColor: tile.color
    });
  });

  OUTER_TRACK_TILES.forEach(tile => {
    const pos = getOuterTileCoords(tile.idx);
    const isDream = tile.type === 'FT_DREAM';
    const w = isDream ? 3.8 : 3.2;
    const h = isDream ? 0.75 : 0.52;
    const yBaseOffset = 0.05;
    tileMetaList.push({
      tile,
      track: 'OUTER',
      x: pos.x,
      z: pos.z,
      w,
      h,
      yCenter: yBaseOffset + h / 2,
      yTop: yBaseOffset + h,
      sideColor: isDream ? 0xf59e0b : 0x0284c7
    });
  });

  // 1 draw call: InstancedMesh for all 60 tile bodies
  tileInstancedMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshLambertMaterial({ color: 0xffffff }),
    tileMetaList.length
  );
  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();

  // 1 draw call: Single merged BufferGeometry + 8x8 Atlas Texture for all 60 top faces
  const count = tileMetaList.length;
  const positions = new Float32Array(count * 6 * 3);
  const normals = new Float32Array(count * 6 * 3);
  const uvs = new Float32Array(count * 6 * 2);
  const uvPad = 0.022;

  tileMetaList.forEach((m, i) => {
    dummy.position.set(m.x, m.yCenter, m.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(m.w, m.h, m.w);
    dummy.updateMatrix();
    tileInstancedMesh.setMatrixAt(i, dummy.matrix);
    tmpColor.setHex(m.sideColor);
    tileInstancedMesh.setColorAt(i, tmpColor);

    const hw = m.w * 0.5;
    const x0 = m.x - hw;
    const x1 = m.x + hw;
    const z0 = m.z - hw;
    const z1 = m.z + hw;
    const y = m.yTop + 0.014;

    const col = i % 8;
    const row = Math.floor(i / 8);
    const u0 = (col + uvPad) / 8;
    const u1 = (col + 1 - uvPad) / 8;
    const vTop = 1 - (row + uvPad) / 8;
    const vBot = 1 - (row + 1 - uvPad) / 8;

    const pBase = i * 18;
    // Tri 1: TL -> BL -> BR (CCW looking from +Y)
    positions[pBase + 0] = x0; positions[pBase + 1] = y; positions[pBase + 2] = z0;
    positions[pBase + 3] = x0; positions[pBase + 4] = y; positions[pBase + 5] = z1;
    positions[pBase + 6] = x1; positions[pBase + 7] = y; positions[pBase + 8] = z1;
    // Tri 2: TL -> BR -> TR
    positions[pBase + 9] = x0; positions[pBase + 10] = y; positions[pBase + 11] = z0;
    positions[pBase + 12] = x1; positions[pBase + 13] = y; positions[pBase + 14] = z1;
    positions[pBase + 15] = x1; positions[pBase + 16] = y; positions[pBase + 17] = z0;

    for (let v = 0; v < 6; v++) {
      normals[pBase + v * 3] = 0;
      normals[pBase + v * 3 + 1] = 1;
      normals[pBase + v * 3 + 2] = 0;
    }

    const uBase = i * 12;
    uvs[uBase + 0] = u0; uvs[uBase + 1] = vTop;
    uvs[uBase + 2] = u0; uvs[uBase + 3] = vBot;
    uvs[uBase + 4] = u1; uvs[uBase + 5] = vBot;
    uvs[uBase + 6] = u0; uvs[uBase + 7] = vTop;
    uvs[uBase + 8] = u1; uvs[uBase + 9] = vBot;
    uvs[uBase + 10] = u1; uvs[uBase + 11] = vTop;
  });

  tileInstancedMesh.instanceMatrix.needsUpdate = true;
  if (tileInstancedMesh.instanceColor) tileInstancedMesh.instanceColor.needsUpdate = true;
  tileInstancedMesh.castShadow = false;
  tileInstancedMesh.receiveShadow = true;
  tileInstancedMesh.frustumCulled = false;
  tileInstancedMesh.matrixAutoUpdate = false;
  scene.add(tileInstancedMesh);

  const topGeo = new THREE.BufferGeometry();
  topGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  topGeo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  topGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));

  const atlasTex = createTileAtlasTexture(currentAtlasSize);
  tileTopMesh = new THREE.Mesh(
    topGeo,
    new THREE.MeshLambertMaterial({ map: atlasTex, color: 0xffffff })
  );
  tileTopMesh.castShadow = false;
  tileTopMesh.receiveShadow = true;
  tileTopMesh.frustumCulled = false;
  tileTopMesh.matrixAutoUpdate = false;
  scene.add(tileTopMesh);

  buildVietnameseDioramaProps();
}

function hideTileTooltip() {
  if (tooltipAutoHideTimer) {
    clearTimeout(tooltipAutoHideTimer);
    tooltipAutoHideTimer = null;
  }
  lastHoveredSlot = -1;
  document.getElementById('tile-tooltip')?.classList.add('hidden');
}

function inspectTileAt(clientX, clientY, fromTap = false) {
  if (!raycaster || !camera || !tileInstancedMesh) return;
  const w = window.innerWidth || 1;
  const h = window.innerHeight || 1;
  mouse.x = (clientX / w) * 2 - 1;
  mouse.y = -(clientY / h) * 2 + 1;
  raycaster.setFromCamera(mouse, camera);
  const intersects = raycaster.intersectObject(tileInstancedMesh, false);
  const tooltip = document.getElementById('tile-tooltip');
  if (!tooltip) return;

  if (intersects.length > 0 && intersects[0].instanceId !== undefined) {
    const slot = intersects[0].instanceId;
    const meta = tileMetaList[slot];
    if (!meta) return;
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

    if (slot !== lastHoveredSlot || fromTap) {
      lastHoveredSlot = slot;
      const { tile, track } = meta;
      document.getElementById('tt-title').textContent = `${tile.icon} ${tile.name} (Ô #${tile.idx + 1})`;
      document.getElementById('tt-track').textContent = track === 'OUTER' ? '🌟 Vòng ngoài: Đường Cao Tốc Tự Do' : '🏙️ Vòng trong: Vòng Xoáy Cơm Áo';
      document.getElementById('tt-desc').textContent = tile.desc;
    }

    if (tooltipAutoHideTimer) {
      clearTimeout(tooltipAutoHideTimer);
      tooltipAutoHideTimer = null;
    }
    if (fromTap) {
      tooltipAutoHideTimer = setTimeout(() => {
        tooltip.classList.add('hidden');
        lastHoveredSlot = -1;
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
    hideTileTooltip();
  });
  window.addEventListener('mouseup', () => { isDragging = false; });
  window.addEventListener('mousemove', (e) => {
    const now = performance.now();
    if (now - lastTouchAt < 500) return;
    if (isDragging) {
      const dx = e.clientX - prevMouse.x;
      targetCameraAngle -= dx * 0.0065;
      prevMouse = { x: e.clientX, y: e.clientY };
      return;
    }
    if (now - lastHoverCheckAt >= 50) {
      lastHoverCheckAt = now;
      inspectTileAt(e.clientX, e.clientY, false);
    }
  });
  dom.addEventListener('wheel', (e) => {
    targetCameraZoom = Math.min(2.2, Math.max(0.55, targetCameraZoom + e.deltaY * 0.0008));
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
      targetCameraAngle -= dx * 0.0085;
      prevMouse = { x: t.clientX, y: t.clientY };
      e.preventDefault();
    } else if (touchMode === 'pinch' && e.touches.length === 2) {
      const t0 = e.touches[0];
      const t1 = e.touches[1];
      const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
      if (prevPinchDist > 10 && dist > 10) {
        targetCameraZoom = Math.min(2.2, Math.max(0.55, targetCameraZoom * (prevPinchDist / Math.max(10, dist))));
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

function detectSoftwareWebGL(gl) {
  try {
    if (!gl) return false;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const str = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '').toLowerCase();
    return /swiftshader|llvmpipe|basic render driver|software/.test(str);
  } catch (e) {
    return false;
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
    alpha: false,
    stencil: false,
    preserveDrawingBuffer: false,
    powerPreference: 'high-performance',
    precision: currentPreset === 'eco' ? 'mediump' : 'highp'
  });

  maxGpuTexSize = renderer.capabilities?.maxTextureSize || 4096;

  if (!initialGpuCfg.explicit && detectSoftwareWebGL(renderer.getContext())) {
    currentPreset = 'eco';
  }

  const activePreset = GRAPHICS_PRESETS[currentPreset] || GRAPHICS_PRESETS.mobile;
  currentAtlasSize = Math.min(activePreset.atlasSize, maxGpuTexSize);

  renderer.setSize(window.innerWidth || 393, window.innerHeight || 852);
  const dpr = window.devicePixelRatio || 1;
  renderer.setPixelRatio(Math.min(dpr, activePreset.maxDpr));

  if (activePreset.toneMapping && THREE.ACESFilmicToneMapping !== undefined) {
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22;
  } else {
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.toneMappingExposure = 1.0;
  }
  renderer.shadowMap.enabled = !!activePreset.shadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;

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

  // Balanced lighting for MeshLambertMaterial
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.46);
  scene.add(ambientLight);

  const hemiLight = new THREE.HemisphereLight(0xfff7ed, 0x1e293b, 0.16);
  scene.add(hemiLight);

  sunLight = new THREE.DirectionalLight(0xfff3c4, 0.44);
  sunLight.position.set(28, 45, 24);
  sunLight.castShadow = !!activePreset.shadows;
  sunLight.shadow.mapSize.width = activePreset.shadowSize;
  sunLight.shadow.mapSize.height = activePreset.shadowSize;
  sunLight.shadow.camera.near = 5;
  sunLight.shadow.camera.far = 120;
  const d = 35;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.16);
  rimLight.position.set(-30, 20, -25);
  scene.add(rimLight);

  build3DBoardDiorama();
  setupMouseControls();
  setupTouchControls();
  syncGraphicsButtonsUI();

  window.addEventListener('resize', updateCameraProjection);

  lastFrameTime = performance.now();
  perfLastSampleAt = lastFrameTime;
  requestAnimationFrame(animate3D);
}

export function sync3DTokens(players, currentPlayerIndex, myPlayerId) {
  if (!scene || !players) return;
  latestPlayers = players;
  latestCurrentIdx = currentPlayerIndex;
  latestMyPlayerId = myPlayerId;

  const geos = getSharedTokenGeos();
  const offsets = [
    { dx: -0.55, dz: -0.55 },
    { dx:  0.55, dz: -0.55 },
    { dx: -0.55, dz:  0.55 },
    { dx:  0.55, dz:  0.55 }
  ];

  const activeIds = new Set(players.map(p => p.id));
  for (const [id, entry] of tokenCacheById.entries()) {
    if (!activeIds.has(id)) {
      disposeObject3D(entry.group);
      scene.remove(entry.group);
      tokenCacheById.delete(id);
    }
  }

  playerTokens3D = [];

  players.forEach((p, idx) => {
    const isActive = idx === currentPlayerIndex;
    const labelKey = `${p.name}|${p.avatar}|${isActive}|${p.color || 0}|${p.id === myPlayerId}`;
    let entry = tokenCacheById.get(p.id);

    if (!entry) {
      const group = new THREE.Group();
      const bodyMat = getLambertMat(p.color || 0x38bdf8);

      const base = new THREE.Mesh(geos.base, bodyMat);
      base.castShadow = true;
      group.add(base);

      const body = new THREE.Mesh(geos.body, bodyMat);
      body.position.y = 0.7;
      body.castShadow = true;
      group.add(body);

      const head = new THREE.Mesh(geos.head, getLambertMat(0xffffff));
      head.position.y = 1.45;
      head.castShadow = true;
      group.add(head);

      const halo = new THREE.Mesh(
        geos.halo,
        new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
      );
      halo.rotation.x = Math.PI / 2;
      halo.position.y = -0.12;
      group.add(halo);

      const sprite = new THREE.Sprite(createNameSpriteMaterial(p, isActive, myPlayerId));
      sprite.scale.set(3.4, 1.06, 1);
      sprite.position.set(0, 2.35, 0);
      group.add(sprite);

      scene.add(group);
      entry = { group, halo, sprite, labelKey };
      tokenCacheById.set(p.id, entry);
    } else if (entry.labelKey !== labelKey) {
      const oldMat = entry.sprite.material;
      entry.sprite.material = createNameSpriteMaterial(p, isActive, myPlayerId);
      if (oldMat) {
        oldMat.map?.dispose();
        oldMat.dispose();
      }
      entry.labelKey = labelKey;
    }

    entry.halo.visible = isActive;

    const activeHop = hopAnimByPlayerId.get(p.id);
    if (activeHop && activeHop.curPos) {
      entry.group.position.set(activeHop.curPos.x, activeHop.curPos.y, activeHop.curPos.z);
    } else {
      const coord = getTileCoord(p.track, p.pos);
      const off = offsets[idx % 4];
      const yBase = p.track === 'OUTER' ? 0.85 : 0.92;
      entry.group.position.set(coord.x + off.dx, yBase, coord.z + off.dz);
    }

    playerTokens3D.push(entry.group);
  });
}

function finishHop(playerId, hop) {
  if (!hop || hop.doneCalled) return;
  hop.doneCalled = true;
  if (hop.fallbackTimer) {
    clearTimeout(hop.fallbackTimer);
    hop.fallbackTimer = null;
  }
  const tok = tokenCacheById.get(playerId)?.group;
  if (tok) tok.rotation.z = 0;
  hopAnimByPlayerId.delete(playerId);
  if (typeof hop.onDone === 'function') hop.onDone();
}

export function playStepPathAnimation(anim, stepDelayMs, onDone) {
  if (!anim || !anim.stepPath || anim.stepPath.length === 0) {
    if (onDone) onDone();
    return;
  }

  const prevHop = hopAnimByPlayerId.get(anim.playerId);
  if (prevHop) finishHop(anim.playerId, prevHop);

  const offsets = [
    { dx: -0.55, dz: -0.55 },
    { dx:  0.55, dz: -0.55 },
    { dx: -0.55, dz:  0.55 },
    { dx:  0.55, dz:  0.55 }
  ];
  const off = offsets[(anim.playerIndex || 0) % 4];
  const safeDelay = Math.max(20, stepDelayMs);
  const steps = [];
  let prevTrack = anim.startTrack;
  let prevPos = anim.startPos;

  anim.stepPath.forEach(target => {
    const fromC = getTileCoord(prevTrack, prevPos);
    const toC = getTileCoord(target.track, target.pos);
    prevTrack = target.track;
    prevPos = target.pos;
    steps.push({
      fromX: fromC.x + off.dx,
      fromZ: fromC.z + off.dz,
      toX: toC.x + off.dx,
      toZ: toC.z + off.dz,
      yBase: target.track === 'OUTER' ? 0.85 : 0.92
    });
  });

  const totalMs = steps.length * safeDelay;
  const hopObj = {
    steps,
    stepDelayMs: safeDelay,
    totalMs,
    startTime: performance.now(),
    lastStepIdx: -1,
    curPos: null,
    onDone,
    doneCalled: false,
    fallbackTimer: null
  };

  // Fallback ensures animation completes even if browser tab is backgrounded
  hopObj.fallbackTimer = setTimeout(() => {
    finishHop(anim.playerId, hopObj);
  }, totalMs + 250);

  hopAnimByPlayerId.set(anim.playerId, hopObj);
}

export function spawn3DEmojiReaction(playerIndex, emoji) {
  if (!scene || !playerTokens3D[playerIndex]) return;
  const tok = playerTokens3D[playerIndex];

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.beginPath();
  ctx.arc(64, 64, 54, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#facc15';
  ctx.stroke();
  ctx.font = '66px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(emoji, 64, 68);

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
    quickBtn.textContent = mode === 'follow' ? '🗺️ Toàn bàn' : '🏃 Theo chân';
    quickBtn.title = mode === 'follow' ? 'Chuyển góc Toàn bàn' : 'Chuyển góc Theo chân';
  }
}

export function toggleMobileCameraMode() {
  const next = cameraMode === 'follow' ? 'iso' : 'follow';
  setCameraMode(next);
  return next;
}

export function cycleCameraMode() {
  const order = ['iso', 'follow', 'top'];
  const next = order[(order.indexOf(cameraMode) + 1) % order.length];
  setCameraMode(next);
  return next;
}

function animate3D(now) {
  if (!renderer || !scene || !camera) return;
  requestAnimationFrame(animate3D);

  const curNow = typeof now === 'number' ? now : performance.now();
  const dt = Math.min(0.05, Math.max(0.001, (curNow - lastFrameTime) * 0.001));
  lastFrameTime = curNow;

  // Resolve completed hop animations even when tab is hidden
  for (const [pid, hop] of hopAnimByPlayerId.entries()) {
    const elapsed = curNow - hop.startTime;
    if (elapsed >= hop.totalMs) {
      finishHop(pid, hop);
    }
  }

  if (document.hidden) return;

  const t = curNow * 0.001;

  latestPlayers.forEach((pl, idx) => {
    const tok = playerTokens3D[idx];
    if (!tok) return;
    const hop = hopAnimByPlayerId.get(pl.id);
    const yBase = pl.track === 'OUTER' ? 0.85 : 0.92;

    if (hop) {
      const elapsed = curNow - hop.startTime;
      const stepIdx = Math.min(hop.steps.length - 1, Math.max(0, Math.floor(elapsed / hop.stepDelayMs)));
      if (stepIdx > hop.lastStepIdx) {
        hop.lastStepIdx = stepIdx;
        playTone(400 + (stepIdx + 1) * 35, 0.06, 'sine', 0.09);
      }
      const step = hop.steps[stepIdx];
      const stepElapsed = elapsed - stepIdx * hop.stepDelayMs;
      const prog = Math.min(1, Math.max(0, stepElapsed / hop.stepDelayMs));
      const smooth = prog * prog * (3 - 2 * prog);
      const curX = step.fromX + (step.toX - step.fromX) * smooth;
      const curZ = step.fromZ + (step.toZ - step.fromZ) * smooth;
      const hopY = step.yBase + Math.sin(prog * Math.PI) * 1.45;
      tok.position.set(curX, hopY, curZ);
      tok.rotation.z = Math.sin(prog * Math.PI * 2) * 0.14;
      hop.curPos = { x: curX, y: hopY, z: curZ };
    } else if (idx === latestCurrentIdx) {
      tok.position.y = yBase + Math.abs(Math.sin(t * 4.2)) * 0.38;
    }
  });

  for (let i = floatingReactions.length - 1; i >= 0; i--) {
    const fr = floatingReactions[i];
    const prog = (curNow - fr.startTime) / fr.duration;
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

  // Frame-rate independent camera smoothing
  const camAlpha = 1 - Math.exp(-16 * dt);
  cameraAngle += (targetCameraAngle - cameraAngle) * camAlpha;
  cameraZoom += (targetCameraZoom - cameraZoom) * camAlpha;

  const aspect = camera.aspect || 1;
  const tanHalfV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const tanHalfH = Math.max(0.1, tanHalfV * aspect);
  const isoBoost = aspect < 1.1
    ? Math.min(2.3, Math.max(1.0, (22 / tanHalfH) / 45.8))
    : ((window.innerHeight || 800) < 460 ? 1.12 : 1.0);

  if (cameraMode === 'iso' || (cameraMode === 'follow' && !playerTokens3D[latestCurrentIdx])) {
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
    const followBoost = aspect < 1
      ? Math.min(1.42, Math.max(1.0, isoBoost * 0.62))
      : Math.min(1.5, Math.max(1.0, isoBoost * 0.68));
    const radius = (aspect < 1 ? 13.5 : 14) * followBoost * cameraZoom;
    const height = (aspect < 1 ? 12.5 : 12) * followBoost * cameraZoom;
    const followAlpha = 1 - Math.exp(-6 * dt);
    camera.position.x += (targetX + Math.cos(cameraAngle) * radius - camera.position.x) * followAlpha;
    camera.position.z += (targetZ + Math.sin(cameraAngle) * radius - camera.position.z) * followAlpha;
    camera.position.y += (height - camera.position.y) * followAlpha;
    camera.lookAt(targetX, 1.0, targetZ);
  }

  renderer.render(scene, camera);

  // Live FPS / Frame-time / Draw Calls sampling
  perfFrameCount++;
  const sampleElapsed = curNow - perfLastSampleAt;
  if (sampleElapsed >= 500) {
    if (perfCallback) {
      const fps = Math.round((perfFrameCount * 1000) / sampleElapsed);
      const frameMs = +(sampleElapsed / Math.max(1, perfFrameCount)).toFixed(1);
      const drawCalls = renderer.info?.render?.calls || 0;
      perfCallback({ fps, frameMs, drawCalls, preset: currentPreset });
    }
    perfFrameCount = 0;
    perfLastSampleAt = curNow;
  }
}
