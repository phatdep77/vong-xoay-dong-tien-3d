import { PROFESSIONS, NPC_PROFILES, getChildConfigForProf } from '/shared/constants.js';
import { copyTextWithFeedback } from './ui.js';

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
    renderEntryLobby(state, handlers);
  } else if (inWaitingRoom) {
    renderWaitingRoom(state, handlers);
  }
}

function renderEntryLobby(state, handlers) {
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
          <div class="text-xs sm:text-sm font-extrabold text-sky-300">⚡ CHƠI NHANH TRÊN ĐIỆN THOẠI (1 CHẠM)</div>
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
      renderEntryLobby(state, handlers);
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
  if (connected) {
    el.className = 'px-2.5 py-1 rounded-xl text-[11px] font-bold border bg-emerald-500/15 text-emerald-300 border-emerald-500/40';
    el.textContent = '🟢 Server sẵn sàng';
  } else {
    el.className = 'px-2.5 py-1 rounded-xl text-[11px] font-bold border bg-amber-500/15 text-amber-300 border-amber-500/40 animate-pulse';
    el.textContent = '⏳ Đang kết nối / đánh thức server (~30s nếu vừa ngủ đông)...';
  }
}

function renderWaitingRoom(state, handlers) {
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
        <!-- Cột trái: Danh sách người chơi + Cài đặt phòng -->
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

        <!-- Cột phải: Chọn ngành nghề của bản thân -->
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
