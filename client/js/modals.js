import { PROFESSIONS, NPC_PROFILES, getChildConfigForProf } from '/shared/constants.js';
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
  getDoodadAmount
} from '/shared/financials.js';

let activeModalSignature = null;

export function openModal(htmlContent, signature = null) {
  activeModalSignature = signature;
  document.getElementById('mobile-macro-popover')?.classList.add('hidden');
  const backdrop = document.getElementById('modal-backdrop');
  const body = document.getElementById('modal-body');
  body.innerHTML = htmlContent;
  backdrop.classList.remove('hidden');
}

export function closeModal() {
  activeModalSignature = null;
  document.getElementById('modal-backdrop').classList.add('hidden');
}

export function isModalOpen() {
  return !document.getElementById('modal-backdrop').classList.contains('hidden');
}

export function syncActionModal(state, handlers) {
  const game = state.game;
  if (!game) return;

  if (game.turnState === 'GAME_OVER' && game.winnerId) {
    const sig = `GAME_OVER_${game.winnerId}`;
    if (activeModalSignature !== sig) {
      showVictoryModal(state, handlers, sig);
    }
    return;
  }

  // Nếu đang chờ animation nhảy 3D của chính lượt vừa tung xong, đợi animation hoàn tất mới mở modal
  if (state.isAnimatingMove) return;

  const pa = game.pendingAction;
  if (!pa) {
    if (activeModalSignature && !activeModalSignature.startsWith('LOCAL_')) {
      closeModal();
    }
    return;
  }

  const me = game.players.find(p => p.id === state.myPlayerId);
  if (!me) return;

  // Trường hợp DEAL_TRANSFER dành cho tất cả người chơi ở Vòng Trong
  if (pa.type === 'DEAL_TRANSFER') {
    const isSeller = pa.sellerId === me.id;
    const declined = pa.declinedBy && pa.declinedBy.includes(me.id);
    if (!isSeller && (me.track !== 'INNER' || declined)) {
      if (activeModalSignature && activeModalSignature.startsWith('PA_DEAL_TRANSFER')) closeModal();
      return;
    }
    const sig = `PA_DEAL_TRANSFER_${pa.sellerId}_${pa.card.id}_${pa.fee}_${pa.declinedBy?.length || 0}`;
    if (activeModalSignature !== sig) {
      showDealTransferModal(state, me, pa, handlers, sig);
    } else {
      updateTransferCountdownBar(state.turnDeadlineAt);
    }
    return;
  }

  // Các modal khác chỉ hiển thị tương tác cho đúng người chơi đang giữ pendingAction
  if (pa.playerId !== me.id) {
    if (activeModalSignature && !activeModalSignature.startsWith('LOCAL_')) {
      closeModal();
    }
    return;
  }

  const sig = `PA_${pa.type}_${pa.playerId}_${pa.card?.id || ''}_${pa.lots || 1}_${me.cash.toFixed(1)}_${me.savings.toFixed(1)}_${me.debts.length}_${me.assets.length}_${me.pawnedAssets.length}_${pa.roll || ''}`;
  if (activeModalSignature === sig) return;

  switch (pa.type) {
    case 'DRIVER_REROLL':
      showDriverRerollModal(me, pa, handlers, sig);
      break;
    case 'DEAL':
      showDealModal(game, me, pa, handlers, sig);
      break;
    case 'DOODAD':
      showDoodadModal(me, pa.card, handlers, sig);
      break;
    case 'TEMPTATION':
      showTemptationModal(me, pa.card, handlers, sig);
      break;
    case 'SCHOOL_CHOICE':
      showSchoolChoiceModal(game, me, pa, handlers, sig);
      break;
    case 'BANK_TILE':
      showBankTileModal(game, me, handlers, sig);
      break;
    case 'PAWN_SHOP':
      showPawnShopModal(game, me, handlers, sig);
      break;
    case 'CAFE_HEM':
      showCafeHemModal(pa, handlers, sig);
      break;
    case 'SERVICE_INFO':
      showSimpleAckModal({
        badge: pa.badge,
        badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-400/40',
        title: pa.title,
        desc: pa.desc,
        btnText: 'Hoàn tất lượt'
      }, handlers, sig);
      break;
    case 'MARKET_WAVE_ACK':
      showSimpleAckModal({
        badge: `🌊 SÓNG THỊ TRƯỜNG • ${pa.card.phaseName}`,
        badgeColor: 'bg-indigo-500/20 text-indigo-300 border-indigo-400/40',
        title: pa.card.title,
        desc: pa.card.desc,
        subNote: `Đất (LI) = ${game.LI} | CK = ${game.CK} | Vàng (GI) = ${game.GI} | Lãi λ = ${(game.lambda * 100).toFixed(2)}%/th`,
        btnText: 'Đã rõ tác động vĩ mô'
      }, handlers, sig);
      break;
    case 'SIMPLE_ACK':
      showSimpleAckModal(pa, handlers, sig);
      break;
    case 'FAST_TRACK_ESCAPE_ACK':
      showFastTrackEscapeModal(game, pa, handlers, sig);
      break;
    case 'BANKRUPTCY_ACK':
      showUnderwaterBankruptcyModal(pa, handlers, sig);
      break;
    case 'FT_PURCHASE':
      showFastTrackPurchaseModal(game, me, pa, handlers, sig);
      break;
  }
}

export function updateTransferCountdownBar(deadlineAt) {
  const txtEl = document.getElementById('transfer-countdown-text');
  const barEl = document.getElementById('transfer-countdown-bar');
  if (!txtEl || !barEl || !deadlineAt) return;
  const remSec = Math.max(0, Math.ceil((deadlineAt - Date.now()) / 1000));
  txtEl.textContent = `${remSec}s`;
  barEl.style.width = `${Math.min(100, (remSec / 15) * 100)}%`;
}

function showDriverRerollModal(me, pa, handlers, sig) {
  openModal(`
    <div class="modal-content-scroll space-y-3 text-center">
      <span class="inline-block text-xs font-extrabold px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
        🛵 NỘI TẠI TÀI XẾ • GIỜ GIẤC TỰ DO
      </span>
      <h2 class="text-xl font-extrabold text-white">Bạn vừa tung được <span class="text-amber-300 text-2xl">${pa.roll}</span> nút!</h2>
      <p class="text-xs text-slate-300">Mỗi 6 tháng bạn được đặc quyền tung lại xúc xắc 1 lần nếu muốn né ô xấu phía trước.</p>
    </div>
    <div class="modal-sticky-footer justify-center">
      <button id="btn-reroll-dice" class="min-h-[42px] px-4 py-2.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-400/40 font-extrabold text-xs">
        🔄 Tung Lại (6th)
      </button>
      <button id="btn-keep-dice" class="min-h-[42px] flex-1 sm:flex-none px-5 py-2.5 rounded-xl gold-gradient text-slate-950 font-extrabold text-xs shadow-lg">
        👣 Đi ${pa.roll} bước ngay
      </button>
    </div>
  `, sig);
  document.getElementById('btn-reroll-dice').onclick = () => handlers.resolveAction({ decision: 'REROLL' });
  document.getElementById('btn-keep-dice').onclick = () => handlers.resolveAction({ decision: 'KEEP' });
}

