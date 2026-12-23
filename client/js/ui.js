import {
  INNER_TRACK_TILES,
  OUTER_TRACK_TILES,
  QUICK_CHATS,
  REACTION_EMOJIS,
  getChildConfigForProf
} from '/shared/constants.js';
import {
  getGoldPricePerChi,
  getAssetMarketValue,
  getAssetAttachedDebt,
  getAssetNetEquity,
  getBankLoanPromoRate,
  getBankLoanFloatingRate,
  getDebtMonthlyPayment,
  computeFinancials
} from '/shared/financials.js';

let topHudCollapsed = false;
let leftSidebarCollapsed = false;
let rightSidebarCollapsed = false;
let rightSidebarWide = false;
let diceDockCollapsed = false;
let activeRightTab = 'ledger';
let chatOpen = false;
let activeMobileSheet = null;
let lastPlayersSig = '';
let lastLogsSig = '';
let lastMarketSig = '';
let savedSavInputVal = '';

function renderSideHustleSegments(months, active) {
  const m = Math.max(0, Math.min(6, Number(months || 0)));
  let html = '<div class="flex items-center gap-1" role="progressbar" aria-valuemin="0" aria-valuemax="6" aria-valuenow="' + m + '">';
  for (let i = 0; i < 6; i++) {
    let cls = 'bg-slate-800 border border-slate-700/80';
    if (i < m) {
      if (m >= 5 && active) cls = 'bg-rose-400';
      else if (m >= 4) cls = 'bg-amber-400';
      else cls = active ? 'bg-emerald-400' : 'bg-purple-400/80';
    }
    html += `<span class="h-1.5 flex-1 rounded-full transition-colors ${cls}"></span>`;
  }
  html += '</div>';
  return html;
}

export function isMobileLayout() {
  return !!(window.__VXDT_FORCE_MOBILE__ || window.innerWidth < 1024);
}

export function updateLayoutMode() {
  const mobile = isMobileLayout();
  const wasMobile = document.body.classList.contains('mobile-ui');
  document.body.classList.toggle('mobile-ui', mobile);
  if (wasMobile && !mobile) {
    closeMobileSheet();
    closeMobileMacroPopover();
    document.getElementById('left-sidebar-panel')?.classList.toggle('hidden', leftSidebarCollapsed);
    document.getElementById('right-sidebar-panel')?.classList.toggle('hidden', rightSidebarCollapsed);
    document.getElementById('chat-drawer')?.classList.toggle('hidden', !chatOpen);
  }
  syncHudAndSidebarPositions();
  return mobile;
}

export function syncHudAndSidebarPositions() {
  if (document.body.classList.contains('mobile-ui')) {
    ['left-sidebar-panel', 'right-sidebar-panel', 'btn-reopen-left', 'btn-reopen-right'].forEach(id => {
      const el = document.getElementById(id);
      if (el && el.style) el.style.top = '';
    });
    return;
  }
  const header = document.getElementById('top-hud-header');
  if (!header || typeof header.getBoundingClientRect !== 'function') return;
  const rect = header.getBoundingClientRect();
  if (!rect || !rect.height) return;
  const safeTopPx = Math.max(54, Math.ceil(rect.bottom) + 6) + 'px';
  ['left-sidebar-panel', 'right-sidebar-panel', 'btn-reopen-left', 'btn-reopen-right'].forEach(id => {
    const el = document.getElementById(id);
    if (el && el.style) el.style.top = safeTopPx;
  });
}

export function copyTextWithFeedback(text, onSuccess) {
  const val = String(text ?? '');
  if (!val) return;
  const done = () => {
    if (typeof onSuccess === 'function') onSuccess();
  };
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    navigator.clipboard.writeText(val).then(done).catch(() => {
      fallbackCopyText(val, done);
    });
  } else {
    fallbackCopyText(val, done);
  }
}

function fallbackCopyText(text, done) {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    done();
  } catch (e) {}
}

function getMobileSheetMap() {
  return {
    ledger: {
      el: document.getElementById('right-sidebar-panel'),
      nav: document.getElementById('m-nav-ledger')
    },
    board: {
      el: document.getElementById('left-sidebar-panel'),
      nav: document.getElementById('m-nav-board')
    },
    chat: {
      el: document.getElementById('chat-drawer'),
      nav: document.getElementById('m-nav-board')
    },
    menu: {
      el: document.getElementById('mobile-menu-sheet'),
      nav: document.getElementById('m-btn-settings')
    }
  };
}

function markChatRead() {
  ['chat-unread-badge', 'm-chat-unread-badge'].forEach(id => {
    const b = document.getElementById(id);
    if (b) {
      b.textContent = '0';
      b.classList.add('hidden');
    }
  });
}

export function closeMobileMacroPopover() {
  document.getElementById('mobile-macro-popover')?.classList.add('hidden');
}

export function toggleMobileMacroPopover() {
  const pop = document.getElementById('mobile-macro-popover');
  if (!pop) return;
  const willOpen = pop.classList.contains('hidden');
  if (willOpen) closeMobileSheet();
  pop.classList.toggle('hidden', !willOpen);
}

export function closeMobileSheet() {
  activeMobileSheet = null;
  const map = getMobileSheetMap();
  Object.values(map).forEach(({ el, nav }) => {
    if (el) {
      el.classList.remove('mobile-sheet-open');
      el.style.transform = '';
      el.style.transition = '';
    }
    if (nav) nav.classList.remove('m-nav-active');
  });
  document.getElementById('mobile-sheet-backdrop')?.classList.add('hidden');
}

export function openMobileSheet(name) {
  const map = getMobileSheetMap();
  if (!map[name] || !map[name].el) return;
  closeMobileMacroPopover();
  Object.entries(map).forEach(([k, { el, nav }]) => {
    if (k === name) {
      if (el) {
        el.classList.remove('hidden');
        el.style.transform = '';
        el.style.transition = '';
        el.classList.add('mobile-sheet-open');
      }
      if (nav) nav.classList.add('m-nav-active');
    } else {
      if (el) {
        el.classList.remove('mobile-sheet-open');
        el.style.transform = '';
      }
      if (nav) nav.classList.remove('m-nav-active');
    }
  });
  activeMobileSheet = name;
  document.getElementById('mobile-sheet-backdrop')?.classList.remove('hidden');
  if (name === 'chat') {
    markChatRead();
    const list = document.getElementById('chat-messages-list');
    if (list) list.scrollTop = list.scrollHeight;
  }
}

export function toggleMobileSheet(name) {
  if (activeMobileSheet === name) closeMobileSheet();
  else openMobileSheet(name);
}

export function initMobileSheets() {
  const backdrop = document.getElementById('mobile-sheet-backdrop');
  if (backdrop) {
    backdrop.addEventListener('click', closeMobileSheet);
  }
  document.querySelectorAll('[data-close-sheet]').forEach(btn => {
    btn.addEventListener('click', closeMobileSheet);
  });

  document.querySelectorAll('.sheet-drag-handle').forEach(handle => {
    const sheetKey = handle.getAttribute('data-sheet-handle');
    let startY = 0;
    let curDy = 0;
    let dragging = false;

    const getSheetEl = () => getMobileSheetMap()[sheetKey]?.el;

    handle.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1) return;
      const sheetEl = getSheetEl();
      if (!sheetEl) return;
      startY = e.touches[0].clientY;
      curDy = 0;
      dragging = true;
      sheetEl.style.transition = 'none';
    }, { passive: true });

    handle.addEventListener('touchmove', (e) => {
      if (!dragging || e.touches.length !== 1) return;
      const sheetEl = getSheetEl();
      if (!sheetEl) return;
      const dy = Math.max(0, e.touches[0].clientY - startY);
      curDy = dy;
      sheetEl.style.transform = `translateY(${dy}px)`;
      e.preventDefault();
    }, { passive: false });

    const finishDrag = () => {
      if (!dragging) return;
      dragging = false;
      const sheetEl = getSheetEl();
      if (sheetEl) {
        sheetEl.style.transition = '';
      }
      if (curDy > 70) {
        closeMobileSheet();
      } else if (sheetEl) {
        sheetEl.style.transform = '';
      }
      curDy = 0;
    };

    handle.addEventListener('touchend', finishDrag, { passive: true });
    handle.addEventListener('touchcancel', finishDrag, { passive: true });
  });
}

export function toggleTopHud() {
  topHudCollapsed = !topHudCollapsed;
  const rightCard = document.getElementById('top-hud-right-card');
  const minCard = document.getElementById('top-hud-minimized');
  if (topHudCollapsed) {
    rightCard?.classList.add('hidden');
    minCard?.classList.remove('hidden');
  } else {
    rightCard?.classList.remove('hidden');
    minCard?.classList.add('hidden');
  }
  syncHudAndSidebarPositions();
}

export function toggleLeftSidebar() {
  leftSidebarCollapsed = !leftSidebarCollapsed;
  document.getElementById('left-sidebar-panel')?.classList.toggle('hidden', leftSidebarCollapsed);
  document.getElementById('btn-reopen-left')?.classList.toggle('hidden', !leftSidebarCollapsed);
  syncHudAndSidebarPositions();
}

export function toggleRightSidebar() {
  rightSidebarCollapsed = !rightSidebarCollapsed;
  document.getElementById('right-sidebar-panel')?.classList.toggle('hidden', rightSidebarCollapsed);
  document.getElementById('btn-reopen-right')?.classList.toggle('hidden', !rightSidebarCollapsed);
  syncHudAndSidebarPositions();
}

export function toggleRightPanelWidth() {
  rightSidebarWide = !rightSidebarWide;
  const panel = document.getElementById('right-sidebar-panel');
  const btn = document.getElementById('btn-expand-right');
  if (!panel || !btn) return;
  if (rightSidebarWide) {
    panel.classList.remove('w-72', 'sm:w-80', 'xl:w-96');
    panel.classList.add('w-[92vw]', 'sm:w-[460px]', 'xl:w-[520px]');
    btn.textContent = '↔ Chuẩn';
  } else {
    panel.classList.remove('w-[92vw]', 'sm:w-[460px]', 'xl:w-[520px]');
    panel.classList.add('w-72', 'sm:w-80', 'xl:w-96');
    btn.textContent = '↔ Rộng';
  }
}

