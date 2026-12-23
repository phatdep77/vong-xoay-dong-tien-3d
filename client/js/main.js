import {
  init3DScene,
  sync3DTokens,
  playStepPathAnimation,
  spawn3DEmojiReaction,
  setCameraMode,
  toggleMobileCameraMode,
  toggleUltraHD,
  setGraphicsPreset,
  setPerfCallback
} from './board3d.js';
import { playTone, toggleAudio, playDealOfferSound, playChatPing, playVictoryFanfare } from './audio.js';
import { renderLobbyAndWaitingRoom, showLobbyError, updateLobbyConnectionStatus } from './lobby.js';
import {
  syncActionModal,
  updateTransferCountdownBar,
  openNewbieTutorialModal,
  openRulesModal,
  openMonteCarloModal,
  isModalOpen,
  closeModal
} from './modals.js';
import {
  isMobileLayout,
  updateLayoutMode,
  syncHudAndSidebarPositions,
  toggleTopHud,
  toggleLeftSidebar,
  toggleRightSidebar,
  toggleRightPanelWidth,
  toggleDiceDock,
  toggleSectionBody,
  switchRightTab,
  updateAllUI,
  updateTurnTimerUI,
  showGameToast,
  initChatUI,
  appendChatMessage,
  renderChatHistory,
  initMobileSheets,
  openMobileSheet,
  toggleMobileSheet,
  closeMobileSheet,
  toggleMobileMacroPopover,
  closeMobileMacroPopover,
  copyTextWithFeedback
} from './ui.js';

const STORAGE_SESS_KEY = 'vxdt_online_session_v1';
const STORAGE_FPS_KEY = 'vxdt_show_fps';

const urlParams = new URLSearchParams(window.location.search);
const prefillRoom = (urlParams.get('room') || '').trim().toUpperCase().slice(0, 6);
const forceMobileParam = urlParams.get('mobile') === '1' || urlParams.get('embed') === 'phone';
if (forceMobileParam) {
  window.__VXDT_FORCE_MOBILE__ = true;
}

let showFpsBadge = urlParams.get('fps') === '1' || (() => {
  try { return localStorage.getItem(STORAGE_FPS_KEY) === '1'; } catch (e) { return false; }
})();

function syncFpsButtonUI() {
  const btn = document.getElementById('m-toggle-fps-btn');
  if (btn) {
    btn.textContent = showFpsBadge ? '📈 Hiện FPS: BẬT' : '📈 Hiện FPS: TẮT';
    btn.className = showFpsBadge
      ? 'px-2 py-0.5 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px] font-extrabold'
      : 'px-2 py-0.5 rounded-lg bg-slate-800 text-slate-300 border border-slate-700 text-[10px] font-bold';
  }
  const badge = document.getElementById('hud-fps-badge');
  if (badge && !showFpsBadge) badge.classList.add('hidden');
}

function clampSafeInset(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return null;
  return Math.max(0, Math.min(100, Math.round(n)));
}

function applySafeAreaOverrides(data = {}) {
  const rootStyle = document.documentElement.style;
  const map = [
    ['st', '--safe-top'],
    ['sb', '--safe-bottom'],
    ['sl', '--safe-left'],
    ['sr', '--safe-right']
  ];
  map.forEach(([key, cssVar]) => {
    if (data[key] === undefined || data[key] === null || data[key] === '') return;
    const clamped = clampSafeInset(data[key]);
    if (clamped !== null) {
      rootStyle.setProperty(cssVar, `${clamped}px`);
    }
  });
}

if (urlParams.get('embed') === 'phone') {
  document.addEventListener('DOMContentLoaded', () => {
    document.body.classList.add('embed-phone');
  });
  applySafeAreaOverrides({
    st: urlParams.get('st'),
    sb: urlParams.get('sb'),
    sl: urlParams.get('sl'),
    sr: urlParams.get('sr')
  });
}