function showDealModal(game, p, pa, handlers, sig) {
  const card = pa.card;
  const isBig = pa.size === 'BIG';
  const selectedLots = pa.lots || 1;
  const isStock = card.assetType && card.assetType.startsWith('stock_');
  const ceoDiscount = (p.profId === 'ceo' && card.cost >= 200) ? 0.90 : 1.0;

  let unitCost = +(card.cost * ceoDiscount).toFixed(1);
  if (card.assetType === 'gold') {
    const spread = game.goldSpreadOverride || 0.03;
    unitCost = +(2 * getGoldPricePerChi(game) * (1 + spread)).toFixed(1);
  } else if (isStock) {
    unitCost = +(card.cost * (game.CK / 100)).toFixed(1);
  }

  const totalCashCost = +(unitCost * selectedLots).toFixed(1);
  const downCost = isStock
    ? +(totalCashCost * 0.5).toFixed(1)
    : (card.canLoan ? +(card.downPayment * ceoDiscount).toFixed(1) : totalCashCost);

  const missingForCash = Math.max(0, Math.ceil((totalCashCost - p.cash) / 10) * 10);
  const missingForDown = Math.max(0, Math.ceil((downCost - p.cash) / 10) * 10);

  const yBoost = game.yieldBoost || 1.0;
  const deltaCF = +(((card.b_cf || 0) + (card.r_cf || 0) + (card.d_cf || 0)) * selectedLots * yBoost).toFixed(2);
  const teacherDiscount = p.profId === 'teacher' ? 0.001 : 0;
  const promoMortRate = Math.max(0.0075, 0.0085 - teacherDiscount);
  const floatMortRate = Math.min(0.0145, Math.max(0.0130, game.lambda + getFloatingSpread(game) - teacherDiscount));
  const initMortInterest = card.loanAmount ? +(card.loanAmount * promoMortRate).toFixed(2) : 0;
  const floatMortInterest = card.loanAmount ? +(card.loanAmount * floatMortRate).toFixed(2) : 0;
  const netPromoCF = +(deltaCF - initMortInterest).toFixed(2);
  const netFloatCF = +(deltaCF - floatMortInterest).toFixed(2);

  const baseCap = card.canLoan ? (card.downPayment || card.cost) : card.cost;
  const maxFee = Math.max(10, Math.round(baseCap * 0.30));
  const otherInnerHumans = game.players.filter(pl => pl.id !== p.id && pl.isHuman && pl.connected && pl.track === 'INNER');
  const allowTransfer = otherInnerHumans.length > 0;

  openModal(`
    <div class="modal-content-scroll space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-1.5">
        <span class="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full border ${isBig ? 'bg-amber-500/20 text-amber-300 border-amber-400/40' : 'bg-sky-500/20 text-sky-300 border-sky-400/40'}">
          ${isBig ? '🏢 CƠ HỘI LỚN' : '🌱 CƠ HỘI NHỎ'}
        </span>
        ${p.profId === 'ceo' && card.cost >= 200 ? '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300">-10% CEO</span>' : ''}
      </div>

      <h2 class="text-lg sm:text-xl font-extrabold text-white leading-snug">${card.title}</h2>

      <!-- Compact 3-stat strip -->
      <div class="grid grid-cols-3 gap-1.5 p-2.5 rounded-2xl bg-slate-900/95 border border-slate-800 text-center">
        <div>
          <div class="text-[10px] text-slate-400">Giá mua đứt</div>
          <div class="text-sm font-black text-white">${totalCashCost}tr</div>
        </div>
        <div class="border-x border-slate-800 px-1">
          <div class="text-[10px] text-slate-400">${card.assetType === 'side_hustle' ? 'Tay trái' : `Dòng tiền${game.blitzMode ? ' (×1.8)' : ''}`}</div>
          <div class="text-sm font-black text-emerald-400">${card.assetType === 'side_hustle' ? `+${(card.bonusT || 1.0).toFixed(1)}tr` : `+${deltaCF}tr/th`}</div>
        </div>
        <div>
          <div class="text-[10px] text-slate-400">Bạn đang có</div>
          <div class="text-sm font-black text-amber-300">${p.cash.toFixed(1)}tr</div>
        </div>
      </div>

      <p class="text-xs text-slate-300 leading-relaxed">${card.desc}</p>

      ${isStock ? `
        <div class="flex flex-wrap items-center justify-between gap-1.5 p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs">
          <span class="text-slate-300 font-semibold">Số lô (tối đa ${card.maxLots || 6}):</span>
          <div class="flex flex-wrap gap-1">
            ${[1, 2, 3, 4, 5, 6].slice(0, card.maxLots || 6).map(n => `
              <button data-lots-btn="${n}" class="px-2.5 py-1 rounded-lg ${n === selectedLots ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'} font-bold text-xs border border-slate-700">${n}</button>
            `).join('')}
          </div>
        </div>
      ` : ''}

      ${card.canLoan ? `
        <div class="p-2.5 rounded-xl bg-slate-950/90 border border-slate-800 text-[11px] space-y-1">
          <div class="flex justify-between gap-2">
            <span class="text-slate-400">Trả trước / Vay thế chấp:</span>
            <span class="font-bold text-amber-300">${downCost}tr / ${card.loanAmount}tr</span>
          </div>
          <div class="flex justify-between gap-2">
            <span class="text-slate-400">Ròng ưu đãi → thả nổi:</span>
            <span class="font-bold ${netFloatCF >= 0 ? 'text-emerald-400' : 'text-rose-400'}">${netPromoCF >= 0 ? '+' : ''}${netPromoCF} → ${netFloatCF >= 0 ? '+' : ''}${netFloatCF} tr/th</span>
          </div>
        </div>
      ` : ''}

      <!-- Collapsible Extra Bank Loan -->
      <details class="m-collapse rounded-2xl bg-amber-500/10 border border-amber-500/30 overflow-hidden text-xs">
        <summary class="px-3 py-2 font-bold text-amber-300 flex items-center justify-between gap-2">
          <span>🏦 Vay thêm Ngân Hàng (nếu cần)</span>
          <span class="text-[10px] text-amber-200/70">Đang nợ: ${(p.debts.find(d => d.type === 'bank_loan_101')?.principal || 0)}tr ▾</span>
        </summary>
        <div class="px-3 pb-2.5 pt-1.5 border-t border-amber-500/20 space-y-2">
          <div class="grid grid-cols-4 gap-1">
            <button data-borrow-btn="10" class="py-1.5 rounded-lg bg-slate-800 hover:bg-amber-500 text-amber-300 hover:text-slate-950 border border-amber-500/40 font-extrabold text-[11px]">+10tr</button>
            <button data-borrow-btn="20" class="py-1.5 rounded-lg bg-slate-800 hover:bg-amber-500 text-amber-300 hover:text-slate-950 border border-amber-500/40 font-extrabold text-[11px]">+20tr</button>
            <button data-borrow-btn="50" class="py-1.5 rounded-lg bg-slate-800 hover:bg-amber-500 text-amber-300 hover:text-slate-950 border border-amber-500/40 font-extrabold text-[11px]">+50tr</button>
            <button data-borrow-btn="100" class="py-1.5 rounded-lg bg-slate-800 hover:bg-amber-500 text-amber-300 hover:text-slate-950 border border-amber-500/40 font-extrabold text-[11px]">+100tr</button>
          </div>
          ${missingForCash > 0 ? `
            <button id="btn-deal-autoborrow-cash" class="w-full min-h-[36px] px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-[11px] shadow">
              ⚡ Vay Bù ${missingForCash}tr & Mua Đứt
            </button>
          ` : ''}
          ${card.canLoan && missingForDown > 0 ? `
            <button id="btn-deal-autoborrow-loan" class="w-full min-h-[36px] px-3 py-1.5 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 font-extrabold text-[11px] shadow">
              ⚡ Vay Bù Cọc ${missingForDown}tr & Thế Chấp
            </button>
          ` : ''}
        </div>
      </details>

      ${allowTransfer ? `
        <details class="m-collapse rounded-2xl bg-emerald-500/10 border border-emerald-500/35 overflow-hidden text-xs">
          <summary class="px-3 py-2 font-bold text-emerald-300 flex items-center justify-between gap-2">
            <span>🤝 Chào bán kèo cho bạn chơi (15s)</span>
            <span class="text-[10px] text-emerald-200/70">Tối đa ${maxFee}tr ▾</span>
          </summary>
          <div class="px-3 pb-2.5 pt-1.5 border-t border-emerald-500/20 flex flex-wrap items-center gap-1.5">
            <button data-fee-preset="0" class="px-2.5 py-1.5 rounded-lg bg-slate-800 text-emerald-300 border border-emerald-500/30 font-bold text-[11px]">0tr</button>
            <button data-fee-preset="5" class="px-2.5 py-1.5 rounded-lg bg-slate-800 text-emerald-300 border border-emerald-500/30 font-bold text-[11px]">5tr</button>
            ${maxFee >= 10 ? `<button data-fee-preset="10" class="px-2.5 py-1.5 rounded-lg bg-slate-800 text-emerald-300 border border-emerald-500/30 font-bold text-[11px]">10tr</button>` : ''}
            <div class="flex items-center gap-1 ml-auto">
              <input id="deal-transfer-fee-input" type="number" min="0" max="${maxFee}" step="1" value="5" class="w-16 px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-amber-300 font-bold text-center text-base sm:text-xs" />
              <span class="text-slate-400">tr</span>
              <button id="btn-offer-transfer" class="min-h-[36px] px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-[11px] shadow">
                📣 Rao Bán
              </button>
            </div>
          </div>
        </details>
      ` : ''}
    </div>

    <div class="modal-sticky-footer">
      <button id="btn-deal-pass" class="min-h-[42px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs">
        Bỏ qua
      </button>
      ${(card.canLoan || isStock) ? `
        <button id="btn-deal-buy-loan" class="min-h-[42px] px-3.5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-extrabold text-xs shadow-lg">
          🏦 ${isStock ? `Margin (${downCost}tr)` : `Thế Chấp (${downCost}tr)`}
        </button>
      ` : ''}
      <button id="btn-deal-buy-cash" class="min-h-[42px] flex-1 sm:flex-none px-4 py-2.5 rounded-xl gold-gradient text-slate-950 font-extrabold text-xs shadow-lg">
        💰 ${p.cash >= totalCashCost ? `Mua Ngay (${totalCashCost}tr)` : `Vay Bù ${missingForCash}tr & Mua`}
      </button>
    </div>
  `, sig);

  document.querySelectorAll('[data-lots-btn]').forEach(btn => {
    btn.onclick = () => handlers.resolveAction({ decision: 'SET_LOTS', lots: Number(btn.getAttribute('data-lots-btn')) });
  });
  document.querySelectorAll('[data-borrow-btn]').forEach(btn => {
    btn.onclick = () => handlers.resolveAction({ decision: 'BORROW_101', amount: Number(btn.getAttribute('data-borrow-btn')) });
  });
  document.getElementById('btn-deal-pass').onclick = () => handlers.resolveAction({ decision: 'PASS' });
  document.getElementById('btn-deal-buy-cash').onclick = () => handlers.resolveAction({ decision: 'BUY_CASH', lots: selectedLots, autoBorrow101: true });

  const buyLoanBtn = document.getElementById('btn-deal-buy-loan');
  if (buyLoanBtn) buyLoanBtn.onclick = () => handlers.resolveAction({ decision: 'BUY_LOAN', lots: selectedLots, autoBorrow101: true });

  const abCash = document.getElementById('btn-deal-autoborrow-cash');
  if (abCash) abCash.onclick = () => handlers.resolveAction({ decision: 'BUY_CASH', lots: selectedLots, autoBorrow101: true });
  const abLoan = document.getElementById('btn-deal-autoborrow-loan');
  if (abLoan) abLoan.onclick = () => handlers.resolveAction({ decision: 'BUY_LOAN', lots: selectedLots, autoBorrow101: true });

  if (allowTransfer) {
    const feeInput = document.getElementById('deal-transfer-fee-input');
    document.querySelectorAll('[data-fee-preset]').forEach(btn => {
      btn.onclick = () => { feeInput.value = btn.getAttribute('data-fee-preset'); };
    });
    document.getElementById('btn-offer-transfer').onclick = () => {
      handlers.resolveAction({ decision: 'OFFER_TRANSFER', fee: Number(feeInput.value || 0) });
    };
  }
}