export function toggleDiceDock() {
  diceDockCollapsed = !diceDockCollapsed;
  document.getElementById('dice-dock-expanded')?.classList.toggle('hidden', diceDockCollapsed);
  document.getElementById('dice-dock-minimized')?.classList.toggle('hidden', !diceDockCollapsed);
}

export function toggleSectionBody(targetId, btnEl) {
  const el = document.getElementById(targetId);
  if (!el) return;
  const isHidden = el.classList.toggle('hidden');
  if (btnEl) btnEl.textContent = isHidden ? '▸' : '▾';
}

export function switchRightTab(tab, state, handlers) {
  activeRightTab = tab;
  if (tab === 'market') lastMarketSig = '';
  ['ledger', 'assets', 'market'].forEach(t => {
    const btn = document.getElementById('tab-btn-' + t);
    const content = document.getElementById('tab-content-' + t);
    if (!btn || !content) return;
    if (t === tab) {
      btn.className = 'py-1.5 rounded-lg text-xs font-bold bg-amber-500 text-slate-950 transition shadow';
      content.classList.remove('hidden');
    } else {
      btn.className = 'py-1.5 rounded-lg text-xs font-bold text-slate-300 hover:text-white transition';
      content.classList.add('hidden');
    }
  });
  if (state) renderRightPanel(state, handlers);
}

export function showGameToast(msg, tone = 'amber') {
  const box = document.getElementById('banner-toast-container');
  if (!box) return;
  const colors = {
    amber: 'bg-slate-900/95 border-amber-400/60 text-amber-200',
    emerald: 'bg-slate-900/95 border-emerald-400/60 text-emerald-200',
    indigo: 'bg-slate-900/95 border-indigo-400/60 text-indigo-200',
    rose: 'bg-slate-900/95 border-rose-400/60 text-rose-200'
  };
  const el = document.createElement('div');
  el.className = `banner-toast fixed top-24 left-1/2 z-50 px-4 py-2.5 rounded-2xl border shadow-2xl text-xs font-bold max-w-md text-center ${colors[tone] || colors.amber}`;
  el.textContent = msg;
  box.appendChild(el);
  setTimeout(() => el.remove(), 4300);
}

export function updateTurnTimerUI(state) {
  const pill = document.getElementById('turn-timer-pill');
  const mPill = document.getElementById('m-turn-timer-pill');
  const specEl = document.getElementById('spectator-timer-span');
  const mSpecEl = document.getElementById('m-spectator-timer-span');

  if (!state.turnDeadlineAt || !state.game || state.game.turnState === 'GAME_OVER') {
    if (pill) pill.classList.add('hidden');
    if (mPill) mPill.classList.add('hidden');
    if (specEl) specEl.textContent = '';
    if (mSpecEl) mSpecEl.textContent = '';
    return;
  }

  const rem = Math.max(0, Math.ceil((state.turnDeadlineAt - Date.now()) / 1000));
  if (pill) {
    pill.classList.remove('hidden');
    pill.textContent = `⏱️ ${rem}s`;
    pill.className = `px-2 py-1 rounded-lg border text-[11px] font-extrabold ${rem <= 10 ? 'bg-rose-500/25 border-rose-400 text-rose-300 animate-pulse' : 'bg-slate-900 border-amber-500/40 text-amber-300'}`;
  }
  if (mPill) {
    mPill.classList.remove('hidden');
    mPill.textContent = `${rem}s`;
    mPill.className = `px-1.5 py-0.5 rounded-md text-[10px] font-black shrink-0 ${rem <= 10 ? 'bg-rose-500 text-white animate-pulse' : 'bg-slate-950/30 text-current'}`;
  }
  if (specEl) specEl.textContent = ` (${rem}s)`;
  if (mSpecEl) mSpecEl.textContent = ` (${rem}s)`;
}

