import {
  PROFESSIONS,
  NPC_PROFILES,
  INNER_TRACK_TILES,
  OUTER_TRACK_TILES,
  SMALL_DEALS_DECK,
  BIG_DEALS_DECK,
  DOODADS_DECK,
  MARKET_WAVES_META,
  TEMPTATION_DECK,
  PLAYER_COLORS,
  getChildConfigForProf
} from '../shared/constants.js';
import {
  getGoldPricePerChi,
  getAssetMarketValue,
  getAssetAttachedDebt,
  getAssetNetEquity,
  getFloatingSpread,
  getBankLoanPromoRate,
  getBankLoanFloatingRate,
  getDebtMonthlyPayment,
  computeFinancials,
  getRequiredShields,
  getDoodadAmount,
  getEffectiveDreamCost
} from '../shared/financials.js';

export function createPlayer(config, index = 0) {
  const prof = PROFESSIONS[config.profId] || PROFESSIONS.office;
  return {
    index,
    id: config.id || ('player_' + index),
    name: config.name,
    isHuman: !!config.isHuman,
    connected: config.isHuman ? (config.connected !== false) : true,
    avatar: config.avatar || prof.icon,
    color: config.color !== undefined ? config.color : PLAYER_COLORS[index % PLAYER_COLORS.length],
    npcProfile: config.npcProfile || null,
    profId: prof.id,
    profName: prof.name,
    L: prof.L,
    baseL: prof.L,
    tau: prof.tau,
    H_thue: prof.H_thue,
    H_gop: 0,
    hasinflationShield: false,
    A: prof.A,
    G: prof.G,
    V: prof.V,
    beta: prof.beta,
    cash: prof.cash,
    savings: prof.savings,
    T_base: prof.T_potential,
    T_potential: prof.T_potential,
    sideHustleKitBonus: 0,
    T_desc: prof.T_desc,
    sideHustleActive: false,
    sideHustleMonths: 0,
    banLinh: prof.banLinh,
    maxBanLinh: 3,

    track: 'INNER',
    pos: 0,
    paydayCount: 0,
    entryFastTrackP: 0,
    fastTrackP: 0,
    legacyPoints: 0,
    hazardImmunity: 0,
    doubleDiceTurns: 0,

    children: [],
    unemployed: false,
    skipTurns: 0,
    teacherUsedJobProtection: false,
    teacherTempSalaryCutMonths: 0,
    tradMarketDiscountMonths: 0,
    driverRerollCooldown: 0,
    parentsSickMonths: 0,

    goldChi: 0,
    assets: [],
    pawnedAssets: [],
    debts: JSON.parse(JSON.stringify(prof.initDebts)),
    relativeLoans: [],

    oncePerGameCardIds: [],
    recentCardIds: [],

    lastEpsilonDelta: 0,
    driverMonthFactor: 1.0,
    consecutiveNegativeCF: 0,
    bankruptCount: 0,
    promoLoanCount: 0,
    justPromotedToFastTrack: false
  };
}

export function createGameState(seats, settings = {}) {
  const blitzMode = !!settings.blitzMode;
  const players = seats.map((seat, idx) =>
    createPlayer(
      {
        id: seat.id,
        name: seat.name,
        isHuman: seat.isHuman,
        connected: seat.connected !== false,
        profId: seat.profId,
        avatar: seat.isHuman ? (PROFESSIONS[seat.profId]?.icon || '👤') : seat.avatar,
        color: PLAYER_COLORS[idx % PLAYER_COLORS.length],
        npcProfile: seat.npcProfile || null
      },
      idx
    )
  );

  const game = {
    month: 1,
    blitzMode,
    maxPaydays: blitzMode ? 40 : 80,
    fastTrackWinDelta: blitzMode ? 30 : 50,
    yieldBoost: blitzMode ? 1.8 : 1.0,
    settings: {
      blitzMode,
      turnTimerSec: settings.turnTimerSec ?? 45,
      allowCrossProfTransfer: settings.allowCrossProfTransfer !== false
    },
    currentPlayerIndex: 0,
    turnState: 'READY_TO_ROLL', // 'READY_TO_ROLL' | 'ANIMATING' | 'MODAL_OPEN' | 'NPC_THINKING' | 'GAME_OVER'
    lastRoll: 6,
    pendingAction: null,
    tradedThisTurn: false,

    LI: 100,
    CK: 100,
    GI: 100,
    M_pi: 1.0,
    lambda: 0.0085,
    sRate: 0.0045,
    f_t: 1.0,
    f_t_months: 0,
    motelPenaltyMonths: 0,
    noRealEstateLoanMonths: 0,
    reFreezeMonths: 0,
    goldSpreadOverride: null,
    goldSpreadMonths: 0,
    suburbLandBonus: 1.0,

    macroPhasesOrder: ['BOM', 'NONG', 'HUT', 'LANH'],
    currentPhaseIdx: 0,
    phaseQueues: {},
    nextRumorCard: null,

    players,
    winnerId: null,
    winnerName: null,
    winReason: '',
    logs: []
  };

  rebuildMacroDecks(game);
  addLog(game, `🇻🇳 Ván đấu bắt đầu! (${blitzMode ? '⚡ Ván Nhanh 40 tháng' : '🐢 Ván Chuẩn 80 tháng'} • ${players.length} người chơi)`, 'amber');
  addLog(game, '💡 Mục tiêu GĐ1: Đưa Thu nhập thụ động P ≥ Chi phí C (chạm 100%) để lập tức bay ra Đường Cao Tốc Tự Do!', 'emerald');
  return game;
}

export function addLog(game, text, color = 'slate') {
  if (!game) return;
  const colorMap = {
    amber: 'text-amber-300 border-amber-500/30 bg-amber-500/10',
    emerald: 'text-emerald-300 border-emerald-500/30 bg-emerald-500/10',
    rose: 'text-rose-300 border-rose-500/30 bg-rose-500/10',
    sky: 'text-sky-300 border-sky-500/30 bg-sky-500/10',
    indigo: 'text-indigo-300 border-indigo-500/30 bg-indigo-500/10',
    slate: 'text-slate-300 border-slate-700/60 bg-slate-800/50'
  };
  game.logs.unshift({
    id: Date.now() + '_' + Math.random().toString(36).slice(2, 7),
    text,
    color,
    cls: colorMap[color] || colorMap.slate
  });
  if (game.logs.length > 70) game.logs.pop();
}

export function rebuildMacroDecks(game) {
  game.phaseQueues = {
    BOM: [...MARKET_WAVES_META.BOM].sort(() => Math.random() - 0.5),
    NONG: [...MARKET_WAVES_META.NONG].sort(() => Math.random() - 0.5),
    HUT: [...MARKET_WAVES_META.HUT].sort(() => Math.random() - 0.5),
    LANH: [...MARKET_WAVES_META.LANH].sort(() => Math.random() - 0.5)
  };
  game.currentPhaseIdx = 0;
}

export function drawMarketWaveCard(game) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const phaseKey = game.macroPhasesOrder[game.currentPhaseIdx];
    const queue = game.phaseQueues[phaseKey];
    if (queue && queue.length > 0) {
      return queue.shift();
    }
    game.currentPhaseIdx = (game.currentPhaseIdx + 1) % 4;
    if (game.currentPhaseIdx === 0) {
      rebuildMacroDecks(game);
    }
  }
  return MARKET_WAVES_META.BOM[0];
}

export function applyMarketWaveById(game, waveId) {
  switch (waveId) {
    case 'mw_bom_1':
      game.lambda = Math.max(0.004, +(game.lambda - 0.001).toFixed(4));
      game.sRate = Math.max(0.002, +(game.sRate - 0.0005).toFixed(4));
      game.LI = Math.round(game.LI * 1.10);
      game.CK = Math.round(game.CK * 1.12);
      break;
    case 'mw_bom_2':
      game.LI = Math.round(game.LI * 1.15);
      game.suburbLandBonus = (game.suburbLandBonus || 1) * 1.15;
      game.players.forEach(p => {
        p.assets.forEach(a => {
          if (a.assetType === 'motel') a.r_cf = +(a.r_cf * 1.10).toFixed(2);
        });
      });
      break;
    case 'mw_bom_3':
      game.CK = Math.round(game.CK * 1.15);
      break;
    case 'mw_bom_4':
      game.f_t = 1.2;
      game.f_t_months = 3;
      break;
    case 'mw_nong_1':
      game.LI = Math.round(game.LI * 1.25);
      break;
    case 'mw_nong_2':
      game.GI = Math.round(game.GI * 1.20);
      game.goldSpreadOverride = 0.05;
      game.goldSpreadMonths = 3;
      break;
    case 'mw_nong_3':
      game.M_pi = +(game.M_pi * 1.15).toFixed(3);
      game.GI = Math.round(game.GI * 1.05);
      break;
    case 'mw_hut_1':
      game.noRealEstateLoanMonths = 6;
      game.lambda = +(game.lambda + 0.002).toFixed(4);
      game.LI = Math.max(40, Math.round(game.LI * 0.92));
      break;
    case 'mw_hut_2':
      game.reFreezeMonths = 6;
      game.LI = Math.max(40, Math.round(game.LI * 0.85));
      break;
    case 'mw_hut_3':
      game.CK = Math.max(35, Math.round(game.CK * 0.80));
      game.players.forEach(p => {
        const marginStocks = p.assets.filter(a => a.isMargin);
        marginStocks.forEach(a => {
          const curVal = getAssetMarketValue(a, game);
          const netRecover = Math.max(0, curVal - (a.marginDebt || 0));
          p.cash = +(p.cash + netRecover).toFixed(1);
          p.debts = p.debts.filter(d => d.assetUid !== a.uid);
          p.assets = p.assets.filter(x => x.uid !== a.uid);
          addLog(game, `⚠️ [${p.name}] Cổ phiếu ký quỹ "${a.title}" bị bán giải chấp do CK sập -20%!`, 'rose');
        });
      });
      break;
    case 'mw_hut_4':
      game.GI = Math.round(game.GI * 1.08);
      game.CK = Math.max(35, Math.round(game.CK * 0.95));
      game.lambda = +(game.lambda + 0.001).toFixed(4);
      break;
    case 'mw_lanh_1':
      game.f_t = 0.5;
      game.f_t_months = 2;
      game.motelPenaltyMonths = 2;
      break;
    case 'mw_lanh_2':
      game.GI = Math.max(60, Math.round(game.GI * 0.90));
      game.goldSpreadOverride = null;
      break;
    case 'mw_lanh_3':
      game.LI = Math.round(game.LI * 1.05);
      game.CK = Math.round(game.CK * 1.08);
      game.lambda = Math.max(0.004, +(game.lambda - 0.0005).toFixed(4));
      break;
  }
}

export function drawTailoredCard(deck, p) {
  if (!Array.isArray(p.oncePerGameCardIds)) p.oncePerGameCardIds = [];
  if (!Array.isArray(p.recentCardIds)) p.recentCardIds = [];

  const eligibleDeck = deck.filter(c => {
    if (c.forProf && !c.forProf.includes(p.profId)) return false;
    if (c.maxOncePerGame && p.oncePerGameCardIds.includes(c.id)) return false;
    return true;
  });

  let freshPool = eligibleDeck.filter(c => !p.recentCardIds.includes(c.id));
  if (freshPool.length === 0) {
    const deckIds = new Set(deck.map(c => c.id));
    p.recentCardIds = p.recentCardIds.filter(id => !deckIds.has(id));
    freshPool = eligibleDeck;
  }

  const profSpecific = freshPool.filter(c => c.forProf && c.forProf.includes(p.profId));
  let chosen = null;
  if (profSpecific.length > 0 && Math.random() < 0.32) {
    chosen = profSpecific[Math.floor(Math.random() * profSpecific.length)];
  } else {
    chosen = freshPool[Math.floor(Math.random() * freshPool.length)] || deck[0];
  }

  if (chosen) {
    p.recentCardIds.push(chosen.id);
    if (chosen.maxOncePerGame && !p.oncePerGameCardIds.includes(chosen.id)) {
      p.oncePerGameCardIds.push(chosen.id);
    }
  }
  return chosen;
}

export function getPlayerById(game, playerId) {
  return game?.players?.find(p => p.id === playerId) || null;
}

export function getActivePlayer(game) {
  return game?.players?.[game.currentPlayerIndex] || null;
}

export function borrowCashflow101Loan(game, amount = 10, targetPlayer) {
  const p = targetPlayer;
  if (!p) return null;
  const amt = Math.max(10, Math.round(amount));
  p.cash = +(p.cash + amt).toFixed(1);
  p.promoLoanCount = (p.promoLoanCount || 0) + 1;
  const pRate = getBankLoanPromoRate(p, game);

  let existing = p.debts.find(d => d.type === 'bank_loan_101');
  if (existing) {
    existing.principal = +(existing.principal + amt).toFixed(1);
    if (p.promoLoanCount > 2 && existing.promoRollsLeft > 0) {
      existing.promoRollsLeft = 0;
      addLog(game, `⚠️ [${p.name}] Vượt quá 2 lần vay ưu đãi → Vay Ngân Hàng chuyển sang LÃI SUẤT THẢ NỔI (${(getBankLoanFloatingRate(game) * 100).toFixed(1)}%)!`, 'rose');
    }
    existing.monthly = getDebtMonthlyPayment(p, existing, game);
  } else {
    const hasPromo = p.promoLoanCount <= 2;
    const loanObj = {
      id: 'bank_loan_101',
      name: 'Vay Ngân Hàng (Ưu đãi 8–10% → Thả nổi 13–14%)',
      principal: amt,
      promoRate: pRate,
      promoRollsLeft: hasPromo ? 2 : 0,
      monthly: 0,
      rate: getBankLoanFloatingRate(game),
      monthsLeft: 999,
      type: 'bank_loan_101'
    };
    loanObj.monthly = getDebtMonthlyPayment(p, loanObj, game);
    p.debts.push(loanObj);
    existing = loanObj;
  }

  const curRatePct = ((existing.currentEffRate || 0.135) * 100).toFixed(1);
  const floatPct = (getBankLoanFloatingRate(game) * 100).toFixed(1);
  const statusText = existing.promoRollsLeft > 0
    ? `Lãi ưu đãi ${curRatePct}% trong ${existing.promoRollsLeft} lần xúc xắc đầu (sau → Thả nổi ~${floatPct}%)`
    : `Lãi suất THẢ NỔI ${curRatePct}%`;
  addLog(game, `🏦 [${p.name}] Giải ngân Vay Ngân Hàng +${amt} tr (#${p.promoLoanCount}) • ${statusText} → Trả lãi: ${existing.monthly} tr/tháng.`, existing.promoRollsLeft > 0 ? 'amber' : 'rose');
  return existing;
}