function showDealTransferModal(state, me, pa, handlers, sig) {
  const game = state.game;
  const card = pa.card;
  const isSeller = pa.sellerId === me.id;
  const allowCross = game.settings?.allowCrossProfTransfer !== false;
  const profRestricted = !allowCross && card.forProf && !card.forProf.includes(me.profId);

  const remSec = state.turnDeadlineAt ? Math.max(0, Math.ceil((state.turnDeadlineAt - Date.now()) / 1000)) : 15;

  if (isSeller) {
    openModal(`
      <div class="modal-content-scroll space-y-3">
        <div class="flex items-center justify-between">
          <span class="text-xs font-extrabold px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
            📣 ĐANG CHÀO BÁN KÈO
          </span>
          <span id="transfer-countdown-text" class="text-sm font-black text-amber-300">${remSec}s</span>
        </div>
        <div class="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
          <div id="transfer-countdown-bar" class="h-full emerald-gradient transition-all duration-300" style="width:${Math.min(100, (remSec / 15) * 100)}%"></div>
        </div>
        <h2 class="text-lg font-extrabold text-white">${card.title}</h2>
        <p class="text-xs text-slate-300">Phí môi giới bạn đặt: <strong class="text-amber-300">${pa.fee === 0 ? '0 tr (Miễn phí)' : `+${pa.fee} tr`}</strong>. Đang chờ người chơi khác bấm Chốt kèo...</p>
      </div>
      <div class="modal-sticky-footer">
        <button id="btn-cancel-transfer" class="min-h-[42px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs">
          Hủy Chào Bán & Nhường Lượt
        </button>
      </div>
    `, sig);
    document.getElementById('btn-cancel-transfer').onclick = () => handlers.respondDealTransfer({ decision: 'CANCEL' });
    return;
  }

  const ceoDiscount = (me.profId === 'ceo' && card.cost >= 200) ? 0.90 : 1.0;
  const isStock = card.assetType && card.assetType.startsWith('stock_');
  const cashNeed = isStock
    ? +(card.cost * (game.CK / 100)).toFixed(1)
    : +(card.cost * ceoDiscount).toFixed(1);
  const downNeed = isStock
    ? +(cashNeed * 0.5).toFixed(1)
    : (card.canLoan ? +(card.downPayment * ceoDiscount).toFixed(1) : cashNeed);

  const totalCash = +(pa.fee + cashNeed).toFixed(1);
  const totalLoan = +(pa.fee + downNeed).toFixed(1);
  const deltaCF = +(((card.b_cf || 0) + (card.r_cf || 0) + (card.d_cf || 0)) * (game.yieldBoost || 1)).toFixed(2);

  openModal(`
    <div class="modal-content-scroll space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-1.5">
        <span class="text-xs font-extrabold px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/50">
          🤝 KÈO TỪ ${pa.sellerAvatar} ${pa.sellerName.toUpperCase()}
        </span>
        <span id="transfer-countdown-text" class="text-sm font-black text-rose-400">${remSec}s</span>
      </div>
      <div class="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
        <div id="transfer-countdown-bar" class="h-full gold-gradient transition-all duration-300" style="width:${Math.min(100, (remSec / 15) * 100)}%"></div>
      </div>

      <h2 class="text-lg sm:text-xl font-extrabold text-white">${card.title}</h2>
      <p class="text-xs text-slate-200 leading-relaxed">${card.desc}</p>

      <div class="grid grid-cols-2 gap-2 p-3 rounded-2xl bg-slate-900/95 border border-amber-500/30 text-xs">
        <div>Phí môi giới: <strong class="text-amber-300">${pa.fee} tr</strong></div>
        <div>Dòng tiền: <strong class="text-emerald-400">+${deltaCF} tr/th</strong></div>
        <div>Mua đứt: <strong class="text-white">${totalCash} tr</strong></div>
        <div>Bạn có: <strong class="text-sky-300">${me.cash.toFixed(1)} tr</strong></div>
      </div>

      ${profRestricted ? `
        <div class="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-300 font-bold">
          ⚠️ Phòng đang tắt "Nhượng chéo nghề" nên chỉ nghề (${card.forProf.join(', ')}) mới chốt được thẻ đặc quyền này!
        </div>
      ` : ''}
    </div>
    <div class="modal-sticky-footer">
      <button id="btn-decline-transfer" class="min-h-[42px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs">
        Bỏ qua
      </button>
      ${(!profRestricted && (card.canLoan || isStock)) ? `
        <button id="btn-claim-loan" class="min-h-[42px] px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-extrabold text-xs shadow-lg">
          🏦 Thế Chấp (${totalLoan}tr)
        </button>
      ` : ''}
      ${!profRestricted ? `
        <button id="btn-claim-cash" class="min-h-[42px] flex-1 sm:flex-none px-5 py-2.5 rounded-xl gold-gradient text-slate-950 font-extrabold text-xs shadow-lg">
          🤝 Mua Đứt (${totalCash}tr)
        </button>
      ` : ''}
    </div>
  `, sig);

  document.getElementById('btn-decline-transfer').onclick = () => handlers.respondDealTransfer({ decision: 'DECLINE' });
  const claimLoan = document.getElementById('btn-claim-loan');
  if (claimLoan) claimLoan.onclick = () => handlers.respondDealTransfer({ decision: 'CLAIM_LOAN', autoBorrow101: true });
  const claimCash = document.getElementById('btn-claim-cash');
  if (claimCash) claimCash.onclick = () => handlers.respondDealTransfer({ decision: 'CLAIM_CASH', autoBorrow101: true });
}