export function updateAllUI(state, handlers) {
  const game = state.game;
  if (!game) return;
  const me = game.players.find(p => p.id === state.myPlayerId) || game.players[0];
  const fin = me.fin || computeFinancials(me, game);
  const activeP = game.players[game.currentPlayerIndex];
  const isMyTurn = activeP && activeP.id === me.id;

  // Room & Mode badges
  const roomBadge = document.getElementById('hud-room-code-pill');
  if (roomBadge && state.room) roomBadge.textContent = `Phòng ${state.room.code}`;
  const mMacroRoom = document.getElementById('m-macro-room');
  if (mMacroRoom && state.room) mMacroRoom.textContent = `Phòng ${state.room.code}`;
  const mMenuRoom = document.getElementById('m-menu-room-code');
  if (mMenuRoom && state.room) mMenuRoom.textContent = state.room.code;

  const modeStr = game.blitzMode ? '⚡ Nhanh 40th' : '🐢 Chuẩn 80th';
  const modePill = document.getElementById('hud-mode-pill');
  if (modePill) modePill.textContent = modeStr;
  const mModePill = document.getElementById('m-macro-mode');
  if (mModePill) mModePill.textContent = modeStr;

  // Connection badge (Desktop & Mobile)
  const connEl = document.getElementById('hud-conn-badge');
  if (connEl) {
    connEl.textContent = state.connected ? '🟢 Online' : '🔴 Mất mạng';
    connEl.className = `text-[10px] px-1.5 py-0.5 rounded font-bold border ${state.connected ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' : 'bg-rose-500/20 text-rose-300 border-rose-500/30'}`;
  }
  const mConnDot = document.getElementById('m-hud-conn-dot');
  if (mConnDot) {
    mConnDot.className = `absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-slate-950 ${state.connected ? 'bg-emerald-400' : 'bg-rose-500 animate-pulse'}`;
    mConnDot.title = state.connected ? 'Online' : 'Mất mạng';
  }

  const profTrackText = `${me.avatar} ${me.profName} • ${me.track === 'OUTER' ? '🌟 Đường Cao Tốc Tự Do' : '🏙️ Vòng Xoáy Cơm Áo'}`;
  document.getElementById('hud-prof-track').textContent = profTrackText;
  const mProfTrack = document.getElementById('m-hud-prof-track');
  if (mProfTrack) mProfTrack.textContent = profTrackText;

  if (me.track === 'OUTER') {
    const targetDelta = game.fastTrackWinDelta || 50;
    const gainP = +(me.fastTrackP - me.entryFastTrackP).toFixed(1);
    const pct = Math.min(100, Math.max(5, Math.round((gainP / targetDelta) * 100)));
    document.getElementById('hud-escape-label').textContent = `Đích Cao Tốc (+${targetDelta} tr P)`;
    document.getElementById('hud-escape-val').textContent = `+${gainP} / +${targetDelta} tr/th`;
    document.getElementById('hud-escape-bar').style.width = pct + '%';

    const mEscVal = document.getElementById('m-hud-escape-val');
    const mEscBar = document.getElementById('m-hud-escape-bar');
    if (mEscVal) mEscVal.textContent = `+${gainP}/${targetDelta}tr`;
    if (mEscBar) mEscBar.style.width = pct + '%';
  } else {
    document.getElementById('hud-escape-label').textContent = 'Thoát Hiểm (P / C)';
    document.getElementById('hud-escape-val').textContent = `${fin.escapeRatio}% (${fin.P} / ${fin.C} tr)`;
    document.getElementById('hud-escape-bar').style.width = Math.max(3, fin.escapeRatio) + '%';

    const mEscVal = document.getElementById('m-hud-escape-val');
    const mEscBar = document.getElementById('m-hud-escape-bar');
    if (mEscVal) mEscVal.textContent = `Thoát ${fin.escapeRatio}%`;
    if (mEscBar) mEscBar.style.width = Math.max(3, fin.escapeRatio) + '%';
  }

  document.getElementById('hud-cash').textContent = me.cash.toFixed(1);
  document.getElementById('hud-savings').textContent = me.savings.toFixed(1);
  const mCash = document.getElementById('m-hud-cash');
  const mSav = document.getElementById('m-hud-savings');
  if (mCash) mCash.textContent = me.cash.toFixed(1);
  if (mSav) mSav.textContent = me.savings.toFixed(1);

  const cfEl = document.getElementById('hud-cf');
  cfEl.textContent = `${fin.CF >= 0 ? '+' : ''}${fin.CF.toFixed(1)} tr/th`;
  cfEl.className = `font-bold ${fin.CF >= 0 ? 'text-emerald-400' : 'text-rose-400'}`;
  const mCfEl = document.getElementById('m-hud-cf');
  if (mCfEl) {
    mCfEl.textContent = `💰 ${fin.CF >= 0 ? '+' : ''}${fin.CF.toFixed(1)}/th`;
    mCfEl.className = `truncate ${fin.CF >= 0 ? 'text-emerald-400' : 'text-rose-400'}`;
  }

  const rwEl = document.getElementById('hud-runway');
  rwEl.textContent = me.track === 'OUTER' ? 'Tự Do' : `${fin.runway} tháng`;
  rwEl.className = `font-bold ${fin.runway >= 3 ? 'text-sky-300' : 'text-rose-400'}`;
  const mRwEl = document.getElementById('m-hud-runway');
  if (mRwEl) {
    mRwEl.textContent = me.track === 'OUTER' ? 'Tự Do' : `${fin.runway} tháng`;
    mRwEl.className = `font-extrabold ${fin.runway >= 3 ? 'text-sky-300' : 'text-rose-400'}`;
  }

  const shieldsVisual = '🛡️'.repeat(me.banLinh) + '🖤'.repeat(Math.max(0, me.maxBanLinh - me.banLinh));
  document.getElementById('hud-banlinh').textContent = `${shieldsVisual} ${me.banLinh}/${me.maxBanLinh}`;
  const mBanLinh = document.getElementById('m-hud-banlinh');
  if (mBanLinh) mBanLinh.textContent = `🛡️ ${me.banLinh}/${me.maxBanLinh}`;

  const monthsToTet = 12 - (me.paydayCount % 12);
  const monthStr = `Tháng ${me.paydayCount + 1} (Tết: ${monthsToTet}th)`;
  document.getElementById('hud-month').textContent = monthStr;
  const monthMinEl = document.getElementById('hud-month-min');
  if (monthMinEl) monthMinEl.textContent = monthStr;
  const mMonthShort = document.getElementById('m-hud-month-short');
  if (mMonthShort) mMonthShort.textContent = `Th${me.paydayCount + 1}`;
  const mMonthFull = document.getElementById('m-macro-month-full');
  if (mMonthFull) mMonthFull.textContent = monthStr;

  const phaseNames = { BOM: '🌱 BƠM', NONG: '🔥 NÓNG', HUT: '🌪️ HÚT', LANH: '❄️ LẠNH' };
  const phaseIcons = { BOM: '🌱', NONG: '🔥', HUT: '🌪️', LANH: '❄️' };
  const curPhaseKey = game.macroPhasesOrder[game.currentPhaseIdx];
  document.getElementById('hud-macro-phase').textContent = phaseNames[curPhaseKey];
  const phaseMinEl = document.getElementById('hud-macro-phase-min');
  if (phaseMinEl) phaseMinEl.textContent = phaseNames[curPhaseKey];
  const mMacroShort = document.getElementById('m-hud-macro-short');
  if (mMacroShort) mMacroShort.textContent = phaseIcons[curPhaseKey] || '🌱';

  document.getElementById('hud-li').textContent = game.LI;
  document.getElementById('hud-ck').textContent = game.CK;
  document.getElementById('hud-gi').textContent = `${game.GI} (${getGoldPricePerChi(game)}tr)`;
  document.getElementById('hud-inf').textContent = `${game.M_pi.toFixed(2)}x • ${(game.lambda * 100).toFixed(2)}%`;

  const mLi = document.getElementById('m-hud-li');
  const mCk = document.getElementById('m-hud-ck');
  const mGi = document.getElementById('m-hud-gi');
  const mInf = document.getElementById('m-hud-inf');
  if (mLi) mLi.textContent = game.LI;
  if (mCk) mCk.textContent = game.CK;
  if (mGi) mGi.textContent = `${game.GI}`;
  if (mInf) mInf.textContent = `${game.M_pi.toFixed(2)}x`;

  // Current tile info for local player + slim mobile pill
  const curTile = me.track === 'OUTER' ? OUTER_TRACK_TILES[me.pos] : INNER_TRACK_TILES[me.pos];
  document.getElementById('cur-tile-index').textContent =
    `${me.track === 'OUTER' ? 'Cao Tốc' : 'Vòng Trong'} • Ô #${curTile.idx + 1}/${me.track === 'OUTER' ? 24 : 36}`;
  document.getElementById('cur-tile-name').textContent = `${curTile.icon} ${curTile.name}`;
  document.getElementById('cur-tile-desc').textContent = curTile.desc;
  const mCurTilePill = document.getElementById('m-cur-tile-pill');
  if (mCurTilePill) {
    mCurTilePill.textContent = `📍 Ô #${curTile.idx + 1}: ${curTile.icon} ${curTile.name}`;
  }

  // Show/hide Chat sub-tab on mobile depending on human player count
  const humanCount = game.players.filter(pl => pl.isHuman).length;
  document.querySelectorAll('.board-subtab-bar').forEach(bar => {
    bar.classList.toggle('!hidden', humanCount < 2);
  });

  // Spectator Banner (Desktop only — mobile status is merged into center pill button)
  const specBar = document.getElementById('spectator-status-bar');
  if (specBar && activeP && !isMyTurn && game.turnState !== 'GAME_OVER') {
    const pa = game.pendingAction;
    let actionTxt = 'đang tung xúc xắc';
    if (pa?.type === 'DEAL') actionTxt = `đang xem "${pa.card.title}"`;
    else if (pa?.type === 'DEAL_TRANSFER') actionTxt = 'đang chào bán kèo!';
    else if (pa?.type === 'DOODAD') actionTxt = 'đang xử lý Biến Cố';
    else if (pa?.type === 'TEMPTATION') actionTxt = 'đang gặp Cám Dỗ';
    else if (pa) actionTxt = 'đang quyết định';

    const inner = specBar.querySelector('div') || specBar;
    inner.innerHTML = `⏳ Lượt của <strong>${activeP.avatar} ${activeP.name}</strong> (${activeP.profName}) — ${actionTxt}<span id="spectator-timer-span" class="text-amber-300 font-bold"></span>`;
    specBar.classList.remove('hidden');
  } else if (specBar) {
    specBar.classList.add('hidden');
  }

  // Turn Badge & Roll Button
  const turnBadge = document.getElementById('turn-badge');
  if (turnBadge && activeP) {
    turnBadge.textContent = isMyTurn ? 'Lượt của Bạn' : `Lượt: ${activeP.name}`;
    turnBadge.className = `text-[10px] px-2 py-0.5 rounded-full font-bold border ${isMyTurn ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' : 'bg-slate-800 text-amber-300 border-amber-500/30'}`;
  }

  const rollBtn = document.getElementById('btn-roll-dice');
  const rollBtnMin = document.getElementById('btn-roll-dice-min');
  const mRollBtn = document.getElementById('m-btn-roll-dice');
  const mRollLabel = document.getElementById('m-roll-label');
  const diceBox = document.getElementById('dice-box');
  const diceBoxMin = document.getElementById('dice-box-min');
  const mDiceBox = document.getElementById('m-dice-box');

  if (!state.isAnimatingMove && game.lastRoll) {
    if (diceBox) diceBox.textContent = game.lastRoll;
    if (diceBoxMin) diceBoxMin.textContent = game.lastRoll;
    if (mDiceBox) mDiceBox.textContent = game.lastRoll;
  }

  const canRollNow = isMyTurn && game.turnState === 'READY_TO_ROLL' && !state.isAnimatingMove;
  if (canRollNow) {
    const label = me.skipTurns > 0 ? `NGHỈ LƯỢT (${me.skipTurns})` : 'TUNG XÚC XẮC';
    [rollBtn, rollBtnMin].forEach(b => {
      if (!b) return;
      b.disabled = false;
      b.classList.remove('opacity-50', 'cursor-not-allowed');
      b.textContent = label;
    });
    if (mRollBtn) {
      mRollBtn.disabled = false;
      mRollBtn.className = 'dice-glow min-w-[172px] h-[52px] px-3.5 rounded-2xl gold-gradient text-slate-950 font-extrabold text-xs tracking-wide shadow-xl border border-amber-200/70 flex items-center justify-center gap-2 transition active:scale-95 whitespace-nowrap';
    }
    if (mRollLabel) mRollLabel.textContent = label;
  } else {
    const desktopLabel = state.isAnimatingMove
      ? 'ĐANG DI CHUYỂN...'
      : isMyTurn
        ? 'CHỜ XỬ LÝ...'
        : `${activeP?.avatar || '⏳'} LƯỢT ${activeP?.name?.slice(0, 10) || 'BẠN'}`;
    const mobileLabel = state.isAnimatingMove
      ? 'Đang đi...'
      : isMyTurn
        ? 'Đang xử lý...'
        : `⏳ ${activeP?.avatar || ''} ${activeP?.name?.slice(0, 10) || 'Đang chờ'}`;

    [rollBtn, rollBtnMin].forEach(b => {
      if (!b) return;
      b.disabled = true;
      b.classList.add('opacity-50', 'cursor-not-allowed');
      b.textContent = desktopLabel;
    });
    if (mRollBtn) {
      mRollBtn.disabled = true;
      mRollBtn.className = 'min-w-[172px] h-[52px] px-3.5 rounded-2xl bg-slate-800/95 text-amber-200 border border-amber-500/35 font-extrabold text-xs flex items-center justify-center gap-2 whitespace-nowrap';
    }
    if (mRollLabel) mRollLabel.textContent = mobileLabel;
  }

  const bonusTag = (me.sideHustleKitBonus || 0) > 0 ? ` • 🛠️+${me.sideHustleKitBonus}tr` : '';
  const shWarn = me.sideHustleActive && me.sideHustleMonths >= 5;
  const shText = `💼 Tay Trái: ${me.sideHustleActive ? 'BẬT' : 'TẮT'} (${me.sideHustleMonths}/6th${bonusTag})`;
  const shBtn = document.getElementById('btn-side-hustle-quick');
  if (shBtn) {
    shBtn.textContent = shText;
    shBtn.className = shWarn
      ? 'px-2 py-1 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-400/50 text-[11px] font-bold transition whitespace-nowrap'
      : me.sideHustleActive
        ? 'px-2 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[11px] font-bold transition whitespace-nowrap'
        : 'px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 text-[11px] font-semibold transition whitespace-nowrap';
  }
  const mShBtn = document.getElementById('m-side-hustle-btn');
  if (mShBtn) {
    mShBtn.textContent = shText;
    mShBtn.className = shWarn
      ? 'py-2 px-2.5 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-400/50 text-xs font-bold text-left truncate'
      : me.sideHustleActive
        ? 'py-2 px-2.5 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-xs font-bold text-left truncate'
        : 'py-2 px-2.5 rounded-xl bg-slate-800 text-slate-200 border border-slate-700 text-xs font-bold text-left truncate';
  }

  updateTurnTimerUI(state);
  renderPlayersList(state);
  renderLogs(game.logs);
  renderRightPanel(state, handlers);
  syncHudAndSidebarPositions();
}

