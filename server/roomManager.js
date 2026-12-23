import crypto from 'crypto';
import { PROFESSIONS, NPC_PROFILES, PLAYER_COLORS, REACTION_EMOJIS } from '../shared/constants.js';
import {
  createGameState,
  getPublicGameStateFor,
  handleRollDice,
  resolvePendingAction,
  expireDealTransfer,
  autoResolveCurrentTurn,
  toggleSideHustleForPlayer,
  tradeGoldForPlayer,
  tradeStockForPlayer,
  adjustSavingsForPlayer,
  borrowCashflow101Loan,
  repayBankLoanForPlayer,
  payoffDebtForPlayer,
  sellAssetForPlayer,
  pawnAssetForPlayer,
  redeemPawnForPlayer,
  handleBankruptcy,
  getPlayerById,
  getActivePlayer
} from './gameEngine.js';
import { computeFinancials } from '../shared/financials.js';

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function createRoomManager(io, options = {}) {
  const rooms = new Map();
  const socketToSession = new Map(); // socketId -> { roomCode, playerId }

  const npcDelayMs = options.npcDelayMs ?? 1100;
  const npcAnimStepMs = options.npcAnimStepMs ?? 210;
  const disconnectedAutoMs = options.disconnectedAutoMs ?? 1500;
  const turnTimerOverrideMs = options.turnTimerOverrideMs ?? null;
  const transferDurationMs = options.transferDurationMs ?? 15000;

  function generateRoomCode() {
    for (let i = 0; i < 100; i++) {
      let code = '';
      for (let j = 0; j < 6; j++) {
        code += ROOM_CODE_ALPHABET[Math.floor(Math.random() * ROOM_CODE_ALPHABET.length)];
      }
      if (!rooms.has(code)) return code;
    }
    return 'VX' + Date.now().toString(36).toUpperCase().slice(-4);
  }

  function generateId(prefix = 'p') {
    return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
  }

  function generateToken() {
    return crypto.randomBytes(16).toString('hex');
  }

  function clearRoomTimers(room) {
    if (!room || !room.timers) return;
    if (room.timers.turnTimeout) clearTimeout(room.timers.turnTimeout);
    if (room.timers.turnInterval) clearInterval(room.timers.turnInterval);
    if (room.timers.transferTimeout) clearTimeout(room.timers.transferTimeout);
    if (room.timers.npcTimeout) clearTimeout(room.timers.npcTimeout);
    room.timers.turnTimeout = null;
    room.timers.turnInterval = null;
    room.timers.transferTimeout = null;
    room.timers.npcTimeout = null;
    room.turnDeadlineAt = null;
  }

  function sanitizeSeatForPublic(seat, idx) {
    return {
      index: idx,
      id: seat.id,
      name: seat.name,
      profId: seat.profId,
      ready: !!seat.ready,
      isHost: !!seat.isHost,
      isHuman: !!seat.isHuman,
      connected: !!seat.connected,
      color: seat.color ?? PLAYER_COLORS[idx % PLAYER_COLORS.length]
    };
  }

  function getPublicRoomState(room) {
    return {
      code: room.code,
      status: room.status,
      hostId: room.hostId,
      settings: room.settings,
      seats: room.seats.map((s, idx) => sanitizeSeatForPublic(s, idx)),
      chat: room.chat.slice(-40),
      turnDeadlineAt: room.turnDeadlineAt,
      serverNow: Date.now()
    };
  }

  function broadcastRoomState(room) {
    if (!room) return;
    io.to(room.code).emit('room:state', getPublicRoomState(room));
  }

  function broadcastGameState(room) {
    if (!room || !room.game) return;
    room.seats.forEach(seat => {
      if (seat.isHuman && seat.socketId) {
        const sock = io.sockets.sockets.get(seat.socketId);
        if (sock) {
          sock.emit('game:state_sync', {
            game: getPublicGameStateFor(room.game, seat.id),
            turnDeadlineAt: room.turnDeadlineAt,
            serverNow: Date.now()
          });
        }
      }
    });
  }

  function broadcastAll(room) {
    broadcastRoomState(room);
    if (room.game) broadcastGameState(room);
  }

  function buildEngineCallbacks(room, animTracker = { steps: 0 }) {
    return {
      onAnimation: (anim) => {
        animTracker.steps = anim.stepPath ? anim.stepPath.length : 0;
        io.to(room.code).emit('game:move_animation', anim);
      },
      onBanner: (banner) => {
        io.to(room.code).emit('game:banner', banner);
      },
      onFastTrackEscape: (player) => {
        io.to(room.code).emit('game:fast_track_escape', {
          playerId: player.id,
          playerName: player.name,
          entryFastTrackP: player.entryFastTrackP,
          cash: player.cash
        });
      },
      onGameOver: (winner, reason) => {
        room.status = 'FINISHED';
        clearRoomTimers(room);
        io.to(room.code).emit('game:banner', {
          kind: 'VICTORY',
          title: `👑 ${winner.name} CHIẾN THẮNG!`,
          desc: reason
        });
      }
    };
  }

  function scheduleRoomFlow(room, extraGraceMs = 0) {
    clearRoomTimers(room);
    if (!room.game || room.game.turnState === 'GAME_OVER') {
      if (room.game?.turnState === 'GAME_OVER') {
        room.status = 'FINISHED';
        broadcastRoomState(room);
      }
      return;
    }

    const game = room.game;
    const pa = game.pendingAction;

    // 1. Trường hợp đang mở Chợ Chào Bán Kèo 15s (DEAL_TRANSFER)
    if (pa && pa.type === 'DEAL_TRANSFER') {
      const targetDuration = pa.expiresAt ? Math.max(400, pa.expiresAt - Date.now()) : transferDurationMs;
      room.turnDeadlineAt = Date.now() + targetDuration;
      io.to(room.code).emit('game:timer_sync', {
        deadlineAt: room.turnDeadlineAt,
        serverNow: Date.now(),
        kind: 'DEAL_TRANSFER'
      });

      room.timers.transferTimeout = setTimeout(() => {
        if (!room.game || room.game.turnState === 'GAME_OVER') return;
        const animTracker = { steps: 0 };
        const changed = expireDealTransfer(room.game, buildEngineCallbacks(room, animTracker));
        if (changed) {
          broadcastAll(room);
          scheduleRoomFlow(room, animTracker.steps * npcAnimStepMs);
        }
      }, targetDuration);

      room.timers.turnInterval = setInterval(() => {
        if (!room.turnDeadlineAt) return;
        io.to(room.code).emit('game:timer_sync', {
          deadlineAt: room.turnDeadlineAt,
          serverNow: Date.now(),
          kind: 'DEAL_TRANSFER'
        });
      }, 1000);
      return;
    }

    const active = getActivePlayer(game);
    if (!active) return;

    // 2. Trường hợp lượt của Bot AI
    if (!active.isHuman) {
      const waitMs = Math.max(80, npcDelayMs + extraGraceMs);
      room.timers.npcTimeout = setTimeout(() => {
        if (!room.game || room.game.turnState === 'GAME_OVER') return;
        const curActive = getActivePlayer(room.game);
        if (!curActive || curActive.id !== active.id) return;

        const animTracker = { steps: 0 };
        handleRollDice(room.game, active.id, buildEngineCallbacks(room, animTracker));
        broadcastAll(room);
        const holdMs = Math.min(2600, animTracker.steps * npcAnimStepMs);
        scheduleRoomFlow(room, holdMs);
      }, waitMs);
      return;
    }

    // 3. Trường hợp lượt của Người chơi thật nhưng đang mất kết nối -> Auto-pilot nhanh để không làm đứng bàn
    if (!active.connected) {
      const waitMs = Math.max(100, disconnectedAutoMs + extraGraceMs);
      room.timers.turnTimeout = setTimeout(() => {
        if (!room.game || room.game.turnState === 'GAME_OVER') return;
        const animTracker = { steps: 0 };
        autoResolveCurrentTurn(room.game, buildEngineCallbacks(room, animTracker));
        broadcastAll(room);
        scheduleRoomFlow(room, animTracker.steps * npcAnimStepMs);
      }, waitMs);
      return;
    }

    // 4. Trường hợp lượt của Người chơi thật đang online -> Turn Timer (AFK Auto-play)
    const sec = room.settings.turnTimerSec ?? 45;
    if (sec <= 0 && !turnTimerOverrideMs) return;

    const baseMs = turnTimerOverrideMs !== null ? turnTimerOverrideMs : sec * 1000;
    const totalWaitMs = baseMs + extraGraceMs;
    room.turnDeadlineAt = Date.now() + totalWaitMs;
    io.to(room.code).emit('game:timer_sync', {
      deadlineAt: room.turnDeadlineAt,
      serverNow: Date.now(),
      kind: pa ? 'ACTION' : 'ROLL'
    });

    room.timers.turnTimeout = setTimeout(() => {
      if (!room.game || room.game.turnState === 'GAME_OVER') return;
      const animTracker = { steps: 0 };
      autoResolveCurrentTurn(room.game, buildEngineCallbacks(room, animTracker));
      broadcastAll(room);
      scheduleRoomFlow(room, animTracker.steps * npcAnimStepMs);
    }, totalWaitMs);

    room.timers.turnInterval = setInterval(() => {
      if (!room.turnDeadlineAt) return;
      io.to(room.code).emit('game:timer_sync', {
        deadlineAt: room.turnDeadlineAt,
        serverNow: Date.now(),
        kind: room.game?.pendingAction ? 'ACTION' : 'ROLL'
      });
    }, 1000);
  }

  // =======================================================================
  // LOBBY ACTIONS
  // =======================================================================

  function createRoom(socket, { playerName, profId = 'office' } = {}) {
    leaveCurrentSession(socket, true);
    const cleanName = escapeHtml(String(playerName || 'Người chơi 1').trim().slice(0, 24)) || 'Người chơi 1';
    const validProf = PROFESSIONS[profId] ? profId : 'office';
    const code = generateRoomCode();
    const playerId = generateId('usr');
    const playerToken = generateToken();

    const room = {
      code,
      status: 'LOBBY',
      hostId: playerId,
      createdAt: Date.now(),
      lastActivityAt: Date.now(),
      settings: {
        blitzMode: false,
        turnTimerSec: 45,
        maxPlayers: 4,
        fillWithBots: true,
        allowCrossProfTransfer: true
      },
      seats: [
        {
          id: playerId,
          name: cleanName,
          profId: validProf,
          ready: true,
          isHost: true,
          isHuman: true,
          connected: true,
          socketId: socket.id,
          playerToken,
          color: PLAYER_COLORS[0]
        }
      ],
      chat: [],
      game: null,
      timers: {
        turnTimeout: null,
        turnInterval: null,
        transferTimeout: null,
        npcTimeout: null,
        disconnectTimeoutMap: new Map()
      },
      turnDeadlineAt: null
    };

    rooms.set(code, room);
    socket.join(code);
    socket.data.roomCode = code;
    socket.data.playerId = playerId;
    socketToSession.set(socket.id, { roomCode: code, playerId });

    broadcastRoomState(room);
    return {
      ok: true,
      roomCode: code,
      playerId,
      playerToken,
      room: getPublicRoomState(room)
    };
  }

  function joinRoom(socket, { roomCode, playerName, profId = 'teacher' } = {}) {
    const code = String(roomCode || '').trim().toUpperCase();
    const room = rooms.get(code);
    if (!room) return { ok: false, error: `Không tìm thấy phòng "${code}". Vui lòng kiểm tra lại mã phòng!` };
    if (room.status !== 'LOBBY') {
      return { ok: false, error: 'Phòng này đã bắt đầu ván đấu! Nếu bạn từng ở trong phòng, hãy dùng nút Khôi phục kết nối.' };
    }
    const maxP = Math.max(2, Math.min(4, room.settings.maxPlayers || 4));
    if (room.seats.length >= maxP) {
      return { ok: false, error: `Phòng ${code} đã đủ ${maxP}/${maxP} người chơi!` };
    }

    leaveCurrentSession(socket, true);
    const cleanName = escapeHtml(String(playerName || `Người chơi ${room.seats.length + 1}`).trim().slice(0, 24)) || `Người chơi ${room.seats.length + 1}`;
    const validProf = PROFESSIONS[profId] ? profId : 'teacher';
    const playerId = generateId('usr');
    const playerToken = generateToken();
    const seatIdx = room.seats.length;

    room.seats.push({
      id: playerId,
      name: cleanName,
      profId: validProf,
      ready: true,
      isHost: false,
      isHuman: true,
      connected: true,
      socketId: socket.id,
      playerToken,
      color: PLAYER_COLORS[seatIdx % PLAYER_COLORS.length]
    });
    room.lastActivityAt = Date.now();

    socket.join(code);
    socket.data.roomCode = code;
    socket.data.playerId = playerId;
    socketToSession.set(socket.id, { roomCode: code, playerId });

    broadcastRoomState(room);
    return {
      ok: true,
      roomCode: code,
      playerId,
      playerToken,
      room: getPublicRoomState(room)
    };
  }

  function reconnectRoom(socket, { roomCode, playerToken } = {}) {
    const code = String(roomCode || '').trim().toUpperCase();
    const room = rooms.get(code);
    if (!room) return { ok: false, error: 'Phòng không còn tồn tại hoặc đã giải tán.' };
    const seat = room.seats.find(s => s.playerToken && s.playerToken === playerToken);
    if (!seat) return { ok: false, error: 'Mã khôi phục phiên chơi không hợp lệ.' };

    if (room.timers.disconnectTimeoutMap.has(seat.id)) {
      clearTimeout(room.timers.disconnectTimeoutMap.get(seat.id));
      room.timers.disconnectTimeoutMap.delete(seat.id);
    }

    seat.socketId = socket.id;
    seat.connected = true;
    room.lastActivityAt = Date.now();

    if (room.game) {
      const gp = getPlayerById(room.game, seat.id);
      if (gp) gp.connected = true;
      addSystemChat(room, `🔄 ${seat.name} đã kết nối lại vào bàn chơi!`);
    }

    socket.join(code);
    socket.data.roomCode = code;
    socket.data.playerId = seat.id;
    socketToSession.set(socket.id, { roomCode: code, playerId: seat.id });

    broadcastAll(room);
    return {
      ok: true,
      roomCode: code,
      playerId: seat.id,
      playerToken: seat.playerToken,
      room: getPublicRoomState(room),
      game: room.game ? getPublicGameStateFor(room.game, seat.id) : null
    };
  }

  function addSystemChat(room, text) {
    room.chat.push({
      id: Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      system: true,
      senderName: 'Hệ thống',
      text: escapeHtml(text),
      createdAt: Date.now()
    });
    if (room.chat.length > 50) room.chat.shift();
  }

  function updateSettings(socket, settingsPayload = {}) {
    const sess = socketToSession.get(socket.id);
    if (!sess) return { ok: false, error: 'Chưa vào phòng.' };
    const room = rooms.get(sess.roomCode);
    if (!room || room.status !== 'LOBBY') return { ok: false, error: 'Chỉ chỉnh cài đặt khi ở phòng chờ!' };
    if (room.hostId !== sess.playerId) return { ok: false, error: 'Chỉ Chủ phòng mới có quyền thay đổi cài đặt!' };

    if (settingsPayload.blitzMode !== undefined) room.settings.blitzMode = !!settingsPayload.blitzMode;
    if (settingsPayload.fillWithBots !== undefined) room.settings.fillWithBots = !!settingsPayload.fillWithBots;
    if (settingsPayload.allowCrossProfTransfer !== undefined) {
      room.settings.allowCrossProfTransfer = !!settingsPayload.allowCrossProfTransfer;
    }
    if (settingsPayload.turnTimerSec !== undefined) {
      const allowed = [0, 30, 45, 60, 90];
      const val = Number(settingsPayload.turnTimerSec);
      if (allowed.includes(val)) room.settings.turnTimerSec = val;
    }
    if (settingsPayload.maxPlayers !== undefined) {
      const val = Math.max(2, Math.min(4, Number(settingsPayload.maxPlayers) || 4));
      room.settings.maxPlayers = Math.max(room.seats.length, val);
    }

    broadcastRoomState(room);
    return { ok: true };
  }

  function selectProfession(socket, { profId } = {}) {
    const sess = socketToSession.get(socket.id);
    if (!sess) return { ok: false, error: 'Chưa vào phòng.' };
    const room = rooms.get(sess.roomCode);
    if (!room || room.status !== 'LOBBY') return { ok: false, error: 'Không thể đổi nghề khi ván đã chạy!' };
    if (!PROFESSIONS[profId]) return { ok: false, error: 'Ngành nghề không hợp lệ.' };

    const seat = room.seats.find(s => s.id === sess.playerId);
    if (!seat) return { ok: false, error: 'Không tìm thấy ghế.' };
    seat.profId = profId;
    broadcastRoomState(room);
    return { ok: true };
  }

  function toggleReady(socket) {
    const sess = socketToSession.get(socket.id);
    if (!sess) return { ok: false, error: 'Chưa vào phòng.' };
    const room = rooms.get(sess.roomCode);
    if (!room || room.status !== 'LOBBY') return { ok: false, error: 'Không ở phòng chờ.' };
    const seat = room.seats.find(s => s.id === sess.playerId);
    if (!seat) return { ok: false, error: 'Không tìm thấy ghế.' };
    seat.ready = !seat.ready;
    broadcastRoomState(room);
    return { ok: true };
  }

  function startGame(socket) {
    const sess = socketToSession.get(socket.id);
    if (!sess) return { ok: false, error: 'Chưa vào phòng.' };
    const room = rooms.get(sess.roomCode);
    if (!room) return { ok: false, error: 'Không tìm thấy phòng.' };
    if (room.hostId !== sess.playerId) return { ok: false, error: 'Chỉ Chủ phòng mới bấm Bắt đầu được!' };
    if (room.status === 'PLAYING') return { ok: false, error: 'Ván đấu đang diễn ra rồi!' };

    const humanSeats = room.seats.map((s, idx) => ({
      ...s,
      isHuman: true,
      connected: true,
      color: PLAYER_COLORS[idx % PLAYER_COLORS.length]
    }));

    const maxP = Math.max(2, Math.min(4, room.settings.maxPlayers || 4));
    const allSeats = [...humanSeats];

    if (room.settings.fillWithBots) {
      let botIdx = 0;
      while (allSeats.length < maxP && botIdx < NPC_PROFILES.length) {
        const npc = NPC_PROFILES[botIdx++];
        allSeats.push({
          id: npc.id,
          name: npc.name,
          profId: npc.profId,
          isHuman: false,
          connected: true,
          avatar: npc.avatar,
          npcProfile: npc,
          color: PLAYER_COLORS[allSeats.length % PLAYER_COLORS.length]
        });
      }
    }

    if (allSeats.length < 2) {
      return { ok: false, error: 'Cần ít nhất 2 người chơi (hoặc bật "Bổ sung Bot AI") để bắt đầu ván!' };
    }

    room.status = 'PLAYING';
    room.game = createGameState(allSeats, room.settings);
    room.lastActivityAt = Date.now();
    addSystemChat(room, `🎮 Chủ phòng đã khởi động ván đấu với ${allSeats.length} người chơi!`);

    broadcastAll(room);
    scheduleRoomFlow(room);
    return { ok: true };
  }

  function rematch(socket) {
    const sess = socketToSession.get(socket.id);
    if (!sess) return { ok: false, error: 'Chưa vào phòng.' };
    const room = rooms.get(sess.roomCode);
    if (!room) return { ok: false, error: 'Không tìm thấy phòng.' };
    if (room.hostId !== sess.playerId) return { ok: false, error: 'Chỉ Chủ phòng mới có thể tạo ván đấu lại!' };
    clearRoomTimers(room);
    room.status = 'LOBBY';
    room.game = null;
    broadcastRoomState(room);
    return startGame(socket);
  }

  function leaveCurrentSession(socket, silent = false) {
    const sess = socketToSession.get(socket.id);
    if (!sess) return;
    socketToSession.delete(socket.id);
    const room = rooms.get(sess.roomCode);
    if (!room) return;
    socket.leave(room.code);

    if (room.status === 'LOBBY') {
      room.seats = room.seats.filter(s => s.id !== sess.playerId);
      if (room.seats.length === 0) {
        clearRoomTimers(room);
        rooms.delete(room.code);
        return;
      }
      if (room.hostId === sess.playerId) {
        room.hostId = room.seats[0].id;
        room.seats[0].isHost = true;
      }
      if (!silent) broadcastRoomState(room);
      return;
    }

    const seat = room.seats.find(s => s.id === sess.playerId);
    if (seat) {
      seat.connected = false;
      seat.socketId = null;
      if (room.game) {
        const gp = getPlayerById(room.game, seat.id);
        if (gp) gp.connected = false;
        addSystemChat(room, `🚪 ${seat.name} đã rời bàn (AI trợ lý sẽ đánh thay cho tới khi quay lại).`);
      }
      broadcastAll(room);
      const active = room.game ? getActivePlayer(room.game) : null;
      if (active && active.id === seat.id) {
        scheduleRoomFlow(room);
      }
    }
  }

  function handleDisconnect(socket) {
    const sess = socketToSession.get(socket.id);
    if (!sess) return;
    socketToSession.delete(socket.id);
    const room = rooms.get(sess.roomCode);
    if (!room) return;

    const seat = room.seats.find(s => s.id === sess.playerId);
    if (!seat) return;
    if (seat.socketId !== socket.id) return;

    seat.connected = false;
    seat.socketId = null;

    if (room.status === 'LOBBY') {
      const graceTimer = setTimeout(() => {
        room.timers.disconnectTimeoutMap.delete(seat.id);
        if (room.status !== 'LOBBY' || seat.connected) return;
        room.seats = room.seats.filter(s => s.id !== seat.id);
        if (room.seats.length === 0) {
          clearRoomTimers(room);
          rooms.delete(room.code);
          return;
        }
        if (room.hostId === seat.id) {
          room.hostId = room.seats[0].id;
          room.seats[0].isHost = true;
        }
        broadcastRoomState(room);
      }, 15000);
      room.timers.disconnectTimeoutMap.set(seat.id, graceTimer);
      broadcastRoomState(room);
      return;
    }

    if (room.game) {
      const gp = getPlayerById(room.game, seat.id);
      if (gp) gp.connected = false;
      addSystemChat(room, `⚠️ ${seat.name} tạm mất kết nối — Đang chờ kết nối lại.`);
      broadcastAll(room);
      const active = getActivePlayer(room.game);
      if (active && active.id === seat.id && room.game.turnState !== 'GAME_OVER') {
        scheduleRoomFlow(room);
      }
    }
  }

  // =======================================================================
  // IN-GAME COMMAND WRAPPER
  // =======================================================================

  function withActiveGame(socket, fn) {
    const sess = socketToSession.get(socket.id);
    if (!sess) return { ok: false, error: 'Bạn chưa tham gia phòng nào.' };
    const room = rooms.get(sess.roomCode);
    if (!room || !room.game) return { ok: false, error: 'Ván đấu chưa bắt đầu.' };
    room.lastActivityAt = Date.now();
    const animTracker = { steps: 0 };
    const events = buildEngineCallbacks(room, animTracker);
    const result = fn(room, room.game, sess.playerId, events);
    if (result && result.ok === false) return result;

    broadcastAll(room);
    if (result?.reschedule !== false) {
      const extraMs = animTracker.steps > 0 ? animTracker.steps * npcAnimStepMs : 0;
      scheduleRoomFlow(room, extraMs);
    }
    return result || { ok: true };
  }

  function handleGameRoll(socket) {
    return withActiveGame(socket, (room, game, playerId, events) => {
      return handleRollDice(game, playerId, events);
    });
  }

  function handleResolveAction(socket, payload) {
    return withActiveGame(socket, (room, game, playerId, events) => {
      const res = resolvePendingAction(game, playerId, payload, events);
      if (res.stayOpen) res.reschedule = false;
      return res;
    });
  }

  function handleDealTransferRespond(socket, payload) {
    return withActiveGame(socket, (room, game, playerId, events) => {
      const res = resolvePendingAction(game, playerId, payload, events);
      if (res.ok && game.pendingAction && game.pendingAction.type === 'DEAL_TRANSFER') {
        res.reschedule = false;
      }
      return res;
    });
  }

  function handleSideCommand(socket, command, payload = {}) {
    return withActiveGame(socket, (room, game, playerId, events) => {
      const p = getPlayerById(game, playerId);
      if (!p) return { ok: false, error: 'Không tìm thấy người chơi.' };
      let res = { ok: true };

      switch (command) {
        case 'toggle_side_hustle':
          res = toggleSideHustleForPlayer(game, playerId);
          res.reschedule = false;
          return res;
        case 'trade_gold':
          res = tradeGoldForPlayer(game, playerId, payload.action, payload.chiCount);
          res.reschedule = false;
          return res;
        case 'trade_stock':
          res = tradeStockForPlayer(game, playerId, payload.action, events);
          if (p.track !== 'OUTER') res.reschedule = false;
          return res;
        case 'adjust_savings':
          res = adjustSavingsForPlayer(game, p, payload.action, payload.amount, events);
          if (p.track !== 'OUTER') res.reschedule = false;
          return res;
        case 'borrow_loan':
          borrowCashflow101Loan(game, payload.amount || 10, p);
          return { ok: true, reschedule: false };
        case 'repay_loan':
          res = repayBankLoanForPlayer(game, p, payload.amount || 10, events);
          if (p.track !== 'OUTER') res.reschedule = false;
          return res;
        case 'payoff_debt':
          res = payoffDebtForPlayer(game, p, payload.debtId, payload.partialAmount ?? null, events);
          if (p.track !== 'OUTER') res.reschedule = false;
          return res;
        case 'sell_asset':
          res = sellAssetForPlayer(game, p, payload.uid, events);
          res.reschedule = false;
          return res;
        case 'pawn_asset':
          res = pawnAssetForPlayer(game, p, payload.uid);
          res.reschedule = false;
          return res;
        case 'redeem_pawn':
          res = redeemPawnForPlayer(game, p, payload.idx, events);
          if (p.track !== 'OUTER') res.reschedule = false;
          return res;
        case 'voluntary_bankruptcy': {
          const fin = computeFinancials(p, game);
          if (!fin.isUnderwater) {
            return { ok: false, error: 'Bạn chưa rơi vào trạng thái Underwater để nộp đơn phá sản!' };
          }
          handleBankruptcy(game, p, 'UNDERWATER', events);
          const summary = p._bankruptcySummary;
          delete p._bankruptcySummary;
          if (summary && getActivePlayer(game)?.id === p.id) {
            game.turnState = 'MODAL_OPEN';
            game.pendingAction = { type: 'BANKRUPTCY_ACK', playerId: p.id, ...summary };
          }
          return { ok: true };
        }
        default:
          return { ok: false, error: 'Lệnh không hợp lệ.' };
      }
    });
  }

  // =======================================================================
  // CHAT & 3D EMOJI REACTIONS
  // =======================================================================

  function sendChat(socket, { text } = {}) {
    const sess = socketToSession.get(socket.id);
    if (!sess) return { ok: false, error: 'Chưa vào phòng.' };
    const room = rooms.get(sess.roomCode);
    if (!room) return { ok: false, error: 'Không tìm thấy phòng.' };
    const seat = room.seats.find(s => s.id === sess.playerId);
    if (!seat) return { ok: false, error: 'Không tìm thấy người chơi.' };

    const now = Date.now();
    if (seat.lastChatAt && now - seat.lastChatAt < 350) {
      return { ok: false, error: 'Bạn nhắn hơi nhanh, chờ một nhịp nhé!' };
    }
    seat.lastChatAt = now;

    const cleanText = escapeHtml(String(text || '').trim().slice(0, 220));
    if (!cleanText) return { ok: false, error: 'Tin nhắn trống.' };

    const msg = {
      id: now + '_' + Math.random().toString(36).slice(2, 6),
      system: false,
      senderId: seat.id,
      senderName: seat.name,
      senderAvatar: PROFESSIONS[seat.profId]?.icon || '👤',
      text: cleanText,
      createdAt: now
    };
    room.chat.push(msg);
    if (room.chat.length > 50) room.chat.shift();
    io.to(room.code).emit('chat:message', msg);
    return { ok: true };
  }

  function sendReaction(socket, { emoji } = {}) {
    const sess = socketToSession.get(socket.id);
    if (!sess) return { ok: false, error: 'Chưa vào phòng.' };
    const room = rooms.get(sess.roomCode);
    if (!room) return { ok: false, error: 'Không tìm thấy phòng.' };
    if (!REACTION_EMOJIS.includes(emoji)) return { ok: false, error: 'Biểu cảm không hợp lệ.' };

    const seatIdx = room.seats.findIndex(s => s.id === sess.playerId);
    if (seatIdx === -1) return { ok: false, error: 'Không tìm thấy người chơi.' };
    const seat = room.seats[seatIdx];

    let playerIndex = seatIdx;
    if (room.game) {
      const idx = room.game.players.findIndex(p => p.id === seat.id);
      if (idx !== -1) playerIndex = idx;
    }

    io.to(room.code).emit('chat:reaction', {
      playerId: seat.id,
      playerName: seat.name,
      playerIndex,
      emoji,
      createdAt: Date.now()
    });
    return { ok: true };
  }

  // Cleanup idle rooms periodically
  const cleanupInterval = setInterval(() => {
    const cutoff = Date.now() - 30 * 60 * 1000;
    for (const [code, room] of rooms.entries()) {
      const anyConnected = room.seats.some(s => s.connected);
      if (!anyConnected && room.lastActivityAt < cutoff) {
        clearRoomTimers(room);
        rooms.delete(code);
      }
    }
  }, 5 * 60 * 1000);
  if (cleanupInterval.unref) cleanupInterval.unref();

  function shutdown() {
    clearInterval(cleanupInterval);
    for (const room of rooms.values()) {
      clearRoomTimers(room);
      for (const t of room.timers.disconnectTimeoutMap.values()) clearTimeout(t);
      room.timers.disconnectTimeoutMap.clear();
    }
    rooms.clear();
  }

  return {
    rooms,
    createRoom,
    joinRoom,
    reconnectRoom,
    updateSettings,
    selectProfession,
    toggleReady,
    startGame,
    rematch,
    leaveCurrentSession,
    handleDisconnect,
    handleGameRoll,
    handleResolveAction,
    handleDealTransferRespond,
    handleSideCommand,
    sendChat,
    sendReaction,
    broadcastAll,
    scheduleRoomFlow,
    shutdown
  };
}
