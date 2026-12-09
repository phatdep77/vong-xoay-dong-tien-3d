// Công thức kế toán, dòng tiền & thẩm định tài chính dùng chung Server & Client (GDD v1.0)
import { getChildConfigForProf } from './constants.js';

export function getGoldPricePerChi(g) {
  return +(10.0 * (g.GI / 100)).toFixed(2);
}

export function getAssetMarketValue(asset, g) {
  if (asset.assetType === 'land' || asset.assetType === 'condo') {
    const bonus = asset.isSuburbMarked ? (g.suburbLandBonus || 1) : 1;
    return +(asset.cost * (g.LI / asset.buyIndex) * bonus).toFixed(1);
  }
  if (asset.assetType === 'motel') {
    const ratio = 1 + 0.5 * ((g.LI - asset.buyIndex) / asset.buyIndex);
    return +(asset.cost * Math.max(0.5, ratio)).toFixed(1);
  }
  if (asset.assetType === 'stock_bank') {
    return +(asset.cost * (g.CK / asset.buyIndex)).toFixed(1);
  }
  if (asset.assetType === 'stock_steel') {
    const pct = (g.CK - asset.buyIndex) / asset.buyIndex;
    const factor = Math.max(0.25, 1 + 1.5 * pct);
    return +(asset.cost * factor).toFixed(1);
  }
  if (asset.assetType === 'business' || asset.assetType === 'business_auto') {
    const ageBonus = Math.min(0.30, (asset.ageMonths || 0) * 0.02);
    const ftFactor = 1 + ((g.f_t || 1.0) - 1.0) * 0.5;
    return +(asset.cost * (1 + ageBonus) * ftFactor).toFixed(1);
  }
  return asset.cost;
}

export function getAssetAttachedDebt(p, asset) {
  const mort = p.debts.find(d => d.assetUid === asset.uid);
  if (mort) return mort.principal;
  return asset.marginDebt || 0;
}

export function getAssetNetEquity(p, asset, g) {
  const mkt = getAssetMarketValue(asset, g);
  const debtAmt = getAssetAttachedDebt(p, asset);
  return +Math.max(0, mkt - debtAmt).toFixed(1);
}

export function getFloatingSpread(g) {
  const macroDelta = Math.max(-0.001, (g.lambda - 0.0085) * 2.5);
  return +(0.0050 + macroDelta).toFixed(4);
}

export function getBankLoanPromoRate(p, g) {
  const basePromo = (p && p.profId === 'teacher') ? 0.08 : (g && g.lambda > 0.009 ? 0.10 : 0.09);
  return +Math.min(0.10, Math.max(0.08, basePromo)).toFixed(4);
}

export function getBankLoanFloatingRate(g) {
  const baseFloat = 0.135 + ((g ? g.lambda : 0.0085) - 0.0085) * 5.0;
  return +Math.min(0.145, Math.max(0.13, baseFloat)).toFixed(4);
}

export function getDebtMonthlyPayment(p, d, g) {
  const teacherDiscount = p.profId === 'teacher' ? 0.001 : 0;
  const floatSpread = getFloatingSpread(g);

  if (d.type === 'mortgage') {
    const promoLeft = d.promoRollsLeft !== undefined ? d.promoRollsLeft : 0;
    const promoRate = Math.max(0.0075, (d.promoRate || 0.0085) - teacherDiscount);
    const floatingRate = Math.min(0.0145, Math.max(0.0130, g.lambda + floatSpread - teacherDiscount));
    const activeRate = promoLeft > 0 ? promoRate : floatingRate;
    d.currentEffRate = activeRate;
    d.isFloatingNow = (promoLeft <= 0);
    return +(d.principal * activeRate).toFixed(2);
  }

  if (d.type === 'bank_loan_101') {
    const promoLeft = d.promoRollsLeft !== undefined ? d.promoRollsLeft : 0;
    const promoRate = d.promoRate || getBankLoanPromoRate(p, g);
    const floatingRate = getBankLoanFloatingRate(g);
    const activeRate = promoLeft > 0 ? promoRate : floatingRate;
    d.currentEffRate = activeRate;
    d.isFloatingNow = (promoLeft <= 0);
    return +(d.principal * activeRate).toFixed(2);
  }

  if (d.type === 'margin') {
    const macroSurge = Math.max(0, (g.lambda - 0.0085) * 4);
    const activeRate = +(0.01 + macroSurge).toFixed(4);
    d.currentEffRate = activeRate;
    return +(d.principal * activeRate).toFixed(2);
  }

  if (d.type === 'installment') {
    if (d.rate && d.rate > 0 && !d.isAmortizingInstallment) {
      d.currentEffRate = d.rate;
      return +(d.principal * d.rate).toFixed(2);
    }
    return d.monthly;
  }

  return +(d.principal * (d.rate || 0.02)).toFixed(2);
}