function renderPlayersList(state) {
  const container = document.getElementById('players-list');
  const game = state.game;
  if (!container || !game) return;

  const sig = `${game.currentPlayerIndex}|` + game.players.map(pl => {
    const f = pl.fin || computeFinancials(pl, game);
    return `${pl.id},${pl.cash.toFixed(1)},${pl.track},${pl.connected},${pl.isHuman},${f.escapeRatio},${f.CF.toFixed(1)},${f.netWorth}`;
  }).join(';');
  if (sig === lastPlayersSig) return;
  lastPlayersSig = sig;

  container.innerHTML = game.players.map((pl, idx) => {
    const f = pl.fin || computeFinancials(pl, game);
    const isActive = idx === game.currentPlayerIndex;
    const isMe = pl.id === state.myPlayerId;
    const hexColor = '#' + (pl.color || 0x38bdf8).toString(16).padStart(6, '0');
    const statusDot = !pl.isHuman
      ? '<span class="text-[9px] text-sky-400 font-bold">🤖</span>'
      : pl.connected
        ? '<span class="text-[9px] text-emerald-400" title="Đang online">●</span>'
        : '<span class="text-[9px] text-rose-400 font-bold" title="Mất kết nối">⚠️</span>';

    return `
      <div class="p-2 rounded-xl border transition ${isActive ? 'bg-slate-800/95 border-amber-400/70 shadow-md' : 'bg-slate-900/60 border-slate-800'}">
        <div class="flex items-center justify-between text-xs gap-1">
          <div class="flex items-center gap-1 font-bold text-white truncate">
            <span class="w-2.5 h-2.5 rounded-full inline-block shrink-0" style="background:${hexColor}"></span>
            <span>${pl.avatar}</span>
            <span class="truncate">${pl.name}${isMe ? ' (Bạn)' : ''}</span>
            ${statusDot}
          </div>
          <span class="text-[10px] px-1.5 py-0.5 rounded font-bold shrink-0 ${pl.track === 'OUTER' ? 'bg-amber-500/20 text-amber-300' : 'bg-slate-800 text-emerald-300'}">
            ${pl.track === 'OUTER' ? '🌟 CAO TỐC' : `P/C: ${f.escapeRatio}%`}
          </span>
        </div>
        <div class="mt-1 flex items-center justify-between text-[11px] text-slate-400">
          <span>Tiền: <strong class="text-amber-300">${pl.cash.toFixed(1)}tr</strong></span>
          <span>CF: <strong class="${f.CF >= 0 ? 'text-emerald-400' : 'text-rose-400'}">${f.CF >= 0 ? '+' : ''}${f.CF.toFixed(1)}</strong></span>
          <span>NW: <strong class="text-sky-300">${f.netWorth}tr</strong></span>
        </div>
      </div>
    `;
  }).join('');
}

function renderLogs(logs) {
  const box = document.getElementById('game-log');
  if (!box || !logs) return;
  const sig = `${logs.length}|${logs[0]?.text || ''}|${logs[logs.length - 1]?.text || ''}`;
  if (sig === lastLogsSig) return;
  lastLogsSig = sig;
  box.innerHTML = logs.map(l => `
    <div class="p-2 rounded-xl border ${l.cls || 'text-slate-300 border-slate-700/60 bg-slate-800/50'} leading-snug">${l.text}</div>
  `).join('');
}

