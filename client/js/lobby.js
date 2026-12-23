import { PROFESSIONS, NPC_PROFILES, getChildConfigForProf } from '/shared/constants.js';
import { copyTextWithFeedback, isMobileLayout } from './ui.js';

let mobileJoinExpanded = false;

const SHORT_PROF_LABELS = {
  teacher: 'GV',
  office: 'VP',
  driver: 'TX',
  it: 'IT',
  ceo: 'CEO'
};

export function renderLobbyAndWaitingRoom(state, handlers) {
  const lobbyOverlay = document.getElementById('lobby-overlay');
  const waitingOverlay = document.getElementById('waiting-room-overlay');
  const gameHudRoot = document.getElementById('game-hud-root');

  const isQuickLaunching = !!(state.quickStarting && state.room && state.room.status === 'LOBBY');
  const inLobbyEntry = !state.room || isQuickLaunching;
  const inWaitingRoom = !isQuickLaunching && state.room && state.room.status === 'LOBBY';
  const inGame = state.room && (state.room.status === 'PLAYING' || state.room.status === 'FINISHED');

  lobbyOverlay.classList.toggle('hidden', !inLobbyEntry);
  waitingOverlay.classList.toggle('hidden', !inWaitingRoom);
  gameHudRoot.classList.toggle('hidden', !inGame);

  if (inLobbyEntry) {
    if (isMobileLayout()) renderMobileEntryLobby(state, handlers);
    else renderDesktopEntryLobby(state, handlers);
  } else if (inWaitingRoom) {
    if (isMobileLayout()) renderMobileWaitingRoom(state, handlers);
    else renderDesktopWaitingRoom(state, handlers);
  }
}

function getProfSummaryText(profId) {
  const pr = PROFESSIONS[profId] || PROFESSIONS.office;
  const initQ = pr.initDebts.reduce((s, d) => s + d.monthly, 0);
  const initC = +(pr.L * pr.tau + pr.H_thue + pr.A + pr.G + pr.V + initQ).toFixed(1);
  const diffShort = pr.difficulty.split('(')[0].trim();
  return `${pr.icon} ${pr.name} • Lương ${pr.L}tr • Chi ${initC}tr • ${diffShort}`;
}