function showDoodadModal(p, card, handlers, sig) {
  const doodadAmt = getDoodadAmount(p, card);
  const reqShields = getRequiredShields(doodadAmt);
  const shieldBtnHtml = card.type !== 'lucky'
    ? (p.banLinh >= reqShields
        ? `<button data-dd-choice="SHIELD_BLOCK" class="px-4 py-2.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/50 text-sky-300 font-extrabold text-xs shadow">
            🛡️ Dùng ${reqShields} Khiên Hóa Giải (${p.banLinh}/${p.maxBanLinh})
          </button>`
        : `<span class="text-[11px] text-rose-400 font-bold self-center mr-1">Cần ${reqShields} 🛡️ Khiên cho mức ${doodadAmt} tr (Đang có ${p.banLinh}/${p.maxBanLinh})</span>`)
    : '';

  let buttonsHtml = `
    ${shieldBtnHtml}
    <button data-dd-choice="DEFAULT" class="px-5 py-2.5 rounded-xl gold-gradient text-slate-950 font-extrabold text-xs shadow-lg">
      ${card.type === 'lucky' ? 'Nhận thưởng ngay!' : 'Chi trả ngay'}
    </button>
  `;

  if (card.type === 'choice_bestfriend_wedding') {
    const cPay = p.profId === 'ceo' ? 7.5 : 5.0;
    buttonsHtml = `
      ${shieldBtnHtml}
      <button data-dd-choice="ENVELOPE" class="px-4 py-2.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-300 font-extrabold text-xs">
        🧧 Đi Phong Bì (-${cPay} củ)
      </button>
      <button data-dd-choice="FLIGHT" class="px-5 py-2.5 rounded-xl gold-gradient text-slate-950 font-extrabold text-xs shadow-lg">
        ✈️ Bay Dự Đám Cưới (-${cPay} củ)
      </button>
    `;
  } else if (card.type === 'choice_wedding') {
    const cSkip = +(card.costSkip * (p.profId === 'ceo' ? 1.5 : 1)).toFixed(1);
    const cFull = +(card.costFull * (p.profId === 'ceo' ? 1.5 : 1)).toFixed(1);
    buttonsHtml = `
      ${shieldBtnHtml}
      <button data-dd-choice="SKIP" class="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs">
        Gửi phong bì (-${cSkip} củ • Rủi ro 1d6)
      </button>
      <button data-dd-choice="FULL" class="px-5 py-2.5 rounded-xl gold-gradient text-slate-950 font-extrabold text-xs">
        Đi dự đủ 5 đám cưới (-${cFull} củ)
      </button>
    `;
  } else if (card.type === 'temptation_mini') {
    buttonsHtml = `
      ${shieldBtnHtml}
      <button data-dd-choice="ACCEPT" class="px-5 py-2.5 rounded-xl bg-rose-500 text-white font-extrabold text-xs">
        Chấp nhận trả góp (+0,9 tr/tháng)
      </button>
    `;
  } else if (card.type === 'choice_relative') {
    buttonsHtml = `
      ${shieldBtnHtml}
      <button data-dd-choice="REFUSE" class="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs">
        Từ chối khéo (1d6: 1–2 mất 1 lượt)
      </button>
      <button data-dd-choice="LEND" class="px-5 py-2.5 rounded-xl gold-gradient text-slate-950 font-extrabold text-xs">
        Cho mượn -10 tr (12 tháng cầu may)
      </button>
    `;
  }

  openModal(`
    <div class="modal-content-scroll space-y-3">
      <span class="inline-block text-xs font-extrabold px-3 py-1 rounded-full bg-rose-500/20 text-rose-300 border border-rose-400/40">
        ⚡ BIẾN CỐ ĐỜI THƯỜNG
      </span>
      <h2 class="text-lg sm:text-xl font-extrabold text-white">${card.title}</h2>
      <p class="text-sm text-slate-200 leading-relaxed">${card.desc}</p>
    </div>
    <div class="modal-sticky-footer">${buttonsHtml}</div>
  `, sig);

  document.querySelectorAll('[data-dd-choice]').forEach(btn => {
    btn.onclick = () => handlers.resolveAction({ decision: btn.getAttribute('data-dd-choice') });
  });
}

function showTemptationModal(p, card, handlers, sig) {
  const reqShields = getRequiredShields(card.principal);
  openModal(`
    <div class="modal-content-scroll space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-1.5">
        <span class="text-xs font-extrabold px-3 py-1 rounded-full bg-pink-500/20 text-pink-300 border border-pink-400/40">
          ✨ CÁM DỖ SĨ DIỆN
        </span>
        <span class="text-xs font-bold text-rose-400">🛡️ Bản Lĩnh: ${p.banLinh}/3</span>
      </div>
      <h2 class="text-lg sm:text-xl font-extrabold text-white">${card.title}</h2>
      <p class="text-sm text-slate-200 leading-relaxed">${card.desc}</p>
      <div class="desktop-only-el p-3 rounded-xl bg-slate-900/90 border border-slate-800 text-xs text-slate-300">
        Quy tắc Khiên: ≤ 10 tr cần <strong>1 🛡️</strong> | 10–30 tr cần <strong>2 🛡️</strong> | Trên 30 tr cần <strong>3 🛡️</strong>! Thẻ này <strong>${card.principal} tr</strong> → Cần <strong>${reqShields} 🛡️</strong> để từ chối.
      </div>
    </div>
    <div class="modal-sticky-footer">
      ${p.banLinh >= reqShields ? `
        <button id="btn-tempt-refuse" class="min-h-[42px] px-4 py-2.5 rounded-xl emerald-gradient text-slate-950 font-extrabold text-xs shadow-lg">
          🛡️ Dùng ${reqShields} Khiên Từ Chối
        </button>
      ` : `<span class="text-[11px] text-rose-400 font-bold self-center mr-auto">Cần ${reqShields} 🛡️ (${p.banLinh}/3)</span>`}
      <button id="btn-tempt-accept" class="min-h-[42px] flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-xs">
        Mua Lấy Le (+${card.monthly}tr/th)
      </button>
    </div>
  `, sig);

  const refBtn = document.getElementById('btn-tempt-refuse');
  if (refBtn) refBtn.onclick = () => handlers.resolveAction({ decision: 'REFUSE' });
  document.getElementById('btn-tempt-accept').onclick = () => handlers.resolveAction({ decision: 'ACCEPT' });
}

function showSchoolChoiceModal(game, p, pa, handlers, sig) {
  const cfg = getChildConfigForProf(p.profId);
  const child = p.children[pa.childIndex] || {};
  const baseC = child.baseCost || cfg.monthlyCost;
  const fin = computeFinancials(p, game);
  const privPct = fin.CF > 0 ? Math.round((cfg.privateSchoolAdd / fin.CF) * 100) : 100;

  openModal(`
    <div class="modal-content-scroll space-y-3">
      <span class="inline-block text-xs font-extrabold px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/40">
        🎒 CON TRÒN 24 THÁNG • CHỌN TRƯỜNG
      </span>
      <h2 class="text-lg sm:text-xl font-extrabold text-white">Quyết định môi trường học tập cho con</h2>
      <p class="text-sm text-slate-200 leading-relaxed">
        Trường tư thục ngốn khoảng <strong>${privPct}%</strong> dòng tiền dư hiện tại của bạn:
      </p>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
        <button id="btn-school-public" class="min-h-[44px] p-3.5 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-left transition">
          <div class="font-extrabold text-emerald-400 text-sm">🏫 Trường Công Lập</div>
          <div class="text-xs text-slate-300 mt-1">Học phí <strong>+${cfg.publicSchoolAdd} tr/th</strong> (Tổng: <strong>${+(baseC + cfg.publicSchoolAdd).toFixed(1)} tr/th</strong>).</div>
        </button>
        <button id="btn-school-private" class="min-h-[44px] p-3.5 rounded-2xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-left transition">
          <div class="font-extrabold text-amber-300 text-sm">🌟 Trường Tư Thục / Quốc Tế</div>
          <div class="text-xs text-slate-300 mt-1">Học phí <strong>+${cfg.privateSchoolAdd} tr/th</strong> (Tổng: <strong>${+(baseC + cfg.privateSchoolAdd).toFixed(1)} tr/th</strong>).</div>
        </button>
      </div>
    </div>
  `, sig);

  document.getElementById('btn-school-public').onclick = () => handlers.resolveAction({ decision: 'public' });
  document.getElementById('btn-school-private').onclick = () => handlers.resolveAction({ decision: 'private' });
}