export function renderRightPanel(state, handlers) {
  const game = state.game;
  if (!game) return;
  const p = game.players.find(pl => pl.id === state.myPlayerId) || game.players[0];
  const fin = p.fin || computeFinancials(p, game);
  const activeP = game.players[game.currentPlayerIndex];
  const isMyTurn = activeP && activeP.id === p.id;

  const ledgerBox = document.getElementById('tab-content-ledger');
  if (activeRightTab === 'ledger' && ledgerBox) {
    if (isMobileLayout()) {
      const shBonus = (p.sideHustleKitBonus || 0) > 0 ? ` (+${p.sideHustleKitBonus}tr)` : '';
      const escPct = Math.min(100, Math.max(3, fin.escapeRatio || 0));
      ledgerBox.innerHTML = `
        <!-- Mobile Summary Card -->
        <div class="p-3.5 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 border ${fin.isUnderwater ? 'border-rose-500 animate-pulse' : 'border-amber-500/35'} space-y-3">
          <div class="flex items-end justify-between gap-2">
            <div>
              <div class="text-[10px] font-bold uppercase text-slate-400">Dòng tiền dư mỗi tháng</div>
              <div class="text-2xl font-black ${fin.CF >= 0 ? 'text-emerald-400' : 'text-rose-400'}">${fin.CF >= 0 ? '+' : ''}${fin.CF.toFixed(1)} tr/th</div>
            </div>
            <div class="text-right">
              <div class="text-[10px] text-slate-400 font-bold">Tài sản ròng</div>
              <div class="text-sm font-extrabold ${fin.netWorth >= 0 ? 'text-amber-300' : 'text-rose-400'}">${fin.netWorth} tr</div>
            </div>
          </div>

          <div>
            <div class="flex justify-between text-[11px] font-bold mb-1">
              <span class="text-emerald-300">Thu nhập thụ động / Chi phí</span>
              <span class="text-white">${fin.P.toFixed(1)} / ${fin.C.toFixed(1)} tr (${fin.escapeRatio}%)</span>
            </div>
            <div class="w-full h-2.5 bg-slate-950 rounded-full overflow-hidden border border-slate-700">
              <div class="h-full emerald-gradient transition-all duration-500" style="width:${escPct}%"></div>
            </div>
          </div>

          <button id="m-ledger-toggle-sh" type="button" class="w-full py-2.5 px-3 rounded-xl font-extrabold text-xs transition active:scale-[0.98] space-y-1.5 text-left ${
            p.sideHustleActive && p.sideHustleMonths >= 5
              ? 'bg-amber-500/20 text-amber-200 border border-amber-400/50'
              : p.sideHustleActive
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                : 'bg-purple-500/20 text-purple-200 border border-purple-400/50'
          }">
            <div class="flex items-center justify-between gap-2">
              <span>💼 Nghề Tay Trái: ${p.sideHustleActive ? `ĐANG BẬT${shBonus}` : `BẬT (+${p.T_potential} tr/th)`}</span>
              <span class="px-1.5 py-0.5 rounded bg-slate-950/60 text-[10px] font-black shrink-0">${p.sideHustleMonths}/6 tháng</span>
            </div>
            ${renderSideHustleSegments(p.sideHustleMonths, p.sideHustleActive)}
            ${p.sideHustleActive && p.sideHustleMonths >= 5 ? `<div class="text-[10px] font-bold text-amber-300">⚠️ Còn 1 tháng nữa sẽ kiệt sức (nghỉ 1 lượt)!</div>` : ''}
          </button>

          ${fin.isUnderwater ? `
            <div class="p-2.5 rounded-xl bg-rose-950/70 border border-rose-500/60 space-y-1.5">
              <div class="text-[11px] font-extrabold text-rose-300">🚨 Mất cân đối dòng tiền!</div>
              <button id="btn-voluntary-bankrupt" class="w-full py-2 rounded-lg bg-rose-600 text-white font-extrabold text-xs shadow">
                💥 Nộp Đơn Phá Sản & Tái Cơ Cấu
              </button>
            </div>
          ` : ''}
        </div>

        <!-- 2-Column Plain Summary -->
        <div class="grid grid-cols-2 gap-2 text-xs">
          <div class="p-3 rounded-2xl bg-slate-900/90 border border-emerald-500/25 space-y-1">
            <div class="text-[10px] font-bold uppercase text-emerald-400">Thu vào / tháng</div>
            <div class="text-lg font-black text-emerald-300">+${fin.I.toFixed(1)} tr</div>
            <div class="text-[10px] text-slate-400">Lương: ${fin.L_eff.toFixed(1)}tr</div>
            <div class="text-[10px] text-slate-400">Thụ động: ${fin.P.toFixed(1)}tr</div>
          </div>
          <div class="p-3 rounded-2xl bg-slate-900/90 border border-rose-500/25 space-y-1">
            <div class="text-[10px] font-bold uppercase text-rose-400">Chi ra / tháng</div>
            <div class="text-lg font-black text-rose-300">-${fin.C.toFixed(1)} tr</div>
            <div class="text-[10px] text-slate-400">Sinh hoạt: ${(fin.H_thue_eff + fin.A_eff + fin.G_eff + fin.V_eff + fin.K).toFixed(1)}tr</div>
            <div class="text-[10px] text-slate-400">Trả nợ/lãi: ${fin.Q.toFixed(1)}tr</div>
          </div>
        </div>

        <!-- Collapsible Detailed Breakdown -->
        <details class="m-collapse rounded-2xl bg-slate-900/90 border border-slate-800 overflow-hidden">
          <summary class="px-3 py-2.5 text-xs font-bold text-amber-300 flex items-center justify-between">
            <span>📋 Xem bảng kê chi tiết từng khoản</span>
            <span class="text-slate-400">▾</span>
          </summary>
          <div class="px-3 pb-3 pt-1.5 space-y-2 border-t border-slate-800 text-[11px]">
            <div class="space-y-1">
              <div class="font-extrabold text-emerald-400">Thu nhập</div>
              <div class="flex justify-between text-slate-300"><span>Lương cứng</span><span>${fin.L_eff.toFixed(2)} tr</span></div>
              <div class="flex justify-between text-slate-300"><span>Nghề tay trái (${p.sideHustleMonths}/6 tháng${p.sideHustleActive ? '' : ' • Tắt'})</span><span>+${fin.T_eff.toFixed(2)} tr</span></div>
              <div class="flex justify-between text-slate-300"><span>Lãi tiết kiệm</span><span>+${fin.sS.toFixed(2)} tr</span></div>
              <div class="flex justify-between text-slate-300"><span>Cổ tức chứng khoán</span><span>+${fin.D.toFixed(2)} tr</span></div>
              <div class="flex justify-between text-slate-300"><span>Cho thuê phòng / xe</span><span>+${fin.R.toFixed(2)} tr</span></div>
              <div class="flex justify-between text-slate-300"><span>Kinh doanh</span><span>+${fin.B.toFixed(2)} tr</span></div>
            </div>
            <div class="pt-2 border-t border-slate-800 space-y-1">
              <div class="font-extrabold text-rose-400">Chi phí</div>
              <div class="flex justify-between text-slate-300"><span>Thuế & bảo hiểm</span><span>-${fin.X.toFixed(2)} tr</span></div>
              <div class="flex justify-between text-slate-300"><span>Thuê nhà</span><span>-${fin.H_thue_eff.toFixed(2)} tr</span></div>
              <div class="flex justify-between text-slate-300"><span>Ăn uống & sinh hoạt</span><span>-${fin.A_eff.toFixed(2)} tr</span></div>
              <div class="flex justify-between text-slate-300"><span>Hiếu hỉ</span><span>-${fin.G_eff.toFixed(2)} tr</span></div>
              <div class="flex justify-between text-slate-300"><span>Nuôi con (${p.children.length} bé)</span><span>-${fin.K.toFixed(2)} tr</span></div>
              <div class="flex justify-between text-slate-300"><span>Chi phí nghề</span><span>-${fin.V_eff.toFixed(2)} tr</span></div>
              ${fin.parentsCare > 0 ? `<div class="flex justify-between text-rose-300"><span>Chăm bố mẹ ốm</span><span>-${fin.parentsCare.toFixed(2)} tr</span></div>` : ''}
              <div class="flex justify-between text-rose-300 font-bold"><span>Lãi vay & trả góp</span><span>-${fin.Q.toFixed(2)} tr</span></div>
            </div>
          </div>
        </details>
      `;
      document.getElementById('m-ledger-toggle-sh')?.addEventListener('click', () => handlers.toggleSideHustle());
      document.getElementById('btn-voluntary-bankrupt')?.addEventListener('click', () => handlers.voluntaryBankruptcy());
    } else {
      ledgerBox.innerHTML = `
      <div class="p-3 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-1.5">
        <div class="flex items-center justify-between border-b border-slate-800 pb-1.5">
          <span class="font-extrabold text-emerald-400 uppercase text-[11px]">2.1 Thu Nhập Hàng Tháng (I)</span>
          <span class="font-extrabold text-emerald-300 text-sm">${fin.I.toFixed(2)} tr</span>
        </div>
        <div class="flex justify-between gap-2 text-slate-300"><span>Lương cứng (L) ${p.unemployed ? '<em class="text-rose-400">(Thất nghiệp)</em>' : ''}</span><span class="font-bold text-white shrink-0">${fin.L_eff.toFixed(2)} tr</span></div>
        <div class="flex justify-between gap-2 text-slate-300"><span>Nghề tay trái (T) <em class="${p.sideHustleActive ? (p.sideHustleMonths >= 5 ? 'text-amber-400' : 'text-emerald-400') : 'text-slate-400'}">(${p.sideHustleMonths}/6 tháng${p.sideHustleActive ? '' : ' • Tắt'})</em></span><span class="font-bold text-emerald-300 shrink-0">+${fin.T_eff.toFixed(2)} tr</span></div>
        <div class="flex justify-between gap-2 text-slate-300"><span>Lãi sổ tiết kiệm (${(game.sRate * 100).toFixed(2)}%)</span><span class="font-bold text-sky-300 shrink-0">+${fin.sS.toFixed(2)} tr</span></div>
        <div class="flex justify-between gap-2 text-slate-300"><span>Cổ tức HOSE (D)</span><span class="font-bold text-sky-300 shrink-0">+${fin.D.toFixed(2)} tr</span></div>
        <div class="flex justify-between gap-2 text-slate-300"><span>Cho thuê phòng / xe (R)</span><span class="font-bold text-sky-300 shrink-0">+${fin.R.toFixed(2)} tr</span></div>
        <div class="flex justify-between gap-2 text-slate-300"><span>Lợi nhuận kinh doanh (B × ${game.f_t})</span><span class="font-bold text-sky-300 shrink-0">+${fin.B.toFixed(2)} tr</span></div>
        <div class="pt-1 border-t border-slate-800 flex justify-between font-bold text-amber-300"><span>Thu nhập thụ động (P)</span><span>${fin.P.toFixed(2)} tr/th</span></div>
      </div>

      <div class="p-3 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-1.5">
        <div class="flex items-center justify-between border-b border-slate-800 pb-1.5">
          <span class="font-extrabold text-rose-400 uppercase text-[11px]">2.2 Chi Phí Hàng Tháng (C)</span>
          <span class="font-extrabold text-rose-300 text-sm">${fin.C.toFixed(2)} tr</span>
        </div>
        <div class="flex justify-between gap-2 text-slate-300"><span>Thuế & BH (X = ${(p.tau * 100).toFixed(1)}% + 5%·R)</span><span class="shrink-0">-${fin.X.toFixed(2)} tr</span></div>
        <div class="flex justify-between gap-2 text-slate-300"><span>Thuê nhà (H_thuê × M_π) ${p.hasinflationShield ? '<em class="text-emerald-400">(Có nhà)</em>' : ''}</span><span class="shrink-0">-${fin.H_thue_eff.toFixed(2)} tr</span></div>
        <div class="flex justify-between gap-2 text-slate-300"><span>Ăn uống & sinh hoạt (A × M_π)</span><span class="shrink-0">-${fin.A_eff.toFixed(2)} tr</span></div>
        <div class="flex justify-between gap-2 text-slate-300"><span>Hiếu hỉ (G × M_π)</span><span class="shrink-0">-${fin.G_eff.toFixed(2)} tr</span></div>
        <div class="flex justify-between gap-2 text-slate-300"><span>Nuôi con (K • ${p.children.length} bé × ${getChildConfigForProf(p.profId).monthlyCost}tr)</span><span class="shrink-0">-${fin.K.toFixed(2)} tr</span></div>
        <div class="flex justify-between gap-2 text-slate-300"><span>Chi phí nghề (V × M_π)</span><span class="shrink-0">-${fin.V_eff.toFixed(2)} tr</span></div>
        ${fin.parentsCare > 0 ? `<div class="flex justify-between gap-2 text-rose-300"><span>Chăm bố mẹ ốm (${p.parentsSickMonths}th)</span><span class="shrink-0">-${fin.parentsCare.toFixed(2)} tr</span></div>` : ''}
        <div class="flex justify-between gap-2 text-rose-300 font-semibold"><span>Lãi vay & Trả góp (Q)</span><span class="shrink-0">-${fin.Q.toFixed(2)} tr</span></div>
      </div>

      <div class="p-3 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 border ${fin.isUnderwater ? 'border-rose-500 animate-pulse' : 'border-amber-500/30'} space-y-1.5">
        <div class="flex justify-between items-center gap-2">
          <span class="font-bold text-slate-300">Dòng tiền ròng (CF = I - C)</span>
          <span class="text-base font-extrabold ${fin.CF >= 0 ? 'text-emerald-400' : 'text-rose-400'} shrink-0">${fin.CF >= 0 ? '+' : ''}${fin.CF.toFixed(2)} tr/th</span>
        </div>
        <div class="flex justify-between text-[11px] text-slate-400 gap-2">
          <span>CF tối đa (Lương + Tay trái):</span>
          <span class="font-bold shrink-0 ${fin.cfWithMaxSideHustle >= 0 ? 'text-sky-300' : 'text-rose-400'}">${fin.cfWithMaxSideHustle >= 0 ? '+' : ''}${fin.cfWithMaxSideHustle.toFixed(2)} tr/th</span>
        </div>
        <div class="flex justify-between text-[11px] text-slate-400 gap-2">
          <span>Tài sản ròng / Điểm Tự Do:</span>
          <span class="${fin.netWorth >= 0 ? 'text-amber-300' : 'text-rose-400'} font-bold shrink-0">${fin.netWorth} tr / ${fin.freedomScore}đ</span>
        </div>
        ${fin.isUnderwater ? `
          <div class="mt-2 p-2.5 rounded-xl bg-rose-950/70 border border-rose-500/60 space-y-1.5">
            <div class="text-[11px] font-extrabold text-rose-300">🚨 TÌNH THẾ UNDERWATER!</div>
            <button id="btn-voluntary-bankrupt" class="w-full py-2 sm:py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-[11px] shadow">
              💥 Nộp Đơn Phá Sản & Tái Cơ Cấu Nợ
            </button>
          </div>
        ` : ''}
      </div>
    `;
      document.getElementById('btn-voluntary-bankrupt')?.addEventListener('click', () => handlers.voluntaryBankruptcy());
    }
  }

  const assetsBox = document.getElementById('tab-content-assets');
  if (activeRightTab === 'assets' && assetsBox) {
    const assetsListHtml = p.assets.length === 0
      ? `<div class="p-3 rounded-xl bg-slate-900/60 border border-slate-800 text-slate-400 italic">Chưa có bất động sản, cổ phiếu hay cơ sở kinh doanh nào.</div>`
      : p.assets.map(a => {
          const mkt = getAssetMarketValue(a, game);
          const debtAmt = getAssetAttachedDebt(p, a);
          const netEq = getAssetNetEquity(p, a, game);
          const curCf = +(((a.b_cf || 0) + (a.r_cf || 0) + (a.d_cf || 0)) * (game.yieldBoost || 1)).toFixed(2);
          return `
            <div class="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
              <div class="space-y-0.5 min-w-0">
                <div class="font-bold text-white break-words">${a.title}</div>
                <div class="text-[11px] text-slate-400">Mua: ${a.cost}tr • Thị giá: <strong class="text-amber-300">${mkt}tr</strong> ${debtAmt > 0 ? `(Ròng: ${netEq}tr)` : ''} • CF: <strong class="text-emerald-400">+${curCf}tr/th</strong></div>
              </div>
              <button data-sell-uid="${a.uid}" ${!isMyTurn ? 'disabled title="Chỉ bán tài sản trong lượt của bạn"' : ''} class="px-3 py-1.5 sm:py-1 rounded-lg ${isMyTurn ? 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-300' : 'bg-slate-800 text-slate-500 cursor-not-allowed'} border border-amber-500/40 font-bold text-[11px] shrink-0">
                Bán
              </button>
            </div>
          `;
        }).join('');

    const debtsListHtml = p.debts.length === 0
      ? `<div class="p-3 rounded-xl bg-slate-900/60 border border-slate-800 text-emerald-400 font-semibold">🎉 Tuyệt vời! Bạn hoàn toàn sạch bóng nợ nần!</div>`
      : p.debts.map(d => {
          const mPay = getDebtMonthlyPayment(p, d, game);
          let rateBadge = '';
          if (d.type === 'mortgage' || d.type === 'bank_loan_101') {
            rateBadge = (d.promoRollsLeft && d.promoRollsLeft > 0)
              ? `<span class="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px] font-bold">🌱 Ưu đãi (${d.promoRollsLeft} lượt)</span>`
              : `<span class="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40 text-[10px] font-bold">🔥 Thả nổi ${(d.currentEffRate * 100).toFixed(1)}%</span>`;
          }
          return `
            <div class="p-2.5 rounded-xl bg-slate-900 border border-rose-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div class="space-y-0.5 min-w-0">
                <div class="flex flex-wrap items-center gap-1.5"><span class="font-bold text-rose-200">${d.name}</span>${rateBadge}</div>
                <div class="text-[11px] text-slate-400">Dư nợ: <strong class="text-white">${d.principal}tr</strong> • Lãi: <strong class="text-rose-400">-${mPay}tr/th</strong></div>
              </div>
              <div class="flex flex-wrap items-center gap-1 shrink-0">
                ${d.principal > 10 ? `<button data-pay-debt="${d.id}" data-part="10" class="px-2 py-1.5 sm:py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-500/40 font-bold text-[10px]">Trả 10tr (+1🛡️)</button>` : ''}
                ${d.principal >= 40 ? `<button data-pay-debt="${d.id}" data-part="20" class="px-2 py-1.5 sm:py-1 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-300 border border-indigo-500/40 font-bold text-[10px]">Trả 20tr (+1🛡️)</button>` : ''}
                <button data-pay-debt="${d.id}" data-part="" class="px-2.5 py-1.5 sm:py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 font-bold text-[11px]">Tất toán (+1🛡️)</button>
              </div>
            </div>
          `;
        }).join('');

    assetsBox.innerHTML = `
      <div class="space-y-2">
        <div class="font-extrabold text-amber-400 uppercase text-[11px]">2.3 Danh Mục Tài Sản</div>
        <div class="grid grid-cols-2 gap-2">
          <div class="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
            <div class="text-[10px] text-slate-400">Sổ tiết kiệm (${(game.sRate * 100).toFixed(2)}%/th)</div>
            <div class="font-extrabold text-sky-300 text-sm">${p.savings.toFixed(1)} tr</div>
          </div>
          <div class="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
            <div class="text-[10px] text-slate-400">Vàng SJC (${getGoldPricePerChi(game)}tr/chỉ)</div>
            <div class="font-extrabold text-yellow-300 text-sm">${p.goldChi} chỉ (${fin.goldVal} tr)</div>
          </div>
        </div>
        ${assetsListHtml}
      </div>
      <div class="space-y-2 pt-2 border-t border-slate-800">
        <div class="flex items-center justify-between">
          <span class="font-extrabold text-rose-400 uppercase text-[11px]">2.4 Tiêu Sản & Nợ</span>
          <span class="text-[11px] text-slate-400">Tổng nợ: <strong class="text-rose-300">${fin.totalDebt} tr</strong></span>
        </div>
        ${debtsListHtml}
      </div>
    `;

    assetsBox.querySelectorAll('[data-sell-uid]').forEach(btn => {
      btn.onclick = () => handlers.sellAsset(btn.getAttribute('data-sell-uid'));
    });
    assetsBox.querySelectorAll('[data-pay-debt]').forEach(btn => {
      btn.onclick = () => {
        const partAttr = btn.getAttribute('data-part');
        handlers.payoffDebt(btn.getAttribute('data-pay-debt'), partAttr ? Number(partAttr) : null);
      };
    });
  }

  const marketBox = document.getElementById('tab-content-market');
  if (activeRightTab === 'market' && marketBox) {
    const bankLoanPrin = +(p.debts.find(d => d.type === 'bank_loan_101')?.principal || 0).toFixed(1);
    const marketSig = [
      p.id, p.cash.toFixed(1), p.savings.toFixed(1), fin.CF.toFixed(1), fin.sS.toFixed(2),
      p.goldChi, p.sideHustleActive ? 1 : 0, p.sideHustleMonths || 0, p.sideHustleKitBonus || 0,
      p.T_potential, p.track, p.pos, p.promoLoanCount || 0, bankLoanPrin,
      game.goldPrice, game.CK, game.sRate, game.goldSpreadOverride || '', isMyTurn ? 1 : 0
    ].join('|');
    if (marketSig === lastMarketSig) return;
    lastMarketSig = marketSig;

    const curPosTile = INNER_TRACK_TILES[p.pos];
    const atGoldShop = (p.track === 'INNER' && curPosTile.type === 'GOLD_SHOP');
    const atStockApp = (p.track === 'INNER' && curPosTile.type === 'STOCK_APP');
    const goldSpread = atGoldShop ? 1.5 : ((game.goldSpreadOverride || 0.03) * 100);
    const stockFee = atStockApp ? 0.3 : 1.0;

    const maxDep = +Math.max(0, p.cash).toFixed(1);
    const maxWd = +Math.max(0, p.savings).toFixed(1);
    const monthlyCF = +fin.CF.toFixed(1);
    const cfDepAmt = monthlyCF > 0 ? +Math.min(maxDep, monthlyCF).toFixed(1) : 0;
    const cfWdAmt = monthlyCF < 0 ? +Math.min(maxWd, Math.abs(monthlyCF)).toFixed(1) : 0;
    const savedNum = Number(savedSavInputVal);
    const defaultSavVal = (Number.isFinite(savedNum) && savedNum > 0)
      ? +savedNum.toFixed(1)
      : (cfDepAmt > 0 ? cfDepAmt : (cfWdAmt > 0 ? cfWdAmt : (maxDep > 0 ? Math.min(maxDep, 5) : (maxWd > 0 ? Math.min(maxWd, 5) : 1))));

    const shMonths = Math.max(0, p.sideHustleMonths || 0);
    const shRemain = Math.max(0, 6 - shMonths);
    const shActive = Boolean(p.sideHustleActive);
    const shKitBonus = p.sideHustleKitBonus || 0;
    const isOuter = p.track === 'OUTER';
    const shBadgeCls = isOuter
      ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
      : shActive && shMonths >= 5
        ? 'bg-amber-500/25 text-amber-200 border-amber-400/50'
        : shActive
          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
          : 'bg-slate-800 text-slate-300 border-slate-700';
    const shBadgeText = isOuter ? 'CAO TỐC' : (shActive ? (shMonths >= 5 ? 'SẮP KIỆT SỨC' : 'ĐANG LÀM') : 'ĐANG NGHỈ');
    const shNote = isOuter
      ? 'Bạn đã lên Đường Cao Tốc Tự Do, không cần Nghề tay trái.'
      : shActive && shMonths >= 5
        ? '⚠️ Còn 1 tháng nữa sẽ KIỆT SỨC (mất 1 lượt & tự tắt) — cân nhắc tạm nghỉ trước Ngày Lãnh Lương!'
        : shActive
          ? 'Làm đủ 6 tháng liên tục sẽ Kiệt sức (nghỉ 1 lượt & tự tắt).'
          : shMonths > 0 && shKitBonus > 0
            ? `Đang nghỉ ở mốc ${shMonths}/6 tháng (giữ tiến độ gói hỗ trợ 🛠️ +${shKitBonus} tr/th).`
            : shMonths > 0
              ? `Đang nghỉ ở mốc ${shMonths}/6 tháng — qua 1 Ngày Lãnh Lương khi tắt sẽ hồi sức về 0/6.`
              : `Chưa làm tháng nào (0/6 tháng) • Bật để kiếm thêm +${p.T_potential} tr/tháng.`;

    marketBox.innerHTML = `
      <div class="p-3 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-2">
        <div class="flex items-center justify-between">
          <span class="font-extrabold text-yellow-400 text-xs">🪙 Tiệm Vàng Nhẫn SJC</span>
          <span class="text-[10px] px-2 py-0.5 rounded bg-yellow-500/20 text-yellow-300 font-bold">Chênh: ${goldSpread.toFixed(1)}%</span>
        </div>
        <div class="text-[11px] text-slate-300">Giá: <strong>${getGoldPricePerChi(game)} tr/chỉ</strong> • Đang giữ: <strong>${p.goldChi} chỉ</strong></div>
        <div class="grid grid-cols-2 gap-2">
          <button id="mkt-buy-gold" ${!isMyTurn ? 'disabled' : ''} class="py-2 sm:py-1.5 rounded-xl ${isMyTurn ? 'bg-amber-500 hover:bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-500 cursor-not-allowed'} font-extrabold text-xs">+ Mua 1 chỉ</button>
          <button id="mkt-sell-gold" ${!isMyTurn ? 'disabled' : ''} class="py-2 sm:py-1.5 rounded-xl bg-slate-800 ${isMyTurn ? 'hover:bg-slate-700 text-amber-300 border-amber-500/40' : 'text-slate-500 border-slate-700 cursor-not-allowed'} border font-bold text-xs">- Bán 1 chỉ</button>
        </div>
      </div>

      <div class="p-3 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-2">
        <div class="flex items-center justify-between">
          <span class="font-extrabold text-emerald-400 text-xs">📊 Sàn Chứng Khoán HOSE</span>
          <span class="text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold">Phí: ${stockFee.toFixed(1)}%</span>
        </div>
        <div class="text-[11px] text-slate-300">Giá Bluechip: <strong>${(15 * game.CK / 100).toFixed(1)} tr/lô</strong> (+0,05 tr/th)</div>
        <div class="grid grid-cols-2 gap-2">
          <button id="mkt-buy-stock" ${!isMyTurn ? 'disabled' : ''} class="py-2 sm:py-1.5 rounded-xl ${isMyTurn ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950' : 'bg-slate-800 text-slate-500 cursor-not-allowed'} font-extrabold text-xs">+ Mua 1 lô</button>
          <button id="mkt-sell-stock" ${!isMyTurn ? 'disabled' : ''} class="py-2 sm:py-1.5 rounded-xl bg-slate-800 ${isMyTurn ? 'hover:bg-slate-700 text-emerald-300 border-emerald-500/40' : 'text-slate-500 border-slate-700 cursor-not-allowed'} border font-bold text-xs">- Bán 1 lô</button>
        </div>
      </div>

      <div class="p-3 rounded-2xl bg-gradient-to-br from-amber-500/15 to-rose-500/10 border border-amber-500/40 space-y-2">
        <div class="flex items-center justify-between">
          <span class="font-extrabold text-amber-300 text-xs">🏦 Vay Ngân Hàng</span>
          <span class="text-[10px] px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 font-extrabold border border-rose-500/30">${(getBankLoanPromoRate(p, game) * 100).toFixed(0)}% → ${(getBankLoanFloatingRate(game) * 100).toFixed(1)}%</span>
        </div>
        <div class="text-[11px] text-slate-200">Đã dùng ưu đãi: <strong class="text-amber-300">${Math.min(2, p.promoLoanCount || 0)}/2</strong> • Dư nợ NH: <strong class="text-rose-300">${bankLoanPrin.toFixed(1)} tr</strong></div>
        <div class="grid grid-cols-4 gap-1">
          <button data-mkt-borrow="10" class="py-2 sm:py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-[11px]">+10tr</button>
          <button data-mkt-borrow="50" class="py-2 sm:py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-[11px]">+50tr</button>
          <button data-mkt-borrow="100" class="py-2 sm:py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-[11px]">+100tr</button>
          <button data-mkt-borrow="200" class="py-2 sm:py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-[11px]">+200tr</button>
        </div>
        <div class="grid grid-cols-3 gap-1 pt-1">
          <button data-mkt-repay="10" class="py-2 sm:py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-emerald-500/40 font-bold text-[11px]">Trả 10tr</button>
          <button data-mkt-repay="50" class="py-2 sm:py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-emerald-500/40 font-bold text-[11px]">Trả 50tr</button>
          <button data-mkt-repay="99999" class="py-2 sm:py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 font-extrabold text-[11px]">Trả Hết</button>
        </div>
      </div>

      <div class="p-3 rounded-2xl bg-slate-900/90 border border-sky-500/35 space-y-2">
        <div class="flex items-center justify-between gap-2">
          <span class="font-extrabold text-sky-400 text-xs">🏦 Sổ Tiết Kiệm</span>
          <span class="text-[10px] px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 font-bold">Lãi ${(game.sRate * 100).toFixed(2)}%/th</span>
        </div>

        <div class="grid grid-cols-2 gap-1.5 text-[11px]">
          <div class="p-2 rounded-xl bg-slate-950/70 border border-slate-800">
            <div class="text-[10px] text-slate-400">Đang có trong sổ</div>
            <div class="font-black text-sky-300 text-sm">${p.savings.toFixed(1)} tr</div>
            <div class="text-[10px] text-emerald-400">Lãi +${fin.sS.toFixed(2)} tr/th</div>
          </div>
          <div class="p-2 rounded-xl bg-slate-950/70 border border-slate-800">
            <div class="text-[10px] text-slate-400">Tiền mặt hiện có</div>
            <div class="font-black text-amber-300 text-sm">${p.cash.toFixed(1)} tr</div>
            <div class="text-[10px] ${monthlyCF >= 0 ? 'text-emerald-400' : 'text-rose-400'}">CF: ${monthlyCF >= 0 ? '+' : ''}${monthlyCF.toFixed(1)} tr/th</div>
          </div>
        </div>

        <div class="p-2 rounded-xl bg-sky-950/40 border border-sky-500/25 space-y-1 text-[10.5px] leading-snug">
          <div class="flex justify-between gap-2 text-slate-200">
            <span>Tiền dư hàng tháng (CF):</span>
            <strong class="${monthlyCF >= 0 ? 'text-emerald-300' : 'text-rose-300'}">${monthlyCF >= 0 ? '+' : ''}${monthlyCF.toFixed(1)} tr/th</strong>
          </div>
          <div class="text-slate-300">
            • Có thể gửi: <strong class="text-sky-300">0 – ${maxDep.toFixed(1)} tr</strong>
            ${monthlyCF > 0 ? `<span class="text-emerald-300"> (gợi ý gửi theo tiền dư: ${cfDepAmt.toFixed(1)} tr)</span>` : '<span class="text-amber-300"> (tháng đang âm, cân nhắc giữ tiền mặt)</span>'}
          </div>
          <div class="text-slate-300">
            • Có thể rút: <strong class="text-amber-300">0 – ${maxWd.toFixed(1)} tr</strong>
            ${monthlyCF < 0 ? `<span class="text-rose-300"> (gợi ý rút bù âm: ${cfWdAmt.toFixed(1)} tr)</span>` : ''}
          </div>
        </div>

        <div class="space-y-1.5">
          <div class="flex items-center gap-1.5">
            <input id="mkt-sav-amount" type="number" min="0.1" step="0.1" inputmode="decimal" value="${defaultSavVal}" aria-label="Số tiền gửi hoặc rút (triệu)" class="flex-1 min-w-0 px-2.5 py-2 sm:py-1.5 rounded-xl bg-slate-950 border border-slate-700 focus:border-sky-400 focus:outline-none text-white text-xs font-extrabold" placeholder="Số triệu (vd 2.5)">
            <button type="button" data-sav-preset="${monthlyCF !== 0 ? Math.abs(monthlyCF) : 1}" ${monthlyCF === 0 ? 'disabled' : ''} class="px-2 py-2 sm:py-1.5 rounded-xl bg-slate-800 ${monthlyCF !== 0 ? 'hover:bg-slate-700 text-emerald-300 border-emerald-500/35' : 'text-slate-500 border-slate-700 cursor-not-allowed'} border font-bold text-[10px] whitespace-nowrap">Theo CF</button>
            <button type="button" data-sav-preset="5" class="px-2 py-2 sm:py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold text-[10px]">5tr</button>
            <button type="button" data-sav-preset="10" class="px-2 py-2 sm:py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold text-[10px]">10tr</button>
          </div>
          <div id="mkt-sav-preview" class="text-[10px] text-slate-400 leading-snug min-h-[14px]"></div>
        </div>

        <div class="grid grid-cols-2 gap-2">
          <button id="mkt-sav-dep" ${maxDep <= 0 ? 'disabled' : ''} class="py-2 sm:py-1.5 rounded-xl ${maxDep > 0 ? 'bg-sky-500 hover:bg-sky-400 text-slate-950' : 'bg-slate-800 text-slate-500 cursor-not-allowed'} font-extrabold text-xs">⬇️ Gửi tiết kiệm</button>
          <button id="mkt-sav-wd" ${maxWd <= 0 ? 'disabled' : ''} class="py-2 sm:py-1.5 rounded-xl ${maxWd > 0 ? 'bg-slate-800 hover:bg-slate-700 text-sky-300 border border-sky-500/40' : 'bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed'} font-bold text-xs">⬆️ Rút tiền mặt</button>
        </div>

        <div class="flex flex-wrap gap-1">
          ${monthlyCF > 0 ? `<button id="mkt-sav-dep-cf" ${cfDepAmt <= 0 ? 'disabled' : ''} class="flex-1 min-w-[110px] py-1.5 px-2 rounded-lg ${cfDepAmt > 0 ? 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border-emerald-500/40' : 'bg-slate-800 text-slate-500 border-slate-700 cursor-not-allowed'} border font-bold text-[10px]">💰 Gửi tiền dư +${cfDepAmt.toFixed(1)}tr</button>` : ''}
          ${monthlyCF < 0 ? `<button id="mkt-sav-wd-cf" ${cfWdAmt <= 0 ? 'disabled' : ''} class="flex-1 min-w-[110px] py-1.5 px-2 rounded-lg ${cfWdAmt > 0 ? 'bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border-rose-500/40' : 'bg-slate-800 text-slate-500 border-slate-700 cursor-not-allowed'} border font-bold text-[10px]">🛟 Rút bù âm ${cfWdAmt.toFixed(1)}tr</button>` : ''}
          <button id="mkt-sav-dep-all" ${maxDep <= 0 ? 'disabled' : ''} class="flex-1 min-w-[82px] py-1.5 px-2 rounded-lg ${maxDep > 0 ? 'bg-slate-800 hover:bg-slate-700 text-sky-300 border-sky-500/30' : 'bg-slate-800 text-slate-500 border-slate-700 cursor-not-allowed'} border font-bold text-[10px]">Gửi hết ${maxDep.toFixed(1)}tr</button>
          <button id="mkt-sav-wd-all" ${maxWd <= 0 ? 'disabled' : ''} class="flex-1 min-w-[82px] py-1.5 px-2 rounded-lg ${maxWd > 0 ? 'bg-slate-800 hover:bg-slate-700 text-amber-300 border-amber-500/30' : 'bg-slate-800 text-slate-500 border-slate-700 cursor-not-allowed'} border font-bold text-[10px]">Rút hết ${maxWd.toFixed(1)}tr</button>
        </div>
      </div>

      <div class="p-3 rounded-2xl bg-slate-900/90 border ${shActive && shMonths >= 5 ? 'border-amber-400/50' : 'border-purple-500/35'} space-y-2">
        <div class="flex items-center justify-between gap-1.5">
          <span class="font-extrabold text-purple-300 text-xs">💼 Nghề Tay Trái (T)</span>
          <div class="flex items-center gap-1 shrink-0">
            <span class="text-[9px] px-1.5 py-0.5 rounded border font-extrabold ${shBadgeCls}">${shBadgeText}</span>
            <span class="text-[10px] px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-200 font-bold">+${p.T_potential} tr/th</span>
          </div>
        </div>

        <div class="space-y-1.5">
          <div class="flex items-center justify-between text-[11px]">
            <span class="text-slate-300">Tiến độ: <strong class="text-white">Đã làm ${shMonths} / 6 tháng</strong></span>
            <span class="font-bold ${shRemain <= 1 && shActive ? 'text-amber-300' : 'text-slate-400'}">Còn ${shRemain} tháng</span>
          </div>
          ${renderSideHustleSegments(shMonths, shActive)}
          ${shKitBonus > 0 ? `<div class="text-[10px] text-amber-300 font-bold">🛠️ Đang có gói hỗ trợ +${shKitBonus} tr/th (tự reset khi xong chu kỳ 6 tháng)</div>` : ''}
          <div class="text-[10px] leading-snug ${shActive && shMonths >= 5 ? 'text-amber-300 font-bold' : 'text-slate-400'}">${shNote}</div>
        </div>

        <button id="mkt-toggle-sh" ${isOuter ? 'disabled' : ''} class="w-full py-2 sm:py-1.5 rounded-xl ${
          isOuter
            ? 'bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed'
            : shActive
              ? 'bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40'
              : 'bg-purple-500 hover:bg-purple-400 text-slate-950'
        } font-extrabold text-xs">
          ${isOuter
            ? '🌟 Đã lên Đường Cao Tốc'
            : shActive
              ? `⏸️ Tạm nghỉ Nghề Tay Trái (${shMonths}/6 th)`
              : `▶️ Bật Nghề Tay Trái (${shMonths}/6 th • +${p.T_potential} tr/th)`}
        </button>
      </div>
    `;

    const savInput = document.getElementById('mkt-sav-amount');
    const savPreview = document.getElementById('mkt-sav-preview');
    const updateSavPreview = () => {
      if (!savPreview || !savInput) return;
      const v = Number(savInput.value);
      if (!Number.isFinite(v) || v <= 0) {
        savPreview.textContent = 'Nhập số tiền lớn hơn 0 (vd: 0.5, 2.5, 10) để xem trước lãi tháng.';
        return;
      }
      const actDep = +Math.min(v, maxDep).toFixed(1);
      const actWd = +Math.min(v, maxWd).toFixed(1);
      const depInt = +(actDep * game.sRate).toFixed(2);
      const wdInt = +(actWd * game.sRate).toFixed(2);
      const depNote = maxDep > 0 ? `Gửi ${actDep.toFixed(1)}tr (lãi +${depInt.toFixed(2)}/th)` : 'Hết tiền mặt gửi';
      const wdNote = maxWd > 0 ? `Rút ${actWd.toFixed(1)}tr (lãi -${wdInt.toFixed(2)}/th)` : 'Sổ trống';
      savPreview.textContent = `${depNote} • ${wdNote}`;
    };
    updateSavPreview();
    savInput?.addEventListener('input', () => {
      savedSavInputVal = savInput.value;
      updateSavPreview();
    });
    marketBox.querySelectorAll('[data-sav-preset]').forEach(btn => {
      btn.onclick = () => {
        const pv = +Number(btn.getAttribute('data-sav-preset')).toFixed(1);
        if (savInput && pv > 0) {
          savInput.value = String(pv);
          savedSavInputVal = savInput.value;
          updateSavPreview();
        }
      };
    });

    document.getElementById('mkt-buy-gold').onclick = () => handlers.tradeGold('BUY', 1);
    document.getElementById('mkt-sell-gold').onclick = () => handlers.tradeGold('SELL', 1);
    document.getElementById('mkt-buy-stock').onclick = () => handlers.tradeStock('BUY');
    document.getElementById('mkt-sell-stock').onclick = () => handlers.tradeStock('SELL');
    document.getElementById('mkt-sav-dep').onclick = () => {
      const val = Number(savInput?.value);
      if (Number.isFinite(val) && val > 0) handlers.adjustSavings('DEPOSIT', +val.toFixed(1));
    };
    document.getElementById('mkt-sav-wd').onclick = () => {
      const val = Number(savInput?.value);
      if (Number.isFinite(val) && val > 0) handlers.adjustSavings('WITHDRAW', +val.toFixed(1));
    };
    document.getElementById('mkt-sav-dep-cf')?.addEventListener('click', () => {
      if (cfDepAmt > 0) handlers.adjustSavings('DEPOSIT', cfDepAmt);
    });
    document.getElementById('mkt-sav-wd-cf')?.addEventListener('click', () => {
      if (cfWdAmt > 0) handlers.adjustSavings('WITHDRAW', cfWdAmt);
    });
    document.getElementById('mkt-sav-dep-all')?.addEventListener('click', () => {
      if (maxDep > 0) handlers.adjustSavings('DEPOSIT', maxDep);
    });
    document.getElementById('mkt-sav-wd-all')?.addEventListener('click', () => {
      if (maxWd > 0) handlers.adjustSavings('WITHDRAW', maxWd);
    });
    document.getElementById('mkt-toggle-sh').onclick = () => handlers.toggleSideHustle();
    marketBox.querySelectorAll('[data-mkt-borrow]').forEach(b => {
      b.onclick = () => handlers.borrowLoan(Number(b.getAttribute('data-mkt-borrow')));
    });
    marketBox.querySelectorAll('[data-mkt-repay]').forEach(b => {
      b.onclick = () => handlers.repayLoan(Number(b.getAttribute('data-mkt-repay')));
    });
  }
}