function renderMobileEntryLobby(state, handlers) {
  const container = document.getElementById('lobby-card-body');
  const savedSess = handlers.getSavedSession();
  const savedName = localStorage.getItem('vxdt_player_name') || '';
  const selectedProf = PROFESSIONS[state.preferredProf] ? state.preferredProf : 'office';
  const showJoin = mobileJoinExpanded || !!state.prefillRoomCode;
  const isBlitz = !!state.quickBlitz;

  const profIconsHtml = Object.values(PROFESSIONS).map(pr => {
    const active = pr.id === selectedProf;
    return `
      <button type="button" data-lobby-prof="${pr.id}" class="py-2 rounded-2xl border flex flex-col items-center justify-center gap-0.5 transition active:scale-95 ${
        active
          ? 'bg-amber-500/20 border-amber-400 text-amber-300 shadow-lg'
          : 'bg-slate-900/90 border-slate-800 text-slate-300'
      }">
        <span class="text-xl leading-none">${pr.icon}</span>
        <span class="text-[10px] font-extrabold tracking-tight">${SHORT_PROF_LABELS[pr.id] || pr.id.toUpperCase()}</span>
      </button>
    `;
  }).join('');

  container.innerHTML = `
    <div class="space-y-3">
      <!-- Centered Compact Header -->
      <div class="flex flex-col items-center text-center gap-1.5 pt-0.5">
        <div class="w-12 h-12 rounded-2xl gold-gradient flex items-center justify-center font-black text-slate-950 text-2xl shadow-lg">₫</div>
        <h1 class="text-xl font-black text-amber-400 tracking-tight leading-tight">VÒNG XOÁY ĐỒNG TIỀN</h1>
        <span id="lobby-server-status" class="px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
          state.connected
            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
            : 'bg-amber-500/15 text-amber-300 border-amber-500/40 animate-pulse'
        }">
          ${state.connected ? '🟢 Server sẵn sàng' : '⏳ Đang đánh thức server (~30s)...'}
        </span>
      </div>

      ${savedSess && !state.quickStarting ? `
        <div class="px-3 py-2 rounded-2xl bg-sky-500/15 border border-sky-400/40 flex items-center justify-between gap-2 text-xs">
          <button id="btn-reconnect-saved" type="button" class="flex-1 text-left font-extrabold text-sky-300 truncate">
            🔄 Vào lại phòng ${savedSess.roomCode}
          </button>
          <button id="btn-clear-saved-sess" type="button" aria-label="Bỏ qua" class="w-7 h-7 rounded-full bg-slate-800 text-slate-300 font-bold text-xs shrink-0">✕</button>
        </div>
      ` : ''}

      <!-- Name Input -->
      <input id="lobby-player-name" type="text" maxlength="24" value="${savedName.replace(/"/g, '&quot;')}" placeholder="Tên của bạn (VD: Phát, Lan...)" class="w-full px-3.5 py-2.5 rounded-2xl bg-slate-950/90 border border-slate-700 focus:border-amber-400 outline-none text-white font-semibold text-base text-center" />

      <!-- 5-Icon Profession Picker -->
      <div class="space-y-1.5">
        <div class="grid grid-cols-5 gap-1.5">${profIconsHtml}</div>
        <div id="m-lobby-prof-summary" class="text-[11px] text-center text-slate-300 font-semibold truncate px-1">
          ${getProfSummaryText(selectedProf)}
        </div>
      </div>

      <!-- Mode Toggle (2 compact pills) -->
      <div class="grid grid-cols-2 gap-1.5 bg-slate-900/90 p-1 rounded-2xl border border-slate-800">
        <button type="button" id="m-mode-normal" class="py-1.5 rounded-xl text-xs font-extrabold transition ${
          !isBlitz ? 'bg-amber-500 text-slate-950 shadow' : 'text-slate-300'
        }">🐢 Chuẩn 80th</button>
        <button type="button" id="m-mode-blitz" class="py-1.5 rounded-xl text-xs font-extrabold transition ${
          isBlitz ? 'bg-amber-500 text-slate-950 shadow' : 'text-slate-300'
        }">⚡ Nhanh 40th</button>
      </div>

      <!-- Hero 1-Tap Play Button -->
      <button id="btn-quick-solo" type="button" ${state.quickStarting ? 'disabled' : ''} class="w-full py-3.5 rounded-2xl gold-gradient hover:brightness-110 text-slate-950 font-black text-sm tracking-wide shadow-xl border border-amber-200/60 transition active:scale-[0.98] ${state.quickStarting ? 'opacity-60 cursor-wait' : ''}">
        ${state.quickStarting ? '⏳ Đang mở bàn đấu...' : '🎲 CHƠI NGAY (Đấu 3 Bot AI)'}
      </button>

      <!-- Secondary Row: Create / Join -->
      <div class="grid grid-cols-2 gap-2">
        <button id="btn-create-room" type="button" class="py-2.5 rounded-2xl bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/35 font-extrabold text-xs transition active:scale-95">
          🏠 Tạo Phòng
        </button>
        <button id="btn-toggle-join-box" type="button" class="py-2.5 rounded-2xl bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-emerald-500/35 font-extrabold text-xs transition active:scale-95">
          🔑 Nhập Mã
        </button>
      </div>

      <!-- Expandable Room Code Entry -->
      <div id="m-join-box" class="${showJoin ? '' : 'hidden'} flex items-center gap-2">
        <input id="lobby-room-code" type="text" maxlength="6" value="${state.prefillRoomCode || ''}" placeholder="MÃ 6 KÝ TỰ" class="flex-1 min-w-0 px-3 py-2.5 rounded-2xl bg-slate-950 border border-emerald-500/40 focus:border-emerald-400 outline-none text-center text-base font-black tracking-widest uppercase text-amber-300" />
        <button id="btn-join-room" type="button" class="px-5 py-2.5 rounded-2xl emerald-gradient text-slate-950 font-black text-xs shrink-0 shadow">Vào</button>
      </div>

      <div id="lobby-error-box" class="hidden p-2 rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-300 text-xs font-bold text-center"></div>

      <div class="text-center pt-0.5">
        <a href="/offline" class="text-[11px] text-slate-400 hover:text-amber-300 underline underline-offset-2 font-medium">
          Chơi bản Offline 1 người
        </a>
      </div>
    </div>
  `;

  const readNameAndProf = () => {
    const rawName = document.getElementById('lobby-player-name')?.value.trim() || '';
    if (rawName) localStorage.setItem('vxdt_player_name', rawName);
    return { playerName: rawName || 'Người chơi', profId: state.preferredProf || 'office' };
  };

  container.querySelectorAll('[data-lobby-prof]').forEach(btn => {
    btn.onclick = () => {
      const pid = btn.getAttribute('data-lobby-prof');
      state.preferredProf = pid;
      renderMobileEntryLobby(state, handlers);
    };
  });

  document.getElementById('m-mode-normal').onclick = () => {
    state.quickBlitz = false;
    renderMobileEntryLobby(state, handlers);
  };
  document.getElementById('m-mode-blitz').onclick = () => {
    state.quickBlitz = true;
    renderMobileEntryLobby(state, handlers);
  };

  document.getElementById('btn-quick-solo').onclick = () => {
    const { playerName, profId } = readNameAndProf();
    handlers.quickSolo({ playerName, profId, blitzMode: !!state.quickBlitz });
  };

  document.getElementById('btn-create-room').onclick = () => {
    const { playerName, profId } = readNameAndProf();
    handlers.createRoom({ playerName, profId });
  };

  document.getElementById('btn-toggle-join-box').onclick = () => {
    mobileJoinExpanded = !mobileJoinExpanded;
    const box = document.getElementById('m-join-box');
    box?.classList.toggle('hidden', !mobileJoinExpanded);
    if (mobileJoinExpanded) {
      document.getElementById('lobby-room-code')?.focus();
    }
  };

  document.getElementById('btn-join-room').onclick = () => {
    const { playerName, profId } = readNameAndProf();
    const roomCode = document.getElementById('lobby-room-code')?.value.trim().toUpperCase() || '';
    if (!roomCode) {
      showLobbyError('Vui lòng nhập mã phòng 6 ký tự!');
      return;
    }
    handlers.joinRoom({ roomCode, playerName, profId });
  };

  document.getElementById('btn-reconnect-saved')?.addEventListener('click', () => handlers.reconnectSaved());
  document.getElementById('btn-clear-saved-sess')?.addEventListener('click', () => {
    handlers.clearSavedSession();
    renderMobileEntryLobby(state, handlers);
  });
}