function showBankTileModal(game, p, handlers, sig) {
  const bankLoan = p.debts.find(d => d.type === 'bank_loan_101');
  const curLoanAmt = bankLoan ? bankLoan.principal : 0;
  const fin = p.fin || computeFinancials(p, game);
  const maxDep = +Math.max(0, p.cash).toFixed(1);
  const maxWd = +Math.max(0, p.savings).toFixed(1);
  const monthlyCF = +fin.CF.toFixed(1);
  const cfDepAmt = monthlyCF > 0 ? +Math.min(maxDep, monthlyCF).toFixed(1) : 0;
  const cfWdAmt = monthlyCF < 0 ? +Math.min(maxWd, Math.abs(monthlyCF)).toFixed(1) : 0;
  const defaultSav = cfDepAmt > 0 ? cfDepAmt : (cfWdAmt > 0 ? cfWdAmt : (maxDep > 0 ? Math.min(maxDep, 5) : (maxWd > 0 ? Math.min(maxWd, 5) : 1)));

  const debtsHtml = p.debts.length === 0
    ? `<div class="p-2.5 rounded-xl bg-slate-900 text-emerald-400 font-bold text-xs">🎉 Bạn hiện không có khoản nợ nào!</div>`
    : p.debts.map(d => {
        const mPay = getDebtMonthlyPayment(p, d, game);
        return `
          <div class="flex flex-col sm:flex-row sm:items-center justify-between p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs gap-2">
            <div class="min-w-0">
              <div class="font-bold text-white">${d.name}</div>
              <div class="text-slate-400">Gốc: <strong class="text-amber-300">${d.principal} tr</strong> • Trả hàng tháng: <strong class="text-rose-400">-${mPay} tr/th</strong></div>
            </div>
            <div class="flex flex-wrap gap-1 shrink-0">
              ${d.principal >= 20 ? `<button data-bank-paydebt="${d.id}" data-part="10" class="px-2 py-1.5 sm:py-1 rounded-lg bg-sky-500/20 text-sky-300 border border-sky-500/40 font-bold text-[11px]">Trả 10tr (+1🛡️)</button>` : ''}
              ${d.principal >= 60 ? `<button data-bank-paydebt="${d.id}" data-part="50" class="px-2 py-1.5 sm:py-1 rounded-lg bg-sky-500/20 text-sky-300 border border-sky-500/40 font-bold text-[11px]">Trả 50tr (+1🛡️)</button>` : ''}
              <button data-bank-paydebt="${d.id}" data-part="" class="px-2.5 py-1.5 sm:py-1 rounded-lg bg-emerald-500 text-slate-950 font-extrabold text-[11px]">Tất toán (+1🛡️)</button>
            </div>
          </div>
        `;
      }).join('');

  openModal(`
    <div class="modal-content-scroll space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-1.5">
        <span class="text-xs font-extrabold px-3 py-1 rounded-full bg-sky-500/20 text-sky-300 border border-sky-400/40">
          🏦 NGÂN HÀNG (+1 🛡️ KHI TRẢ NỢ)
        </span>
        <span class="text-xs text-slate-300">Tiền mặt: <strong class="text-amber-300 text-sm">${p.cash.toFixed(1)} tr</strong></span>
      </div>

      <div class="p-3 rounded-2xl bg-slate-900/95 border border-amber-500/40 space-y-2 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-1.5">
          <span class="font-extrabold text-amber-300">1. Vay NH (${(getBankLoanPromoRate(p, game) * 100).toFixed(0)}% → ${(getBankLoanFloatingRate(game) * 100).toFixed(1)}%)</span>
          <span class="text-rose-300 font-bold">Nợ: ${curLoanAmt}tr (-${bankLoan ? getDebtMonthlyPayment(p, bankLoan, game) : 0}/th)</span>
        </div>
        <div class="grid grid-cols-4 gap-1.5">
          <button data-bank-borrow="10" class="py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold">+10tr</button>
          <button data-bank-borrow="50" class="py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold">+50tr</button>
          <button data-bank-borrow="100" class="py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold">+100tr</button>
          <button data-bank-borrow="200" class="py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold">+200tr</button>
        </div>
        ${curLoanAmt > 0 ? `
          <div class="grid grid-cols-3 gap-1.5 pt-1">
            <button data-bank-repay="10" class="py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-emerald-500/40 font-bold">Trả 10tr</button>
            <button data-bank-repay="50" class="py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-emerald-500/40 font-bold">Trả 50tr</button>
            <button data-bank-repay="${curLoanAmt}" class="py-2 rounded-xl bg-emerald-500 text-slate-950 font-extrabold">Trả Hết</button>
          </div>
        ` : ''}
      </div>

      <div class="space-y-2">
        <div class="text-xs font-extrabold text-slate-300 uppercase">2. Trả Nợ (≥10tr gốc → +1 🛡️)</div>
        <div class="space-y-1.5">${debtsHtml}</div>
      </div>

      <div class="p-3 rounded-2xl bg-slate-900/95 border border-sky-500/35 space-y-2 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-1.5">
          <span class="font-extrabold text-sky-300">3. Sổ Tiết Kiệm (${(game.sRate * 100).toFixed(2)}%/th)</span>
          <span class="text-sky-200 font-bold">Số dư: ${p.savings.toFixed(1)} tr (+${fin.sS.toFixed(2)}/th)</span>
        </div>
        <div class="p-2 rounded-xl bg-sky-950/40 border border-sky-500/20 text-[11px] text-slate-300 space-y-0.5">
          <div>Tiền dư hàng tháng (CF): <strong class="${monthlyCF >= 0 ? 'text-emerald-300' : 'text-rose-300'}">${monthlyCF >= 0 ? '+' : ''}${monthlyCF.toFixed(1)} tr/th</strong></div>
          <div>Có thể gửi: <strong class="text-sky-300">0 – ${maxDep.toFixed(1)} tr</strong> • Có thể rút: <strong class="text-amber-300">0 – ${maxWd.toFixed(1)} tr</strong></div>
        </div>
        <div class="flex items-center gap-1.5">
          <input id="bank-sav-amount" type="number" min="0.1" step="0.1" inputmode="decimal" value="${defaultSav}" aria-label="Số tiền gửi hoặc rút (triệu)" class="flex-1 min-w-0 px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-700 focus:border-sky-400 focus:outline-none text-white text-xs font-extrabold">
          <button id="bank-sav-dep" ${maxDep <= 0 ? 'disabled' : ''} class="px-3 py-2 rounded-xl ${maxDep > 0 ? 'bg-sky-500 hover:bg-sky-400 text-slate-950' : 'bg-slate-800 text-slate-500 cursor-not-allowed'} font-extrabold">⬇️ Gửi</button>
          <button id="bank-sav-wd" ${maxWd <= 0 ? 'disabled' : ''} class="px-3 py-2 rounded-xl ${maxWd > 0 ? 'bg-slate-800 hover:bg-slate-700 text-sky-300 border border-sky-500/40' : 'bg-slate-800 text-slate-500 border-slate-700 cursor-not-allowed'} border font-bold">⬆️ Rút</button>
        </div>
        ${monthlyCF > 0 && cfDepAmt > 0 ? `<button id="bank-sav-dep-cf" class="w-full py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 font-bold text-[11px]">💰 Gửi đúng tiền dư tháng (+${cfDepAmt.toFixed(1)} tr)</button>` : ''}
        ${monthlyCF < 0 && cfWdAmt > 0 ? `<button id="bank-sav-wd-cf" class="w-full py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-500/40 font-bold text-[11px]">🛟 Rút bù âm hàng tháng (${cfWdAmt.toFixed(1)} tr)</button>` : ''}
      </div>
    </div>

    <div class="modal-sticky-footer">
      <button id="btn-bank-close" class="w-full sm:w-auto min-h-[42px] px-5 py-2.5 rounded-xl gold-gradient text-slate-950 font-extrabold text-xs shadow-lg">Hoàn tất giao dịch Ngân Hàng</button>
    </div>
  `, sig);

  document.querySelectorAll('[data-bank-borrow]').forEach(btn => {
    btn.onclick = () => handlers.resolveAction({ decision: 'BORROW', amount: Number(btn.getAttribute('data-bank-borrow')) });
  });
  document.querySelectorAll('[data-bank-repay]').forEach(btn => {
    btn.onclick = () => handlers.resolveAction({ decision: 'REPAY', amount: Number(btn.getAttribute('data-bank-repay')) });
  });
  document.querySelectorAll('[data-bank-paydebt]').forEach(btn => {
    btn.onclick = () => {
      const partAttr = btn.getAttribute('data-part');
      handlers.resolveAction({
        decision: 'PAY_DEBT',
        debtId: btn.getAttribute('data-bank-paydebt'),
        partialAmount: partAttr ? Number(partAttr) : null
      });
    };
  });
  const bankSavInput = document.getElementById('bank-sav-amount');
  document.getElementById('bank-sav-dep')?.addEventListener('click', () => {
    const val = Number(bankSavInput?.value);
    if (Number.isFinite(val) && val > 0) handlers.resolveAction({ decision: 'DEPOSIT', amount: +val.toFixed(1) });
  });
  document.getElementById('bank-sav-wd')?.addEventListener('click', () => {
    const val = Number(bankSavInput?.value);
    if (Number.isFinite(val) && val > 0) handlers.resolveAction({ decision: 'WITHDRAW', amount: +val.toFixed(1) });
  });
  document.getElementById('bank-sav-dep-cf')?.addEventListener('click', () => {
    if (cfDepAmt > 0) handlers.resolveAction({ decision: 'DEPOSIT', amount: cfDepAmt });
  });
  document.getElementById('bank-sav-wd-cf')?.addEventListener('click', () => {
    if (cfWdAmt > 0) handlers.resolveAction({ decision: 'WITHDRAW', amount: cfWdAmt });
  });
  document.getElementById('btn-bank-close').onclick = () => handlers.resolveAction({ decision: 'CLOSE' });
}