window.addEventListener('message', (e) => {
  if (e.origin !== window.location.origin) return;
  const msg = e.data;
  if (!msg || typeof msg !== 'object') return;
  if (msg.type === 'vxdt:setGpu' && msg.preset) {
    setGraphicsPreset(msg.preset, { persist: false });
  } else if (msg.type === 'vxdt:safeArea') {
    applySafeAreaOverrides(msg);
  }
});

const state = {
  connected: false,
  room: null,
  game: null,
  myPlayerId: null,
  playerToken: null,
  turnDeadlineAt: null,
  isAnimatingMove: false,
  gameSpeed: 1,
  prefillRoomCode: prefillRoom,
  preferredProf: 'office',
  quickStarting: false,
  quickBlitz: false
};

function getSavedSession() {
  try {
    const raw = localStorage.getItem(STORAGE_SESS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.roomCode && parsed.playerToken) return parsed;
  } catch (e) {}
  return null;
}

function saveSession(roomCode, playerId, playerToken) {
  try {
    localStorage.setItem(STORAGE_SESS_KEY, JSON.stringify({ roomCode, playerId, playerToken }));
  } catch (e) {}
}

function clearSavedSession() {
  try {
    localStorage.removeItem(STORAGE_SESS_KEY);
  } catch (e) {}
}

function getStepDelay(spd) {
  if (spd >= 8) return 20;
  if (spd === 4) return 65;
  if (spd === 2) return 130;
  return 235;
}

function setGameSpeed(spd) {
  state.gameSpeed = spd;
  [1, 2, 4, 8].forEach(k => {
    const btn = document.getElementById('spd-' + k);
    if (btn) {
      btn.className = k === spd
        ? 'px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-500 text-slate-950 transition shadow'
        : 'px-1.5 py-0.5 rounded text-[10px] font-bold text-slate-400 hover:text-white transition';
    }
  });
  document.querySelectorAll('[data-m-spd]').forEach(btn => {
    const k = Number(btn.getAttribute('data-m-spd'));
    btn.className = k === spd
      ? 'flex-1 py-1.5 rounded-lg text-xs font-extrabold bg-amber-500 text-slate-950 shadow transition'
      : 'flex-1 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition';
  });
}

function syncAudioButtons(on) {
  const deskBtn = document.getElementById('btn-audio-toggle');
  if (deskBtn) deskBtn.textContent = on ? '🔊' : '🔇';
  const mQuick = document.getElementById('m-quick-audio-btn');
  if (mQuick) mQuick.textContent = on ? '🔊' : '🔇';
  const mMenu = document.getElementById('m-menu-audio-btn');
  if (mMenu) mMenu.textContent = on ? '🔊 Âm thanh: BẬT' : '🔇 Âm thanh: TẮT';
}

const socket = window.io();

function emitWithAck(event, payload) {
  return new Promise((resolve) => {
    socket.emit(event, payload, (res) => resolve(res));
  });
}