function renderDesktopEntryLobby(state, handlers) {
  const container = document.getElementById('lobby-card-body');
  const savedSess = handlers.getSavedSession();
  const savedName = localStorage.getItem('vxdt_player_name') || '';

  const profOptions = Object.values(PROFESSIONS).map(pr => `
    <option value="${pr.id}">${pr.icon} ${pr.name} — Lương ${pr.L}tr • ${pr.difficulty.split('(')[0].trim()}</option>
  `).join('');

  container.innerHTML = `
    <div class="space-y-3.5 sm:space-y-4">
      <div class="flex items-center justify-between flex-wrap gap-2">
        <div class="flex items-center gap-2.5 sm:gap-3">
          <div class="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl gold-gradient flex items-center justify-center font-black text-slate-950 text-2xl shadow-lg shrink-0">₫</div>
          <div>
            <div class="flex items-center gap-1.5 sm:gap-2 flex-wrap">
              <h1 class="text-lg sm:text-2xl font-extrabold text-amber-400 tracking-tight">VÒNG XOÁY ĐỒNG TIỀN 3D</h1>
              <span class="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 text-[10px] sm:text-[11px] font-extrabold">ONLINE MULTIPLAYER</span>
            </div>
            <p class="text-[11px] sm:text-xs text-slate-300">Chơi cùng 2–4 người bạn trực tuyến hoặc đấu ngay 3 Bot AI trên điện thoại</p>
          </div>
        </div>
        <div class="flex items-center gap-2 flex-wrap">
          <span id="lobby-server-status" class="px-2.5 py-1 rounded-xl text-[11px] font-bold border ${state.connected ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40' : 'bg-amber-500/15 text-amber-300 border-amber-500/40 animate-pulse'}">
            ${state.connected ? '🟢 Server sẵn sàng' : '⏳ Đang kết nối / đánh thức server (~30s nếu vừa ngủ đông)...'}
          </span>
          <a href="/phone" class="desktop-only-el px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-xs font-extrabold transition">
            📱 Xem trên khung Smartphone
          </a>
          <a href="/offline" class="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-600 text-xs font-bold transition">
            🕹️ Bản Offline 1 Người
          </a>
        </div>
      </div>

      ${savedSess && !state.quickStarting ? `
        <div class="p-3 rounded-2xl bg-sky-500/15 border border-sky-400/40 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div>
            <div class="font-extrabold text-sky-300">🔄 Phát hiện ván đấu đang chơi dở tại phòng ${savedSess.roomCode}</div>
            <div class="text-slate-300 mt-0.5">Nếu bạn vừa lỡ F5 hoặc rớt mạng, bấm để quay lại ngay đúng ghế cũ!</div>
          </div>
          <div class="flex gap-2 w-full sm:w-auto justify-end">
            <button id="btn-clear-saved-sess" class="px-3 py-2 sm:py-1.5 rounded-xl bg-slate-800 text-slate-300 font-bold">Bỏ qua</button>
            <button id="btn-reconnect-saved" class="px-4 py-2 sm:py-1.5 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-extrabold shadow">Vào Lại Phòng ${savedSess.roomCode}</button>
          </div>
        </div>
      ` : ''}

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 p-3 sm:p-4 rounded-2xl bg-slate-900/90 border border-slate-800 text-xs">
        <div>
          <label class="block text-[11px] font-bold text-slate-300 uppercase mb-1">Tên hiển thị của bạn</label>
          <input id="lobby-player-name" type="text" maxlength="24" value="${savedName.replace(/"/g, '&quot;')}" placeholder="Ví dụ: Phát, Minh, Lan..." class="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 focus:border-amber-400 outline-none text-white font-semibold text-base sm:text-xs" />
        </div>
        <div>
          <label class="block text-[11px] font-bold text-slate-300 uppercase mb-1">Chọn Ngành Nghề Khởi Đầu</label>
          <select id="lobby-prof-select" class="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 focus:border-amber-400 outline-none text-white font-semibold text-base sm:text-xs">
            ${profOptions}
          </select>
        </div>
      </div>

      <!-- 1-Tap Solo vs 3 Bot AI -->
      <div class="p-3 sm:p-3.5 rounded-2xl bg-gradient-to-r from-sky-500/15 via-indigo-500/15 to-amber-500/15 border border-sky-400/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div class="space-y-1">
          <div class="text-xs sm:text-sm font-extrabold text-sky-300">⚡ CHƠI NHANH (1 CHẠM)</div>
          <p class="text-[11px] text-slate-300">Vào thẳng bàn 3D cùng 3 Bot AI thông minh — không giới hạn thời gian suy nghĩ.</p>
          <label class="inline-flex items-center gap-2 text-[11px] text-amber-300 font-bold cursor-pointer pt-0.5">
            <input id="lobby-quick-blitz" type="checkbox" ${state.quickBlitz ? 'checked' : ''} class="accent-amber-500 w-4 h-4 rounded" />
            <span>⚡ Bật Ván Nhanh 40 tháng (nhân 1,8× dòng tiền)</span>
          </label>
        </div>
        <button id="btn-quick-solo" ${state.quickStarting ? 'disabled' : ''} class="w-full sm:w-auto px-5 py-3 rounded-xl bg-gradient-to-r from-sky-400 to-emerald-400 hover:brightness-110 text-slate-950 font-black text-xs sm:text-sm shadow-lg transition shrink-0 ${state.quickStarting ? 'opacity-60 cursor-wait' : ''}">
          ${state.quickStarting ? '⏳ Đang mở bàn đấu...' : '🤖 Chơi Ngay 1 Người vs 3 Bot AI'}
        </button>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
        <!-- Tạo phòng mới -->
        <div class="p-3.5 sm:p-4 rounded-2xl bg-gradient-to-br from-amber-500/15 to-slate-900 border border-amber-500/40 space-y-2.5 flex flex-col justify-between">
          <div>
            <div class="text-sm font-extrabold text-amber-300">🏠 TẠO PHÒNG MỚI</div>
            <p class="text-xs text-slate-300 mt-1 leading-relaxed">
              Sinh mã mời 6 ký tự gửi bạn bè qua Zalo/Messenger. Có thể chọn Ván Chuẩn 80th hoặc Ván Nhanh 40th và thêm Bot AI.
            </p>
          </div>
          <button id="btn-create-room" class="w-full py-3 rounded-xl gold-gradient hover:brightness-110 text-slate-950 font-extrabold text-sm shadow-lg transition">
            ✨ Tạo Phòng & Lấy Mã Mời
          </button>
        </div>

        <!-- Vào phòng bằng mã -->
        <div class="p-3.5 sm:p-4 rounded-2xl bg-gradient-to-br from-emerald-500/15 to-slate-900 border border-emerald-500/40 space-y-2.5 flex flex-col justify-between">
          <div>
            <div class="text-sm font-extrabold text-emerald-300">🔑 VÀO PHÒNG BẰNG MÃ MỜI</div>
            <input id="lobby-room-code" type="text" maxlength="6" value="${state.prefillRoomCode || ''}" placeholder="NHẬP MÃ 6 KÝ TỰ (VD: VX8492)" class="mt-2 w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 focus:border-emerald-400 outline-none text-center text-base font-extrabold tracking-widest uppercase text-amber-300" />
          </div>
          <button id="btn-join-room" class="w-full py-3 rounded-xl emerald-gradient hover:brightness-110 text-slate-950 font-extrabold text-sm shadow-lg transition">
            🚀 Tham Gia Bàn Chơi
          </button>
        </div>
      </div>

      <div id="lobby-error-box" class="hidden p-2.5 rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-300 text-xs font-bold text-center"></div>
    </div>
  `;

  const profSel = document.getElementById('lobby-prof-select');
  profSel.value = state.preferredProf || 'office';

  const getNameAndProf = () => {
    const rawName = document.getElementById('lobby-player-name').value.trim();
    const profId = document.getElementById('lobby-prof-select').value;
    if (rawName) localStorage.setItem('vxdt_player_name', rawName);
    return { playerName: rawName || 'Người chơi', profId };
  };

  document.getElementById('btn-quick-solo').onclick = () => {
    const { playerName, profId } = getNameAndProf();
    const blitzMode = !!document.getElementById('lobby-quick-blitz')?.checked;
    state.quickBlitz = blitzMode;
    handlers.quickSolo({ playerName, profId, blitzMode });
  };

  document.getElementById('btn-create-room').onclick = () => {
    const { playerName, profId } = getNameAndProf();
    handlers.createRoom({ playerName, profId });
  };

  document.getElementById('btn-join-room').onclick = () => {
    const { playerName, profId } = getNameAndProf();
    const roomCode = document.getElementById('lobby-room-code').value.trim().toUpperCase();
    if (!roomCode) {
      showLobbyError('Vui lòng nhập mã phòng 6 ký tự!');
      return;
    }
    handlers.joinRoom({ roomCode, playerName, profId });
  };

  const recBtn = document.getElementById('btn-reconnect-saved');
  if (recBtn) {
    recBtn.onclick = () => handlers.reconnectSaved();
  }
  const clrBtn = document.getElementById('btn-clear-saved-sess');
  if (clrBtn) {
    clrBtn.onclick = () => {
      handlers.clearSavedSession();
      renderDesktopEntryLobby(state, handlers);
    };
  }
}