export function computeFinancials(p, g) {
  if (p.track === 'OUTER') {
    const P = +(p.fastTrackP || p.entryFastTrackP || 20).toFixed(2);
    const NW = +(p.cash + P * 24).toFixed(1);
    return {
      L_eff: 0, T_eff: 0, sS: 0, D: 0, R: 0, B: P,
      P, I: P,
      X: 0, H_thue_eff: 0, A_eff: 0, G_eff: 0, V_eff: 0, H_gop: 0, K: 0, Q: 0,
      parentsCare: 0,
      C: 0, CF: P,
      cfWithMaxSideHustle: P,
      totalLiquidReserve: p.cash,
      isUnderwater: false,
      escapeRatio: 100,
      runway: 99,
      goldVal: 0,
      assetsVal: +(P * 24).toFixed(1),
      totalDebt: 0,
      netWorth: NW,
      freedomScore: +(NW + 24 * P).toFixed(1)
    };
  }

  const u_t = p.unemployed ? 1 : 0;
  let salaryFactor = 1.0;
  if (p.profId === 'teacher' && p.teacherTempSalaryCutMonths > 0) {
    salaryFactor = 0.8;
  }
  if (p.profId === 'driver') {
    salaryFactor *= (p.driverMonthFactor || 1.0);
  }

  const L_eff = +(p.L * (1 - u_t) * salaryFactor).toFixed(2);
  const T_eff = p.sideHustleActive ? p.T_potential : 0;
  const sS = +(g.sRate * p.savings).toFixed(2);

  let D = 0;
  let R = 0;
  let B = 0;
  const motelOccupancyPenalty = g.motelPenaltyMonths > 0 ? 0.88 : 1.0;

  const yBoost = g.yieldBoost || 1.0;
  p.assets.forEach(a => {
    D += (a.d_cf || 0) * yBoost;
    R += (a.r_cf || 0) * motelOccupancyPenalty * yBoost;
    const eps = a.lastEps || 0;
    B += (a.b_cf || 0) * (1 + eps) * g.f_t * yBoost;
  });

  D = +D.toFixed(2);
  R = +R.toFixed(2);
  B = +Math.max(0, B).toFixed(2);

  const P = +(sS + D + R + B).toFixed(2);
  const I = +(L_eff + T_eff + P).toFixed(2);

  const X = +(p.tau * (L_eff + T_eff) + 0.05 * R).toFixed(2);

  const H_thue_eff = p.hasinflationShield ? 0 : +(p.H_thue * g.M_pi).toFixed(2);
  const aDiscount = p.tradMarketDiscountMonths > 0 ? 0.8 : 1.0;
  const A_eff = +(p.A * aDiscount * g.M_pi).toFixed(2);
  const G_eff = +(p.G * g.M_pi).toFixed(2);
  const V_eff = +(p.V * g.M_pi).toFixed(2);
  const parentsCare = p.parentsSickMonths > 0 ? 1.5 : 0;

  let K = 0;
  p.children.forEach(ch => { K += ch.cost; });
  K = +K.toFixed(2);

  let Q = 0;
  p.debts.forEach(d => {
    const mPay = getDebtMonthlyPayment(p, d, g);
    d.monthly = mPay;
    Q += mPay;
  });
  Q = +Q.toFixed(2);

  const C = +(X + H_thue_eff + A_eff + G_eff + V_eff + p.H_gop + K + Q + parentsCare).toFixed(2);
  const CF = +(I - C).toFixed(2);

  const escapeRatio = C > 0 ? Math.min(100, Math.round((P / C) * 100)) : 100;
  const runway = C > 0 ? +((p.cash + p.savings) / C).toFixed(1) : 99;

  const goldVal = p.goldChi * getGoldPricePerChi(g);
  const assetsVal = p.assets.reduce((acc, a) => acc + getAssetMarketValue(a, g), 0);
  const totalDebt = p.debts.reduce((acc, d) => acc + d.principal, 0);
  const netWorth = +(p.cash + p.savings + goldVal + assetsVal - totalDebt).toFixed(1);
  const freedomScore = +(netWorth + 24 * P).toFixed(1);

  const fullCareerActiveIncome = p.L + p.T_potential;
  const fullCareerTax = +(p.tau * fullCareerActiveIncome + 0.05 * R).toFixed(2);
  const fullCareerExpenses = +(fullCareerTax + H_thue_eff + A_eff + G_eff + V_eff + p.H_gop + K + Q + parentsCare).toFixed(2);
  const cfWithMaxSideHustle = +((fullCareerActiveIncome + P) - fullCareerExpenses).toFixed(2);

  const fireSaleEquity = p.assets.reduce((acc, a) => {
    const mkt70 = getAssetMarketValue(a, g) * 0.70;
    const attDebt = getAssetAttachedDebt(p, a);
    return acc + Math.max(0, mkt70 - attDebt);
  }, 0);
  const totalLiquidReserve = +(Math.max(0, p.cash) + p.savings + goldVal * 0.97 + fireSaleEquity).toFixed(1);
  const isUnderwater = (CF < 0) && (cfWithMaxSideHustle < 0) && (totalLiquidReserve < Math.abs(cfWithMaxSideHustle) * 3);

  return {
    L_eff, T_eff, sS, D, R, B,
    P, I,
    X, H_thue_eff, A_eff, G_eff, V_eff, H_gop: p.H_gop, K, Q, parentsCare,
    C, CF,
    cfWithMaxSideHustle,
    totalLiquidReserve,
    isUnderwater,
    escapeRatio,
    runway,
    goldVal: +goldVal.toFixed(1),
    assetsVal: +assetsVal.toFixed(1),
    totalDebt: +totalDebt.toFixed(1),
    netWorth,
    freedomScore
  };
}