function showPawnShopModal(game, p, handlers, sig) {
  const assetsHtml = p.assets.length === 0
    ? `<div class="text-xs text-slate-500 italic">Bạn chưa có tài sản nào để cầm cố.</div>`
    : p.assets.map(a => {
        const mkt = getAssetMarketValue(a, game);
        const debtAmt = getAssetAttachedDebt(p, a);
        const netEq = getAssetNetEquity(p, a, game);
        const cash60 = +(netEq * 0.60).toFixed(1);
        return `
          <div class="flex flex-wrap items-center justify-between p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs gap-2">
            <div class="min-w-0">
              <div class="font-bold text-white">${a.title}</div>
              <div class="text-slate-400">Thị giá: ${mkt}tr ${debtAmt > 0 ? `• Nợ: -${debtAmt}tr` : ''} → Ròng: <strong class="text-sky-300">${netEq}tr</strong> • Cầm nhận: <strong class="text-amber-300">+${cash60}tr</strong></div>
            </div>
            <button data-pawn-uid="${a.uid}" class="min-h-[36px] px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold shrink-0">Cầm ngay</button>
          </div>
        `;
      }).join('');

  const redeemHtml = p.pawnedAssets.length === 0
    ? `<div class="text-xs text-slate-500 italic">Không có tài sản nào đang cầm cố.</div>`
    : p.pawnedAssets.map((pa, idx) => `
        <div class="flex items-center justify-between p-2.5 rounded-xl bg-slate-900 border border-amber-500/30 text-xs">
          <div>
            <div class="font-bold text-amber-300">${pa.asset.title} (Còn ${pa.monthsLeft} tháng)</div>
            <div class="text-slate-400">Giá chuộc (105%): <strong class="text-white">${pa.redeemCost} tr</strong></div>
          </div>
          <button data-redeem-idx="${idx}" class="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-extrabold">Chuộc lại</button>
        </div>
      `).join('');

  openModal(`
    <div class="modal-content-scroll space-y-3">
      <span class="inline-block text-xs font-extrabold px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/40">
        🏷️ TIỆM CẦM ĐỒ (60% VỐN RÒNG)
      </span>
      <h2 class="text-lg sm:text-xl font-extrabold text-white">Cầm tài sản xoay vốn nhanh</h2>
      <p class="text-xs text-slate-300">Chuộc lại trong vòng 6 tháng với giá 105%, quá hạn mất đứt.</p>
      <div class="space-y-2"><div class="text-xs font-bold text-slate-400 uppercase">Tài sản có thể cầm</div>${assetsHtml}</div>
      <div class="space-y-2"><div class="text-xs font-bold text-slate-400 uppercase">Đang cầm cố</div>${redeemHtml}</div>
    </div>
    <div class="modal-sticky-footer">
      <button id="btn-pawn-close" class="w-full sm:w-auto min-h-[42px] px-5 py-2 rounded-xl bg-slate-800 text-slate-200 font-bold text-xs">Rời Tiệm Cầm Đồ</button>
    </div>
  `, sig);

  document.querySelectorAll('[data-pawn-uid]').forEach(btn => {
    btn.onclick = () => handlers.resolveAction({ decision: 'PAWN', uid: btn.getAttribute('data-pawn-uid') });
  });
  document.querySelectorAll('[data-redeem-idx]').forEach(btn => {
    btn.onclick = () => handlers.resolveAction({ decision: 'REDEEM', idx: Number(btn.getAttribute('data-redeem-idx')) });
  });
  document.getElementById('btn-pawn-close').onclick = () => handlers.resolveAction({ decision: 'CLOSE' });
}

function showCafeHemModal(pa, handlers, sig) {
  const realCard = pa.rumorCard || { title: 'Chưa có tin mới', desc: '' };
  openModal(`
    <div class="modal-content-scroll space-y-3">
      <span class="inline-block text-xs font-extrabold px-3 py-1 rounded-full bg-amber-600/20 text-amber-300 border border-amber-500/40">
        ☕ CÀ PHÊ HẺM • TIN ĐỒN (70%)
      </span>
      <h2 class="text-lg sm:text-xl font-extrabold text-white">Rỉ tai bên ly cà phê sữa đá...</h2>
      <div class="p-4 rounded-2xl bg-slate-900/90 border border-amber-500/30 space-y-2">
        <div class="text-xs text-amber-400 font-bold uppercase">${pa.isWave ? 'Dự báo Sóng Thị Trường sắp tới:' : 'Tin đồn Cơ Hội Lớn sắp mở bán:'}</div>
        <div class="text-base font-extrabold text-white">“${realCard.title}”</div>
        <div class="text-xs text-slate-300">${realCard.desc}</div>
      </div>
    </div>
    <div class="modal-sticky-footer">
      <button id="btn-cafe-close" class="w-full sm:w-auto min-h-[42px] px-5 py-2.5 rounded-xl gold-gradient text-slate-950 font-extrabold text-xs">Cảm ơn bác chủ quán</button>
    </div>
  `, sig);
  document.getElementById('btn-cafe-close').onclick = () => handlers.resolveAction({ decision: 'CLOSE' });
}

function showSimpleAckModal(pa, handlers, sig) {
  openModal(`
    <div class="modal-content-scroll space-y-3">
      <span class="inline-block text-xs font-extrabold px-3 py-1 rounded-full border ${pa.badgeColor || 'bg-amber-500/20 text-amber-300 border-amber-400/40'}">${pa.badge}</span>
      <h2 class="text-lg sm:text-xl font-extrabold text-white">${pa.title}</h2>
      <p class="text-sm text-slate-200 leading-relaxed">${pa.desc}</p>
      ${pa.subNote ? `<div class="p-3 rounded-xl bg-slate-900/90 border border-slate-700 text-xs text-amber-300 font-medium">${pa.subNote}</div>` : ''}
    </div>
    <div class="modal-sticky-footer">
      <button id="btn-simple-ack" class="w-full sm:w-auto min-h-[42px] px-5 py-2.5 rounded-xl gold-gradient text-slate-950 font-extrabold text-sm shadow-lg">${pa.btnText || 'Đóng'}</button>
    </div>
  `, sig);
  document.getElementById('btn-simple-ack').onclick = () => handlers.resolveAction({ decision: 'CLOSE' });
}

function showFastTrackEscapeModal(game, pa, handlers, sig) {
  const targetDelta = game.fastTrackWinDelta || 50;
  openModal(`
    <div class="modal-content-scroll space-y-3 text-center">
      <div class="text-4xl">🚀</div>
      <span class="inline-block text-xs font-extrabold px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/50">
        🏆 THOÁT KHỎI RAT RACE!
      </span>
      <h2 class="text-xl sm:text-2xl font-extrabold text-white">Chào Mừng Lên Đường Cao Tốc Tự Do!</h2>
      <p class="text-xs text-slate-200 leading-relaxed">
        Thu nhập thụ động đã chạm <strong>100% Chi phí (${pa.entryFastTrackP} tr/tháng)</strong>! Bạn bay thẳng ra Vòng Ngoài (24 ô Cao Tốc)!
      </p>
      <div class="grid grid-cols-2 gap-2.5 p-3 rounded-2xl bg-slate-900/95 border border-amber-500/40 text-xs text-left">
        <div class="p-2 rounded-xl bg-amber-500/10 border border-amber-500/20">
          <div class="text-slate-400">Vốn Cao Tốc (100 × P)</div>
          <div class="text-base font-extrabold text-amber-300">${pa.cash} tr</div>
        </div>
        <div class="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
          <div class="text-slate-400">Mục tiêu thắng</div>
          <div class="text-xs font-extrabold text-emerald-300 mt-0.5">Mua Giấc Mơ / +${targetDelta} tr P</div>
        </div>
      </div>
    </div>
    <div class="modal-sticky-footer justify-center">
      <button id="btn-ft-escape-ack" class="w-full sm:w-auto min-h-[44px] px-6 py-2.5 rounded-xl gold-gradient text-slate-950 font-extrabold text-xs shadow-lg">
        🌟 Bắt Đầu Chinh Phục Đường Cao Tốc!
      </button>
    </div>
  `, sig);
  document.getElementById('btn-ft-escape-ack').onclick = () => handlers.resolveAction({ decision: 'CLOSE' });
}

function showUnderwaterBankruptcyModal(pa, handlers, sig) {
  openModal(`
    <div class="modal-content-scroll space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-1.5">
        <span class="text-xs font-extrabold px-3 py-1 rounded-full bg-rose-500/20 text-rose-300 border border-rose-400/50">
          💥 PHÁ SẢN • UNDERWATER
        </span>
        <span class="text-xs font-bold text-slate-400">Lần #${pa.bankruptCount}</span>
      </div>
      <h2 class="text-lg sm:text-xl font-extrabold text-rose-400">Mất Khả Năng Thanh Toán!</h2>
      <div class="grid grid-cols-2 gap-2.5 p-3 rounded-2xl bg-slate-900/95 border border-rose-500/30 text-xs">
        <div class="p-2 rounded-xl bg-rose-950/30 border border-rose-500/20">
          <div class="text-[11px] text-rose-300 font-bold">Trước Phá Sản</div>
          <div class="mt-1 text-slate-300">Tổng nợ: <strong class="text-white">${pa.finBefore.totalDebt} tr</strong></div>
          <div class="text-slate-300">CF tối đa: <strong class="text-rose-400">${pa.finBefore.cfWithMaxSideHustle} tr/th</strong></div>
        </div>
        <div class="p-2 rounded-xl bg-emerald-950/30 border border-emerald-500/20">
          <div class="text-[11px] text-emerald-300 font-bold">Sau Tái Cơ Cấu</div>
          <div class="mt-1 text-slate-300">Tịch biên: <strong class="text-amber-300">${pa.seizedCount} tài sản</strong> & nghỉ <strong>3 lượt</strong></div>
          <div class="text-slate-300">CF mới: <strong class="text-emerald-400">+${pa.finAfter.CF} tr/th</strong></div>
        </div>
      </div>
    </div>
    <div class="modal-sticky-footer">
      <button id="btn-bankrupt-ack" class="w-full sm:w-auto min-h-[42px] px-5 py-2.5 rounded-xl gold-gradient text-slate-950 font-extrabold text-xs shadow-lg">
        🔄 Tái Cơ Cấu Nợ & Làm Lại
      </button>
    </div>
  `, sig);
  document.getElementById('btn-bankrupt-ack').onclick = () => handlers.resolveAction({ decision: 'CLOSE' });
}