export function promoteToFastTrack(game, p, currentP, events = {}) {
  if (p.track === 'OUTER') return false;
  const effP = +Math.max(currentP, 1).toFixed(2);
  p.track = 'OUTER';
  p.pos = 0;
  p.sideHustleActive = false;
  p.sideHustleKitBonus = 0;
  p.T_potential = p.T_base !== undefined ? p.T_base : PROFESSIONS[p.profId].T_potential;
  p.entryFastTrackP = effP;
  p.fastTrackP = effP;
  p.cash = +(100 * effP).toFixed(1);
  p.savings = 0;
  p.debts = [];
  p.justPromotedToFastTrack = true;
  addLog(game, `🏆 [${p.name}] CHẠM VẠCH THOÁT HIỂM 100% (P = ${effP} tr/th ≥ C)! Lập tức thoát Rat Race lên ĐƯỜNG CAO TỐC TỰ DO với vốn 100 × P = ${p.cash} tr!`, 'amber');
  if (events.onFastTrackEscape) {
    events.onFastTrackEscape(p);
  }
  return true;
}

export function checkImmediateRatRaceEscape(game, p, events = {}) {
  if (!game || !p || p.track !== 'INNER' || game.turnState === 'GAME_OVER') return false;
  const fin = computeFinancials(p, game);
  if (fin.C > 0 && (fin.escapeRatio >= 100 || fin.P >= fin.C)) {
    return promoteToFastTrack(game, p, Math.max(fin.P, fin.C), events);
  }
  return false;
}

export function checkFastTrackIncomeWin(game, p, events = {}) {
  if (p.track !== 'OUTER' || game.turnState === 'GAME_OVER') return false;
  const targetDelta = game.fastTrackWinDelta || 50;
  if (p.fastTrackP >= p.entryFastTrackP + targetDelta) {
    declareWinner(game, p, `Nâng Thu nhập thụ động trên Cao Tốc tăng thêm +${(p.fastTrackP - p.entryFastTrackP).toFixed(1)} tr/tháng (vượt mốc +${targetDelta} tr/tháng)!`, events);
    return true;
  }
  return false;
}

export function declareWinner(game, p, reason, events = {}) {
  if (game.turnState === 'GAME_OVER') return;
  game.winnerId = p.id;
  game.winnerName = p.name;
  game.winReason = reason;
  game.turnState = 'GAME_OVER';
  game.pendingAction = null;
  addLog(game, `👑 CHIẾN THẮNG CHUNG CUỘC: [${p.name}] — ${reason}`, 'amber');
  if (events.onGameOver) events.onGameOver(p, reason);
}

export function handleBankruptcy(game, p, reasonType = 'UNDERWATER', events = {}) {
  const finBefore = computeFinancials(p, game);
  p.bankruptCount += 1;
  p.skipTurns = 3;
  p.pos = 0;
  p.consecutiveNegativeCF = 0;
  p.sideHustleMonths = 0;
  p.sideHustleKitBonus = 0;
  p.T_potential = p.T_base !== undefined ? p.T_base : PROFESSIONS[p.profId].T_potential;

  const seizedCount = p.assets.length + p.pawnedAssets.length;
  p.assets = [];
  p.pawnedAssets = [];
  p.goldChi = 0;
  p.savings = 0;

  const initDebtIds = new Set(PROFESSIONS[p.profId].initDebts.map(d => d.id));
  p.debts = p.debts.filter(d => initDebtIds.has(d.id)).map(d => ({
    ...d,
    name: d.name + ' (Đã tái cơ cấu -50%)',
    principal: +(d.principal * 0.50).toFixed(1),
    monthly: +(d.monthly * 0.50).toFixed(2)
  }));

  p.cash = 10.0;
  p.sideHustleActive = true;
  const finAfter = computeFinancials(p, game);

  addLog(game, `💥 [${p.name}] TUYÊN BỐ PHÁ SẢN (#${p.bankruptCount} • UNDERWATER: CF tối đa ${finBefore.cfWithMaxSideHustle} tr/th, Nợ ${finBefore.totalDebt} tr)! Phát mãi ${seizedCount} tài sản, giảm 50% nợ gốc (CF mới +${finAfter.CF} tr/th), nghỉ 3 lượt!`, 'rose');

  p._bankruptcySummary = {
    bankruptCount: p.bankruptCount,
    seizedCount,
    finBefore,
    finAfter,
    reasonType
  };
}

export function runShortfallWaterfall(game, p, events = {}) {
  addLog(game, `🚨 [${p.name}] Tiền mặt âm (${p.cash} tr) → Kích hoạt THÁC THIẾU HỤT!`, 'rose');

  if (!p.sideHustleActive) {
    p.sideHustleActive = true;
    addLog(game, `↳ Tự động BẬT Nghề Tay Trái (+${p.T_potential} tr/tháng) để gồng nợ!`, 'amber');
  }

  if (p.cash < 0 && p.savings > 0) {
    const take = Math.min(p.savings, Math.abs(p.cash));
    p.savings = +(p.savings - take).toFixed(1);
    p.cash = +(p.cash + take).toFixed(1);
    addLog(game, `↳ Rút sổ tiết kiệm ${take} tr để bù tiền mặt.`, 'amber');
  }

  while (p.cash < 0 && p.goldChi > 0) {
    const spread = game.goldSpreadOverride || 0.03;
    const sellPrice = +(getGoldPricePerChi(game) * (1 - spread)).toFixed(2);
    p.goldChi -= 1;
    p.cash = +(p.cash + sellPrice).toFixed(1);
    addLog(game, `↳ Bán 1 chỉ vàng SJC thu về +${sellPrice} tr.`, 'amber');
  }

  const stocks = p.assets.filter(a => a.assetType.startsWith('stock_'));
  for (const st of stocks) {
    if (p.cash >= 0) break;
    const val = +(getAssetMarketValue(st, game) * 0.99 - (st.marginDebt || 0)).toFixed(1);
    p.cash = +(p.cash + Math.max(0, val)).toFixed(1);
    p.debts = p.debts.filter(d => d.assetUid !== st.uid);
    p.assets = p.assets.filter(a => a.uid !== st.uid);
    addLog(game, `↳ Bán cổ phiếu "${st.title}" thu ròng +${Math.max(0, val)} tr.`, 'amber');
  }

  for (const ast of p.assets.slice()) {
    if (p.cash >= 0) break;
    const fireSaleVal = +(getAssetMarketValue(ast, game) * 0.70).toFixed(1);
    const mort = p.debts.find(d => d.assetUid === ast.uid);
    const debtAmt = mort ? mort.principal : 0;
    const netCash = +(fireSaleVal - debtAmt).toFixed(1);
    if (netCash > 0) {
      p.cash = +(p.cash + netCash).toFixed(1);
      p.debts = p.debts.filter(d => d.assetUid !== ast.uid);
      p.assets = p.assets.filter(a => a.uid !== ast.uid);
      addLog(game, `↳ Bán tháo 70% thị giá "${ast.title}", trả nợ gốc còn dư +${netCash} tr.`, 'rose');
    }
  }

  if (p.cash < 0) {
    const need10 = Math.max(10, Math.ceil(Math.abs(p.cash) / 10) * 10);
    const finCheck = computeFinancials(p, game);
    const projectedLoanInterest = need10 * getBankLoanFloatingRate(game);
    const projectedMaxCF = finCheck.cfWithMaxSideHustle - projectedLoanInterest;
    if (projectedMaxCF < 0) {
      p.cash = 0;
      handleBankruptcy(game, p, 'UNDERWATER', events);
    } else {
      borrowCashflow101Loan(game, need10, p);
      addLog(game, `↳ Tự động Vay Ngân Hàng (+${need10} tr) để bù thâm hụt tiền mặt!`, 'rose');
    }
  }
}

export function processPayday(game, p, events = {}) {
  p.paydayCount += 1;
  if (p.index === 0) {
    game.month += 1;
    if (game.f_t_months > 0) {
      game.f_t_months--;
      if (game.f_t_months === 0) game.f_t = 1.0;
    }
    if (game.motelPenaltyMonths > 0) game.motelPenaltyMonths--;
    if (game.noRealEstateLoanMonths > 0) game.noRealEstateLoanMonths--;
    if (game.reFreezeMonths > 0) game.reFreezeMonths--;
    if (game.goldSpreadMonths > 0) {
      game.goldSpreadMonths--;
      if (game.goldSpreadMonths === 0) game.goldSpreadOverride = null;
    }
  }

  if (p.track === 'OUTER') {
    const P = +(p.fastTrackP || p.entryFastTrackP || 20).toFixed(1);
    p.cash = +(p.cash + P).toFixed(1);
    addLog(game, `🏦 [${p.name}] Lãnh lương Cao Tốc Tự Do: +${P} tr (Tiền mặt: ${p.cash} tr)`, 'emerald');
    checkFastTrackIncomeWin(game, p, events);
    return;
  }

  if (!p.sideHustleActive && !(p.sideHustleKitBonus > 0)) {
    p.sideHustleMonths = 0;
  }

  if (p.tradMarketDiscountMonths > 0) p.tradMarketDiscountMonths--;
  if (p.teacherTempSalaryCutMonths > 0) p.teacherTempSalaryCutMonths--;
  if (p.parentsSickMonths > 0) p.parentsSickMonths--;
  if (p.driverRerollCooldown > 0) p.driverRerollCooldown--;

  if (p.profId === 'office' && p.paydayCount % 8 === 0) {
    p.cash = +(p.cash + 2.5).toFixed(1);
    addLog(game, `👔 [${p.name}] Nội tại "Đồng nghiệp rỉ tai" (mỗi 8 tháng): Nhận thưởng sáng kiến +2,5 tr!`, 'sky');
  }

  const epsMap = { 1: -0.40, 2: -0.15, 3: 0.0, 4: 0.10, 5: 0.20, 6: 0.30 };
  p.assets.forEach(a => {
    if ((a.b_cf || 0) > 0) {
      const d6 = Math.floor(Math.random() * 6) + 1;
      let eps = epsMap[d6];
      if (a.doubleEpsilon) eps *= 2;
      if (a.halfEpsilon) eps *= 0.5;
      a.lastEps = eps;
    }
  });

  if (p.profId === 'driver') {
    const d6 = Math.floor(Math.random() * 6) + 1;
    p.driverMonthFactor = d6 === 1 ? 0.8 : (d6 === 6 ? 1.2 : 1.0);
  }

  p.assets.slice().forEach(a => {
    a.ageMonths = (a.ageMonths || 0) + 1;
    if (a.id === 'sd_cafe_cart' && a.ageMonths % 12 === 0) {
      const roll = Math.floor(Math.random() * 6) + 1;
      if (roll === 1) {
        p.assets = p.assets.filter(x => x.uid !== a.uid);
        addLog(game, `🚓 [${p.name}] Xe cà phê mang đi bị dẹp vỉa hè (tung 1d6 ra 1) → Mất khoản đầu tư!`, 'rose');
      }
    }
    if (a.id === 'sd_hui' && a.ageMonths % 3 === 0) {
      const roll = Math.floor(Math.random() * 12) + 1;
      if (roll === 1) {
        p.assets = p.assets.filter(x => x.uid !== a.uid);
        addLog(game, `💥 [${p.name}] Chủ hụi bể hụi bỏ trốn (tung 1d12 ra 1) → Mất dây hụi!`, 'rose');
      } else if (a.ageMonths >= 10) {
        p.cash = +(p.cash + 20).toFixed(1);
        p.assets = p.assets.filter(x => x.uid !== a.uid);
        addLog(game, `🎉 [${p.name}] Đến kỳ HỐT HỤI nhận +20,0 tr tiền mặt!`, 'emerald');
      }
    }
    if (a.id === 'bd_ai_startup' && a.ageMonths === 12) {
      const roll = Math.floor(Math.random() * 6) + 1;
      p.assets = p.assets.filter(x => x.uid !== a.uid);
      if (roll <= 3) {
        addLog(game, `📉 [${p.name}] Startup AI đốt hết vốn sau 12 tháng (1d6=${roll}) → Mất 200 tr.`, 'rose');
      } else if (roll <= 5) {
        p.cash = +(p.cash + 600).toFixed(1);
        addLog(game, `🚀 [${p.name}] Startup AI gọi vốn Series A (1d6=${roll}) → Thu về +600 tr (×3 vốn)!`, 'emerald');
      } else {
        p.cash = +(p.cash + 1600).toFixed(1);
        addLog(game, `🦄 [${p.name}] Startup AI thành Kỳ Lân (1d6=6) → Thoát vốn +1.600 tr (×8 vốn)!`, 'amber');
      }
    }
  });

  p.relativeLoans = p.relativeLoans.filter(rl => {
    rl.monthsLeft--;
    if (rl.monthsLeft <= 0) {
      const roll = Math.floor(Math.random() * 6) + 1;
      if (roll === 6) {
        p.cash = +(p.cash + rl.amount).toFixed(1);
        addLog(game, `🧧 [${p.name}] Họ hàng làm ăn khấm khá trả lại đủ +${rl.amount} tr!`, 'emerald');
      } else {
        addLog(game, `😅 [${p.name}] Đã 12 tháng nhưng họ hàng vẫn khất nợ khoản ${rl.amount} tr...`, 'slate');
      }
      return false;
    }
    return true;
  });

  p.pawnedAssets = p.pawnedAssets.filter(pa => {
    pa.monthsLeft--;
    if (pa.monthsLeft <= 0) {
      p.debts = p.debts.filter(d => d.assetUid !== pa.asset.uid);
      addLog(game, `🏷️ [${p.name}] Quá hạn 6 tháng không chuộc → Tiệm cầm đồ thanh lý đứt "${pa.asset.title}".`, 'rose');
      return false;
    }
    return true;
  });

  const fin = computeFinancials(p, game);
  let tetNet = 0;
  const isTet = (p.paydayCount % 12 === 0);
  if (isTet) {
    let tetBonus = +(p.beta * p.L).toFixed(1);
    if (p.profId === 'driver' && p.sideHustleActive) {
      tetBonus = +(p.T_potential).toFixed(1);
    }
    const tetCost = +(1.5 * (p.A + p.G) * game.M_pi).toFixed(1);
    tetNet = +(tetBonus - tetCost).toFixed(1);
  }

  p.cash = +(p.cash + fin.CF + tetNet).toFixed(1);

  const sign = fin.CF >= 0 ? '+' : '';
  let msg = `💰 [Tháng ${p.paydayCount}] ${p.name} qua Ngày Lãnh Lương: CF ${sign}${fin.CF} tr`;
  if (isTet) msg += ` | 🧧 Tết Nguyên Đán: ${tetNet >= 0 ? '+' : ''}${tetNet} tr`;
  addLog(game, msg + ` → Tiền mặt: ${p.cash} tr.`, fin.CF >= 0 ? 'emerald' : 'rose');

  if (p.sideHustleActive) {
    p.sideHustleMonths += 1;
    if (p.sideHustleMonths >= 6) {
      const oldBonus = p.sideHustleKitBonus || 0;
      const defaultT = p.T_base !== undefined ? p.T_base : PROFESSIONS[p.profId].T_potential;
      p.sideHustleKitBonus = 0;
      p.T_potential = defaultT;
      p.sideHustleActive = false;
      p.sideHustleMonths = 0;
      p.skipTurns += 1;
      if (oldBonus > 0) {
        addLog(game, `🔄 [${p.name}] Hết chu kỳ 6 tháng Nghề Tay Trái: Khoản cộng thêm +${oldBonus.toFixed(1)} tr/tháng đã reset về mức mặc định (+${defaultT} tr/th)! Nghỉ 1 lượt do Kiệt sức.`, 'amber');
      } else {
        addLog(game, `🥵 [${p.name}] Làm thêm nghề tay trái 6 tháng liên tục → KIỆT SỨC! Nghỉ 1 lượt và tự tắt nghề tay trái.`, 'rose');
      }
    }
  }

  const checkUnderwaterPre = computeFinancials(p, game);
  if (checkUnderwaterPre.cfWithMaxSideHustle < 0 && !p.sideHustleActive) {
    p.sideHustleActive = true;
    addLog(game, `⚠️ [${p.name}] CẢNH BÁO UNDERWATER (Lãi nợ Q = ${checkUnderwaterPre.Q} tr/th)! Tự động BẬT Nghề Tay Trái (+${p.T_potential} tr/th)!`, 'amber');
  }

  if (p.cash < 0) {
    runShortfallWaterfall(game, p, events);
  }

  const finPostWaterfall = computeFinancials(p, game);
  if (finPostWaterfall.CF < 0) {
    p.consecutiveNegativeCF++;
    if (finPostWaterfall.isUnderwater && p.consecutiveNegativeCF >= 2) {
      addLog(game, `🚨 [${p.name}] Rơi vào trạng thái UNDERWATER NỢ CHỒNG NỢ 2 kỳ liên tiếp!`, 'rose');
      handleBankruptcy(game, p, 'UNDERWATER', events);
      return;
    }
  } else {
    p.consecutiveNegativeCF = 0;
  }

  p.debts = p.debts.filter(d => {
    if (d.type === 'installment' && d.isAmortizingInstallment && d.monthsLeft < 900) {
      d.monthsLeft -= 1;
      d.principal = Math.max(0, +(d.principal - d.monthly).toFixed(1));
      if (d.monthsLeft <= 0 || d.principal <= 0.1) {
        addLog(game, `🎉 [${p.name}] Đã trả hết kỳ khoản trả góp "${d.name}"! (+1 Bản Lĩnh)`, 'emerald');
        p.banLinh = Math.min(p.maxBanLinh, p.banLinh + 1);
        return false;
      }
    }
    return true;
  });

  const childCfg = getChildConfigForProf(p.profId);
  p.children.forEach((ch, idx) => {
    ch.ageMonths += 1;
    if (ch.ageMonths === 24 && !ch.schoolType) {
      if (p.isHuman) {
        ch.pendingSchoolChoice = true;
      } else {
        const choosePrivate = (p.npcProfile && p.npcProfile.id === 'npc_anhtu');
        const schoolAdd = choosePrivate ? childCfg.privateSchoolAdd : childCfg.publicSchoolAdd;
        ch.schoolType = choosePrivate ? 'private' : 'public';
        ch.cost = +((ch.baseCost || childCfg.monthlyCost) + schoolAdd).toFixed(1);
        addLog(game, `🎒 [${p.name}] Con thứ ${idx + 1} tròn 24 tháng tuổi, vào học trường ${choosePrivate ? `Tư thục (+${schoolAdd} tr/th)` : `Công lập (+${schoolAdd} tr/th)`}.`, 'sky');
      }
    }
  });

  checkImmediateRatRaceEscape(game, p, events);

  if (p.banLinh < p.maxBanLinh) {
    p.banLinh = Math.min(p.maxBanLinh, p.banLinh + 1);
    addLog(game, `🛡️ [${p.name}] Qua Ngày Lãnh Lương (Payday): +1 Khiên Bản Lĩnh (${p.banLinh}/${p.maxBanLinh})!`, 'sky');
  }

  if (!p.isHuman && p.track === 'INNER') {
    runNpcPaydayMaintenance(game, p);
  }
}