export function initChatUI(handlers) {
  const quickChipsEl = document.getElementById('chat-quick-chips');
  const emojiBarEl = document.getElementById('chat-emoji-bar');
  const toggleBtn = document.getElementById('chat-toggle-btn');
  const closeBtn = document.getElementById('chat-close-btn');
  const drawer = document.getElementById('chat-drawer');
  const inputEl = document.getElementById('chat-input');
  const sendBtn = document.getElementById('chat-send-btn');

  if (quickChipsEl) {
    quickChipsEl.innerHTML = QUICK_CHATS.map(q => `
      <button data-qchat="${q.replace(/"/g, '&quot;')}" class="px-2 py-1 rounded-lg bg-slate-800 hover:bg-amber-500/20 text-slate-200 hover:text-amber-300 border border-slate-700 text-[10px] font-semibold whitespace-nowrap transition">${q}</button>
    `).join('');
    quickChipsEl.querySelectorAll('[data-qchat]').forEach(btn => {
      btn.onclick = () => handlers.sendChat(btn.getAttribute('data-qchat'));
    });
  }

  if (emojiBarEl) {
    emojiBarEl.innerHTML = REACTION_EMOJIS.map(em => `
      <button data-remoji="${em}" class="w-8 h-8 rounded-xl bg-slate-800 hover:bg-amber-500/25 border border-slate-700 text-base flex items-center justify-center transition active:scale-90">${em}</button>
    `).join('');
    emojiBarEl.querySelectorAll('[data-remoji]').forEach(btn => {
      btn.onclick = () => handlers.sendReaction(btn.getAttribute('data-remoji'));
    });
  }

  const setChatDrawerOpen = (open) => {
    chatOpen = open;
    drawer?.classList.toggle('hidden', !chatOpen);
    if (chatOpen) markChatRead();
  };

  if (toggleBtn) toggleBtn.onclick = () => setChatDrawerOpen(!chatOpen);
  if (closeBtn) {
    closeBtn.onclick = () => {
      if (document.body.classList.contains('mobile-ui')) {
        closeMobileSheet();
      } else {
        setChatDrawerOpen(false);
      }
    };
  }

  const submitChat = () => {
    const val = inputEl?.value?.trim();
    if (!val) return;
    handlers.sendChat(val);
    inputEl.value = '';
  };
  if (sendBtn) sendBtn.onclick = submitChat;
  if (inputEl) {
    inputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        submitChat();
      }
    });
  }
}