export function showLobbyError(msg) {
  const el = document.getElementById('lobby-error-box');
  if (el) {
    el.textContent = msg;
    el.classList.remove('hidden');
  }
}

export function updateLobbyConnectionStatus(connected) {
  const el = document.getElementById('lobby-server-status');
  if (!el) return;
  if (isMobileLayout()) {
    el.className = connected
      ? 'px-2.5 py-0.5 rounded-full text-[10px] font-bold border bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
      : 'px-2.5 py-0.5 rounded-full text-[10px] font-bold border bg-amber-500/15 text-amber-300 border-amber-500/40 animate-pulse';
    el.textContent = connected ? '🟢 Server sẵn sàng' : '⏳ Đang đánh thức server (~30s)...';
  } else {
    el.className = connected
      ? 'px-2.5 py-1 rounded-xl text-[11px] font-bold border bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
      : 'px-2.5 py-1 rounded-xl text-[11px] font-bold border bg-amber-500/15 text-amber-300 border-amber-500/40 animate-pulse';
    el.textContent = connected ? '🟢 Server sẵn sàng' : '⏳ Đang kết nối / đánh thức server (~30s nếu vừa ngủ đông)...';
  }
}

function renderMobileWaitingRoom(state, handlers) {
  const room = state.room;
  const isHost = room.hostId === state.myPlayerId;
  const mySeat = room.seats.find(s => s.id === state.myPlayerId);
  const myProfId = mySeat ? mySeat.profId : 'office';
  const container = document.getElementById('waiting-room-body');
  const inviteUrl = `${window.location.origin}/?room=${room.code}`;
  const maxP = room.settings.maxPlayers || 4;

  const seatCards = [];
  for (let i = 0; i < maxP; i++) {
    const seat = room.seats[i];
    if (seat) {
      const pr = PROFESSIONS[seat.profId] || PROFESSIONS.office;
      const isMe = seat.id === state.myPlayerId;
      seatCards.push(`
        <div class="p-2.5 rounded-2xl border ${isMe ? 'bg-amber-500/15 border-amber-400/60' : 'bg-slate-900/90 border-slate-800'} flex flex-col gap-1 text-xs min-w-0">
          <div class="flex items-center gap-1.5 min-w-0">
            <span class="text-lg shrink-0">${pr.icon}</span>
            <span class="font-extrabold text-white truncate">${seat.name}</span>
          </div>
          <div class="flex items-center justify-between text-[10px] text-slate-400">
            <span class="truncate">${SHORT_PROF_LABELS[seat.profId] || pr.name} • ${pr.L}tr</span>
            <span class="${seat.ready ? 'text-emerald-300' : 'text-amber-300'} font-bold shrink-0">${seat.ready ? '✅' : '⏳'}</span>
          </div>
        </div>
      `);
    } else if (room.settings.fillWithBots) {
      const npc = NPC_PROFILES[Math.min(NPC_PROFILES.length - 1, i - room.seats.length)];
      seatCards.push(`
        <div class="p-2.5 rounded-2xl border border-dashed border-slate-700 bg-slate-900/50 flex flex-col gap-1 text-xs opacity-85 min-w-0">
          <div class="flex items-center gap-1.5 min-w-0">
            <span class="text-lg shrink-0">${npc.avatar}</span>
            <span class="font-bold text-slate-300 truncate">${npc.name}</span>
          </div>
          <div class="text-[10px] text-sky-400 font-bold">🤖 Bot AI</div>
        </div>
      `);
    } else {
      seatCards.push(`
        <div class="p-2.5 rounded-2xl border border-dashed border-slate-800 bg-slate-950/40 flex items-center justify-center text-[11px] text-slate-500 min-h-[60px]">
          Ghế trống #${i + 1}
        </div>
      `);
    }
  }

  const profIconsHtml = Object.values(PROFESSIONS).map(pr => {
    const selected = pr.id === myProfId;
    return `
      <button type="button" data-prof-pick="${pr.id}" class="py-2 rounded-2xl border flex flex-col items-center justify-center gap-0.5 transition active:scale-95 ${
        selected ? 'bg-amber-500/20 border-amber-400 text-amber-300 shadow' : 'bg-slate-900/90 border-slate-800 text-slate-300'
      }">
        <span class="text-xl leading-none">${pr.icon}</span>
        <span class="text-[10px] font-extrabold">${SHORT_PROF_LABELS[pr.id] || pr.id.toUpperCase()}</span>
      </button>
    `;
  }).join('');

  container.innerHTML = `
    <div class="space-y-3">
      <!-- Compact Header -->
      <div class="flex items-center justify-between gap-2 pb-2 border-b border-slate-800">
        <div class="flex items-center gap-1.5 min-w-0">
          <span class="text-xl font-black tracking-widest text-amber-300">${room.code}</span>
          <button id="btn-copy-code" type="button" class="px-2 py-1 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[11px] font-bold">📋 Mã</button>
          <button id="btn-copy-link" type="button" class="px-2 py-1 rounded-lg bg-sky-500/20 text-sky-300 border border-sky-500/40 text-[11px] font-bold">🔗 Mời</button>
        </div>
        <button id="btn-leave-waiting" type="button" aria-label="Rời phòng" class="w-9 h-9 rounded-xl bg-slate-800 text-rose-300 border border-slate-700 font-bold text-sm shrink-0">🚪</button>
      </div>
      <div id="copy-feedback" class="hidden text-[11px] text-emerald-400 font-bold text-center -mt-2"></div>

      <!-- 2x2 Seats Grid -->
      <div class="grid grid-cols-2 gap-2">${seatCards.join('')}</div>

      <!-- 5-Icon Profession Picker -->
      <div class="space-y-1">
        <div class="grid grid-cols-5 gap-1.5">${profIconsHtml}</div>
        <div class="text-[10px] text-center text-slate-300 font-semibold truncate">${getProfSummaryText(myProfId)}</div>
      </div>

      <!-- Collapsible Settings -->
      <details class="m-collapse rounded-2xl bg-slate-900/90 border border-slate-800 overflow-hidden">
        <summary class="px-3 py-2 text-xs font-bold text-amber-300 flex items-center justify-between">
          <span>⚙️ Tùy chỉnh luật ván đấu ${isHost ? '' : '(Chủ phòng)'}</span>
          <span class="text-slate-400">▾</span>
        </summary>
        <div class="px-2.5 pb-2.5 pt-1 grid grid-cols-2 gap-1.5 text-[11px] border-t border-slate-800">
          <label class="flex flex-col gap-1 p-2 rounded-xl bg-slate-950 border border-slate-800">
            <span class="text-slate-400 text-[10px]">Chế độ</span>
            <select id="set-blitz" ${!isHost ? 'disabled' : ''} class="bg-slate-900 text-amber-300 font-bold outline-none rounded px-1 py-0.5 text-sm">
              <option value="false" ${!room.settings.blitzMode ? 'selected' : ''}>Chuẩn 80th</option>
              <option value="true" ${room.settings.blitzMode ? 'selected' : ''}>Nhanh 40th</option>
            </select>
          </label>
          <label class="flex flex-col gap-1 p-2 rounded-xl bg-slate-950 border border-slate-800">
            <span class="text-slate-400 text-[10px]">Giới hạn lượt</span>
            <select id="set-timer" ${!isHost ? 'disabled' : ''} class="bg-slate-900 text-sky-300 font-bold outline-none rounded px-1 py-0.5 text-sm">
              <option value="30" ${room.settings.turnTimerSec === 30 ? 'selected' : ''}>30s</option>
              <option value="45" ${room.settings.turnTimerSec === 45 ? 'selected' : ''}>45s</option>
              <option value="60" ${room.settings.turnTimerSec === 60 ? 'selected' : ''}>60s</option>
              <option value="90" ${room.settings.turnTimerSec === 90 ? 'selected' : ''}>90s</option>
              <option value="0" ${room.settings.turnTimerSec === 0 ? 'selected' : ''}>Không GH</option>
            </select>
          </label>
          <label class="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-950 border border-slate-800">
            <span>Thêm Bot AI</span>
            <input id="set-bots" type="checkbox" ${room.settings.fillWithBots ? 'checked' : ''} ${!isHost ? 'disabled' : ''} class="accent-amber-500 w-4 h-4" />
          </label>
          <label class="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-950 border border-slate-800">
            <span>Nhượng chéo</span>
            <input id="set-cross-prof" type="checkbox" ${room.settings.allowCrossProfTransfer ? 'checked' : ''} ${!isHost ? 'disabled' : ''} class="accent-emerald-500 w-4 h-4" />
          </label>
        </div>
      </details>

      <!-- Main Bottom CTA -->
      <div class="flex gap-2">
        ${isHost ? `
          <button id="btn-start-match" type="button" class="flex-1 py-3.5 rounded-2xl gold-gradient text-slate-950 font-black text-sm shadow-xl active:scale-[0.98] transition">
            🚀 Bắt Đầu Ván Đấu!
          </button>
        ` : `
          <button id="btn-toggle-ready" type="button" class="flex-1 py-3.5 rounded-2xl ${mySeat?.ready ? 'bg-slate-800 text-slate-200 border border-slate-600' : 'emerald-gradient text-slate-950'} font-black text-sm shadow-lg">
            ${mySeat?.ready ? '⏸️ Bỏ Sẵn Sàng' : '✅ Sẵn Sàng'}
          </button>
        `}
      </div>
    </div>
  `;

  const showCopy = (msg) => {
    const fb = document.getElementById('copy-feedback');
    if (!fb) return;
    fb.textContent = msg;
    fb.classList.remove('hidden');
    setTimeout(() => fb.classList.add('hidden'), 2200);
  };

  document.getElementById('btn-copy-code').onclick = () => {
    copyTextWithFeedback(room.code, () => showCopy(`Đã chép mã ${room.code}!`));
  };
  document.getElementById('btn-copy-link').onclick = () => {
    copyTextWithFeedback(inviteUrl, () => showCopy('Đã chép link mời bạn bè!'));
  };
  document.getElementById('btn-leave-waiting').onclick = () => handlers.leaveRoom();
  document.getElementById('btn-toggle-ready')?.addEventListener('click', () => handlers.toggleReady());

  container.querySelectorAll('[data-prof-pick]').forEach(btn => {
    btn.onclick = () => handlers.selectProf(btn.getAttribute('data-prof-pick'));
  });

  if (isHost) {
    const emitSettings = () => {
      handlers.updateSettings({
        blitzMode: document.getElementById('set-blitz').value === 'true',
        turnTimerSec: Number(document.getElementById('set-timer').value),
        fillWithBots: document.getElementById('set-bots').checked,
        allowCrossProfTransfer: document.getElementById('set-cross-prof').checked
      });
    };
    document.getElementById('set-blitz').onchange = emitSettings;
    document.getElementById('set-timer').onchange = emitSettings;
    document.getElementById('set-bots').onchange = emitSettings;
    document.getElementById('set-cross-prof').onchange = emitSettings;
    document.getElementById('btn-start-match').onclick = () => handlers.startGame();
  }
}