export function executeBuyDeal(game, p, card, useLoan = false, lots = 1, autoBorrow101 = false, events = {}) {
  const ensureCashOrBorrow101 = (neededCash) => {
    if (p.cash >= neededCash) return true;
    if (!autoBorrow101) return false;
    const missing = neededCash - p.cash;
    const borrowAmt = Math.max(10, Math.ceil(missing / 10) * 10);
    borrowCashflow101Loan(game, borrowAmt, p);
    return p.cash >= neededCash;
  };

  if (card.assetType === 'gold') {
    const spread = game.goldSpreadOverride || 0.03;
    const cost = +(2 * getGoldPricePerChi(game) * (1 + spread)).toFixed(1);
    if (!ensureCashOrBorrow101(cost)) return { ok: false, error: `Cần ${cost} tr tiền mặt để mua 2 chỉ vàng.` };
    p.cash = +(p.cash - cost).toFixed(1);
    p.goldChi += 2;
    addLog(game, `🪙 [${p.name}] Mua 2 chỉ vàng nhẫn SJC với giá ${cost} tr.`, 'amber');
    return { ok: true };
  }

  if (card.assetType === 'side_hustle') {
    if (!ensureCashOrBorrow101(card.cost)) return { ok: false, error: `Cần ${card.cost} tr tiền mặt.` };
    p.cash = +(p.cash - card.cost).toFixed(1);
    const baseT = p.T_base !== undefined ? p.T_base : PROFESSIONS[p.profId].T_potential;
    const addBonus = card.bonusT || 1.0;
    p.sideHustleActive = true;
    p.sideHustleKitBonus = +((p.sideHustleKitBonus || 0) + addBonus).toFixed(1);
    p.T_potential = +(baseT + p.sideHustleKitBonus).toFixed(1);
    const remMonths = Math.max(1, 6 - (p.sideHustleMonths || 0));
    addLog(game, `🛠️ [${p.name}] Bỏ ${card.cost} tr "Nâng cấp đồ nghề kích hoạt Nghề Tay Trái": Lương tay trái tăng ${baseT} → +${p.T_potential} tr/th trong ${remMonths} tháng còn lại!`, 'emerald');
    return { ok: true };
  }

  if (card.assetType && card.assetType.startsWith('stock_')) {
    const clampedLots = Math.max(1, Math.min(card.maxLots || 6, Math.round(lots || 1)));
    const unitPrice = +(card.cost * (game.CK / 100)).toFixed(1);
    const totalCost = +(unitPrice * clampedLots).toFixed(1);
    const payCash = useLoan ? +(totalCost * 0.5).toFixed(1) : totalCost;
    const marginDebt = useLoan ? +(totalCost - payCash).toFixed(1) : 0;

    if (!ensureCashOrBorrow101(payCash)) return { ok: false, error: `Cần ${payCash} tr tiền mặt.` };
    p.cash = +(p.cash - payCash).toFixed(1);
    const uid = 'ast_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
    p.assets.push({
      uid,
      id: card.id,
      title: `${card.title} (${clampedLots} lô)`,
      assetType: card.assetType,
      cost: totalCost,
      buyIndex: game.CK,
      b_cf: 0,
      r_cf: 0,
      d_cf: +((card.d_cf || 0) * clampedLots).toFixed(2),
      isMargin: useLoan,
      marginDebt
    });
    if (marginDebt > 0) {
      p.debts.push({
        id: 'debt_' + uid,
        assetUid: uid,
        name: `Vay ký quỹ (Margin) ${card.title}`,
        principal: marginDebt,
        monthly: +(marginDebt * 0.01).toFixed(2),
        rate: 0.01,
        monthsLeft: 999,
        type: 'margin'
      });
    }
    addLog(game, `📈 [${p.name}] Mua ${clampedLots} lô "${card.title}" (Vốn tự có ${payCash} tr${marginDebt ? `, Margin ${marginDebt} tr` : ''}).`, 'emerald');
    checkImmediateRatRaceEscape(game, p, events);
    return { ok: true };
  }

  const isRE = ['land', 'motel', 'condo'].includes(card.assetType);
  if (useLoan && isRE && game.noRealEstateLoanMonths > 0) {
    return { ok: false, error: 'Đang trong thời gian Siết tín dụng BĐS, không thể vay mua BĐS mới!' };
  }

  const ceoDiscount = (p.profId === 'ceo' && card.cost >= 200) ? 0.90 : 1.0;
  const down = +((useLoan && card.canLoan ? card.downPayment : card.cost) * ceoDiscount).toFixed(1);
  const loan = useLoan && card.canLoan ? card.loanAmount : 0;

  if (p.cash < down) {
    if (autoBorrow101) {
      ensureCashOrBorrow101(down);
    } else if (!p.isHuman && p.npcProfile && p.npcProfile.id === 'npc_anhtu') {
      const shortfall = Math.max(10, Math.ceil((down - p.cash) / 10) * 10);
      if (shortfall <= 4 * p.L) {
        borrowCashflow101Loan(game, shortfall, p);
      } else {
        return { ok: false, error: 'Không đủ tiền trả trước.' };
      }
    } else {
      return { ok: false, error: `Cần ${down} tr tiền mặt để thực hiện thương vụ.` };
    }
  }

  p.cash = +(p.cash - down).toFixed(1);
  const uid = 'ast_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
  p.assets.push({
    uid,
    id: card.id,
    title: card.title,
    assetType: card.assetType,
    isSuburbMarked: !!card.isSuburbMarked,
    doubleEpsilon: !!card.doubleEpsilon,
    halfEpsilon: !!card.halfEpsilon,
    cost: card.cost,
    buyIndex: isRE ? game.LI : 100,
    b_cf: card.b_cf || 0,
    r_cf: card.r_cf || 0,
    d_cf: card.d_cf || 0,
    loanAmount: loan,
    ageMonths: 0
  });

  if (card.assetType === 'condo') {
    p.hasinflationShield = true;
  }

  if (loan > 0) {
    const mortObj = {
      id: 'mort_' + uid,
      assetUid: uid,
      name: `Vay thế chấp "${card.title}"`,
      principal: loan,
      promoRate: 0.0085,
      promoRollsLeft: 2,
      monthly: 0,
      rate: game.lambda,
      monthsLeft: 999,
      type: 'mortgage'
    };
    mortObj.monthly = getDebtMonthlyPayment(p, mortObj, game);
    p.debts.push(mortObj);
    addLog(game, `🏢 [${p.name}] Đầu tư "${card.title}" (Trả trước ${down} tr, Vay thế chấp ${loan} tr • 🌱 Lãi ưu đãi 2 lượt xúc xắc đầu: ${mortObj.monthly} tr/th)`, 'emerald');
  } else {
    addLog(game, `🏢 [${p.name}] Đầu tư "${card.title}" (Mua đứt tiền mặt ${down} tr).`, 'emerald');
  }
  checkImmediateRatRaceEscape(game, p, events);
  return { ok: true };
}

export function applyDoodadEffect(game, p, card, choice = 'DEFAULT', events = {}) {
  const doodadAmt = getDoodadAmount(p, card);
  const reqShields = getRequiredShields(doodadAmt);
  if ((choice === 'SHIELD_BLOCK' || (choice === 'REFUSE' && card.type === 'temptation_mini')) && p.banLinh >= reqShields) {
    p.banLinh -= reqShields;
    if (card.type === 'choice_relative') {
      addLog(game, `🛡️ [${p.name}] Dùng ${reqShields} Khiên Bản Lĩnh (còn ${p.banLinh}/${p.maxBanLinh}) từ chối khoản vay họ hàng ${doodadAmt} tr mà không bị mang tiếng!`, 'sky');
    } else {
      addLog(game, `🛡️ [${p.name}] Dùng ${reqShields} Khiên Bản Lĩnh (còn ${p.banLinh}/${p.maxBanLinh}) hóa giải hoàn toàn "${card.title}" (${doodadAmt} tr)!`, 'sky');
    }
    return;
  }

  const ceoMult = (p.profId === 'ceo' && !card.noCeoMultiplier && (card.cost || 0) <= 6) ? 1.5 : 1.0;
  switch (card.type) {
    case 'choice_bestfriend_wedding': {
      const cPay = +(5.0 * ceoMult).toFixed(1);
      p.cash = +(p.cash - cPay).toFixed(1);
      if (choice === 'ENVELOPE') {
        addLog(game, `🧧 [${p.name}] Đám cưới bạn thân ở xa: Chuyển khoản đi phong bì mừng cưới -${cPay} củ!`, 'amber');
      } else {
        addLog(game, `✈️ [${p.name}] Đám cưới bạn thân ở xa: Đặt vé máy bay đi dự cưới hết -${cPay} củ!`, 'rose');
      }
      break;
    }
    case 'choice_wedding': {
      const cSkip = +(card.costSkip * ceoMult).toFixed(1);
      const cFull = +(card.costFull * ceoMult).toFixed(1);
      if (choice === 'SKIP') {
        p.cash = +(p.cash - cSkip).toFixed(1);
        const roll = Math.floor(Math.random() * 6) + 1;
        if (roll <= 2) {
          p.skipTurns += 1;
          addLog(game, `💌 [${p.name}] Vắng mặt 5 đám cưới (-${cSkip} tr), tung 1d6=${roll} bị "mang tiếng" → Mất 1 lượt!`, 'rose');
        } else {
          addLog(game, `💌 [${p.name}] Gửi phong bì từ xa (-${cSkip} tr), tung 1d6=${roll} êm đẹp!`, 'amber');
        }
      } else {
        p.cash = +(p.cash - cFull).toFixed(1);
        addLog(game, `💒 [${p.name}] Đi dự đủ 5 đám cưới trong tháng (-${cFull} tr).`, 'rose');
      }
      break;
    }
    case 'mandatory': {
      const baseC = (p.profId === 'driver' && card.driverCost) ? card.driverCost : card.cost;
      const cost = +(baseC * ceoMult).toFixed(1);
      p.cash = +(p.cash - cost).toFixed(1);
      if (p.profId === 'driver' && card.driverLoseTurn) {
        p.skipTurns += 1;
        addLog(game, `🌧️ [${p.name}] ${card.title}: Tốn -${cost} tr và mất 1 lượt sửa xe chạy app!`, 'rose');
      } else {
        addLog(game, `⚡ [${p.name}] ${card.title}: Chi -${cost} tr.`, 'rose');
      }
      break;
    }
    case 'temptation_mini': {
      p.debts.push({
        id: 'phone_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        name: 'Trả góp điện thoại đời mới (0%)',
        principal: card.principal,
        monthly: card.monthly,
        rate: 0,
        monthsLeft: card.months,
        isAmortizingInstallment: true,
        type: 'installment'
      });
      addLog(game, `📱 [${p.name}] Mua điện thoại trả góp: +${card.monthly} tr/tháng × ${card.months} tháng.`, 'rose');
      break;
    }
    case 'choice_relative': {
      const fin = computeFinancials(p, game);
      const shouldLend = p.isHuman
        ? (choice === 'LEND')
        : (p.npcProfile && p.npcProfile.id === 'npc_bacba' ? fin.runway >= 12 : p.cash >= 15);
      if (shouldLend) {
        p.cash = +(p.cash - card.loanCost).toFixed(1);
        p.relativeLoans.push({ amount: card.loanCost, monthsLeft: 12 });
        addLog(game, `🤝 [${p.name}] Cho họ hàng mượn -${card.loanCost} tr (chờ 12 tháng cầu may).`, 'amber');
      } else {
        const roll = Math.floor(Math.random() * 6) + 1;
        if (roll <= 2) {
          p.skipTurns += 1;
          addLog(game, `😓 [${p.name}] Từ chối cho họ hàng mượn tiền (1d6=${roll}): Bị "mang tiếng", mất 1 lượt!`, 'rose');
        } else {
          addLog(game, `🛡️ [${p.name}] Khéo léo từ chối cho họ hàng mượn tiền (1d6=${roll}), giữ được vốn!`, 'sky');
        }
      }
      break;
    }
    case 'parents_sick': {
      p.cash = +(p.cash - card.cost).toFixed(1);
      const roll = Math.floor(Math.random() * 6) + 1;
      if (roll === 6) {
        p.parentsSickMonths = 6;
        addLog(game, `🏥 [${p.name}] Gửi về quê -${card.cost} tr lo cho bố mẹ (1d6=6: Cần gửi thêm +1,5 tr/tháng trong 6 tháng).`, 'rose');
      } else {
        addLog(game, `🏥 [${p.name}] Gửi về quê -${card.cost} tr biếu bố mẹ khám bệnh (1d6=${roll}: Đã bình phục).`, 'amber');
      }
      break;
    }
    case 'funeral': {
      p.cash = +(p.cash - card.cost).toFixed(1);
      p.skipTurns += 1;
      addLog(game, `🕯️ [${p.name}] Về quê chịu tang trong họ: Chi -${card.cost} tr và nghỉ 1 lượt.`, 'rose');
      break;
    }
    case 'child_tuition': {
      if (p.children.length > 0) {
        const cfg = getChildConfigForProf(p.profId);
        const totalTuition = +(cfg.monthlyCost * p.children.length).toFixed(1);
        p.cash = +(p.cash - totalTuition).toFixed(1);
        addLog(game, `🎒 [${p.name}] Đóng học phí & học thêm cho ${p.children.length} con (${cfg.monthlyCost}tr/bé): -${totalTuition} tr.`, 'rose');
      } else {
        p.cash = +(p.cash + 1.0).toFixed(1);
        addLog(game, `✨ [${p.name}] Chưa có con nên không tốn học phí, nhận thưởng chuyên cần +1,0 tr!`, 'emerald');
      }
      break;
    }
    case 'hospital': {
      const cost = p.profId === 'driver' ? card.driverCost : card.cost;
      p.cash = +(p.cash - cost).toFixed(1);
      addLog(game, `💊 [${p.name}] Ốm nằm viện: Chi -${cost} tr${p.profId === 'driver' ? ' (Tài xế tốn gấp đôi)' : ''}.`, 'rose');
      break;
    }
    case 'lucky': {
      p.cash = +(p.cash + card.gain).toFixed(1);
      addLog(game, `🎉 [${p.name}] ${card.title}: Nhận ngay +${card.gain} tr!`, 'emerald');
      break;
    }
  }

  if (p.cash < 0) {
    runShortfallWaterfall(game, p, events);
  }
}