export function appendChatMessage(msg) {
  const list = document.getElementById('chat-messages-list');
  if (!list) return;
  const item = document.createElement('div');
  if (msg.system) {
    item.className = 'text-[10px] text-sky-300 italic bg-sky-500/10 px-2 py-1 rounded-lg border border-sky-500/20';
    item.textContent = msg.text;
  } else {
    item.className = 'text-xs bg-slate-900/90 px-2.5 py-1.5 rounded-xl border border-slate-800';
    item.innerHTML = `<span class="font-bold text-amber-300">${msg.senderAvatar || '👤'} ${msg.senderName}:</span> <span class="text-slate-200">${msg.text}</span>`;
  }
  list.appendChild(item);
  list.scrollTop = list.scrollHeight;

  const chatVisibleMobile = document.body.classList.contains('mobile-ui') && activeMobileSheet === 'chat';
  const chatVisibleDesktop = !document.body.classList.contains('mobile-ui') && chatOpen;
  if (!chatVisibleMobile && !chatVisibleDesktop) {
    ['chat-unread-badge', 'm-chat-unread-badge'].forEach(id => {
      const badge = document.getElementById(id);
      if (!badge) return;
      const cur = Number(badge.textContent || 0) + 1;
      badge.textContent = String(cur);
      badge.classList.remove('hidden');
    });
  }
}

export function renderChatHistory(messages = []) {
  const list = document.getElementById('chat-messages-list');
  if (!list) return;
  list.innerHTML = '';
  messages.forEach(m => {
    const item = document.createElement('div');
    if (m.system) {
      item.className = 'text-[10px] text-sky-300 italic bg-sky-500/10 px-2 py-1 rounded-lg border border-sky-500/20';
      item.textContent = m.text;
    } else {
      item.className = 'text-xs bg-slate-900/90 px-2.5 py-1.5 rounded-xl border border-slate-800';
      item.innerHTML = `<span class="font-bold text-amber-300">${m.senderAvatar || '👤'} ${m.senderName}:</span> <span class="text-slate-200">${m.text}</span>`;
    }
    list.appendChild(item);
  });
  list.scrollTop = list.scrollHeight;
}
