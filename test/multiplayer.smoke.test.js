import assert from 'assert';
import { io as ioc } from 'socket.io-client';
import { createAppServer } from '../server/index.js';
import { PROFESSIONS, SMALL_DEALS_DECK } from '../shared/constants.js';
import {
  checkImmediateRatRaceEscape,
  createPlayer,
  createGameState,
  adjustSavingsForPlayer,
  toggleSideHustleForPlayer,
  processPayday
} from '../server/gameEngine.js';

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

function emitAck(socket, event, payload = {}) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timeout waiting ack for ${event}`)), 5000);
    socket.emit(event, payload, (res) => {
      clearTimeout(timer);
      resolve(res);
    });
  });
}

function waitForEvent(socket, event, predicate = () => true, timeoutMs = 5000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, onEv);
      reject(new Error(`Timeout waiting for event ${event}`));
    }, timeoutMs);
    function onEv(data) {
      if (predicate(data)) {
        clearTimeout(timer);
        socket.off(event, onEv);
        resolve(data);
      }
    }
    socket.on(event, onEv);
  });
}

async function runTests() {
  console.log('🧪 Starting VÒNG XOÁY ĐỒNG TIỀN 3D Multiplayer Smoke Tests...\n');

  const srv = createAppServer({
    npcDelayMs: 40,
    npcAnimStepMs: 15,
    disconnectedAutoMs: 60,
    transferDurationMs: 400
  });

  await new Promise(resolve => srv.httpServer.listen(0, '127.0.0.1', resolve));
  const port = srv.httpServer.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. HTTP Routes check
    const rHome = await fetch(`${baseUrl}/`);
    assert.strictEqual(rHome.status, 200, 'GET / should return 200');
    const htmlHome = await rHome.text();
    assert.ok(htmlHome.includes('VÒNG XOÁY ĐỒNG TIỀN 3D'), 'Home HTML title present');

    const rOffline = await fetch(`${baseUrl}/offline`);
    assert.strictEqual(rOffline.status, 200, 'GET /offline should return 200');
    const htmlOffline = await rOffline.text();
    assert.ok(htmlOffline.includes('3D v1.0'), 'Legacy offline HTML served');

    const rShared = await fetch(`${baseUrl}/shared/constants.js`);
    assert.strictEqual(rShared.status, 200, 'GET /shared/constants.js should return 200');

    const rHealth = await fetch(`${baseUrl}/health`);
    const healthJson = await rHealth.json();
    assert.strictEqual(healthJson.ok, true, '/health ok: true');

    const rPhone = await fetch(`${baseUrl}/phone`);
    assert.strictEqual(rPhone.status, 200, 'GET /phone should return 200');
    const htmlPhone = await rPhone.text();
    assert.ok(htmlPhone.includes('iPhone 16 Pro'), 'Phone model showcase HTML present');

    const rMobile = await fetch(`${baseUrl}/mobile`);
    assert.strictEqual(rMobile.status, 200, 'GET /mobile should return 200');

    const rManifest = await fetch(`${baseUrl}/manifest.json`);
    assert.strictEqual(rManifest.status, 200, 'GET /manifest.json should return 200');
    const manifestJson = await rManifest.json();
    assert.strictEqual(manifestJson.short_name, 'Vòng Xoáy 3D', 'Manifest short_name present');

    const rIcon = await fetch(`${baseUrl}/assets/icon.svg`);
    assert.strictEqual(rIcon.status, 200, 'GET /assets/icon.svg should return 200');
    const svgText = await rIcon.text();
    assert.ok(svgText.includes('<svg'), 'SVG icon returned');
    console.log('✅ 1. HTTP static routes, /offline, /health, /phone, /mobile, /manifest.json & /assets/icon.svg verified.');

    // 2. Connect Client A & B, Create Room, Join, Select Professions, Start Match
    const clientA = ioc(baseUrl, { transports: ['websocket'] });
    const clientB = ioc(baseUrl, { transports: ['websocket'] });
    await Promise.all([
      waitForEvent(clientA, 'connect'),
      waitForEvent(clientB, 'connect')
    ]);

    const createRes = await emitAck(clientA, 'room:create', { playerName: 'Phát', profId: 'teacher' });
    assert.strictEqual(createRes.ok, true);
    assert.strictEqual(createRes.roomCode.length, 6);
    const roomCode = createRes.roomCode;
    const tokenA = createRes.playerToken;

    const joinRes = await emitAck(clientB, 'room:join', { roomCode, playerName: 'Lan', profId: 'ceo' });
    assert.strictEqual(joinRes.ok, true);
    const tokenB = joinRes.playerToken;
    const playerBId = joinRes.playerId;

    const setRes = await emitAck(clientA, 'room:update_settings', {
      blitzMode: false,
      turnTimerSec: 45,
      fillWithBots: true,
      maxPlayers: 4,
      allowCrossProfTransfer: true
    });
    assert.strictEqual(setRes.ok, true);

    const pSyncA = waitForEvent(clientA, 'game:state_sync', d => d.game && d.game.players.length === 4);
    const pSyncB = waitForEvent(clientB, 'game:state_sync', d => d.game && d.game.players.length === 4);
    const startRes = await emitAck(clientA, 'room:start_game');
    assert.strictEqual(startRes.ok, true);
    const [syncA, syncB] = await Promise.all([pSyncA, pSyncB]);

    assert.strictEqual(syncA.game.players[0].L, PROFESSIONS.teacher.L);
    assert.strictEqual(syncB.game.players[1].L, PROFESSIONS.ceo.L);
    assert.strictEqual(syncA.game.players[2].isHuman, false);
    assert.strictEqual(syncA.game.players[3].isHuman, false);
    console.log(`✅ 2. Room ${roomCode} created, joined, 2 humans + 2 Bot AI started.`);

    // 3. Turn Authority + Roll Dice + Animation Sync
    const outOfTurnRes = await emitAck(clientB, 'game:roll_dice');
    assert.strictEqual(outOfTurnRes.ok, false, 'Out-of-turn roll must be rejected');

    const pAnimA = waitForEvent(clientA, 'game:move_animation');
    const pAnimB = waitForEvent(clientB, 'game:move_animation');
    const rollRes = await emitAck(clientA, 'game:roll_dice');
    assert.strictEqual(rollRes.ok, true);
    const [animA, animB] = await Promise.all([pAnimA, pAnimB]);
    assert.ok(animA.roll >= 1 && animA.roll <= 6);
    assert.strictEqual(animA.roll, animB.roll);
    console.log(`✅ 3. Authoritative roll (${animA.roll}) & animation broadcast verified.`);

    // 4. Chat XSS Escaping & 3D Emoji Reaction
    const pChatB = waitForEvent(clientB, 'chat:message', m => !m.system);
    const chatRes = await emitAck(clientA, 'chat:send', { text: '<script>alert(1)</script> Chốt kèo!' });
    assert.strictEqual(chatRes.ok, true);
    const msgAtB = await pChatB;
    assert.ok(!msgAtB.text.includes('<script>'), 'XSS script tags must be escaped');
    assert.ok(msgAtB.text.includes('&lt;script&gt;'));

    const pReactA = waitForEvent(clientA, 'chat:reaction');
    const reactRes = await emitAck(clientB, 'chat:reaction', { emoji: '🚀' });
    assert.strictEqual(reactRes.ok, true);
    const reactAtA = await pReactA;
    assert.strictEqual(reactAtA.emoji, '🚀');
    assert.strictEqual(reactAtA.playerIndex, 1);
    console.log('✅ 4. Chat XSS sanitization & 3D Emoji reactions verified.');

    // 5. Deal Transfer (Brokerage) Flow
    const room = srv.roomManager.rooms.get(roomCode);
    const dealCard = SMALL_DEALS_DECK.find(c => c.id === 'sd_laundry_mini'); // cost 40tr, B=1.65
    room.game.currentPlayerIndex = 0;
    room.game.turnState = 'MODAL_OPEN';
    room.game.pendingAction = {
      type: 'DEAL',
      playerId: createRes.playerId,
      card: dealCard,
      size: 'SMALL',
      lots: 1
    };
    const cashABefore = room.game.players[0].cash;
    const cashBBefore = room.game.players[1].cash;
    room.game.players[1].cash = 100; // ensure enough cash without borrowing

    const pTransferB = waitForEvent(clientB, 'game:state_sync', d => d.game.pendingAction?.type === 'DEAL_TRANSFER');
    const offerRes = await emitAck(clientA, 'game:resolve_action', { decision: 'OFFER_TRANSFER', fee: 5 });
    assert.strictEqual(offerRes.ok, true);
    const transferSyncB = await pTransferB;
    assert.strictEqual(transferSyncB.game.pendingAction.fee, 5);

    const claimRes = await emitAck(clientB, 'game:deal_transfer_respond', { decision: 'CLAIM_CASH' });
    assert.strictEqual(claimRes.ok, true);
    assert.strictEqual(room.game.players[0].cash, +(cashABefore + 5).toFixed(1), 'Seller received +5 tr brokerage fee');
    assert.strictEqual(room.game.players[1].cash, +(100 - 5 - dealCard.cost).toFixed(1), 'Buyer paid fee + card cost');
    assert.ok(room.game.players[1].assets.some(a => a.id === 'sd_laundry_mini'), 'Buyer received asset');
    assert.notStrictEqual(cashBBefore, room.game.players[1].cash);
    console.log('✅ 5. Deal Transfer (Brokerage fee +5tr & atomic asset transfer) verified.');

    // 6. Disconnect & Seamless Reconnect via playerToken
    clientB.disconnect();
    await sleep(80);
    assert.strictEqual(room.seats[1].connected, false);

    const clientB2 = ioc(baseUrl, { transports: ['websocket'] });
    await waitForEvent(clientB2, 'connect');
    const recRes = await emitAck(clientB2, 'room:reconnect', { roomCode, playerToken: tokenB });
    assert.strictEqual(recRes.ok, true);
    assert.strictEqual(recRes.playerId, playerBId);
    assert.strictEqual(recRes.room.seats[1].connected, true);
    assert.ok(recRes.game && recRes.game.players.length === 4);
    console.log('✅ 6. Disconnect & playerToken Reconnection verified.');

    // 7. Immediate 100% Rat Race Escape Verification
    const escGame = createGameState([
      { id: 'esc1', name: 'TestEscape', profId: 'teacher', isHuman: true },
      { id: 'esc2', name: 'Bot', profId: 'office', isHuman: false }
    ], { blitzMode: false });
    const escPlayer = escGame.players[0];
    escPlayer.assets.push({
      uid: 'big_cf',
      id: 'bd_worker_motel',
      title: 'Dãy trọ test',
      assetType: 'motel',
      cost: 1000,
      buyIndex: 100,
      b_cf: 0,
      r_cf: 15,
      d_cf: 0
    });
    const promoted = checkImmediateRatRaceEscape(escGame, escPlayer);
    assert.strictEqual(promoted, true);
    assert.strictEqual(escPlayer.track, 'OUTER');
    assert.ok(escPlayer.cash >= 100 * escPlayer.entryFastTrackP - 0.5);
    console.log(`✅ 7. Immediate 100% Rat Race escape promoted to OUTER track (cash = ${escPlayer.cash} tr).`);

    // 8. AFK Turn Timer Auto-Play Verification (isolated fast-timer server)
    const timerSrv = createAppServer({
      npcDelayMs: 30,
      npcAnimStepMs: 10,
      disconnectedAutoMs: 40,
      turnTimerOverrideMs: 160
    });
    await new Promise(resolve => timerSrv.httpServer.listen(0, '127.0.0.1', resolve));
    const tUrl = `http://127.0.0.1:${timerSrv.httpServer.address().port}`;
    const tCliA = ioc(tUrl, { transports: ['websocket'] });
    const tCliB = ioc(tUrl, { transports: ['websocket'] });
    await Promise.all([waitForEvent(tCliA, 'connect'), waitForEvent(tCliB, 'connect')]);

    const tRoom = await emitAck(tCliA, 'room:create', { playerName: 'AFK_A', profId: 'office' });
    await emitAck(tCliB, 'room:join', { roomCode: tRoom.roomCode, playerName: 'Wait_B', profId: 'teacher' });
    await emitAck(tCliA, 'room:update_settings', { fillWithBots: false, maxPlayers: 2 });

    const pAutoAnim = waitForEvent(tCliB, 'game:move_animation', () => true, 3000);
    await emitAck(tCliA, 'room:start_game');
    const autoAnim = await pAutoAnim;
    assert.strictEqual(autoAnim.playerId, tRoom.playerId);
    console.log(`✅ 8. AFK Turn Timer auto-rolled for idle player (${autoAnim.roll} steps).`);

    tCliA.disconnect();
    tCliB.disconnect();
    clientA.disconnect();
    clientB2.disconnect();
    await timerSrv.close();

    // 9. Quick Solo (1 Human + 3 Bot AI, No Turn Timer) Flow Verification
    const soloCli = ioc(baseUrl, { transports: ['websocket'] });
    await waitForEvent(soloCli, 'connect');
    const soloCreate = await emitAck(soloCli, 'room:create', { playerName: 'Phát Mobile', profId: 'driver' });
    assert.strictEqual(soloCreate.ok, true);
    const soloSet = await emitAck(soloCli, 'room:update_settings', {
      blitzMode: true,
      fillWithBots: true,
      maxPlayers: 4,
      turnTimerSec: 0,
      allowCrossProfTransfer: true
    });
    assert.strictEqual(soloSet.ok, true);
    const pSoloSync = waitForEvent(soloCli, 'game:state_sync', d => d.game && d.game.players.length === 4);
    const soloStart = await emitAck(soloCli, 'room:start_game');
    assert.strictEqual(soloStart.ok, true);
    const soloSync = await pSoloSync;
    assert.strictEqual(soloSync.game.players.length, 4);
    assert.strictEqual(soloSync.game.players.filter(p => !p.isHuman).length, 3);
    assert.strictEqual(soloSync.game.blitzMode, true);
    assert.strictEqual(soloSync.turnDeadlineAt, null);
    console.log('✅ 9. Quick Solo 1 Human vs 3 Bot AI (Blitz, unlimited timer) verified.');

    // 10. Custom/Decimal Savings & Side Hustle 6-Month Progress Verification
    const savGame = createGameState([
      { id: 'sav1', name: 'TestSav', profId: 'teacher', isHuman: true },
      { id: 'sav2', name: 'Bot', profId: 'office', isHuman: false }
    ], { blitzMode: false });
    const savP = savGame.players[0];
    const initCash = savP.cash;
    const initSav = savP.savings;
    // Reject invalid amounts
    assert.strictEqual(adjustSavingsForPlayer(savGame, savP, 'DEPOSIT', 0).ok, false);
    assert.strictEqual(adjustSavingsForPlayer(savGame, savP, 'DEPOSIT', -5).ok, false);
    assert.strictEqual(adjustSavingsForPlayer(savGame, savP, 'DEPOSIT', 0.01).ok, false);
    // Exact decimal deposit & withdraw (CF-sized small amount)
    const depSmall = adjustSavingsForPlayer(savGame, savP, 'DEPOSIT', 0.5);
    assert.strictEqual(depSmall.ok, true);
    assert.strictEqual(depSmall.amount, 0.5);
    assert.strictEqual(savP.cash, +(initCash - 0.5).toFixed(1));
    assert.strictEqual(savP.savings, +(initSav + 0.5).toFixed(1));
    const wdSmall = adjustSavingsForPlayer(savGame, savP, 'WITHDRAW', 1.5);
    assert.strictEqual(wdSmall.ok, true);
    assert.strictEqual(wdSmall.amount, 1.5);
    assert.strictEqual(savP.cash, +(initCash + 1.0).toFixed(1));
    assert.strictEqual(savP.savings, +(initSav - 1.0).toFixed(1));
    // Clamp over max cash / max savings
    const depClamp = adjustSavingsForPlayer(savGame, savP, 'DEPOSIT', 9999);
    assert.strictEqual(depClamp.ok, true);
    assert.strictEqual(savP.cash, 0);
    const wdClamp = adjustSavingsForPlayer(savGame, savP, 'WITHDRAW', 9999);
    assert.strictEqual(wdClamp.ok, true);
    assert.strictEqual(savP.savings, 0);

    // Side Hustle 6-month progression & burnout reset
    savP.cash = 100;
    assert.strictEqual(savP.sideHustleMonths, 0);
    assert.strictEqual(toggleSideHustleForPlayer(savGame, 'sav1').ok, true);
    assert.strictEqual(savP.sideHustleActive, true);
    processPayday(savGame, savP);
    assert.strictEqual(savP.sideHustleMonths, 1);
    // Pause and verify next payday resets months to 0
    toggleSideHustleForPlayer(savGame, 'sav1');
    assert.strictEqual(savP.sideHustleActive, false);
    processPayday(savGame, savP);
    assert.strictEqual(savP.sideHustleMonths, 0);
    // Re-enable and run 6 paydays -> burnout resets to 0, sideHustleActive=false, skipTurns>=1
    toggleSideHustleForPlayer(savGame, 'sav1');
    for (let i = 1; i <= 5; i++) {
      processPayday(savGame, savP);
      assert.strictEqual(savP.sideHustleMonths, i);
      assert.strictEqual(savP.sideHustleActive, true);
    }
    const prevSkip = savP.skipTurns;
    processPayday(savGame, savP);
    assert.strictEqual(savP.sideHustleMonths, 0);
    assert.strictEqual(savP.sideHustleActive, false);
    assert.strictEqual(savP.skipTurns, prevSkip + 1);

    // Socket round-trip for decimal savings & side hustle sync
    const myPid = soloCreate.playerId;
    const beforeP = soloSync.game.players.find(p => p.id === myPid);
    const pAfterSav = waitForEvent(soloCli, 'game:state_sync', d => {
      const mp = d.game?.players.find(p => p.id === myPid);
      return mp && mp.savings === +(beforeP.savings + 0.7).toFixed(1);
    });
    const savAck = await emitAck(soloCli, 'game:adjust_savings', { action: 'DEPOSIT', amount: 0.7 });
    assert.strictEqual(savAck.ok, true);
    await pAfterSav;

    const pAfterSh = waitForEvent(soloCli, 'game:state_sync', d => {
      const mp = d.game?.players.find(p => p.id === myPid);
      return mp && mp.sideHustleActive !== beforeP.sideHustleActive;
    });
    const shAck = await emitAck(soloCli, 'game:toggle_side_hustle', {});
    assert.strictEqual(shAck.ok, true);
    const shSync = await pAfterSh;
    const syncedMe = shSync.game.players.find(p => p.id === myPid);
    assert.strictEqual(typeof syncedMe.sideHustleMonths, 'number');

    soloCli.disconnect();
    console.log('✅ 10. Custom/decimal savings & side hustle 6-month progress/burnout verified.');

    console.log('\n🎉 ALL 10 MULTIPLAYER & SMARTPHONE SMOKE TEST SUITES PASSED!');
  } finally {
    await srv.close();
  }
}

runTests().catch((err) => {
  console.error('❌ Smoke test failed:', err);
  process.exit(1);
});