export function applyTemptationDecision(game, p, card, accept) {
  const reqShields = getRequiredShields(card.principal);
  if (!accept && p.banLinh >= reqShields) {
    p.banLinh -= reqShields;
    addLog(game, `🛡️ [${p.name}] Tiêu ${reqShields} Khiên Bản Lĩnh (còn ${p.banLinh}/3) để từ chối Cám Dỗ "${card.title}" (${card.principal} tr)!`, 'sky');
  } else {
    p.debts.push({
      id: 'tempt_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      name: card.title,
      principal: card.principal,
      monthly: card.monthly,
      rate: card.rate || 0,
      monthsLeft: card.months,
      type: card.type
    });
    addLog(game, `✨ [${p.name}] Chấp nhận Cám Dỗ Sĩ Diện "${card.title}" → Dư nợ +${card.principal} tr, trả +${card.monthly} tr/tháng!`, 'rose');
  }
}

// =========================================================================
// NPC AI LOGIC (BÁC BA, ANH TƯ, CHỊ NĂM)
// =========================================================================

export function computeNpcActionScore(game, p, card, useLoan) {
  const prof = p.npcProfile;
  const capital = Math.max(1, useLoan && card.canLoan ? card.downPayment : card.cost);
  const deltaCF = (card.b_cf || 0) + (card.r_cf || 0) + (card.d_cf || 0) - (useLoan && card.loanAmount ? card.loanAmount * game.lambda : 0);
  const cfYield = (deltaCF * 12) / capital;
  const expGain = (card.assetType === 'land' || card.assetType === 'stock_steel') ? 0.45 : 0.15;
  const risk = card.assetType === 'startup_ai' ? 0.6 : 0.2;
  const ltv = (useLoan && card.loanAmount) ? (card.loanAmount / card.cost) : 0;
  const eta = (Math.random() - 0.5) * 2 * (prof?.noise || 0.1);
  return (prof?.w_cf || 0.4) * cfYield + (prof?.w_g || 0.2) * expGain - (prof?.w_r || 0.4) * risk - (prof?.w_L || 0.3) * ltv + eta;
}

export function npcEvaluateAndBuyDeal(game, p, card, size, events = {}) {
  const prof = p.npcProfile;
  if (!prof) return false;
  const fin = computeFinancials(p, game);

  if (prof.id === 'npc_bacba') {
    if (card.assetType === 'gold' && fin.runway >= prof.runwayMin) {
      return executeBuyDeal(game, p, card, false, 1, false, events).ok;
    }
    return false;
  }

  if (prof.id === 'npc_anhtu') {
    if (card.assetType === 'land' || card.assetType === 'condo' || card.assetType === 'motel') {
      return executeBuyDeal(game, p, card, true, 1, false, events).ok;
    }
    if (card.assetType && card.assetType.startsWith('stock_')) {
      const maxLots = card.maxLots || 3;
      return executeBuyDeal(game, p, card, true, maxLots, false, events).ok;
    }
    if (card.assetType === 'startup_ai' && p.cash >= card.cost) {
      return executeBuyDeal(game, p, card, false, 1, false, events).ok;
    }
    const score = computeNpcActionScore(game, p, card, true);
    if (score > 0.12) return executeBuyDeal(game, p, card, card.canLoan, 1, false, events).ok;
    return false;
  }

  if (prof.id === 'npc_chinam') {
    if (fin.runway < prof.runwayMin && card.assetType !== 'side_hustle') return false;
    if (card.assetType === 'side_hustle' && p.sideHustleMonths <= 2 && p.cash >= card.cost + 5) {
      return executeBuyDeal(game, p, card, false, 1, false, events).ok;
    }
    const deltaCF = (card.b_cf || 0) + (card.r_cf || 0) + (card.d_cf || 0);
    const canBuyCash = p.cash >= card.cost + fin.C * 2;
    if (canBuyCash && deltaCF > 0) {
      return executeBuyDeal(game, p, card, false, 1, false, events).ok;
    }
    if (card.canLoan && card.loanAmount > 0) {
      const interest = card.loanAmount * game.lambda;
      const dscr = interest > 0 ? (deltaCF / interest) : 99;
      if (dscr >= 1.5) return executeBuyDeal(game, p, card, true, 1, false, events).ok;
    }
    if (card.assetType === 'stock_bank' && p.cash >= 35) {
      return executeBuyDeal(game, p, card, false, 2, false, events).ok;
    }
    return false;
  }

  return false;
}

export function npcResolveTemptation(game, p, card) {
  const prof = p.npcProfile;
  const wantAccept = Math.random() < (prof ? prof.temptationProb : 0.2);
  const reqShields = getRequiredShields(card.principal);
  if (!wantAccept && p.banLinh >= reqShields) {
    applyTemptationDecision(game, p, card, false);
  } else {
    applyTemptationDecision(game, p, card, true);
  }
}

export function npcResolveServiceTile(game, p, tile) {
  const prof = p.npcProfile;
  if (!prof) return;
  const fin = computeFinancials(p, game);

  if (prof.id === 'npc_bacba') {
    const targetReserve = fin.C * 9;
    const totalLiquid = p.cash + p.savings;
    if (totalLiquid > targetReserve + 15) {
      const surplus = totalLiquid - targetReserve;
      const spread = tile.type === 'GOLD_SHOP' ? 0.015 : (game.goldSpreadOverride || 0.03);
      const goldPrice = getGoldPricePerChi(game) * (1 + spread);
      const buyChi = Math.floor((surplus * 0.6) / goldPrice);
      if (buyChi > 0 && p.cash >= buyChi * goldPrice) {
        p.cash = +(p.cash - buyChi * goldPrice).toFixed(1);
        p.goldChi += buyChi;
        addLog(game, `🧓 [Bác Ba Ăn Chắc] Mua tích trữ ${buyChi} chỉ vàng SJC ("Có vàng trong tay, ngủ ngon").`, 'amber');
      }
      if (p.cash > fin.C * 2) {
        const dep = +(p.cash - fin.C * 2).toFixed(1);
        p.cash = +(p.cash - dep).toFixed(1);
        p.savings = +(p.savings + dep).toFixed(1);
        addLog(game, `🧓 [Bác Ba Ăn Chắc] Gửi thêm ${dep} tr vào Sổ tiết kiệm.`, 'sky');
      }
    }
  }
}

export function runNpcPaydayMaintenance(game, p) {
  const prof = p.npcProfile;
  if (!prof) return;
  const fin = computeFinancials(p, game);

  if (prof.id === 'npc_bacba') {
    npcResolveServiceTile(game, p, { type: 'BANK' });
  }

  if (prof.id === 'npc_anhtu') {
    p.assets.slice().forEach(a => {
      const mkt = getAssetMarketValue(a, game);
      if (mkt >= a.cost * 1.25) {
        const mort = p.debts.find(d => d.assetUid === a.uid);
        const debtAmt = mort ? mort.principal : (a.marginDebt || 0);
        const net = +(mkt * 0.97 - debtAmt).toFixed(1);
        p.cash = +(p.cash + net).toFixed(1);
        p.debts = p.debts.filter(d => d.assetUid !== a.uid);
        p.assets = p.assets.filter(x => x.uid !== a.uid);
        addLog(game, `🕶️ [Anh Tư Lướt Sóng] Chốt lời +25% "${a.title}" thu về +${net} tr tiền mặt!`, 'emerald');
      }
    });
  }

  if (prof.id === 'npc_chinam') {
    if (!p.sideHustleActive && p.sideHustleMonths < 4 && fin.escapeRatio < 85) {
      p.sideHustleActive = true;
    }
    const sortedDebts = [...p.debts].sort((a, b) => (b.rate || 0.01) - (a.rate || 0.01));
    for (const d of sortedDebts) {
      const reserveNeed = fin.C * 4;
      if (p.cash - d.principal >= reserveNeed) {
        p.cash = +(p.cash - d.principal).toFixed(1);
        p.debts = p.debts.filter(x => x.id !== d.id);
        p.banLinh = Math.min(p.maxBanLinh, p.banLinh + 1);
        addLog(game, `👩‍💼 [Chị Năm Kiến Tạo] Tất toán khoản nợ "${d.name}" (-${d.principal} tr) để dập chi phí lãi vay!`, 'emerald');
      }
    }
  }
}

// =========================================================================
// TURN ROLL, MOVEMENT, TILE RESOLUTION & MULTIPLAYER STATE MACHINE
// =========================================================================

export function handleRollDice(game, playerId, events = {}) {
  if (!game || game.turnState === 'GAME_OVER') {
    return { ok: false, error: 'Ván đấu đã kết thúc.' };
  }
  const activeP = getActivePlayer(game);
  if (!activeP || activeP.id !== playerId) {
    return { ok: false, error: 'Chưa tới lượt của bạn!' };
  }
  if (game.turnState !== 'READY_TO_ROLL' && game.turnState !== 'NPC_THINKING') {
    return { ok: false, error: 'Đang chờ hoàn tất hành động hiện tại!' };
  }

  return executeTurnRoll(game, activeP, false, events);
}

export function executeTurnRoll(game, p, isReroll = false, events = {}) {
  if (p.skipTurns > 0) {
    p.skipTurns -= 1;
    addLog(game, `⏸️ [${p.name}] Đang nghỉ mất lượt (còn ${p.skipTurns} lượt).`, 'slate');
    if (p.unemployed && p.skipTurns === 0) {
      p.unemployed = false;
      const jobRoll = Math.floor(Math.random() * 6) + 1;
      if (jobRoll <= 2) {
        p.L = +(p.L * 0.90).toFixed(1);
        addLog(game, `💼 [${p.name}] Tìm được việc mới (1d6=${jobRoll}): Lương cứng giảm -10% còn ${p.L} tr/tháng.`, 'amber');
      } else if (jobRoll <= 4) {
        addLog(game, `💼 [${p.name}] Đi làm lại (1d6=${jobRoll}): Giữ nguyên mức lương ${p.L} tr/tháng.`, 'sky');
      } else {
        p.L = +(p.L * 1.10).toFixed(1);
        addLog(game, `🚀 [${p.name}] Nhảy việc thành công (1d6=${jobRoll}): Lương cứng tăng +10% lên ${p.L} tr/tháng!`, 'emerald');
      }
    }
    finishTileResolution(game, p, events);
    return { ok: true, skipped: true };
  }

  const diceCount = p.doubleDiceTurns > 0 ? 2 : 1;
  if (p.doubleDiceTurns > 0) p.doubleDiceTurns--;

  let roll = Math.floor(Math.random() * 6) + 1;
  if (diceCount === 2) roll += Math.floor(Math.random() * 6) + 1;
  game.lastRoll = roll;
  game.tradedThisTurn = false;

  addLog(game, `🎲 [${p.name}] Tung xúc xắc được ${roll} nút!`, 'sky');

  if (!isReroll) {
    p.debts.forEach(d => {
      if (d.promoRollsLeft !== undefined && d.promoRollsLeft > 0) {
        d.promoRollsLeft -= 1;
        if (d.promoRollsLeft === 0) {
          const newPay = getDebtMonthlyPayment(p, d, game);
          const newRatePct = ((d.currentEffRate || 0.135) * 100).toFixed(1);
          addLog(game, `🔥 [${p.name}] Qua 2 lần xúc xắc: "${d.name}" hết ưu đãi → LÃI SUẤT THẢ NỔI ${newRatePct}% (${newPay} tr/th)!`, 'rose');
        }
      }
    });
  }

  // Nội tại Tài Xế Công Nghệ: Nếu người thật chơi Tài Xế và chưa hồi chiêu, cho phép chọn Tung Lại hoặc Đi tiếp
  if (p.isHuman && p.connected && p.profId === 'driver' && p.driverRerollCooldown === 0 && !isReroll) {
    game.turnState = 'MODAL_OPEN';
    game.pendingAction = {
      type: 'DRIVER_REROLL',
      playerId: p.id,
      roll
    };
    return { ok: true, awaitingReroll: true, roll };
  }

  return executeMovement(game, p, roll, events);
}