const handlers = {
  getSavedSession,
  clearSavedSession,

  quickSolo: async ({ playerName, profId, blitzMode }) => {
    if (state.quickStarting) return;
    if (!socket.connected) {
      return showLobbyError('Đang kết nối tới server, vui lòng đợi vài giây cho đèn chuyển xanh rồi bấm lại nhé!');
    }
    state.quickStarting = true;
    state.preferredProf = profId;
    renderEverything();

    try {
      const createRes = await emitWithAck('room:create', { playerName, profId });
      if (!createRes?.ok) {
        state.quickStarting = false;
        renderEverything();
        return showLobbyError(createRes?.error || 'Không tạo được bàn chơi.');
      }
      state.myPlayerId = createRes.playerId;
      state.playerToken = createRes.playerToken;
      state.room = createRes.room;
      saveSession(createRes.roomCode, createRes.playerId, createRes.playerToken);

      const setRes = await emitWithAck('room:update_settings', {
        blitzMode: !!blitzMode,
        fillWithBots: true,
        maxPlayers: 4,
        turnTimerSec: 0,
        allowCrossProfTransfer: true
      });
      if (!setRes?.ok) {
        state.quickStarting = false;
        renderEverything();
        return showLobbyError(setRes?.error || 'Không thiết lập được chế độ chơi nhanh.');
      }

      const startRes = await emitWithAck('room:start_game', {});
      if (!startRes?.ok) {
        state.quickStarting = false;
        renderEverything();
        return showLobbyError(startRes?.error || 'Không bắt đầu được ván đấu.');
      }
    } catch (err) {
      state.quickStarting = false;
      renderEverything();
      showLobbyError('Có lỗi kết nối khi khởi tạo bàn chơi nhanh.');
    }
  },

  createRoom: ({ playerName, profId }) => {
    if (!socket.connected) {
      return showLobbyError('Đang kết nối tới server, vui lòng đợi vài giây cho đèn chuyển xanh rồi bấm lại nhé!');
    }
    state.preferredProf = profId;
    socket.emit('room:create', { playerName, profId }, (res) => {
      if (!res?.ok) return showLobbyError(res?.error || 'Không tạo được phòng.');
      state.myPlayerId = res.playerId;
      state.playerToken = res.playerToken;
      state.room = res.room;
      saveSession(res.roomCode, res.playerId, res.playerToken);
      renderEverything();
    });
  },

  joinRoom: ({ roomCode, playerName, profId }) => {
    if (!socket.connected) {
      return showLobbyError('Đang kết nối tới server, vui lòng đợi vài giây cho đèn chuyển xanh rồi bấm lại nhé!');
    }
    state.preferredProf = profId;
    socket.emit('room:join', { roomCode, playerName, profId }, (res) => {
      if (!res?.ok) return showLobbyError(res?.error || 'Không vào được phòng.');
      state.myPlayerId = res.playerId;
      state.playerToken = res.playerToken;
      state.room = res.room;
      saveSession(res.roomCode, res.playerId, res.playerToken);
      renderEverything();
    });
  },

  reconnectSaved: () => {
    if (!socket.connected) {
      return showLobbyError('Đang kết nối tới server, vui lòng đợi vài giây cho đèn chuyển xanh rồi bấm lại nhé!');
    }
    const sess = getSavedSession();
    if (!sess) return;
    socket.emit('room:reconnect', { roomCode: sess.roomCode, playerToken: sess.playerToken }, (res) => {
      if (!res?.ok) {
        clearSavedSession();
        showLobbyError(res?.error || 'Phiên cũ đã hết hạn.');
        renderEverything();
        return;
      }
      state.myPlayerId = res.playerId;
      state.playerToken = res.playerToken;
      state.room = res.room;
      state.game = res.game;
      state.turnDeadlineAt = res.room?.turnDeadlineAt || null;
      renderChatHistory(res.room?.chat || []);
      renderEverything();
      showGameToast(`🔄 Đã kết nối lại phòng ${res.roomCode}!`, 'emerald');
    });
  },

  updateSettings: (settings) => {
    socket.emit('room:update_settings', settings);
  },

  selectProf: (profId) => {
    socket.emit('room:select_prof', { profId });
  },

  toggleReady: () => {
    socket.emit('room:toggle_ready', {});
  },

  startGame: () => {
    socket.emit('room:start_game', {});
  },

  rematch: () => {
    socket.emit('game:rematch', {});
  },

  leaveRoom: () => {
    closeMobileSheet();
    closeMobileMacroPopover();
    socket.emit('room:leave', {}, () => {
      clearSavedSession();
      state.room = null;
      state.game = null;
      state.myPlayerId = null;
      state.playerToken = null;
      state.turnDeadlineAt = null;
      state.quickStarting = false;
      renderEverything();
    });
  },

  rollDice: () => {
    closeMobileSheet();
    closeMobileMacroPopover();
    socket.emit('game:roll_dice', {});
  },

  resolveAction: (payload) => {
    socket.emit('game:resolve_action', payload);
  },

  respondDealTransfer: (payload) => {
    socket.emit('game:deal_transfer_respond', payload);
  },

  toggleSideHustle: () => {
    socket.emit('game:toggle_side_hustle', {});
  },

  tradeGold: (action, chiCount) => {
    socket.emit('game:trade_gold', { action, chiCount });
  },

  tradeStock: (action) => {
    socket.emit('game:trade_stock', { action });
  },

  adjustSavings: (action, amount) => {
    socket.emit('game:adjust_savings', { action, amount });
  },

  borrowLoan: (amount) => {
    socket.emit('game:borrow_loan', { amount });
  },

  repayLoan: (amount) => {
    socket.emit('game:repay_loan', { amount });
  },

  payoffDebt: (debtId, partialAmount) => {
    socket.emit('game:payoff_debt', { debtId, partialAmount });
  },

  sellAsset: (uid) => {
    socket.emit('game:sell_asset', { uid });
  },

  voluntaryBankruptcy: () => {
    socket.emit('game:voluntary_bankruptcy', {});
  },

  sendChat: (text) => {
    socket.emit('chat:send', { text });
  },

  sendReaction: (emoji) => {
    socket.emit('chat:reaction', { emoji });
  }
};

