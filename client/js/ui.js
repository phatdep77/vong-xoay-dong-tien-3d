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

export function syncHudAndSidebarPositions() {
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
  const specEl = document.getElementById('spectator-timer-span');
  if (!state.turnDeadlineAt || !state.game || state.game.turnState === 'GAME_OVER') {
    if (pill) pill.classList.add('hidden');
    if (specEl) specEl.textContent = '';
    return;
  }
  const rem = Math.max(0, Math.ceil((state.turnDeadlineAt - Date.now()) / 1000));
  if (pill) {
    pill.classList.remove('hidden');
    pill.textContent = `⏱️ ${rem}s`;
    pill.className = `px-2 py-1 rounded-lg border text-[11px] font-extrabold ${rem <= 10 ? 'bg-rose-500/25 border-rose-400 text-rose-300 animate-pulse' : 'bg-slate-900 border-amber-500/40 text-amber-300'}`;
  }
  if (specEl) {
    specEl.textContent = ` (${rem}s)`;
  }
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
  const modePill = document.getElementById('hud-mode-pill');
  if (modePill) {
    modePill.textContent = game.blitzMode ? '⚡ Nhanh 40th' : '🐢 Chuẩn 80th';
  }

  // Connection badge
  const connEl = document.getElementById('hud-conn-badge');
  if (connEl) {
    connEl.textContent = state.connected ? '🟢 Online' : '🔴 Mất mạng';
    connEl.className = `text-[10px] px-1.5 py-0.5 rounded font-bold border ${state.connected ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' : 'bg-rose-500/20 text-rose-300 border-rose-500/30'}`;
  }

  document.getElementById('hud-prof-track').textContent =
    `${me.avatar} ${me.profName} • ${me.track === 'OUTER' ? '🌟 Đường Cao Tốc Tự Do' : '🏙️ Vòng Xoáy Cơm Áo'}`;

  if (me.track === 'OUTER') {
    const targetDelta = game.fastTrackWinDelta || 50;
    const gainP = +(me.fastTrackP - me.entryFastTrackP).toFixed(1);
    const pct = Math.min(100, Math.max(5, Math.round((gainP / targetDelta) * 100)));
    document.getElementById('hud-escape-label').textContent = `Đích Cao Tốc (+${targetDelta} tr P)`;
    document.getElementById('hud-escape-val').textContent = `+${gainP} / +${targetDelta} tr/th`;
    document.getElementById('hud-escape-bar').style.width = pct + '%';
  } else {
    document.getElementById('hud-escape-label').textContent = 'Thoát Hiểm (P / C)';
    document.getElementById('hud-escape-val').textContent = `${fin.escapeRatio}% (${fin.P} / ${fin.C} tr)`;
    document.getElementById('hud-escape-bar').style.width = Math.max(3, fin.escapeRatio) + '%';
  }

  document.getElementById('hud-cash').textContent = me.cash.toFixed(1);
  document.getElementById('hud-savings').textContent = me.savings.toFixed(1);

  const cfEl = document.getElementById('hud-cf');
  cfEl.textContent = `${fin.CF >= 0 ? '+' : ''}${fin.CF.toFixed(1)} tr/th`;
  cfEl.className = `font-bold ${fin.CF >= 0 ? 'text-emerald-400' : 'text-rose-400'}`;

  const rwEl = document.getElementById('hud-runway');
  rwEl.textContent = me.track === 'OUTER' ? 'Tự Do' : `${fin.runway} tháng`;
  rwEl.className = `font-bold ${fin.runway >= 3 ? 'text-sky-300' : 'text-rose-400'}`;

  const shieldsVisual = '🛡️'.repeat(me.banLinh) + '🖤'.repeat(Math.max(0, me.maxBanLinh - me.banLinh));
  document.getElementById('hud-banlinh').textContent = `${shieldsVisual} ${me.banLinh}/${me.maxBanLinh}`;

  const monthsToTet = 12 - (me.paydayCount % 12);
  const monthStr = `Tháng ${me.paydayCount + 1} (Tết: ${monthsToTet}th)`;
  document.getElementById('hud-month').textContent = monthStr;
  const monthMinEl = document.getElementById('hud-month-min');
  if (monthMinEl) monthMinEl.textContent = monthStr;

  const phaseNames = { BOM: '🌱 BƠM', NONG: '🔥 NÓNG', HUT: '🌪️ HÚT', LANH: '❄️ LẠNH' };
  const curPhaseKey = game.macroPhasesOrder[game.currentPhaseIdx];
  document.getElementById('hud-macro-phase').textContent = phaseNames[curPhaseKey];
  const phaseMinEl = document.getElementById('hud-macro-phase-min');
  if (phaseMinEl) phaseMinEl.textContent = phaseNames[curPhaseKey];

  document.getElementById('hud-li').textContent = game.LI;
  document.getElementById('hud-ck').textContent = game.CK;
  document.getElementById('hud-gi').textContent = `${game.GI} (${getGoldPricePerChi(game)}tr)`;
  document.getElementById('hud-inf').textContent = `${game.M_pi.toFixed(2)}x • ${(game.lambda * 100).toFixed(2)}%`;

  // Current tile info for local player
  const curTile = me.track === 'OUTER' ? OUTER_TRACK_TILES[me.pos] : INNER_TRACK_TILES[me.pos];
  document.getElementById('cur-tile-index').textContent =
    `${me.track === 'OUTER' ? 'Cao Tốc' : 'Vòng Trong'} • Ô #${curTile.idx + 1}/${me.track === 'OUTER' ? 24 : 36}`;
  document.getElementById('cur-tile-name').textContent = `${curTile.icon} ${curTile.name}`;
  document.getElementById('cur-tile-desc').textContent = curTile.desc;

  // Spectator Banner
  const specBar = document.getElementById('spectator-status-bar');
  if (specBar && activeP) {
    if (!isMyTurn && game.turnState !== 'GAME_OVER') {
      const pa = game.pendingAction;
      let actionTxt = 'đang tung xúc xắc';
      if (pa?.type === 'DEAL') actionTxt = `đang xem thẻ "${pa.card.title}"`;
      else if (pa?.type === 'DEAL_TRANSFER') actionTxt = 'đang chào bán kèo cho cả bàn!';
      else if (pa?.type === 'DOODAD') actionTxt = 'đang xử lý Biến Cố Đời Thường';
      else if (pa?.type === 'TEMPTATION') actionTxt = 'đang đối mặt Cám Dỗ Sĩ Diện';
      else if (pa) actionTxt = 'đang thao tác quyết định';
      specBar.innerHTML = `⏳ Lượt của <strong>${activeP.avatar} ${activeP.name}</strong> (${activeP.profName}) — ${actionTxt}<span id="spectator-timer-span" class="text-amber-300 font-bold"></span>`;
      specBar.classList.remove('hidden');
    } else {
      specBar.classList.add('hidden');
    }
  }

  // Turn Badge & Roll Button
  const turnBadge = document.getElementById('turn-badge');
  if (turnBadge && activeP) {
    turnBadge.textContent = isMyTurn ? 'Lượt của Bạn' : `Lượt: ${activeP.name}`;
    turnBadge.className = `text-[10px] px-2 py-0.5 rounded-full font-bold border ${isMyTurn ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' : 'bg-slate-800 text-amber-300 border-amber-500/30'}`;
  }

  const rollBtn = document.getElementById('btn-roll-dice');
  const rollBtnMin = document.getElementById('btn-roll-dice-min');
  const diceBox = document.getElementById('dice-box');
  const diceBoxMin = document.getElementById('dice-box-min');
  if (!state.isAnimatingMove && game.lastRoll) {
    if (diceBox) diceBox.textContent = game.lastRoll;
    if (diceBoxMin) diceBoxMin.textContent = game.lastRoll;
  }

  const canRollNow = isMyTurn && game.turnState === 'READY_TO_ROLL' && !state.isAnimatingMove;
  if (canRollNow) {
    const label = me.skipTurns > 0 ? `NGHỈ LƯỢT (CÒN ${me.skipTurns})` : 'TUNG XÚC XẮC';
    [rollBtn, rollBtnMin].forEach(b => {
      if (!b) return;
      b.disabled = false;
      b.classList.remove('opacity-50', 'cursor-not-allowed');
      b.textContent = label;
    });
  } else {
    const label = state.isAnimatingMove
      ? 'ĐANG DI CHUYỂN...'
      : isMyTurn
        ? 'CHỜ XỬ LÝ...'
        : `${activeP?.avatar || '⏳'} LƯỢT ${activeP?.name?.slice(0, 10) || 'BẠN'}`;
    [rollBtn, rollBtnMin].forEach(b => {
      if (!b) return;
      b.disabled = true;
      b.classList.add('opacity-50', 'cursor-not-allowed');
      b.textContent = label;
    });
  }

  const shBtn = document.getElementById('btn-side-hustle-quick');
  if (shBtn) {
    const bonusTag = (me.sideHustleKitBonus || 0) > 0 ? ` • 🛠️+${me.sideHustleKitBonus}tr` : '';
    shBtn.textContent = `💼 Tay Trái: ${me.sideHustleActive ? `BẬT (${me.sideHustleMonths}/6th${bonusTag})` : `TẮT${bonusTag}`}`;
    shBtn.className = me.sideHustleActive
      ? 'px-2 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[11px] font-bold transition whitespace-nowrap'
      : 'px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 text-[11px] font-semibold transition whitespace-nowrap';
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
  if (ledgerBox) {
    ledgerBox.innerHTML = `
      <div class="p-3 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-1.5">
        <div class="flex items-center justify-between border-b border-slate-800 pb-1.5">
          <span class="font-extrabold text-emerald-400 uppercase text-[11px]">2.1 Thu Nhập Hàng Tháng (I)</span>
          <span class="font-extrabold text-emerald-300 text-sm">${fin.I.toFixed(2)} tr</span>
        </div>
        <div class="flex justify-between text-slate-300"><span>Lương cứng (L) ${p.unemployed ? '<em class="text-rose-400">(Thất nghiệp)</em>' : ''}</span><span class="font-bold text-white">${fin.L_eff.toFixed(2)} tr</span></div>
        <div class="flex justify-between text-slate-300"><span>Nghề tay trái (T) ${p.sideHustleActive ? `<em class="text-emerald-400">(${p.sideHustleMonths}/6th)</em>` : '<em class="text-slate-500">(Tắt)</em>'}</span><span class="font-bold text-emerald-300">+${fin.T_eff.toFixed(2)} tr</span></div>
        <div class="flex justify-between text-slate-300"><span>Lãi sổ tiết kiệm (${(game.sRate * 100).toFixed(2)}%)</span><span class="font-bold text-sky-300">+${fin.sS.toFixed(2)} tr</span></div>
        <div class="flex justify-between text-slate-300"><span>Cổ tức HOSE (D)</span><span class="font-bold text-sky-300">+${fin.D.toFixed(2)} tr</span></div>
        <div class="flex justify-between text-slate-300"><span>Cho thuê phòng / xe (R)</span><span class="font-bold text-sky-300">+${fin.R.toFixed(2)} tr</span></div>
        <div class="flex justify-between text-slate-300"><span>Lợi nhuận kinh doanh (B × ${game.f_t})</span><span class="font-bold text-sky-300">+${fin.B.toFixed(2)} tr</span></div>
        <div class="pt-1 border-t border-slate-800 flex justify-between font-bold text-amber-300"><span>Thu nhập thụ động (P)</span><span>${fin.P.toFixed(2)} tr/th</span></div>
      </div>

      <div class="p-3 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-1.5">
        <div class="flex items-center justify-between border-b border-slate-800 pb-1.5">
          <span class="font-extrabold text-rose-400 uppercase text-[11px]">2.2 Chi Phí Hàng Tháng (C)</span>
          <span class="font-extrabold text-rose-300 text-sm">${fin.C.toFixed(2)} tr</span>
        </div>
        <div class="flex justify-between text-slate-300"><span>Thuế & BH (X = ${(p.tau * 100).toFixed(1)}% + 5%·R)</span><span>-${fin.X.toFixed(2)} tr</span></div>
        <div class="flex justify-between text-slate-300"><span>Thuê nhà (H_thuê × M_π) ${p.hasinflationShield ? '<em class="text-emerald-400">(Có nhà)</em>' : ''}</span><span>-${fin.H_thue_eff.toFixed(2)} tr</span></div>
        <div class="flex justify-between text-slate-300"><span>Ăn uống & sinh hoạt (A × M_π)</span><span>-${fin.A_eff.toFixed(2)} tr</span></div>
        <div class="flex justify-between text-slate-300"><span>Hiếu hỉ (G × M_π)</span><span>-${fin.G_eff.toFixed(2)} tr</span></div>
        <div class="flex justify-between text-slate-300"><span>Nuôi con (K • ${p.children.length} bé × ${getChildConfigForProf(p.profId).monthlyCost}tr)</span><span>-${fin.K.toFixed(2)} tr</span></div>
        <div class="flex justify-between text-slate-300"><span>Chi phí nghề (V × M_π)</span><span>-${fin.V_eff.toFixed(2)} tr</span></div>
        ${fin.parentsCare > 0 ? `<div class="flex justify-between text-rose-300"><span>Chăm bố mẹ ốm (${p.parentsSickMonths}th)</span><span>-${fin.parentsCare.toFixed(2)} tr</span></div>` : ''}
        <div class="flex justify-between text-rose-300 font-semibold"><span>Lãi vay & Trả góp (Q)</span><span>-${fin.Q.toFixed(2)} tr</span></div>
      </div>

      <div class="p-3 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 border ${fin.isUnderwater ? 'border-rose-500 animate-pulse' : 'border-amber-500/30'} space-y-1.5">
        <div class="flex justify-between items-center">
          <span class="font-bold text-slate-300">Dòng tiền ròng (CF = I - C)</span>
          <span class="text-base font-extrabold ${fin.CF >= 0 ? 'text-emerald-400' : 'text-rose-400'}">${fin.CF >= 0 ? '+' : ''}${fin.CF.toFixed(2)} tr/th</span>
        </div>
        <div class="flex justify-between text-[11px] text-slate-400">
          <span>CF tối đa (Lương + Tay trái):</span>
          <span class="font-bold ${fin.cfWithMaxSideHustle >= 0 ? 'text-sky-300' : 'text-rose-400'}">${fin.cfWithMaxSideHustle >= 0 ? '+' : ''}${fin.cfWithMaxSideHustle.toFixed(2)} tr/th</span>
        </div>
        <div class="flex justify-between text-[11px] text-slate-400">
          <span>Tài sản ròng / Điểm Tự Do:</span>
          <span class="${fin.netWorth >= 0 ? 'text-amber-300' : 'text-rose-400'} font-bold">${fin.netWorth} tr / ${fin.freedomScore}đ</span>
        </div>
        ${fin.isUnderwater ? `
          <div class="mt-2 p-2.5 rounded-xl bg-rose-950/70 border border-rose-500/60 space-y-1.5">
            <div class="text-[11px] font-extrabold text-rose-300">🚨 TÌNH THẾ UNDERWATER!</div>
            <button id="btn-voluntary-bankrupt" class="w-full py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-[11px] shadow">
              💥 Nộp Đơn Phá Sản & Tái Cơ Cấu Nợ
            </button>
          </div>
        ` : ''}
      </div>
    `;
    document.getElementById('btn-voluntary-bankrupt')?.addEventListener('click', () => handlers.voluntaryBankruptcy());
  }

  const assetsBox = document.getElementById('tab-content-assets');
  if (assetsBox) {
    const assetsListHtml = p.assets.length === 0
      ? `<div class="p-3 rounded-xl bg-slate-900/60 border border-slate-800 text-slate-400 italic">Chưa có bất động sản, cổ phiếu hay cơ sở kinh doanh nào.</div>`
      : p.assets.map(a => {
          const mkt = getAssetMarketValue(a, game);
          const debtAmt = getAssetAttachedDebt(p, a);
          const netEq = getAssetNetEquity(p, a, game);
          const curCf = +(((a.b_cf || 0) + (a.r_cf || 0) + (a.d_cf || 0)) * (game.yieldBoost || 1)).toFixed(2);
          return `
            <div class="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
              <div class="space-y-0.5">
                <div class="font-bold text-white">${a.title}</div>
                <div class="text-[11px] text-slate-400">Mua: ${a.cost}tr • Thị giá: <strong class="text-amber-300">${mkt}tr</strong> ${debtAmt > 0 ? `(Ròng: ${netEq}tr)` : ''} • CF: <strong class="text-emerald-400">+${curCf}tr/th</strong></div>
              </div>
              <button data-sell-uid="${a.uid}" ${!isMyTurn ? 'disabled title="Chỉ bán tài sản trong lượt của bạn"' : ''} class="px-2.5 py-1 rounded-lg ${isMyTurn ? 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-300' : 'bg-slate-800 text-slate-500 cursor-not-allowed'} border border-amber-500/40 font-bold text-[11px] shrink-0">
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
            <div class="p-2.5 rounded-xl bg-slate-900 border border-rose-500/20 flex items-center justify-between gap-2">
              <div class="space-y-0.5">
                <div class="flex flex-wrap items-center gap-1.5"><span class="font-bold text-rose-200">${d.name}</span>${rateBadge}</div>
                <div class="text-[11px] text-slate-400">Dư nợ: <strong class="text-white">${d.principal}tr</strong> • Lãi: <strong class="text-rose-400">-${mPay}tr/th</strong></div>
              </div>
              <div class="flex items-center gap-1 shrink-0">
                ${d.principal > 10 ? `<button data-pay-debt="${d.id}" data-part="10" class="px-2 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-500/40 font-bold text-[10px]">Trả 10tr (+1🛡️)</button>` : ''}
                ${d.principal >= 40 ? `<button data-pay-debt="${d.id}" data-part="20" class="px-2 py-1 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-300 border border-indigo-500/40 font-bold text-[10px]">Trả 20tr (+1🛡️)</button>` : ''}
                <button data-pay-debt="${d.id}" data-part="" class="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 font-bold text-[11px]">Tất toán (+1🛡️)</button>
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
  if (marketBox) {
    const curPosTile = INNER_TRACK_TILES[p.pos];
    const atGoldShop = (p.track === 'INNER' && curPosTile.type === 'GOLD_SHOP');
    const atStockApp = (p.track === 'INNER' && curPosTile.type === 'STOCK_APP');
    const goldSpread = atGoldShop ? 1.5 : ((game.goldSpreadOverride || 0.03) * 100);
    const stockFee = atStockApp ? 0.3 : 1.0;

    marketBox.innerHTML = `
      <div class="p-3 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-2">
        <div class="flex items-center justify-between">
          <span class="font-extrabold text-yellow-400 text-xs">🪙 Tiệm Vàng Nhẫn SJC</span>
          <span class="text-[10px] px-2 py-0.5 rounded bg-yellow-500/20 text-yellow-300 font-bold">Chênh: ${goldSpread.toFixed(1)}%</span>
        </div>
        <div class="text-[11px] text-slate-300">Giá: <strong>${getGoldPricePerChi(game)} tr/chỉ</strong> • Đang giữ: <strong>${p.goldChi} chỉ</strong></div>
        <div class="grid grid-cols-2 gap-2">
          <button id="mkt-buy-gold" ${!isMyTurn ? 'disabled' : ''} class="py-1.5 rounded-xl ${isMyTurn ? 'bg-amber-500 hover:bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-500 cursor-not-allowed'} font-extrabold text-xs">+ Mua 1 chỉ</button>
          <button id="mkt-sell-gold" ${!isMyTurn ? 'disabled' : ''} class="py-1.5 rounded-xl bg-slate-800 ${isMyTurn ? 'hover:bg-slate-700 text-amber-300 border-amber-500/40' : 'text-slate-500 border-slate-700 cursor-not-allowed'} border font-bold text-xs">- Bán 1 chỉ</button>
        </div>
      </div>

      <div class="p-3 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-2">
        <div class="flex items-center justify-between">
          <span class="font-extrabold text-emerald-400 text-xs">📊 Sàn Chứng Khoán HOSE</span>
          <span class="text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold">Phí: ${stockFee.toFixed(1)}%</span>
        </div>
        <div class="text-[11px] text-slate-300">Giá Bluechip: <strong>${(15 * game.CK / 100).toFixed(1)} tr/lô</strong> (+0,05 tr/th)</div>
        <div class="grid grid-cols-2 gap-2">
          <button id="mkt-buy-stock" ${!isMyTurn ? 'disabled' : ''} class="py-1.5 rounded-xl ${isMyTurn ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950' : 'bg-slate-800 text-slate-500 cursor-not-allowed'} font-extrabold text-xs">+ Mua 1 lô</button>
          <button id="mkt-sell-stock" ${!isMyTurn ? 'disabled' : ''} class="py-1.5 rounded-xl bg-slate-800 ${isMyTurn ? 'hover:bg-slate-700 text-emerald-300 border-emerald-500/40' : 'text-slate-500 border-slate-700 cursor-not-allowed'} border font-bold text-xs">- Bán 1 lô</button>
        </div>
      </div>

      <div class="p-3 rounded-2xl bg-gradient-to-br from-amber-500/15 to-rose-500/10 border border-amber-500/40 space-y-2">
        <div class="flex items-center justify-between">
          <span class="font-extrabold text-amber-300 text-xs">🏦 Vay Ngân Hàng</span>
          <span class="text-[10px] px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 font-extrabold border border-rose-500/30">${(getBankLoanPromoRate(p, game) * 100).toFixed(0)}% → ${(getBankLoanFloatingRate(game) * 100).toFixed(1)}%</span>
        </div>
        <div class="text-[11px] text-slate-200">Đã dùng ưu đãi: <strong class="text-amber-300">${Math.min(2, p.promoLoanCount || 0)}/2</strong> • Dư nợ NH: <strong class="text-rose-300">${(p.debts.find(d => d.type === 'bank_loan_101')?.principal || 0).toFixed(1)} tr</strong></div>
        <div class="grid grid-cols-4 gap-1">
          <button data-mkt-borrow="10" class="py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-[11px]">+10tr</button>
          <button data-mkt-borrow="50" class="py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-[11px]">+50tr</button>
          <button data-mkt-borrow="100" class="py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-[11px]">+100tr</button>
          <button data-mkt-borrow="200" class="py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-[11px]">+200tr</button>
        </div>
        <div class="grid grid-cols-3 gap-1 pt-1">
          <button data-mkt-repay="10" class="py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-emerald-500/40 font-bold text-[11px]">Trả 10tr</button>
          <button data-mkt-repay="50" class="py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-emerald-500/40 font-bold text-[11px]">Trả 50tr</button>
          <button data-mkt-repay="99999" class="py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 font-extrabold text-[11px]">Trả Hết</button>
        </div>
      </div>

      <div class="p-3 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-2">
        <div class="flex items-center justify-between">
          <span class="font-extrabold text-sky-400 text-xs">🏦 Sổ Tiết Kiệm</span>
          <span class="text-[10px] px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 font-bold">${(game.sRate * 100).toFixed(2)}%/th</span>
        </div>
        <div class="grid grid-cols-2 gap-2">
          <button id="mkt-sav-dep" class="py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-extrabold text-xs">Gửi +10 tr</button>
          <button id="mkt-sav-wd" class="py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-sky-300 border border-sky-500/40 font-bold text-xs">Rút +10 tr</button>
        </div>
      </div>

      <div class="p-3 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-2">
        <div class="flex items-center justify-between">
          <span class="font-extrabold text-purple-400 text-xs">💼 Nghề Tay Trái (T)</span>
          <span class="text-[10px] px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 font-bold">+${p.T_potential} tr/th</span>
        </div>
        <button id="mkt-toggle-sh" class="w-full py-1.5 rounded-xl ${p.sideHustleActive ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40' : 'bg-purple-500 text-slate-950'} font-extrabold text-xs">
          ${p.sideHustleActive ? '⏸️ Tạm nghỉ Nghề Tay Trái' : `▶️ Bật Nghề Tay Trái (+${p.T_potential} tr/th)`}
        </button>
      </div>
    `;

    document.getElementById('mkt-buy-gold').onclick = () => handlers.tradeGold('BUY', 1);
    document.getElementById('mkt-sell-gold').onclick = () => handlers.tradeGold('SELL', 1);
    document.getElementById('mkt-buy-stock').onclick = () => handlers.tradeStock('BUY');
    document.getElementById('mkt-sell-stock').onclick = () => handlers.tradeStock('SELL');
    document.getElementById('mkt-sav-dep').onclick = () => handlers.adjustSavings('DEPOSIT', 10);
    document.getElementById('mkt-sav-wd').onclick = () => handlers.adjustSavings('WITHDRAW', 10);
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
  const unreadBadge = document.getElementById('chat-unread-badge');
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
    if (chatOpen && unreadBadge) {
      unreadBadge.textContent = '0';
      unreadBadge.classList.add('hidden');
    }
  };

  if (toggleBtn) toggleBtn.onclick = () => setChatDrawerOpen(!chatOpen);
  if (closeBtn) closeBtn.onclick = () => setChatDrawerOpen(false);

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
  const unreadBadge = document.getElementById('chat-unread-badge');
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

  if (!chatOpen && unreadBadge) {
    const cur = Number(unreadBadge.textContent || 0) + 1;
    unreadBadge.textContent = String(cur);
    unreadBadge.classList.remove('hidden');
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