export function executeMovement(game, p, roll, events = {}) {
  const trackLen = p.track === 'OUTER' ? 24 : 36;
  const startTrack = p.track;
  const startPos = p.pos;
  const stepPath = [];
  let promotedMidMove = false;
  let bankruptedMidMove = false;

  for (let s = 1; s <= roll; s++) {
    p.pos = (p.pos + 1) % trackLen;
    const isPaydayTile = (p.track === 'INNER' && (p.pos % 9 === 0)) ||
                         (p.track === 'OUTER' && (p.pos % 6 === 0));
    stepPath.push({ track: p.track, pos: p.pos, isPayday: isPaydayTile });

    if (isPaydayTile) {
      if (p.pos === 0) {
        addLog(game, `🔄 [${p.name}] Hoàn thành 1 vòng bàn cờ và nhận Payday!`, 'amber');
      }
      const wasInner = p.track === 'INNER';
      processPayday(game, p, events);
      if (game.turnState === 'GAME_OVER') break;
      if (p._bankruptcySummary) {
        bankruptedMidMove = true;
        break;
      }
      if (wasInner && p.track === 'OUTER') {
        promotedMidMove = true;
        break;
      }
    }
  }

  if (events.onAnimation) {
    events.onAnimation({
      playerId: p.id,
      playerIndex: p.index,
      roll,
      startTrack,
      startPos,
      stepPath,
      finalTrack: p.track,
      finalPos: p.pos
    });
  }

  if (game.turnState === 'GAME_OVER') {
    return { ok: true, roll, stepPath };
  }

  if (bankruptedMidMove) {
    const summary = p._bankruptcySummary;
    delete p._bankruptcySummary;
    if (p.isHuman && p.connected) {
      game.turnState = 'MODAL_OPEN';
      game.pendingAction = {
        type: 'BANKRUPTCY_ACK',
        playerId: p.id,
        ...summary
      };
      return { ok: true, roll, stepPath };
    }
    finishTileResolution(game, p, events);
    return { ok: true, roll, stepPath };
  }

  if (promotedMidMove) {
    finishTileResolution(game, p, events);
    return { ok: true, roll, stepPath };
  }

  resolveLandedTile(game, p, events);
  return { ok: true, roll, stepPath };
}

export function resolveLandedTile(game, p, events = {}) {
  if (game.turnState === 'GAME_OVER') return;

  const pendingChildIdx = p.children.findIndex(c => c.pendingSchoolChoice);
  if (p.isHuman && pendingChildIdx !== -1 && p.connected) {
    game.turnState = 'MODAL_OPEN';
    game.pendingAction = {
      type: 'SCHOOL_CHOICE',
      playerId: p.id,
      childIndex: pendingChildIdx
    };
    return;
  }

  if (p.track === 'OUTER') {
    const tile = OUTER_TRACK_TILES[p.pos];
    resolveOuterTrackTile(game, p, tile, events);
    return;
  }

  const tile = INNER_TRACK_TILES[p.pos];
  addLog(game, `📍 [${p.name}] Dừng tại ô #${tile.idx + 1}: ${tile.icon} ${tile.name}`, 'slate');

  switch (tile.type) {
    case 'PAYDAY':
      finishTileResolution(game, p, events);
      break;

    case 'SMALL_DEAL': {
      const card = drawTailoredCard(SMALL_DEALS_DECK, p);
      handleDealCard(game, p, card, 'SMALL', events);
      break;
    }

    case 'BIG_DEAL': {
      const card = drawTailoredCard(BIG_DEALS_DECK, p);
      handleDealCard(game, p, card, 'BIG', events);
      break;
    }

    case 'DOODAD': {
      const card = drawTailoredCard(DOODADS_DECK, p);
      handleDoodadCard(game, p, card, events);
      break;
    }

    case 'MARKET_WAVE': {
      const card = (game.nextRumorCard && game.nextRumorCard.kind === 'WAVE')
        ? game.nextRumorCard.card
        : drawMarketWaveCard(game);
      game.nextRumorCard = null;
      handleMarketWaveCard(game, p, card, events);
      break;
    }

    case 'BABY':
      handleBabyTile(game, p, events);
      break;

    case 'JOB_CHANGE':
      handleJobChangeTile(game, p, events);
      break;

    case 'TEMPTATION':
      handleTemptationTile(game, p, events);
      break;

    case 'TRAD_MARKET':
      p.tradMarketDiscountMonths = 3;
      addLog(game, `🥬 [${p.name}] Đi Chợ Truyền Thống khéo léo: Giảm 20% chi phí Ăn uống & sinh hoạt (A) trong 3 tháng tới!`, 'emerald');
      finishTileResolution(game, p, events);
      break;

    case 'IND_ZONE': {
      const bonus = +(0.5 * p.L).toFixed(1);
      p.cash = +(p.cash + bonus).toFixed(1);
      addLog(game, `🏭 [${p.name}] Tăng ca tại Khu Công Nghiệp: Nhận ngay 0,5 × L = +${bonus} tr tiền mặt!`, 'emerald');
      finishTileResolution(game, p, events);
      break;
    }

    case 'GOLD_SHOP':
    case 'STOCK_APP':
    case 'BANK':
    case 'PAWN_SHOP':
    case 'CAFE_HEM':
      handleSpecialServiceTile(game, p, tile, events);
      break;

    default:
      finishTileResolution(game, p, events);
  }
}

function handleDealCard(game, drawer, card, size, events = {}) {
  if (drawer.isHuman && drawer.connected) {
    game.turnState = 'MODAL_OPEN';
    game.pendingAction = {
      type: 'DEAL',
      playerId: drawer.id,
      card,
      size,
      lots: 1
    };
  } else if (drawer.isHuman && !drawer.connected) {
    autoAssistantBuyForHuman(game, drawer, card, events);
    finishTileResolution(game, drawer, events);
  } else {
    npcEvaluateAndBuyDeal(game, drawer, card, size, events);
    finishTileResolution(game, drawer, events);
  }
}

function handleDoodadCard(game, p, card, events = {}) {
  if (p.isHuman && p.connected) {
    game.turnState = 'MODAL_OPEN';
    game.pendingAction = {
      type: 'DOODAD',
      playerId: p.id,
      card
    };
  } else {
    const reqS = getRequiredShields(getDoodadAmount(p, card));
    const choice = (card.type === 'temptation_mini' && p.banLinh >= reqS) ? 'REFUSE' : 'DEFAULT';
    applyDoodadEffect(game, p, card, choice, events);
    finishTileResolution(game, p, events);
  }
}

function handleMarketWaveCard(game, p, card, events = {}) {
  applyMarketWaveById(game, card.id);
  addLog(game, `🌊 [SÓNG THỊ TRƯỜNG - ${card.phaseName}] "${card.title}": ${card.desc}`, 'indigo');
  if (events.onBanner) {
    events.onBanner({
      kind: 'MARKET_WAVE',
      title: `🌊 ${card.phaseName}: ${card.title}`,
      desc: card.desc
    });
  }
  if (p.isHuman && p.connected) {
    game.turnState = 'MODAL_OPEN';
    game.pendingAction = {
      type: 'MARKET_WAVE_ACK',
      playerId: p.id,
      card
    };
  } else {
    finishTileResolution(game, p, events);
  }
}

function handleBabyTile(game, p, events = {}) {
  const cfg = getChildConfigForProf(p.profId);
  p.cash = +(p.cash - cfg.birthCost).toFixed(1);
  p.children.push({ ageMonths: 0, schoolType: null, baseCost: cfg.monthlyCost, cost: cfg.monthlyCost });
  const totalK = +(p.children.reduce((s, c) => s + c.cost, 0)).toFixed(1);
  addLog(game, `👶 [${p.name}] Đón thiên thần nhỏ thứ ${p.children.length} (${p.profName})! Viện phí -${cfg.birthCost} tr; Nuôi con +${cfg.monthlyCost} tr/th (Tổng ${p.children.length} bé: -${totalK} tr/th).`, 'amber');
  if (p.cash < 0) runShortfallWaterfall(game, p, events);

  if (p.isHuman && p.connected && game.turnState !== 'GAME_OVER') {
    game.turnState = 'MODAL_OPEN';
    game.pendingAction = {
      type: 'SIMPLE_ACK',
      playerId: p.id,
      badge: `👶 TIN VUI GIA ĐÌNH • Ô SINH CON (BÉ THỨ #${p.children.length} • KHÔNG GIỚI HẠN)`,
      badgeColor: 'bg-pink-500/20 text-pink-300 border-pink-400/40',
      title: `Chúc mừng bạn đón bé thứ ${p.children.length}!`,
      desc: `Theo mức thu nhập nghề <strong>${p.profName} (${cfg.label})</strong>:<br/>• Chi 1 lần <strong>-${cfg.birthCost} tr</strong> tiền viện phí.<br/>• Chi phí nuôi con tăng thêm <strong>+${cfg.monthlyCost} tr/tháng/bé</strong> (Tổng: <strong>-${totalK} tr/tháng</strong>).<br/>• Sau 24 tháng chọn <strong>Công lập (+${cfg.publicSchoolAdd} tr/th)</strong> hoặc <strong>Tư thục (+${cfg.privateSchoolAdd} tr/th)</strong>.`,
      subNote: 'So sánh nuôi con/bé: Giáo viên 1,2tr • Tài xế 1,6tr • Văn phòng 2,0tr • IT 3,5tr • CEO 6,5tr',
      btnText: 'Đón bé về nhà'
    };
  } else {
    finishTileResolution(game, p, events);
  }
}

function handleJobChangeTile(game, p, events = {}) {
  if (p.profId === 'it') {
    const severance = p.L;
    p.cash = +(p.cash + severance).toFixed(1);
    const roll = Math.floor(Math.random() * 6) + 1;
    let msg = `💻 [${p.name}] Nội tại IT tại ô Nhảy Việc: Nhận ngay 1 tháng lương (+${severance} tr). `;
    if (roll >= 4) {
      p.L = +(p.L * 1.10).toFixed(1);
      msg += `Tung 1d6=${roll} (4–6) → Lương cứng tăng +10% lên ${p.L} tr/tháng!`;
    } else {
      msg += `Tung 1d6=${roll} → Giữ nguyên mức lương cứng ${p.L} tr/tháng.`;
    }
    addLog(game, msg, 'emerald');
    if (p.isHuman && p.connected) {
      game.turnState = 'MODAL_OPEN';
      game.pendingAction = {
        type: 'SIMPLE_ACK',
        playerId: p.id,
        badge: '💻 NỘI TẠI KỸ SƯ IT • NHẢY VIỆC',
        badgeColor: 'bg-purple-500/20 text-purple-300 border-purple-400/40',
        title: 'Thị trường IT săn đón!',
        desc: msg,
        btnText: 'Tiếp tục'
      };
    } else {
      finishTileResolution(game, p, events);
    }
    return;
  }

  if (p.profId === 'teacher' && !p.teacherUsedJobProtection) {
    p.teacherUsedJobProtection = true;
    p.teacherTempSalaryCutMonths = 2;
    addLog(game, `📚 [${p.name}] Nội tại Giáo viên "Biên chế": Lần đầu rơi ô Thất Nghiệp không mất lượt, chỉ giảm 20% lương 2 tháng!`, 'sky');
    if (p.isHuman && p.connected) {
      game.turnState = 'MODAL_OPEN';
      game.pendingAction = {
        type: 'SIMPLE_ACK',
        playerId: p.id,
        badge: '📚 NỘI TẠI GIÁO VIÊN • BIÊN CHẾ',
        badgeColor: 'bg-sky-500/20 text-sky-300 border-sky-400/40',
        title: 'Biên chế bảo vệ bạn!',
        desc: 'Nhờ biên chế giáo viên, lần đầu rơi vào ô Thất Nghiệp bạn không bị mất lượt và không phải đền sinh hoạt phí, chỉ bị giảm 20% lương cứng trong 2 tháng.',
        btnText: 'Đã hiểu'
      };
    } else {
      finishTileResolution(game, p, events);
    }
    return;
  }

  const fin = computeFinancials(p, game);
  const livingCost = +(fin.H_thue_eff + fin.A_eff + fin.G_eff + fin.V_eff + fin.H_gop + fin.K + fin.Q).toFixed(1);
  p.cash = +(p.cash - livingCost).toFixed(1);
  p.unemployed = true;
  p.skipTurns = 2;
  addLog(game, `💼 [${p.name}] Thất nghiệp tạm thời! Trả ngay 1 tháng sinh hoạt phí (-${livingCost} tr) và nghỉ 2 lượt.`, 'rose');
  if (p.cash < 0) runShortfallWaterfall(game, p, events);

  if (p.isHuman && p.connected && game.turnState !== 'GAME_OVER') {
    game.turnState = 'MODAL_OPEN';
    game.pendingAction = {
      type: 'SIMPLE_ACK',
      playerId: p.id,
      badge: '💼 Ô NHẢY VIỆC / THẤT NGHIỆP',
      badgeColor: 'bg-rose-500/20 text-rose-300 border-rose-400/40',
      title: 'Biến động công việc!',
      desc: `Bạn phải trả ngay 1 tháng chi phí sinh hoạt (-${livingCost} tr) từ tiền mặt dự phòng và nghỉ 2 lượt để tìm việc mới. Khi hết 2 lượt, hệ thống tung 1d6: 1–2 lương -10%, 3–4 giữ nguyên, 5–6 lương +10%!`,
      btnText: 'Vượt qua thử thách'
    };
  } else {
    finishTileResolution(game, p, events);
  }
}

function handleTemptationTile(game, p, events = {}) {
  const card = drawTailoredCard(TEMPTATION_DECK, p);
  if (p.isHuman && p.connected) {
    game.turnState = 'MODAL_OPEN';
    game.pendingAction = {
      type: 'TEMPTATION',
      playerId: p.id,
      card
    };
  } else {
    npcResolveTemptation(game, p, card);
    finishTileResolution(game, p, events);
  }
}

function handleSpecialServiceTile(game, p, tile, events = {}) {
  if (!p.isHuman || !p.connected) {
    if (!p.isHuman) npcResolveServiceTile(game, p, tile);
    finishTileResolution(game, p, events);
    return;
  }

  if (tile.type === 'CAFE_HEM') {
    const isWave = Math.random() < 0.5;
    const realCard = isWave
      ? drawMarketWaveCard(game)
      : BIG_DEALS_DECK[Math.floor(Math.random() * BIG_DEALS_DECK.length)];
    const isAccurate = Math.random() < 0.70;
    if (isAccurate && isWave) {
      game.nextRumorCard = { kind: 'WAVE', card: realCard };
    }
    game.turnState = 'MODAL_OPEN';
    game.pendingAction = {
      type: 'CAFE_HEM',
      playerId: p.id,
      isWave,
      rumorCard: realCard
    };
    return;
  }

  if (tile.type === 'PAWN_SHOP') {
    game.turnState = 'MODAL_OPEN';
    game.pendingAction = {
      type: 'PAWN_SHOP',
      playerId: p.id
    };
    return;
  }

  if (tile.type === 'BANK') {
    game.turnState = 'MODAL_OPEN';
    game.pendingAction = {
      type: 'BANK_TILE',
      playerId: p.id
    };
    return;
  }

  const promo = tile.type === 'GOLD_SHOP'
    ? 'Bạn đang đứng tại TIỆM VÀNG SJC: Phí chênh lệch mua/bán vàng giảm một nửa chỉ còn 1,5%! Bạn có thể giao dịch ngay ở tab Giao Dịch bên phải hoặc bấm Hoàn tất lượt.'
    : 'Bạn đang đứng tại SÀN CHỨNG KHOÁN: Phí giao dịch cổ phiếu HOSE giảm chỉ còn 0,3%! Bạn có thể giao dịch ngay ở tab Giao Dịch bên phải hoặc bấm Hoàn tất lượt.';
  game.turnState = 'MODAL_OPEN';
  game.pendingAction = {
    type: 'SERVICE_INFO',
    playerId: p.id,
    tileType: tile.type,
    badge: `${tile.icon} Ô CHUYÊN BIỆT • ${tile.name.toUpperCase()}`,
    title: tile.name,
    desc: promo
  };
}