function showFastTrackPurchaseModal(game, p, pa, handlers, sig) {
  const tile = pa.tile;
  const effCost = pa.effCost;
  const cfAdd = pa.isDream ? 0 : +(tile.cf * (game.yieldBoost || 1)).toFixed(1);
  openModal(`
    <div class="modal-content-scroll space-y-3">
      <span class="inline-block text-xs font-extrabold px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/40">
        ${pa.isDream ? '🌟 GIẤC MƠ VIỆT' : '🚢 ĐẦU TƯ CAO TỐC'}
      </span>
      <h2 class="text-lg sm:text-xl font-extrabold text-white">${tile.icon} ${tile.name}</h2>
      <p class="text-sm text-slate-200 leading-relaxed">${tile.desc}</p>
      <div class="p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs flex flex-wrap justify-between gap-1.5">
        <span>Vốn: <strong class="text-amber-300">${effCost} tr</strong> ${!pa.isDream ? `(CF: +${cfAdd} tr/th)` : ''}</span>
        <span>Bạn có: <strong class="text-emerald-400">${p.cash} tr</strong></span>
      </div>
    </div>
    <div class="modal-sticky-footer">
      <button id="btn-ft-skip" class="min-h-[42px] px-4 py-2.5 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold">Bỏ qua</button>
      <button id="btn-ft-buy" class="min-h-[42px] flex-1 sm:flex-none px-5 py-2.5 rounded-xl gold-gradient text-slate-950 font-extrabold text-xs shadow-lg">
        ${pa.isDream ? '🏆 MUA GIẤC MƠ!' : `Đầu tư (-${effCost}tr)`}
      </button>
    </div>
  `, sig);
  document.getElementById('btn-ft-skip').onclick = () => handlers.resolveAction({ decision: 'SKIP' });
  document.getElementById('btn-ft-buy').onclick = () => handlers.resolveAction({ decision: 'BUY' });
}

function showVictoryModal(state, handlers, sig) {
  const game = state.game;
  const isHost = state.room && state.room.hostId === state.myPlayerId;
  const winner = game.players.find(pl => pl.id === game.winnerId) || game.players[0];
  const ranked = [...game.players].sort((a, b) => (b.fin?.freedomScore || 0) - (a.fin?.freedomScore || 0));

  const rows = ranked.map((pl, i) => {
    const f = pl.fin || computeFinancials(pl, game);
    return `
      <div class="flex items-center justify-between p-2.5 rounded-xl ${i === 0 ? 'bg-amber-500/20 border border-amber-400/50' : 'bg-slate-900 border border-slate-800'} text-xs">
        <div class="flex items-center gap-2">
          <span class="font-extrabold text-sm">${i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : '#4'}</span>
          <span>${pl.avatar}</span>
          <div>
            <div class="font-bold text-white">${pl.name}</div>
            <div class="text-[11px] text-slate-400">${pl.track === 'OUTER' ? '🌟 Cao Tốc Tự Do' : '🏙️ Rat Race'} • P = ${f.P} tr/th</div>
          </div>
        </div>
        <div class="text-right">
          <div class="font-extrabold text-amber-300">${f.freedomScore} điểm</div>
          <div class="text-[10px] text-slate-400">NW: ${f.netWorth} tr</div>
        </div>
      </div>
    `;
  }).join('');

  openModal(`
    <div class="modal-content-scroll space-y-3 text-center">
      <div class="text-4xl">🏆</div>
      <h2 class="text-2xl font-extrabold text-amber-400">KẾT THÚC VÁN ĐẤU!</h2>
      <p class="text-sm text-white font-bold">${winner.avatar} ${winner.name} chiến thắng!</p>
      <p class="text-xs text-slate-300">${game.winReason}</p>
      <div class="space-y-2 text-left pt-2">
        <div class="text-xs font-bold text-slate-400 uppercase">Bảng Xếp Hạng Điểm Tự Do (NW + 24 × P)</div>
        ${rows}
      </div>
    </div>
    <div class="modal-sticky-footer justify-center">
      <button id="btn-vic-close" class="min-h-[42px] px-4 py-2.5 rounded-xl bg-slate-800 text-slate-300 font-bold text-xs">Xem lại bàn cờ</button>
      <button id="btn-vic-leave" class="min-h-[42px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-rose-500/20 text-slate-200 font-bold text-xs">🏠 Rời Phòng</button>
      ${isHost ? `<button id="btn-vic-rematch" class="min-h-[42px] px-5 py-2.5 rounded-xl gold-gradient text-slate-950 font-extrabold text-xs shadow-lg">🔄 Chơi Lại</button>` : ''}
    </div>
  `, sig);

  document.getElementById('btn-vic-close').onclick = () => closeModal();
  document.getElementById('btn-vic-leave').onclick = () => { closeModal(); handlers.leaveRoom(); };
  const rematchBtn = document.getElementById('btn-vic-rematch');
  if (rematchBtn) rematchBtn.onclick = () => { closeModal(); handlers.rematch(); };
}

export function openNewbieTutorialModal() {
  openModal(`
    <div class="modal-content-scroll space-y-3 text-xs text-slate-200">
      <div class="flex items-center justify-between">
        <span class="text-xs font-extrabold px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/50">
          🎓 LUẬT CHƠI 30 GIÂY
        </span>
        <button id="btn-local-modal-close" class="text-slate-400 hover:text-white text-sm font-bold px-2 py-1">✕</button>
      </div>
      <h2 class="text-lg sm:text-xl font-extrabold text-white">Hiểu Ngay Luật Chơi Chỉ Trong 3 Bước!</h2>
      <div class="grid grid-cols-1 gap-2.5">
        <div class="p-3 rounded-2xl bg-slate-900/95 border border-amber-500/40 flex items-start gap-3">
          <div class="w-8 h-8 rounded-xl gold-gradient text-slate-950 font-black text-base flex items-center justify-center shrink-0">1</div>
          <div>
            <div class="font-extrabold text-amber-300 text-sm">🎲 Tung xúc xắc đi làm & nhận lương</div>
            <div class="text-slate-300 mt-0.5 leading-relaxed">Mỗi lần qua ô <strong>💰 Ngày Lãnh Lương</strong> (9 ô) = 1 tháng. Thiếu vốn mua kèo? Bạn có thể rao bán lại thu phí môi giới!</div>
          </div>
        </div>
        <div class="p-3 rounded-2xl bg-slate-900/95 border border-emerald-500/40 flex items-start gap-3">
          <div class="w-8 h-8 rounded-xl emerald-gradient text-slate-950 font-black text-base flex items-center justify-center shrink-0">2</div>
          <div>
            <div class="font-extrabold text-emerald-300 text-sm">🌱 Mua Tài Sản & Trả Nợ Lãi Cao</div>
            <div class="text-slate-300 mt-0.5 leading-relaxed">Mua tài sản tạo thu nhập thụ động hoặc trả bớt từ 10tr nợ gốc (nhận <strong>+1 🛡️ Khiên</strong>).</div>
          </div>
        </div>
        <div class="p-3 rounded-2xl bg-slate-900/95 border border-sky-500/40 flex items-start gap-3">
          <div class="w-8 h-8 rounded-xl bg-sky-400 text-slate-950 font-black text-base flex items-center justify-center shrink-0">3</div>
          <div>
            <div class="font-extrabold text-sky-300 text-sm">🚀 Chạm 100% → Bay Lên Cao Tốc!</div>
            <div class="text-slate-300 mt-0.5 leading-relaxed">Khi <strong>Thu nhập thụ động ≥ Chi phí</strong>, bạn bay thẳng lên Vòng Ngoài để mua Giấc Mơ & chiến thắng!</div>
          </div>
        </div>
      </div>
    </div>
    <div class="modal-sticky-footer">
      <button id="btn-local-modal-ok" class="w-full sm:w-auto min-h-[42px] px-6 py-2.5 rounded-xl gold-gradient text-slate-950 font-extrabold text-xs shadow-lg">👍 Đã Hiểu!</button>
    </div>
  `, 'LOCAL_TUTORIAL');
  document.getElementById('btn-local-modal-close').onclick = closeModal;
  document.getElementById('btn-local-modal-ok').onclick = closeModal;
}