export function getRequiredShields(amount) {
  if (amount <= 10) return 1;
  if (amount <= 30) return 2;
  return 3;
}

export function getDoodadAmount(p, card) {
  const ceoMult = (p.profId === 'ceo' && !card.noCeoMultiplier && (card.cost || 0) <= 6) ? 1.5 : 1.0;
  if (card.type === 'choice_bestfriend_wedding') return +(5.0 * ceoMult).toFixed(1);
  if (card.type === 'choice_wedding') return +(card.costFull * ceoMult).toFixed(1);
  if (card.type === 'temptation_mini') return card.principal;
  if (card.type === 'choice_relative') return card.loanCost;
  if (card.type === 'child_tuition') {
    const cfg = getChildConfigForProf(p.profId);
    return p.children.length > 0 ? +(cfg.monthlyCost * p.children.length).toFixed(1) : 0;
  }
  if (card.type === 'hospital') return p.profId === 'driver' ? card.driverCost : card.cost;
  if (card.type === 'mandatory') {
    const baseC = (p.profId === 'driver' && card.driverCost) ? card.driverCost : card.cost;
    return +(baseC * ceoMult).toFixed(1);
  }
  return card.cost || 0;
}

export function getEffectiveDreamCost(baseCost, blitzMode = false) {
  return blitzMode ? Math.round(baseCost * 0.70) : baseCost;
}