function resolveOuterTrackTile(game, p, tile, events = {}) {
  addLog(game, `🌟 [CAO TỐC TỰ DO] ${p.name} dừng tại ô #${tile.idx + 1}: ${tile.icon} ${tile.name}`, 'amber');

  switch (tile.type) {
    case 'FT_DREAM': {
      const effCost = getEffectiveDreamCost(tile.cost, game.blitzMode);
      if (p.cash >= effCost) {
        if (p.isHuman && p.connected) {
          game.turnState = 'MODAL_OPEN';
          game.pendingAction = {
            type: 'FT_PURCHASE',
            playerId: p.id,
            tile,
            isDream: true,
            effCost
          };
          return;
        }
        p.cash = +(p.cash - effCost).toFixed(1);
        declareWinner(game, p, `Chinh phục thành công "${tile.name}" trị giá ${effCost} tr!`, events);
        return;
      }
      addLog(game, `💭 [${p.name}] Ghé qua "${tile.name}" (Cần ${effCost} tr, hiện có ${p.cash} tr).`, 'slate');
      finishTileResolution(game, p, events);
      break;
    }

    case 'FT_INVEST': {
      if (p.cash >= tile.cost) {
        if (p.isHuman && p.connected) {
          game.turnState = 'MODAL_OPEN';
          game.pendingAction = {
            type: 'FT_PURCHASE',
            playerId: p.id,
            tile,
            isDream: false,
            effCost: tile.cost
          };
          return;
        }
        p.cash = +(p.cash - tile.cost).toFixed(1);
        const cfAdd = +(tile.cf * (game.yieldBoost || 1)).toFixed(1);
        p.fastTrackP = +(p.fastTrackP + cfAdd).toFixed(1);
        addLog(game, `🚢 [${p.name}] Đầu tư Cao Tốc "${tile.name}" (-${tile.cost} tr) → P +${cfAdd} tr/th!`, 'emerald');
        if (checkFastTrackIncomeWin(game, p, events)) return;
      }
      finishTileResolution(game, p, events);
      break;
    }

    case 'FT_WAVE': {
      if (tile.idx === 1) {
        const addP = +(p.fastTrackP * 0.20).toFixed(1);
        p.fastTrackP = +(p.fastTrackP + addP).toFixed(1);
        addLog(game, `🌪️ [${p.name}] Sóng Lớn Vĩ Mô: Dòng tiền P tăng +20% (+${addP} tr/tháng)!`, 'emerald');
      } else if (tile.idx === 8) {
        p.cash = +(p.cash + p.fastTrackP).toFixed(1);
        addLog(game, `🚀 [${p.name}] Sóng Lớn Xuất Khẩu: Nhận ngay +${p.fastTrackP} tr tiền mặt!`, 'emerald');
      } else if (tile.idx === 13) {
        p.fastTrackP = +(p.fastTrackP + 8).toFixed(1);
        addLog(game, `🌉 [${p.name}] Sóng Lớn Hạ Tầng: Dòng tiền P tăng +8,0 tr/tháng!`, 'emerald');
      } else {
        p.cash = +(p.cash + 500).toFixed(1);
        addLog(game, `🌏 [${p.name}] Sóng Lớn Vốn Ngoại FDI: Nhận ngay +500 tr tiền mặt!`, 'emerald');
      }
      if (checkFastTrackIncomeWin(game, p, events)) return;
      finishTileResolution(game, p, events);
      break;
    }

    case 'FT_HAZARD': {
      if (p.hazardImmunity > 0) {
        p.hazardImmunity -= 1;
        addLog(game, `🛡️ [${p.name}] Được Quỹ Cộng Đồng bảo vệ khỏi Tai Ương "${tile.name}"!`, 'sky');
        finishTileResolution(game, p, events);
        return;
      }
      if (tile.idx === 3) {
        const loss = +(p.cash * 0.25).toFixed(1);
        p.cash = +(p.cash - loss).toFixed(1);
        addLog(game, `⚠️ [${p.name}] ${tile.name}: Thiệt hại -${loss} tr tiền mặt.`, 'rose');
      } else if (tile.idx === 9) {
        p.cash = Math.max(0, +(p.cash - 400).toFixed(1));
        addLog(game, `⚖️ [${p.name}] ${tile.name}: Trừ -400 tr tiền mặt.`, 'rose');
      } else if (tile.idx === 15) {
        const cut = Math.max(5, +(p.fastTrackP * 0.10).toFixed(1));
        p.fastTrackP = Math.max(10, +(p.fastTrackP - cut).toFixed(1));
        addLog(game, `⛈️ [${p.name}] ${tile.name}: Thu nhập thụ động P giảm -${cut} tr/tháng.`, 'rose');
      } else {
        const loss = +(p.cash * 0.30).toFixed(1);
        p.cash = +(p.cash - loss).toFixed(1);
        addLog(game, `📉 [${p.name}] ${tile.name}: Trừ -${loss} tr tiền mặt.`, 'rose');
      }
      finishTileResolution(game, p, events);
      break;
    }

    case 'FT_SCHOLAR': {
      if (p.cash >= tile.cost) {
        p.cash = +(p.cash - tile.cost).toFixed(1);
        p.legacyPoints += (tile.idx === 6 ? 150 : 200);
        if (tile.idx === 6) p.doubleDiceTurns = 3;
        else p.hazardImmunity += 1;
        addLog(game, `🎓 [${p.name}] Tài trợ "${tile.name}" (-${tile.cost} tr) → Nhận Điểm Di Sản & đặc quyền Cao Tốc!`, 'emerald');
      }
      finishTileResolution(game, p, events);
      break;
    }

    case 'FT_IPO': {
      if (p.cash >= tile.cost) {
        p.cash = +(p.cash - tile.cost).toFixed(1);
        const roll = Math.floor(Math.random() * 6) + 1;
        if (roll >= 4) {
          const payout = tile.cost * 3;
          p.cash = +(p.cash + payout).toFixed(1);
          addLog(game, `🔔 [${p.name}] Tham gia "${tile.name}" (-${tile.cost} tr), tung 1d6=${roll} THẮNG LỚN +${payout} tr!`, 'amber');
        } else {
          addLog(game, `🔔 [${p.name}] Tham gia "${tile.name}" (-${tile.cost} tr), tung 1d6=${roll} cổ phiếu chưa bứt phá.`, 'slate');
        }
      }
      finishTileResolution(game, p, events);
      break;
    }

    default:
      finishTileResolution(game, p, events);
  }
}

export function finishTileResolution(game, p, events = {}) {
  if (game.turnState === 'GAME_OVER') return;

  const maxMonthsReached = game.players.some(pl => pl.paydayCount >= game.maxPaydays);
  if (maxMonthsReached) {
    const ranked = [...game.players].sort((a, b) => computeFinancials(b, game).freedomScore - computeFinancials(a, game).freedomScore);
    declareWinner(game, ranked[0], `Đạt mốc giới hạn ${game.maxPaydays} tháng! Dẫn đầu Điểm Tự Do (NW + 24×P = ${computeFinancials(ranked[0], game).freedomScore} tr)!`, events);
    return;
  }

  const active = p || getActivePlayer(game);
  if (active && active.justPromotedToFastTrack) {
    active.justPromotedToFastTrack = false;
    if (active.isHuman && active.connected) {
      game.turnState = 'MODAL_OPEN';
      game.pendingAction = {
        type: 'FAST_TRACK_ESCAPE_ACK',
        playerId: active.id,
        entryFastTrackP: active.entryFastTrackP,
        cash: active.cash
      };
      return;
    }
  }

  advanceTurn(game);
}

export function advanceTurn(game) {
  if (!game || game.turnState === 'GAME_OVER') return;
  game.pendingAction = null;
  game.currentPlayerIndex = (game.currentPlayerIndex + 1) % game.players.length;
  const nextP = game.players[game.currentPlayerIndex];
  game.turnState = nextP.isHuman ? 'READY_TO_ROLL' : 'NPC_THINKING';
}

// =========================================================================
// RESOLVE PENDING ACTIONS FROM CLIENT (SERVER-AUTHORITATIVE)
// =========================================================================

export function getMaxTransferFee(card) {
  const baseCap = card.canLoan ? (card.downPayment || card.cost) : card.cost;
  return Math.max(10, Math.round(baseCap * 0.30));
}

export function getEligibleDealTransferBuyers(game, sellerId, card) {
  const allowCross = game.settings?.allowCrossProfTransfer !== false;
  return game.players.filter(pl => {
    if (pl.id === sellerId) return false;
    if (!pl.isHuman || !pl.connected) return false;
    if (pl.track !== 'INNER') return false;
    if (!allowCross && card.forProf && !card.forProf.includes(pl.profId)) return false;
    return true;
  });
}

export function resolvePendingAction(game, playerId, payload = {}, events = {}) {
  if (!game || game.turnState === 'GAME_OVER') return { ok: false, error: 'Ván đấu đã kết thúc.' };
  const pa = game.pendingAction;
  if (!pa) return { ok: false, error: 'Không có hành động nào đang chờ xử lý.' };

  if (pa.type === 'DEAL_TRANSFER') {
    return respondToDealTransfer(game, playerId, payload, events);
  }

  if (pa.playerId !== playerId) {
    return { ok: false, error: 'Chỉ người chơi đang tới lượt mới được thao tác!' };
  }
  const p = getPlayerById(game, playerId);
  if (!p) return { ok: false, error: 'Không tìm thấy người chơi.' };

  switch (pa.type) {
    case 'DRIVER_REROLL': {
      if (payload.decision === 'REROLL') {
        p.driverRerollCooldown = 6;
        addLog(game, `🛵 [${p.name}] Kích hoạt nội tại "Giờ giấc tự do": Tung lại xúc xắc!`, 'emerald');
        game.pendingAction = null;
        return executeTurnRoll(game, p, true, events);
      }
      game.pendingAction = null;
      return executeMovement(game, p, pa.roll, events);
    }

    case 'DEAL': {
      const card = pa.card;
      const decision = payload.decision;
      if (decision === 'SET_LOTS') {
        pa.lots = Math.max(1, Math.min(card.maxLots || 6, Math.round(payload.lots || 1)));
        return { ok: true, stayOpen: true };
      }
      if (decision === 'BORROW_101') {
        borrowCashflow101Loan(game, payload.amount || 10, p);
        return { ok: true, stayOpen: true };
      }
      if (decision === 'BUY_CASH' || decision === 'BUY_LOAN') {
        const useLoan = decision === 'BUY_LOAN';
        const lots = Math.max(1, Math.min(card.maxLots || 6, Math.round(payload.lots || pa.lots || 1)));
        const res = executeBuyDeal(game, p, card, useLoan, lots, !!payload.autoBorrow101, events);
        if (!res.ok) return res;
        game.pendingAction = null;
        finishTileResolution(game, p, events);
        return { ok: true };
      }
      if (decision === 'OFFER_TRANSFER') {
        const eligible = getEligibleDealTransferBuyers(game, p.id, card);
        if (eligible.length === 0) {
          return { ok: false, error: 'Hiện không có người chơi thật nào ở Vòng Trong đủ điều kiện nhận chuyển nhượng thẻ này!' };
        }
        const maxFee = getMaxTransferFee(card);
        const rawFee = Number(payload.fee ?? 0);
        if (Number.isNaN(rawFee) || rawFee < 0 || rawFee > maxFee) {
          return { ok: false, error: `Phí môi giới phải từ 0 đến ${maxFee} tr (≤ 30% vốn kèo)!` };
        }
        const fee = +rawFee.toFixed(1);
        addLog(game, `🤝 [${p.name}] Đang chào bán kèo "${card.title}" cho cả bàn với phí môi giới ${fee === 0 ? 'MIỄN PHÍ (0 tr)' : `+${fee} tr`} (15 giây)!`, 'amber');
        game.pendingAction = {
          type: 'DEAL_TRANSFER',
          sellerId: p.id,
          sellerName: p.name,
          sellerAvatar: p.avatar,
          card,
          size: pa.size,
          fee,
          maxFee,
          declinedBy: [],
          expiresAt: Date.now() + 15000
        };
        return { ok: true, startedTransfer: true };
      }
      if (decision === 'PASS') {
        game.pendingAction = null;
        for (const npc of game.players) {
          if (!npc.isHuman && npc.track === 'INNER' && npcEvaluateAndBuyDeal(game, npc, card, pa.size, events)) {
            addLog(game, `🤝 [${npc.name}] Đã mua lại thẻ Cơ Hội "${card.title}" mà ${p.name} vừa bỏ qua!`, 'amber');
            break;
          }
        }
        finishTileResolution(game, p, events);
        return { ok: true };
      }
      return { ok: false, error: 'Lựa chọn không hợp lệ.' };
    }

    case 'DOODAD': {
      applyDoodadEffect(game, p, pa.card, payload.decision || 'DEFAULT', events);
      game.pendingAction = null;
      if (p._bankruptcySummary) {
        const summary = p._bankruptcySummary;
        delete p._bankruptcySummary;
        game.turnState = 'MODAL_OPEN';
        game.pendingAction = { type: 'BANKRUPTCY_ACK', playerId: p.id, ...summary };
        return { ok: true };
      }
      finishTileResolution(game, p, events);
      return { ok: true };
    }

    case 'TEMPTATION': {
      const accept = payload.decision === 'ACCEPT';
      applyTemptationDecision(game, p, pa.card, accept);
      game.pendingAction = null;
      finishTileResolution(game, p, events);
      return { ok: true };
    }

    case 'SCHOOL_CHOICE': {
      const child = p.children[pa.childIndex];
      const cfg = getChildConfigForProf(p.profId);
      if (child) {
        const type = payload.decision === 'private' ? 'private' : 'public';
        const baseC = child.baseCost || cfg.monthlyCost;
        const addFee = type === 'private' ? cfg.privateSchoolAdd : cfg.publicSchoolAdd;
        child.pendingSchoolChoice = false;
        child.schoolType = type;
        child.cost = +(baseC + addFee).toFixed(1);
        addLog(game, `🎒 [${p.name}] Chọn trường ${type === 'private' ? `Tư thục (+${addFee} tr/th)` : `Công lập (+${addFee} tr/th)`} cho con tròn 24 tháng!`, 'amber');
      }
      game.pendingAction = null;
      resolveLandedTile(game, p, events);
      return { ok: true };
    }

    case 'BANK_TILE': {
      const action = payload.decision;
      if (action === 'BORROW') borrowCashflow101Loan(game, payload.amount || 10, p);
      else if (action === 'REPAY') repayBankLoanForPlayer(game, p, payload.amount || 10, events);
      else if (action === 'PAY_DEBT') payoffDebtForPlayer(game, p, payload.debtId, payload.partialAmount ?? null, events);
      else if (action === 'DEPOSIT') {
        const r = adjustSavingsForPlayer(game, p, 'DEPOSIT', payload.amount !== undefined ? payload.amount : 10, events);
        if (!r.ok) return r;
      } else if (action === 'WITHDRAW') {
        const r = adjustSavingsForPlayer(game, p, 'WITHDRAW', payload.amount !== undefined ? payload.amount : 10, events);
        if (!r.ok) return r;
      }
      else if (action === 'CLOSE') {
        game.pendingAction = null;
        finishTileResolution(game, p, events);
        return { ok: true };
      }
      if (p.track === 'OUTER') {
        game.pendingAction = null;
        finishTileResolution(game, p, events);
      }
      return { ok: true };
    }

    case 'PAWN_SHOP': {
      const action = payload.decision;
      if (action === 'PAWN') {
        const res = pawnAssetForPlayer(game, p, payload.uid);
        if (!res.ok) return res;
      } else if (action === 'REDEEM') {
        const res = redeemPawnForPlayer(game, p, payload.idx, events);
        if (!res.ok) return res;
      } else if (action === 'CLOSE') {
        game.pendingAction = null;
        finishTileResolution(game, p, events);
        return { ok: true };
      }
      if (p.track === 'OUTER') {
        game.pendingAction = null;
        finishTileResolution(game, p, events);
      }
      return { ok: true };
    }

    case 'FT_PURCHASE': {
      if (payload.decision === 'BUY') {
        const tile = pa.tile;
        const effCost = pa.effCost;
        if (p.cash < effCost) return { ok: false, error: `Không đủ ${effCost} tr tiền mặt!` };
        p.cash = +(p.cash - effCost).toFixed(1);
        game.pendingAction = null;
        if (pa.isDream) {
          declareWinner(game, p, `Mua thành công "${tile.name}" trị giá ${effCost} tr trên Đường Cao Tốc Tự Do!`, events);
          return { ok: true };
        }
        const cfAdd = +(tile.cf * (game.yieldBoost || 1)).toFixed(1);
        p.fastTrackP = +(p.fastTrackP + cfAdd).toFixed(1);
        addLog(game, `🚢 [${p.name}] Đầu tư dự án lớn "${tile.name}" (-${effCost} tr) → P tăng +${cfAdd} tr/th (P mới: ${p.fastTrackP} tr/th)!`, 'emerald');
        if (!checkFastTrackIncomeWin(game, p, events)) {
          finishTileResolution(game, p, events);
        }
        return { ok: true };
      }
      game.pendingAction = null;
      finishTileResolution(game, p, events);
      return { ok: true };
    }

    case 'CAFE_HEM':
    case 'SERVICE_INFO':
    case 'MARKET_WAVE_ACK':
    case 'SIMPLE_ACK':
    case 'BANKRUPTCY_ACK': {
      game.pendingAction = null;
      finishTileResolution(game, p, events);
      return { ok: true };
    }

    case 'FAST_TRACK_ESCAPE_ACK': {
      game.pendingAction = null;
      advanceTurn(game);
      return { ok: true };
    }

    default:
      return { ok: false, error: 'Loại hành động không xác định.' };
  }
}

