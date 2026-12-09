export function registerSocketHandlers(io, roomManager) {
  function reply(ack, res) {
    if (typeof ack === 'function') ack(res);
  }

  io.on('connection', (socket) => {
    socket.on('room:create', (payload, ack) => {
      reply(ack, roomManager.createRoom(socket, payload));
    });

    socket.on('room:join', (payload, ack) => {
      reply(ack, roomManager.joinRoom(socket, payload));
    });

    socket.on('room:reconnect', (payload, ack) => {
      reply(ack, roomManager.reconnectRoom(socket, payload));
    });

    socket.on('room:update_settings', (payload, ack) => {
      const res = roomManager.updateSettings(socket, payload);
      if (res && !res.ok) socket.emit('error:toast', res.error);
      reply(ack, res);
    });

    socket.on('room:select_prof', (payload, ack) => {
      const res = roomManager.selectProfession(socket, payload);
      if (res && !res.ok) socket.emit('error:toast', res.error);
      reply(ack, res);
    });

    socket.on('room:toggle_ready', (_, ack) => {
      reply(ack, roomManager.toggleReady(socket));
    });

    socket.on('room:start_game', (_, ack) => {
      const res = roomManager.startGame(socket);
      if (res && !res.ok) socket.emit('error:toast', res.error);
      reply(ack, res);
    });

    socket.on('room:leave', (_, ack) => {
      roomManager.leaveCurrentSession(socket, false);
      reply(ack, { ok: true });
    });

    socket.on('game:roll_dice', (_, ack) => {
      const res = roomManager.handleGameRoll(socket);
      if (res && !res.ok) socket.emit('error:toast', res.error);
      reply(ack, res);
    });

    socket.on('game:resolve_action', (payload, ack) => {
      const res = roomManager.handleResolveAction(socket, payload);
      if (res && !res.ok) socket.emit('error:toast', res.error);
      reply(ack, res);
    });

    socket.on('game:deal_transfer_respond', (payload, ack) => {
      const res = roomManager.handleDealTransferRespond(socket, payload);
      if (res && !res.ok) socket.emit('error:toast', res.error);
      reply(ack, res);
    });

    const sideCommands = [
      ['game:toggle_side_hustle', 'toggle_side_hustle'],
      ['game:trade_gold', 'trade_gold'],
      ['game:trade_stock', 'trade_stock'],
      ['game:adjust_savings', 'adjust_savings'],
      ['game:borrow_loan', 'borrow_loan'],
      ['game:repay_loan', 'repay_loan'],
      ['game:payoff_debt', 'payoff_debt'],
      ['game:sell_asset', 'sell_asset'],
      ['game:pawn_asset', 'pawn_asset'],
      ['game:redeem_pawn', 'redeem_pawn'],
      ['game:voluntary_bankruptcy', 'voluntary_bankruptcy']
    ];

    sideCommands.forEach(([eventName, cmdName]) => {
      socket.on(eventName, (payload, ack) => {
        const res = roomManager.handleSideCommand(socket, cmdName, payload);
        if (res && !res.ok) socket.emit('error:toast', res.error);
        reply(ack, res);
      });
    });

    socket.on('game:rematch', (_, ack) => {
      const res = roomManager.rematch(socket);
      if (res && !res.ok) socket.emit('error:toast', res.error);
      reply(ack, res);
    });

    socket.on('chat:send', (payload, ack) => {
      const res = roomManager.sendChat(socket, payload);
      if (res && !res.ok) socket.emit('error:toast', res.error);
      reply(ack, res);
    });

    socket.on('chat:reaction', (payload, ack) => {
      const res = roomManager.sendReaction(socket, payload);
      if (res && !res.ok) socket.emit('error:toast', res.error);
      reply(ack, res);
    });

    socket.on('disconnect', () => {
      roomManager.handleDisconnect(socket);
    });
  });
}