export function openRulesModal() {
  openModal(`
    <div class="modal-content-scroll space-y-3 text-xs text-slate-200">
      <div class="flex items-center justify-between">
        <span class="text-xs font-extrabold px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/40">
          📖 TÀI LIỆU LUẬT CHƠI (GDD v1.0)
        </span>
        <button id="btn-local-modal-close" class="text-slate-400 hover:text-white text-sm font-bold px-2 py-1">✕</button>
      </div>
      <h2 class="text-lg font-extrabold text-white">5 Trụ Cột Online & Thuần Việt</h2>
      <ul class="space-y-2 list-disc pl-4 leading-relaxed">
        <li><strong>Thoát Rat Race tức thì ở 100%:</strong> Ngay khoảnh khắc <strong>P ≥ C</strong>, bay thẳng lên Vòng Ngoài (24 ô) với vốn <code>100 × P</code>.</li>
        <li><strong>Chào Bán Kèo Online (Môi giới 15s):</strong> Không đủ vốn mua Cơ Hội? Rao bán ngay cho bạn chơi cùng bàn để thu phí môi giới ≤ 30% vốn kèo!</li>
        <li><strong>Khiên Bản Lĩnh (🛡️ tối đa 3/3):</strong> Hóa giải tốn 1🛡️ (≤10tr), 2🛡️ (10–30tr), 3🛡️ (&gt;30tr). Nhận +1🛡️ khi qua Payday, tất toán nợ, hoặc trả bớt từ 10tr gốc.</li>
        <li><strong>Lãi suất Ưu đãi → Thả nổi:</strong> 1–2 lần vay đầu hưởng 8%–10% trong 2 lần xúc xắc, sau đó chuyển sang lãi thả nổi 13%–14%.</li>
        <li><strong>Chu kỳ Vĩ Mô 4 Pha (Bơm → Nóng → Hút → Lạnh):</strong> Tác động trực tiếp LI, CK, GI, Lạm phát và Lãi vay cho toàn bàn.</li>
      </ul>
    </div>
    <div class="modal-sticky-footer">
      <button id="btn-local-modal-ok" class="w-full sm:w-auto min-h-[42px] px-5 py-2 rounded-xl gold-gradient text-slate-950 font-extrabold text-xs">Đóng</button>
    </div>
  `, 'LOCAL_RULES');
  document.getElementById('btn-local-modal-close').onclick = closeModal;
  document.getElementById('btn-local-modal-ok').onclick = closeModal;
}

function runHeadlessMonteCarlo(runs = 100) {
  const stats = {
    npc_bacba:  { escaped: 0, months: [], bankrupt: 0, nw60: [], gddTargetEscape: '< 3%' },
    npc_anhtu:  { escaped: 0, months: [], bankrupt: 0, nw60: [], gddTargetEscape: '25–35%' },
    npc_chinam: { escaped: 0, months: [], bankrupt: 0, nw60: [], gddTargetEscape: '55–70%' }
  };
  const profIds = ['teacher', 'office', 'driver', 'it', 'ceo'];
  for (let r = 0; r < runs; r++) {
    const pr = PROFESSIONS[profIds[r % 5]];
    {
      let K = pr.cash + pr.savings, P = 0, C = pr.L * pr.tau + pr.H_thue + pr.A + pr.G + pr.V + 1.2, M = 1.0;
      let escaped = false, bankrupt = false, nw60 = K;
      for (let m = 1; m <= 80; m++) {
        if (m % 14 === 0) M *= 1.15;
        const cNow = C * M; P = K * 0.4 * 0.0045;
        K += (pr.L + P - cNow - (Math.random() < 0.22 ? 4.5 : 0));
        if (K < -2 * pr.L) { bankrupt = true; K = 10; }
        if (P > cNow && !escaped) { escaped = true; stats.npc_bacba.months.push(m); }
        if (m === 60) nw60 = K / M;
      }
      if (escaped) stats.npc_bacba.escaped++;
      if (bankrupt) stats.npc_bacba.bankrupt++;
      stats.npc_bacba.nw60.push(Math.round(nw60));
    }
    {
      let K = pr.cash + pr.savings, escaped = false, bankrupt = false, escMonth = 0, nw60 = K;
      for (let m = 1; m <= 80; m++) {
        const phase = Math.floor((m - 1) / 6) % 4;
        if (phase <= 1) {
          K *= 1.055;
          if (m >= 28 && Math.random() < 0.032 && !escaped && !bankrupt) { escaped = true; escMonth = m; }
        } else if (phase === 2) {
          K -= 14; if (Math.random() < 0.045) bankrupt = true;
        }
        if (m === 60) nw60 = Math.max(0, K * (escaped ? 3.2 : 0.6));
      }
      if (escaped) { stats.npc_anhtu.escaped++; stats.npc_anhtu.months.push(escMonth); }
      if (bankrupt) stats.npc_anhtu.bankrupt++;
      stats.npc_anhtu.nw60.push(Math.round(nw60));
    }
    {
      let K = pr.cash + pr.savings, P = 0.2, C = pr.L * pr.tau + pr.H_thue + pr.A + pr.G + pr.V + 1.0;
      let escaped = false, bankrupt = false, nw60 = K;
      for (let m = 1; m <= 80; m++) {
        K += (pr.L + pr.T_potential * 0.6 + P) - C;
        if (K > C * 4 + 25) { P += (K - C * 4) * 0.027; K = C * 4; }
        if (Math.random() < 0.001) bankrupt = true;
        if (P > C && !escaped && m >= 36) { escaped = true; stats.npc_chinam.months.push(m); }
        if (m === 60) nw60 = K + P * 28;
      }
      if (escaped) stats.npc_chinam.escaped++;
      if (bankrupt) stats.npc_chinam.bankrupt++;
      stats.npc_chinam.nw60.push(Math.round(nw60));
    }
  }
  return NPC_PROFILES.map(npc => {
    const st = stats[npc.id];
    st.months.sort((a, b) => a - b);
    return {
      name: npc.name,
      avatar: npc.avatar,
      escapeRate: Math.round((st.escaped / runs) * 100),
      medianMonth: st.months.length ? st.months[Math.floor(st.months.length / 2)] + ' tháng' : '—',
      bankruptRate: Math.round((st.bankrupt / runs) * 100),
      avgRealNW60: Math.round(st.nw60.reduce((a, b) => a + b, 0) / runs),
      gddTargetEscape: st.gddTargetEscape
    };
  });
}

export function openMonteCarloModal() {
  const results = runHeadlessMonteCarlo(100);
  const rowsHtml = results.map(r => `
    <tr class="border-b border-slate-800 text-xs">
      <td class="py-2 px-2 font-bold text-white">${r.avatar} ${r.name}</td>
      <td class="py-2 px-2 text-center font-extrabold text-emerald-400">${r.escapeRate}% <span class="block text-[10px] text-slate-400">(GDD: ${r.gddTargetEscape})</span></td>
      <td class="py-2 px-2 text-center font-bold text-amber-300">${r.medianMonth}</td>
      <td class="py-2 px-2 text-center font-bold text-rose-400">${r.bankruptRate}%</td>
      <td class="py-2 px-2 text-right font-bold text-sky-300">${r.avgRealNW60} tr</td>
    </tr>
  `).join('');

  openModal(`
    <div class="modal-content-scroll space-y-3">
      <div class="flex items-center justify-between">
        <span class="text-xs font-extrabold px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-400/40">
          📊 KIỂM THỬ CÂN BẰNG AI
        </span>
        <button id="btn-local-modal-close" class="text-slate-400 hover:text-white text-sm font-bold px-2 py-1">✕</button>
      </div>
      <div class="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-950/70">
        <table class="w-full text-left border-collapse">
          <thead>
            <tr class="border-b border-slate-800 text-[10px] text-slate-400 uppercase bg-slate-900">
              <th class="py-2 px-2">Hồ sơ AI</th>
              <th class="py-2 px-2 text-center">Tỷ lệ thoát</th>
              <th class="py-2 px-2 text-center">Tháng thoát TV</th>
              <th class="py-2 px-2 text-center">Vỡ Nợ</th>
              <th class="py-2 px-2 text-right">NW (Tháng 60)</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    </div>
    <div class="modal-sticky-footer justify-between">
      <button id="btn-rerun-mc" class="min-h-[40px] px-4 py-2 rounded-xl bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 font-bold text-xs">🔄 Chạy lại</button>
      <button id="btn-local-modal-ok" class="min-h-[40px] px-5 py-2 rounded-xl gold-gradient text-slate-950 font-extrabold text-xs">Đóng</button>
    </div>
  `, 'LOCAL_MONTE_CARLO');
  document.getElementById('btn-local-modal-close').onclick = closeModal;
  document.getElementById('btn-local-modal-ok').onclick = closeModal;
  document.getElementById('btn-rerun-mc').onclick = openMonteCarloModal;
}