export function respondToDealTransfer(game, playerId, payload = {}, events = {}) {
  const pa = game.pendingAction;
  if (!pa || pa.type !== 'DEAL_TRANSFER') {
    return { ok: false, error: 'Kèo chào bán đã đóng hoặc đã có người chốt trước!' };
  }

  const seller = getPlayerById(game, pa.sellerId);
  if (!seller) {
    game.pendingAction = null;
    advanceTurn(game);
    return { ok: false, error: 'Không tìm thấy người bán.' };
  }

  if (playerId === pa.sellerId) {
    if (payload.decision === 'CANCEL') {
      addLog(game, `🤝 [${seller.name}] Đã hủy chào bán kèo "${pa.card.title}".`, 'slate');
      game.pendingAction = null;
      finishTileResolution(game, seller, events);
      return { ok: true };
    }
    return { ok: false, error: 'Bạn là người chào bán, không thể tự mua lại kèo của mình!' };
  }

  const buyer = getPlayerById(game, playerId);
  if (!buyer || !buyer.isHuman) {
    return { ok: false, error: 'Người chơi không hợp lệ.' };
  }
  if (buyer.track !== 'INNER') {
    return { ok: false, error: 'Bạn đã lên Đường Cao Tốc Tự Do, không thể mua kèo Vòng Trong!' };
  }

  const card = pa.card;
  const allowCross = game.settings?.allowCrossProfTransfer !== false;
  if (!allowCross && card.forProf && !card.forProf.includes(buyer.profId)) {
    return { ok: false, error: `Phòng đang bật chế độ chỉ đúng nghề mới mua được thẻ đặc quyền "${card.title}"!` };
  }

  if (payload.decision === 'DECLINE') {
    if (!pa.declinedBy.includes(buyer.id)) pa.declinedBy.push(buyer.id);
    const eligible = getEligibleDealTransferBuyers(game, seller.id, card);
    if (eligible.every(e => pa.declinedBy.includes(e.id))) {
      addLog(game, `🤝 Không ai nhận kèo "${card.title}" của ${seller.name}. Chuyển lượt!`, 'slate');
      game.pendingAction = null;
      finishTileResolution(game, seller, events);
    }
    return { ok: true };
  }

  if (payload.decision === 'CLAIM_CASH' || payload.decision === 'CLAIM_LOAN') {
    const useLoan = payload.decision === 'CLAIM_LOAN';
    const autoBorrow = !!payload.autoBorrow101;
    const isRE = ['land', 'motel', 'condo'].includes(card.assetType);
    if (useLoan && isRE && game.noRealEstateLoanMonths > 0) {
      return { ok: false, error: 'Đang trong thời gian Siết tín dụng BĐS, không thể vay mua BĐS mới!' };
    }

    let dealCashNeed = card.cost;
    if (card.assetType === 'gold') {
      const spread = game.goldSpreadOverride || 0.03;
      dealCashNeed = +(2 * getGoldPricePerChi(game) * (1 + spread)).toFixed(1);
    } else if (card.assetType && card.assetType.startsWith('stock_')) {
      const unitPrice = +(card.cost * (game.CK / 100)).toFixed(1);
      dealCashNeed = useLoan ? +(unitPrice * 0.5).toFixed(1) : unitPrice;
    } else {
      const ceoDiscount = (buyer.profId === 'ceo' && card.cost >= 200) ? 0.90 : 1.0;
      dealCashNeed = +((useLoan && card.canLoan ? card.downPayment : card.cost) * ceoDiscount).toFixed(1);
    }

    const totalNeed = +(pa.fee + dealCashNeed).toFixed(1);
    if (buyer.cash < totalNeed) {
      if (!autoBorrow) {
        return { ok: false, error: `Cần ${totalNeed} tr (Phí môi giới ${pa.fee}tr + Vốn kèo ${dealCashNeed}tr), hiện bạn có ${buyer.cash.toFixed(1)}tr!` };
      }
      const missing = totalNeed - buyer.cash;
      const borrowAmt = Math.max(10, Math.ceil(missing / 10) * 10);
      borrowCashflow101Loan(game, borrowAmt, buyer);
    }

    if (pa.fee > 0) {
      buyer.cash = +(buyer.cash - pa.fee).toFixed(1);
      seller.cash = +(seller.cash + pa.fee).toFixed(1);
    }

    const res = executeBuyDeal(game, buyer, card, useLoan, 1, autoBorrow, events);
    if (!res.ok) {
      if (pa.fee > 0) {
        buyer.cash = +(buyer.cash + pa.fee).toFixed(1);
        seller.cash = +(seller.cash - pa.fee).toFixed(1);
      }
      return res;
    }

    addLog(game, `🤝 [${buyer.name}] CHỐT KÈO "${card.title}" từ ${seller.name}${pa.fee > 0 ? ` (Phí môi giới +${pa.fee} tr cho ${seller.name})` : ' (Chuyển nhượng miễn phí)'}!`, 'amber');
    game.pendingAction = null;
    finishTileResolution(game, seller, events);
    return { ok: true, claimedBy: buyer.id };
  }

  return { ok: false, error: 'Hành động chuyển nhượng không hợp lệ.' };
}

export function expireDealTransfer(game, events = {}) {
  const pa = game?.pendingAction;
  if (!pa || pa.type !== 'DEAL_TRANSFER') return false;
  const seller = getPlayerById(game, pa.sellerId);
  addLog(game, `⌛ Hết 15 giây chào bán kèo "${pa.card.title}" — Chuyển lượt!`, 'slate');
  game.pendingAction = null;
  if (seller) finishTileResolution(game, seller, events);
  else advanceTurn(game);
  return true;
}

// =========================================================================
// PLAYER SIDE ACTIONS (FINANCIAL PANEL & PAWN SHOP)
// =========================================================================

export function toggleSideHustleForPlayer(game, playerId) {
  const p = getPlayerById(game, playerId);
  if (!p || game.turnState === 'GAME_OVER') return { ok: false, error: 'Không thể thao tác.' };
  if (p.track === 'OUTER') return { ok: false, error: 'Bạn đã lên Đường Cao Tốc Tự Do, không cần Nghề tay trái!' };
  p.sideHustleActive = !p.sideHustleActive;
  addLog(game, `💼 [${p.name}] ${p.sideHustleActive ? 'BẬT' : 'TẮT'} Nghề tay trái (${p.sideHustleMonths}/6 tháng • ${p.T_desc}).`, p.sideHustleActive ? 'emerald' : 'slate');
  return { ok: true };
}

export function tradeGoldForPlayer(game, playerId, action, chiCount = 1) {
  const p = getPlayerById(game, playerId);
  if (!p || game.turnState === 'GAME_OVER') return { ok: false, error: 'Ván đấu không hoạt động.' };
  const active = getActivePlayer(game);
  if (!active || active.id !== playerId) return { ok: false, error: 'Chỉ được giao dịch Vàng trong lượt của bạn!' };

  const curTile = p.track === 'INNER' ? INNER_TRACK_TILES[p.pos] : null;
  const atGoldShop = Boolean(curTile && curTile.type === 'GOLD_SHOP');
  if (!atGoldShop && game.tradedThisTurn) {
    return { ok: false, error: 'Ngoài ô Tiệm Vàng, mỗi lượt chỉ được giao dịch Vàng/Cổ phiếu 1 lần!' };
  }

  const basePrice = getGoldPricePerChi(game);
  const spread = atGoldShop ? 0.015 : (game.goldSpreadOverride || 0.03);
  const count = Math.max(1, Math.round(chiCount || 1));

  if (action === 'BUY') {
    const cost = +(count * basePrice * (1 + spread)).toFixed(2);
    if (p.cash < cost) return { ok: false, error: `Cần ${cost} tr để mua ${count} chỉ vàng SJC!` };
    p.cash = +(p.cash - cost).toFixed(1);
    p.goldChi += count;
    if (!atGoldShop) game.tradedThisTurn = true;
    addLog(game, `🪙 [${p.name}] Mua ${count} chỉ vàng SJC giá ${cost} tr (chênh ${(spread * 100).toFixed(1)}%).`, 'amber');
    return { ok: true };
  }

  if (p.goldChi < count) return { ok: false, error: 'Bạn không đủ số chỉ vàng SJC để bán!' };
  const proceeds = +(count * basePrice * (1 - spread)).toFixed(2);
  p.goldChi -= count;
  p.cash = +(p.cash + proceeds).toFixed(1);
  if (!atGoldShop) game.tradedThisTurn = true;
  addLog(game, `🪙 [${p.name}] Bán ${count} chỉ vàng SJC thu về +${proceeds} tr.`, 'emerald');
  return { ok: true };
}

export function tradeStockForPlayer(game, playerId, action, events = {}) {
  const p = getPlayerById(game, playerId);
  if (!p || game.turnState === 'GAME_OVER') return { ok: false, error: 'Ván đấu không hoạt động.' };
  const active = getActivePlayer(game);
  if (!active || active.id !== playerId) return { ok: false, error: 'Chỉ được giao dịch Cổ phiếu trong lượt của bạn!' };

  const curTile = p.track === 'INNER' ? INNER_TRACK_TILES[p.pos] : null;
  const atStockApp = Boolean(curTile && curTile.type === 'STOCK_APP');
  if (!atStockApp && game.tradedThisTurn) {
    return { ok: false, error: 'Ngoài ô Sàn Chứng Khoán, mỗi lượt chỉ được giao dịch Vàng/Cổ phiếu 1 lần!' };
  }

  const fee = atStockApp ? 0.003 : 0.01;
  const lotPrice = +(15.0 * (game.CK / 100)).toFixed(2);

  if (action === 'BUY') {
    const total = +(lotPrice * (1 + fee)).toFixed(2);
    if (p.cash < total) return { ok: false, error: `Cần ${total} tr để mua 1 lô cổ phiếu HOSE Bluechip.` };
    p.cash = +(p.cash - total).toFixed(1);
    p.assets.push({
      uid: 'hose_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
      id: 'sd_bank_stock',
      title: 'Lô Cổ phiếu HOSE Bluechip',
      assetType: 'stock_bank',
      cost: lotPrice,
      buyIndex: game.CK,
      b_cf: 0,
      r_cf: 0,
      d_cf: 0.05
    });
    if (!atStockApp) game.tradedThisTurn = true;
    addLog(game, `📊 [${p.name}] Mua 1 lô HOSE Bluechip giá ${total} tr (cổ tức +0,05 tr/th).`, 'emerald');
    checkImmediateRatRaceEscape(game, p, events);
    return { ok: true };
  }

  const idx = p.assets.findIndex(a => a.assetType.startsWith('stock_'));
  if (idx === -1) return { ok: false, error: 'Bạn chưa sở hữu lô cổ phiếu nào để bán!' };
  const st = p.assets[idx];
  const mkt = getAssetMarketValue(st, game);
  const net = +(mkt * (1 - fee) - (st.marginDebt || 0)).toFixed(1);
  p.cash = +(p.cash + Math.max(0, net)).toFixed(1);
  p.debts = p.debts.filter(d => d.assetUid !== st.uid);
  p.assets.splice(idx, 1);
  if (!atStockApp) game.tradedThisTurn = true;
  addLog(game, `📊 [${p.name}] Bán "${st.title}" thu ròng +${Math.max(0, net)} tr.`, 'emerald');
  return { ok: true };
}

export function adjustSavingsForPlayer(game, p, action, amount = 10, events = {}) {
  if (!p || game.turnState === 'GAME_OVER') return { ok: false, error: 'Không thể thao tác.' };
  const raw = Number(amount);
  if (!Number.isFinite(raw) || raw <= 0) {
    return { ok: false, error: 'Số tiền gửi/rút phải lớn hơn 0 tr!' };
  }
  const val = +raw.toFixed(1);
  if (val <= 0) {
    return { ok: false, error: 'Số tiền gửi/rút tối thiểu là 0,1 tr!' };
  }
  if (action === 'DEPOSIT') {
    const maxDep = +Math.max(0, p.cash).toFixed(1);
    if (maxDep <= 0) return { ok: false, error: 'Không có tiền mặt để gửi tiết kiệm!' };
    const amt = +Math.min(val, maxDep).toFixed(1);
    p.cash = +(p.cash - amt).toFixed(1);
    p.savings = +(p.savings + amt).toFixed(1);
    const monthlyInt = +(p.savings * game.sRate).toFixed(2);
    addLog(game, `🏦 [${p.name}] Gửi +${amt.toFixed(1)} tr vào Sổ tiết kiệm → Số dư sổ: ${p.savings.toFixed(1)} tr (lãi +${monthlyInt.toFixed(2)} tr/th).`, 'sky');
    checkImmediateRatRaceEscape(game, p, events);
    return { ok: true, amount: amt };
  }
  const maxWd = +Math.max(0, p.savings).toFixed(1);
  if (maxWd <= 0) return { ok: false, error: 'Sổ tiết kiệm đang trống!' };
  const amt = +Math.min(val, maxWd).toFixed(1);
  p.savings = +(p.savings - amt).toFixed(1);
  p.cash = +(p.cash + amt).toFixed(1);
  addLog(game, `🏦 [${p.name}] Rút +${amt.toFixed(1)} tr từ Sổ tiết kiệm → Còn trong sổ: ${p.savings.toFixed(1)} tr • Tiền mặt: ${p.cash.toFixed(1)} tr.`, 'amber');
  return { ok: true, amount: amt };
}