function renderEverything() {
  if (state.room && state.room.status === 'PLAYING') {
    state.quickStarting = false;
  }
  renderLobbyAndWaitingRoom(state, handlers);
  if (state.game && state.room && state.room.status !== 'LOBBY') {
    if (!state.isAnimatingMove) {
      sync3DTokens(state.game.players, state.game.currentPlayerIndex, state.myPlayerId);
    }
    updateAllUI(state, handlers);
    syncActionModal(state, handlers);
  }
}

// Socket listeners
socket.on('connect', () => {
  state.connected = true;
  updateLobbyConnectionStatus(true);
  if (state.room && state.playerToken) {
    socket.emit('room:reconnect', { roomCode: state.room.code, playerToken: state.playerToken }, (res) => {
      if (res?.ok) {
        state.room = res.room;
        state.game = res.game;
        state.turnDeadlineAt = res.room?.turnDeadlineAt || null;
        renderEverything();
      }
    });
  } else if (state.game) {
    updateAllUI(state, handlers);
  }
});

socket.on('disconnect', () => {
  state.connected = false;
  updateLobbyConnectionStatus(false);
  if (state.game) updateAllUI(state, handlers);
});

socket.on('room:state', (room) => {
  const wasLobby = state.room?.status === 'LOBBY';
  state.room = room;
  if (room.status === 'PLAYING') state.quickStarting = false;
  if (room.turnDeadlineAt !== undefined) state.turnDeadlineAt = room.turnDeadlineAt;
  if (wasLobby && room.status === 'PLAYING') {
    renderChatHistory(room.chat || []);
  }
  renderEverything();
});

socket.on('game:state_sync', ({ game, turnDeadlineAt }) => {
  const prevPaType = state.game?.pendingAction?.type;
  state.game = game;
  if (turnDeadlineAt !== undefined) state.turnDeadlineAt = turnDeadlineAt;
  if (game?.pendingAction?.type === 'DEAL_TRANSFER' && prevPaType !== 'DEAL_TRANSFER') {
    playDealOfferSound();
  }
  renderEverything();
});