function renderDesktopWaitingRoom(state, handlers) {
  const room = state.room;
  const isHost = room.hostId === state.myPlayerId;
  const mySeat = room.seats.find(s => s.id === state.myPlayerId);
  const myProfId = mySeat ? mySeat.profId : 'office';
  const container = document.getElementById('waiting-room-body');
  const inviteUrl = `${window.location.origin}/?room=${room.code}`;

  const seatCards = [];
  const maxP = room.settings.maxPlayers || 4;
  for (let i = 0; i < maxP; i++) {
    const seat = room.seats[i];
    if (seat) {
      const pr = PROFESSIONS[seat.profId] || PROFESSIONS.office;
      const isMe = seat.id === state.myPlayerId;
      seatCards.push(`
        <div class="p-3 rounded-2xl border ${isMe ? 'bg-amber-500/15 border-amber-400/60' : 'bg-slate-900/90 border-slate-800'} flex items-center justify-between gap-2 text-xs">
          <div class="flex items-center gap-2.5 min-w-0">
            <div class="w-9 h-9 rounded-xl bg-slate-800 flex items-center justify-center text-lg shrink-0">${pr.icon}</div>
            <div class="min-w-0">
              <div class="font-extrabold text-white truncate">
                ${seat.name} ${isMe ? '<span class="text-amber-300">(Bạn)</span>' : ''} ${seat.isHost ? '<span class="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">Chủ phòng</span>' : ''}
              </div>
              <div class="text-[11px] text-slate-400">${pr.name} • Lương ${pr.L}tr</div>
            </div>
          </div>
          <span class="px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${seat.ready ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'bg-slate-800 text-slate-400'}">
            ${seat.ready ? '✅ Sẵn sàng' : '⏳ Chờ'}
          </span>
        </div>
      `);
    } else if (room.settings.fillWithBots) {
      const npc = NPC_PROFILES[Math.min(NPC_PROFILES.length - 1, i - room.seats.length)];
      seatCards.push(`
        <div class="p-3 rounded-2xl border border-dashed border-slate-700 bg-slate-900/40 flex items-center justify-between text-xs opacity-80">
          <div class="flex items-center gap-2.5">
            <div class="w-9 h-9 rounded-xl bg-slate-800 flex items-center justify-center text-lg">${npc.avatar}</div>
            <div>
              <div class="font-bold text-slate-300">${npc.name} <span class="text-[10px] text-sky-400">(Bot AI)</span></div>
              <div class="text-[11px] text-slate-500">${PROFESSIONS[npc.profId].name} • Tự động lấp chỗ</div>
            </div>
          </div>
          <span class="text-[10px] px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/30 font-bold">🤖 AI</span>
        </div>
      `);
    } else {
      seatCards.push(`
        <div class="p-3 rounded-2xl border border-dashed border-slate-800 bg-slate-950/40 flex items-center justify-center text-xs text-slate-500">
          Ghế trống #${i + 1} (Đang chờ bạn bè nhập mã ${room.code})
        </div>
      `);
    }
  }

  const profPickerHtml = Object.values(PROFESSIONS).map(pr => {
    const selected = pr.id === myProfId;
    const initQ = pr.initDebts.reduce((s, d) => s + d.monthly, 0);
    const initC = +(pr.L * pr.tau + pr.H_thue + pr.A + pr.G + pr.V + initQ).toFixed(1);
    return `
      <button data-prof-pick="${pr.id}" class="text-left p-2.5 rounded-xl border transition ${selected ? 'bg-amber-500/20 border-amber-400 shadow-lg' : 'bg-slate-900/90 border-slate-800 hover:border-slate-600'}">
        <div class="flex items-center justify-between text-xs gap-1">
          <span class="font-extrabold text-white">${pr.icon} ${pr.name}</span>
          <span class="text-[11px] font-bold text-emerald-300 shrink-0">L: ${pr.L}tr</span>
        </div>
        <div class="text-[10px] text-slate-400 mt-0.5">Chi phí C: ${initC}tr • Nuôi con: +${getChildConfigForProf(pr.id).monthlyCost}tr • 🛡️ ${pr.banLinh}</div>
      </button>
    `;
  }).join('');

  container.innerHTML = `
    <div class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div>
          <div class="text-[11px] text-slate-400 uppercase font-bold">Phòng Chờ Trực Tuyến</div>
          <div class="flex flex-wrap items-center gap-2 mt-0.5">
            <span class="text-2xl font-black tracking-widest text-amber-300">${room.code}</span>
            <button id="btn-copy-code" class="px-2.5 py-1.5 sm:py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-xs font-bold">📋 Copy Mã</button>
            <button id="btn-copy-link" class="px-2.5 py-1.5 sm:py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-500/40 text-xs font-bold">🔗 Copy Link Mời</button>
          </div>
          <div id="copy-feedback" class="text-[11px] text-emerald-400 font-semibold h-4 mt-0.5"></div>
        </div>
        <button id="btn-leave-waiting" class="px-3 py-2 sm:py-1.5 rounded-xl bg-slate-800 hover:bg-rose-500/20 text-slate-300 hover:text-rose-300 border border-slate-700 text-xs font-bold">
          🚪 Rời Phòng
        </button>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div class="space-y-3">
          <div class="text-xs font-extrabold text-slate-300 uppercase">Người chơi trong bàn (${room.seats.length}/${maxP})</div>
          <div class="space-y-2">${seatCards.join('')}</div>

          <div class="p-3 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-2 text-xs">
            <div class="font-extrabold text-amber-300 text-[11px] uppercase">⚙️ Thiết Lập Ván Đấu ${isHost ? '(Chủ phòng)' : '(Chỉ Chủ phòng chỉnh)'}</div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label class="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-950 border border-slate-800">
                <span>Chế độ:</span>
                <select id="set-blitz" ${!isHost ? 'disabled' : ''} class="bg-slate-900 text-amber-300 font-bold outline-none rounded px-1">
                  <option value="false" ${!room.settings.blitzMode ? 'selected' : ''}>🐢 Chuẩn 80th</option>
                  <option value="true" ${room.settings.blitzMode ? 'selected' : ''}>⚡ Nhanh 40th</option>
                </select>
              </label>
              <label class="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-950 border border-slate-800">
                <span>Thời gian lượt:</span>
                <select id="set-timer" ${!isHost ? 'disabled' : ''} class="bg-slate-900 text-sky-300 font-bold outline-none rounded px-1">
                  <option value="30" ${room.settings.turnTimerSec === 30 ? 'selected' : ''}>30 giây</option>
                  <option value="45" ${room.settings.turnTimerSec === 45 ? 'selected' : ''}>45 giây</option>
                  <option value="60" ${room.settings.turnTimerSec === 60 ? 'selected' : ''}>60 giây</option>
                  <option value="90" ${room.settings.turnTimerSec === 90 ? 'selected' : ''}>90 giây</option>
                  <option value="0" ${room.settings.turnTimerSec === 0 ? 'selected' : ''}>Không giới hạn</option>
                </select>
              </label>
              <label class="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer">
                <span>Thêm Bot AI:</span>
                <input id="set-bots" type="checkbox" ${room.settings.fillWithBots ? 'checked' : ''} ${!isHost ? 'disabled' : ''} class="accent-amber-500 w-4 h-4" />
              </label>
              <label class="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer" title="Khi chào bán lại thẻ đặc quyền riêng của nghề (VD: CEO M&A), nghề khác có được phép mua không?">
                <span>Nhượng chéo nghề:</span>
                <input id="set-cross-prof" type="checkbox" ${room.settings.allowCrossProfTransfer ? 'checked' : ''} ${!isHost ? 'disabled' : ''} class="accent-emerald-500 w-4 h-4" />
              </label>
            </div>
          </div>
        </div>

        <div class="space-y-2.5">
          <div class="text-xs font-extrabold text-slate-300 uppercase">Chọn Ngành Nghề Của Bạn</div>
          <div class="grid grid-cols-1 gap-2">${profPickerHtml}</div>
        </div>
      </div>

      <div class="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-800">
        <button id="btn-toggle-ready" class="w-full sm:w-auto flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 font-bold text-xs">
          ${mySeat?.ready ? '⏸️ Bỏ Sẵn Sàng' : '✅ Sẵn Sàng'}
        </button>
        ${isHost ? `
          <button id="btn-start-match" class="w-full sm:w-auto flex-1 sm:flex-none px-6 py-2.5 rounded-xl gold-gradient hover:brightness-110 text-slate-950 font-extrabold text-sm shadow-lg">
            🚀 Bắt Đầu Ván Đấu!
          </button>
        ` : `
          <div class="w-full sm:w-auto flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-amber-300 font-semibold text-center">
            ⏳ Đang chờ Chủ phòng bấm Bắt đầu...
          </div>
        `}
      </div>
    </div>
  `;

  document.getElementById('btn-copy-code').onclick = () => {
    copyTextWithFeedback(room.code, () => {
      const fb = document.getElementById('copy-feedback');
      if (fb) fb.textContent = `Đã chép mã phòng ${room.code}!`;
    });
  };
  document.getElementById('btn-copy-link').onclick = () => {
    copyTextWithFeedback(inviteUrl, () => {
      const fb = document.getElementById('copy-feedback');
      if (fb) fb.textContent = 'Đã chép link mời bạn bè!';
    });
  };
  document.getElementById('btn-leave-waiting').onclick = () => handlers.leaveRoom();
  document.getElementById('btn-toggle-ready').onclick = () => handlers.toggleReady();

  container.querySelectorAll('[data-prof-pick]').forEach(btn => {
    btn.onclick = () => handlers.selectProf(btn.getAttribute('data-prof-pick'));
  });

  if (isHost) {
    const emitSettings = () => {
      handlers.updateSettings({
        blitzMode: document.getElementById('set-blitz').value === 'true',
        turnTimerSec: Number(document.getElementById('set-timer').value),
        fillWithBots: document.getElementById('set-bots').checked,
        allowCrossProfTransfer: document.getElementById('set-cross-prof').checked
      });
    };
    document.getElementById('set-blitz').onchange = emitSettings;
    document.getElementById('set-timer').onchange = emitSettings;
    document.getElementById('set-bots').onchange = emitSettings;
    document.getElementById('set-cross-prof').onchange = emitSettings;
    document.getElementById('btn-start-match').onclick = () => handlers.startGame();
  }
}