export function repayBankLoanForPlayer(game, p, amount = 10, events = {}) {
  const existing = p.debts.find(d => d.type === 'bank_loan_101');
  if (!existing || existing.principal <= 0) {
    return { ok: false, error: 'Bạn hiện không có dư nợ Vay Ngân Hàng nào!' };
  }
  const payAmt = +Math.min(amount, existing.principal, Math.max(0, p.cash)).toFixed(1);
  if (payAmt <= 0) return { ok: false, error: 'Không đủ tiền mặt để trả nợ Vay Ngân Hàng!' };

  p.cash = +(p.cash - payAmt).toFixed(1);
  existing.principal = +(existing.principal - payAmt).toFixed(1);
  existing.monthly = getDebtMonthlyPayment(p, existing, game);
  let shieldMsg = '';
  if (payAmt >= 10 && p.banLinh < p.maxBanLinh) {
    p.banLinh = Math.min(p.maxBanLinh, p.banLinh + 1);
    shieldMsg = ` & nhận +1 🛡️ Khiên (${p.banLinh}/${p.maxBanLinh})`;
  }
  if (existing.principal <= 0.1) {
    p.debts = p.debts.filter(d => d.type !== 'bank_loan_101');
    addLog(game, `✅ [${p.name}] Trả sạch nợ Vay Ngân Hàng (-${payAmt} tr)${shieldMsg}!`, 'emerald');
  } else {
    addLog(game, `✅ [${p.name}] Trả bớt -${payAmt} tr gốc Vay Ngân Hàng → Lãi còn ${existing.monthly} tr/th${shieldMsg}!`, 'emerald');
  }
  checkImmediateRatRaceEscape(game, p, events);
  return { ok: true };
}

export function payoffDebtForPlayer(game, p, debtId, partialAmount = null, events = {}) {
  const d = p.debts.find(x => x.id === debtId);
  if (!d) return { ok: false, error: 'Không tìm thấy khoản nợ.' };

  if (d.type === 'bank_loan_101') {
    const amt = partialAmount ? Math.min(partialAmount, d.principal) : d.principal;
    return repayBankLoanForPlayer(game, p, amt, events);
  }

  if (partialAmount && partialAmount < d.principal) {
    if (p.cash < partialAmount) {
      return { ok: false, error: `Cần ít nhất ${partialAmount} tr tiền mặt để trả bớt gốc "${d.name}"!` };
    }
    const ratio = (d.principal - partialAmount) / d.principal;
    p.cash = +(p.cash - partialAmount).toFixed(1);
    const oldM = d.monthly;
    d.principal = +(d.principal - partialAmount).toFixed(1);
    d.monthly = +(d.monthly * ratio).toFixed(2);
    let shieldBonusMsg = '';
    if (partialAmount >= 10) {
      p.banLinh = Math.min(p.maxBanLinh, p.banLinh + 1);
      shieldBonusMsg = ` & nhận +1 🛡️ Khiên (${p.banLinh}/${p.maxBanLinh})`;
    }
    addLog(game, `✅ [${p.name}] Trả bớt ${partialAmount} tr gốc "${d.name}" → Lãi giảm ${oldM} → ${d.monthly} tr/th${shieldBonusMsg}!`, 'emerald');
    checkImmediateRatRaceEscape(game, p, events);
    return { ok: true };
  }

  if (p.cash < d.principal) {
    const canPay = Math.floor(p.cash / 10) * 10;
    if (canPay >= 10 && d.principal > canPay) {
      const ratio = (d.principal - canPay) / d.principal;
      p.cash = +(p.cash - canPay).toFixed(1);
      const oldM = d.monthly;
      d.principal = +(d.principal - canPay).toFixed(1);
      d.monthly = +(d.monthly * ratio).toFixed(2);
      p.banLinh = Math.min(p.maxBanLinh, p.banLinh + 1);
      addLog(game, `✅ [${p.name}] Trả bớt ${canPay} tr gốc "${d.name}" → Lãi giảm ${oldM} → ${d.monthly} tr/th & nhận +1 🛡️ Khiên!`, 'emerald');
      checkImmediateRatRaceEscape(game, p, events);
      return { ok: true };
    }
    return { ok: false, error: `Cần ${d.principal} tr để tất toán (hoặc từ 10 tr để trả bớt gốc) "${d.name}"!` };
  }

  p.cash = +(p.cash - d.principal).toFixed(1);
  p.debts = p.debts.filter(x => x.id !== debtId);
  p.banLinh = Math.min(p.maxBanLinh, p.banLinh + 1);
  addLog(game, `✅ [${p.name}] Tất toán xong "${d.name}" (-${d.principal} tr) & nhận +1 🛡️ Khiên (${p.banLinh}/${p.maxBanLinh})!`, 'emerald');
  checkImmediateRatRaceEscape(game, p, events);
  return { ok: true };
}

export function sellAssetForPlayer(game, p, uid, events = {}) {
  const ast = p.assets.find(a => a.uid === uid);
  if (!ast) return { ok: false, error: 'Không tìm thấy tài sản.' };
  const active = getActivePlayer(game);
  if (!active || active.id !== p.id) return { ok: false, error: 'Chỉ được bán tài sản trong lượt của bạn!' };

  const isRE = ['land', 'motel', 'condo'].includes(ast.assetType);
  const isBiz = ['business', 'business_auto'].includes(ast.assetType);
  let sellFactor = 0.96;
  if (isRE && game.reFreezeMonths > 0) sellFactor = 0.70;
  else if (isBiz) sellFactor = (ast.ageMonths || 0) < 1 ? 0.85 : 0.95;

  const mktVal = getAssetMarketValue(ast, game);
  const gross = +(mktVal * sellFactor).toFixed(1);
  const debtAmt = getAssetAttachedDebt(p, ast);
  const net = +(gross - debtAmt).toFixed(1);

  p.cash = +(p.cash + net).toFixed(1);
  p.debts = p.debts.filter(d => d.assetUid !== ast.uid);
  p.assets = p.assets.filter(a => a.uid !== uid);
  addLog(game, `💵 [${p.name}] Bán "${ast.title}" (Thị giá ${mktVal} tr, sau phí & trả nợ ${debtAmt} tr thu ròng: ${net >= 0 ? '+' : ''}${net} tr).`, net >= 0 ? 'emerald' : 'amber');
  if (p.cash < 0) runShortfallWaterfall(game, p, events);
  return { ok: true };
}

export function pawnAssetForPlayer(game, p, uid) {
  const idx = p.assets.findIndex(a => a.uid === uid);
  if (idx === -1) return { ok: false, error: 'Không tìm thấy tài sản.' };
  const ast = p.assets[idx];
  const netEq = getAssetNetEquity(p, ast, game);
  if (netEq <= 0) return { ok: false, error: 'Tài sản đang thế chấp vượt thị giá nên không thể cầm thêm!' };
  const pawnCash = +(netEq * 0.60).toFixed(1);
  const redeemCost = +(pawnCash * 1.05).toFixed(1);
  p.assets.splice(idx, 1);
  p.cash = +(p.cash + pawnCash).toFixed(1);
  p.pawnedAssets.push({ asset: ast, pawnCash, redeemCost, monthsLeft: 6 });
  addLog(game, `🏷️ [${p.name}] Cầm cố "${ast.title}" nhận +${pawnCash} tr (Chuộc trong 6 tháng với giá ${redeemCost} tr).`, 'amber');
  return { ok: true };
}

export function redeemPawnForPlayer(game, p, idx, events = {}) {
  const pa = p.pawnedAssets[idx];
  if (!pa) return { ok: false, error: 'Không tìm thấy tài sản đang cầm.' };
  if (p.cash < pa.redeemCost) return { ok: false, error: `Cần ${pa.redeemCost} tr tiền mặt để chuộc "${pa.asset.title}"!` };
  p.cash = +(p.cash - pa.redeemCost).toFixed(1);
  p.assets.push(pa.asset);
  p.pawnedAssets.splice(idx, 1);
  addLog(game, `🏷️ [${p.name}] Chuộc lại "${pa.asset.title}" (-${pa.redeemCost} tr) → Khôi phục dòng tiền!`, 'emerald');
  checkImmediateRatRaceEscape(game, p, events);
  return { ok: true };
}

// =========================================================================
// AFK AUTO-PILOT & DISCONNECTED HUMAN TURN HELPER
// =========================================================================

export function autoAssistantBuyForHuman(game, p, card, events = {}) {
  const fin = computeFinancials(p, game);
  if (!p.sideHustleActive && p.sideHustleMonths < 4 && fin.escapeRatio < 90) {
    p.sideHustleActive = true;
  }
  const highDebts = p.debts.filter(d => d.type !== 'mortgage').sort((a, b) => (b.rate || 0.02) - (a.rate || 0.02));
  for (const d of highDebts) {
    if (p.cash - d.principal >= fin.C * 2.5) {
      p.cash = +(p.cash - d.principal).toFixed(1);
      p.debts = p.debts.filter(x => x.id !== d.id);
      p.banLinh = Math.min(p.maxBanLinh, p.banLinh + 1);
      addLog(game, `🤖 [Tự động] Tất toán nợ "${d.name}" (-${d.principal} tr) cho ${p.name}!`, 'emerald');
    }
  }
  if (card.assetType === 'side_hustle' && p.sideHustleMonths <= 2 && p.cash >= card.cost + fin.C) {
    executeBuyDeal(game, p, card, false, 1, false, events);
    return;
  }
  const deltaCF = (card.b_cf || 0) + (card.r_cf || 0) + (card.d_cf || 0);
  if (deltaCF > 0 || card.assetType === 'stock_bank') {
    if (p.cash >= card.cost + fin.C * 1.5) {
      executeBuyDeal(game, p, card, false, card.maxLots ? Math.min(3, card.maxLots) : 1, false, events);
    } else if (card.canLoan && p.cash >= card.downPayment + fin.C * 1.2) {
      const interest = (card.loanAmount || 0) * game.lambda;
      if (deltaCF * (game.yieldBoost || 1) > interest * 1.2) {
        executeBuyDeal(game, p, card, true, 1, false, events);
      }
    }
  }
}

export function autoResolveCurrentTurn(game, events = {}) {
  if (!game || game.turnState === 'GAME_OVER') return;
  const active = getActivePlayer(game);
  if (!active) return;

  const pa = game.pendingAction;
  if (pa) {
    if (pa.type === 'DEAL_TRANSFER') {
      expireDealTransfer(game, events);
      return;
    }
    addLog(game, `⏱️ [${active.name}] Hết thời gian thao tác → Hệ thống tự chọn phương án an toàn!`, 'amber');
    switch (pa.type) {
      case 'DRIVER_REROLL':
        resolvePendingAction(game, active.id, { decision: 'KEEP' }, events);
        return;
      case 'DEAL':
        autoAssistantBuyForHuman(game, active, pa.card, events);
        game.pendingAction = null;
        finishTileResolution(game, active, events);
        return;
      case 'DOODAD': {
        const reqS = getRequiredShields(getDoodadAmount(active, pa.card));
        const dec = (pa.card.type === 'temptation_mini' && active.banLinh >= reqS) ? 'REFUSE' : 'DEFAULT';
        resolvePendingAction(game, active.id, { decision: dec }, events);
        return;
      }
      case 'TEMPTATION': {
        const reqS = getRequiredShields(pa.card.principal);
        resolvePendingAction(game, active.id, { decision: active.banLinh >= reqS ? 'REFUSE' : 'ACCEPT' }, events);
        return;
      }
      case 'SCHOOL_CHOICE':
        resolvePendingAction(game, active.id, { decision: 'public' }, events);
        return;
      case 'FT_PURCHASE':
        resolvePendingAction(game, active.id, { decision: 'BUY' }, events);
        return;
      default:
        resolvePendingAction(game, active.id, { decision: 'CLOSE' }, events);
        return;
    }
  }

  if (game.turnState === 'READY_TO_ROLL' || game.turnState === 'NPC_THINKING') {
    if (active.isHuman) {
      addLog(game, `⏱️ [${active.name}] Hết giờ chờ → Tự động tung xúc xắc!`, 'amber');
    }
    const res = executeTurnRoll(game, active, false, events);
    if (res.awaitingReroll && game.pendingAction?.type === 'DRIVER_REROLL') {
      resolvePendingAction(game, active.id, { decision: 'KEEP' }, events);
    }
    // Nếu human đang rớt mạng và vừa mở modal mới, tự giải quyết luôn để không kẹt
    if (active.isHuman && !active.connected && game.pendingAction) {
      autoResolveCurrentTurn(game, events);
    }
  }
}

export function getPublicGameStateFor(game, viewerPlayerId) {
  if (!game) return null;
  const playersView = game.players.map(pl => {
    const fin = computeFinancials(pl, game);
    return {
      ...pl,
      fin
    };
  });

  let pendingView = game.pendingAction ? JSON.parse(JSON.stringify(game.pendingAction)) : null;
  if (pendingView && pendingView.type === 'CAFE_HEM' && pendingView.playerId !== viewerPlayerId) {
    pendingView.rumorCard = null;
  }

  return {
    month: game.month,
    blitzMode: game.blitzMode,
    maxPaydays: game.maxPaydays,
    fastTrackWinDelta: game.fastTrackWinDelta,
    yieldBoost: game.yieldBoost,
    settings: game.settings,
    currentPlayerIndex: game.currentPlayerIndex,
    turnState: game.turnState,
    lastRoll: game.lastRoll,
    pendingAction: pendingView,
    tradedThisTurn: game.tradedThisTurn,
    LI: game.LI,
    CK: game.CK,
    GI: game.GI,
    M_pi: game.M_pi,
    lambda: game.lambda,
    sRate: game.sRate,
    f_t: game.f_t,
    f_t_months: game.f_t_months,
    motelPenaltyMonths: game.motelPenaltyMonths,
    noRealEstateLoanMonths: game.noRealEstateLoanMonths,
    reFreezeMonths: game.reFreezeMonths,
    goldSpreadOverride: game.goldSpreadOverride,
    goldSpreadMonths: game.goldSpreadMonths,
    macroPhasesOrder: game.macroPhasesOrder,
    currentPhaseIdx: game.currentPhaseIdx,
    players: playersView,
    winnerId: game.winnerId,
    winnerName: game.winnerName,
    winReason: game.winReason,
    logs: game.logs
  };
}