socket.on('game:move_animation', (anim) => {
  if (!state.game) return;
  state.isAnimatingMove = true;
  const diceBox = document.getElementById('dice-box');
  const diceBoxMin = document.getElementById('dice-box-min');
  const mDiceBox = document.getElementById('m-dice-box');
  const diceFaces = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

  if (state.gameSpeed < 8) {
    diceBox?.classList.add('dice-rolling');
    diceBoxMin?.classList.add('dice-rolling');
    mDiceBox?.classList.add('dice-rolling');
    let ticks = 0;
    const t = setInterval(() => {
      ticks++;
      const f = diceFaces[Math.floor(Math.random() * 6)];
      if (diceBox) diceBox.textContent = f;
      if (diceBoxMin) diceBoxMin.textContent = f;
      if (mDiceBox) mDiceBox.textContent = f;
      if (ticks >= 4) {
        clearInterval(t);
        diceBox?.classList.remove('dice-rolling');
        diceBoxMin?.classList.remove('dice-rolling');
        mDiceBox?.classList.remove('dice-rolling');
        if (diceBox) diceBox.textContent = anim.roll;
        if (diceBoxMin) diceBoxMin.textContent = anim.roll;
        if (mDiceBox) mDiceBox.textContent = anim.roll;
      }
    }, 35);
  } else {
    if (diceBox) diceBox.textContent = anim.roll;
    if (diceBoxMin) diceBoxMin.textContent = anim.roll;
    if (mDiceBox) mDiceBox.textContent = anim.roll;
  }

  playTone(620, 0.14, 'triangle');
  const rawStepDelay = getStepDelay(state.gameSpeed);
  const stepDelay = (isMobileLayout() && anim.playerId !== state.myPlayerId)
    ? Math.min(rawStepDelay, 75)
    : rawStepDelay;
  playStepPathAnimation(anim, stepDelay, () => {
    state.isAnimatingMove = false;
    renderEverything();
  });
});

socket.on('game:timer_sync', ({ deadlineAt }) => {
  state.turnDeadlineAt = deadlineAt;
  updateTurnTimerUI(state);
  if (state.game?.pendingAction?.type === 'DEAL_TRANSFER') {
    updateTransferCountdownBar(deadlineAt);
  }
});

socket.on('game:banner', (banner) => {
  if (!banner) return;
  if (banner.kind === 'VICTORY') {
    playVictoryFanfare();
    if (typeof window.confetti === 'function') {
      window.confetti({ particleCount: 140, spread: 95, origin: { y: 0.5 } });
    }
  }
  showGameToast(`${banner.title} — ${banner.desc}`, banner.kind === 'VICTORY' ? 'amber' : 'indigo');
});

socket.on('game:fast_track_escape', (ev) => {
  playTone(880, 0.22, 'triangle');
  if (ev.playerId === state.myPlayerId && typeof window.confetti === 'function') {
    window.confetti({ particleCount: 110, spread: 80, origin: { y: 0.6 } });
  }
  showGameToast(`🚀 ${ev.playerName} đã chạm 100% và bay lên Đường Cao Tốc Tự Do!`, 'emerald');
});

socket.on('chat:message', (msg) => {
  appendChatMessage(msg);
  if (!msg.system && msg.senderId !== state.myPlayerId) playChatPing();
});

socket.on('chat:reaction', (rx) => {
  spawn3DEmojiReaction(rx.playerIndex, rx.emoji);
  playTone(780, 0.08, 'sine', 0.06);
});

socket.on('error:toast', (msg) => {
  showGameToast(`⚠️ ${msg}`, 'rose');
});

// Local countdown ticker
setInterval(() => {
  if (state.game && state.turnDeadlineAt) {
    updateTurnTimerUI(state);
    if (state.game.pendingAction?.type === 'DEAL_TRANSFER') {
      updateTransferCountdownBar(state.turnDeadlineAt);
    }
  }
}, 500);

// Bind static HUD controls on boot
window.addEventListener('load', () => {
  if (urlParams.get('embed') === 'phone') {
    document.body.classList.add('embed-phone');
  }
  updateLayoutMode();
  init3DScene();
  setCameraMode(isMobileLayout() ? 'follow' : 'iso');
  setGameSpeed(isMobileLayout() ? 2 : 1);
  initChatUI(handlers);
  initMobileSheets();
  syncFpsButtonUI();

  setPerfCallback(({ fps, frameMs, drawCalls, preset }) => {
    const badge = document.getElementById('hud-fps-badge');
    if (badge) {
      if (showFpsBadge) {
        badge.classList.remove('hidden');
        badge.textContent = `${fps} FPS • ${frameMs}ms`;
        const tone = fps >= 55
          ? 'text-emerald-300 border-emerald-500/40'
          : fps >= 35
            ? 'text-amber-300 border-amber-500/40'
            : 'text-rose-300 border-rose-500/40';
        badge.className = `fixed left-2.5 z-20 pointer-events-none px-2 py-0.5 rounded-lg border text-[10px] font-bold ${tone}`;
      } else {
        badge.classList.add('hidden');
      }
    }
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: 'vxdt:perf', fps, frameMs, drawCalls, preset }, window.location.origin);
    }
  });

  // Desktop HUD buttons
  document.getElementById('btn-newbie-guide')?.addEventListener('click', openNewbieTutorialModal);
  document.getElementById('btn-gdd-rules')?.addEventListener('click', openRulesModal);
  document.getElementById('btn-sim-1000')?.addEventListener('click', openMonteCarloModal);
  document.getElementById('btn-hd-toggle')?.addEventListener('click', () => {
    toggleUltraHD();
  });
  document.getElementById('btn-audio-toggle')?.addEventListener('click', () => {
    syncAudioButtons(toggleAudio());
  });
  document.getElementById('btn-collapse-top-hud')?.addEventListener('click', toggleTopHud);
  document.getElementById('btn-expand-top-hud')?.addEventListener('click', toggleTopHud);
  document.getElementById('btn-collapse-left')?.addEventListener('click', toggleLeftSidebar);
  document.getElementById('btn-reopen-left')?.addEventListener('click', toggleLeftSidebar);
  document.getElementById('btn-collapse-right')?.addEventListener('click', toggleRightSidebar);
  document.getElementById('btn-reopen-right')?.addEventListener('click', toggleRightSidebar);
  document.getElementById('btn-expand-right')?.addEventListener('click', toggleRightPanelWidth);
  document.getElementById('btn-collapse-dice')?.addEventListener('click', toggleDiceDock);
  document.getElementById('btn-expand-dice')?.addEventListener('click', toggleDiceDock);
  document.getElementById('btn-leave-game')?.addEventListener('click', handlers.leaveRoom);

  document.getElementById('btn-toggle-standings-body')?.addEventListener('click', (e) => toggleSectionBody('players-list', e.currentTarget));
  document.getElementById('btn-toggle-tile-body')?.addEventListener('click', (e) => toggleSectionBody('cur-tile-body', e.currentTarget));
  document.getElementById('btn-toggle-log-body')?.addEventListener('click', (e) => toggleSectionBody('game-log', e.currentTarget));

  document.getElementById('tab-btn-ledger')?.addEventListener('click', () => switchRightTab('ledger', state, handlers));
  document.getElementById('tab-btn-assets')?.addEventListener('click', () => switchRightTab('assets', state, handlers));
  document.getElementById('tab-btn-market')?.addEventListener('click', () => switchRightTab('market', state, handlers));

  document.getElementById('btn-roll-dice')?.addEventListener('click', handlers.rollDice);
  document.getElementById('btn-roll-dice-min')?.addEventListener('click', handlers.rollDice);
  document.getElementById('btn-side-hustle-quick')?.addEventListener('click', handlers.toggleSideHustle);

  [1, 2, 4, 8].forEach(k => {
    document.getElementById('spd-' + k)?.addEventListener('click', () => setGameSpeed(k));
  });
  ['iso', 'follow', 'top'].forEach(mode => {
    document.getElementById('cam-' + mode)?.addEventListener('click', () => setCameraMode(mode));
  });

  // Mobile Bottom Bar, Top Settings & Sub-tabs
  document.getElementById('m-nav-ledger')?.addEventListener('click', () => toggleMobileSheet('ledger'));
  document.getElementById('m-nav-board')?.addEventListener('click', () => toggleMobileSheet('board'));
  document.getElementById('m-btn-settings')?.addEventListener('click', () => toggleMobileSheet('menu'));
  document.getElementById('m-btn-roll-dice')?.addEventListener('click', handlers.rollDice);
  document.getElementById('m-btn-macro-popover')?.addEventListener('click', toggleMobileMacroPopover);
  document.getElementById('m-hud-center-tap')?.addEventListener('click', toggleMobileMacroPopover);

  document.querySelectorAll('[data-board-subtab]').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-board-subtab');
      openMobileSheet(target === 'chat' ? 'chat' : 'board');
    });
  });

  document.getElementById('m-quick-cam-btn')?.addEventListener('click', () => {
    toggleMobileCameraMode();
  });
  document.getElementById('m-quick-audio-btn')?.addEventListener('click', () => {
    syncAudioButtons(toggleAudio());
  });

  // Mobile Menu & Macro Copy / Settings
  const copyRoomCode = () => {
    if (!state.room?.code) return;
    copyTextWithFeedback(state.room.code, () => showGameToast(`📋 Đã chép mã phòng ${state.room.code}!`, 'emerald'));
  };
  const copyInviteLink = () => {
    if (!state.room?.code) return;
    const url = `${window.location.origin}/?room=${state.room.code}`;
    copyTextWithFeedback(url, () => showGameToast('🔗 Đã chép link mời bạn bè!', 'emerald'));
  };
  document.getElementById('m-macro-copy-code')?.addEventListener('click', copyRoomCode);
  document.getElementById('m-btn-copy-code')?.addEventListener('click', copyRoomCode);
  document.getElementById('m-btn-copy-link')?.addEventListener('click', copyInviteLink);

  document.querySelectorAll('[data-m-cam]').forEach(btn => {
    btn.addEventListener('click', () => setCameraMode(btn.getAttribute('data-m-cam')));
  });
  document.querySelectorAll('[data-m-gpu]').forEach(btn => {
    btn.addEventListener('click', () => {
      const preset = setGraphicsPreset(btn.getAttribute('data-m-gpu'));
      showGameToast(`⚙️ Đồ họa: ${preset.label}`, 'amber');
    });
  });
  document.querySelectorAll('[data-m-spd]').forEach(btn => {
    btn.addEventListener('click', () => setGameSpeed(Number(btn.getAttribute('data-m-spd'))));
  });

  document.getElementById('m-side-hustle-btn')?.addEventListener('click', handlers.toggleSideHustle);
  document.getElementById('m-menu-audio-btn')?.addEventListener('click', () => {
    syncAudioButtons(toggleAudio());
  });
  document.getElementById('m-toggle-fps-btn')?.addEventListener('click', () => {
    showFpsBadge = !showFpsBadge;
    try { localStorage.setItem(STORAGE_FPS_KEY, showFpsBadge ? '1' : '0'); } catch (e) {}
    syncFpsButtonUI();
  });
  document.getElementById('m-menu-guide-btn')?.addEventListener('click', () => {
    closeMobileSheet();
    openNewbieTutorialModal();
  });
  document.getElementById('m-menu-rules-btn')?.addEventListener('click', () => {
    closeMobileSheet();
    openRulesModal();
  });
  document.getElementById('m-menu-sim-btn')?.addEventListener('click', () => {
    closeMobileSheet();
    openMonteCarloModal();
  });
  document.getElementById('m-menu-leave-btn')?.addEventListener('click', handlers.leaveRoom);

  // Close local-only modal when clicking backdrop
  document.getElementById('modal-backdrop')?.addEventListener('click', (e) => {
    if (e.target !== e.currentTarget) return;
    if (!state.game?.pendingAction && state.game?.turnState !== 'GAME_OVER') {
      closeModal();
    }
  });

  window.addEventListener('keydown', (e) => {
    const tag = (document.activeElement?.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    if (e.code === 'Escape' && !isModalOpen()) {
      closeMobileSheet();
      closeMobileMacroPopover();
      return;
    }
    if (e.code === 'Space' && state.game && state.room?.status === 'PLAYING' && !isModalOpen()) {
      e.preventDefault();
      handlers.rollDice();
    }
  });

  const onViewportResize = () => {
    updateLayoutMode();
    syncHudAndSidebarPositions();
  };
  window.addEventListener('resize', onViewportResize);
  if (typeof ResizeObserver !== 'undefined') {
    const hdr = document.getElementById('top-hud-header');
    if (hdr) new ResizeObserver(() => syncHudAndSidebarPositions()).observe(hdr);
  }

  renderEverything();
});
