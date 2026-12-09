// Dữ liệu gốc GDD v1.0 — "VÒNG XOÁY ĐỒNG TIỀN 3D" (Dùng chung cho Server & Client)

export const PLAYER_COLORS = [0x38bdf8, 0xfacc15, 0xf97316, 0xec4899];

export const REACTION_EMOJIS = ['🔥', '😂', '😭', '🚀', '💰', '🛡️'];

export const QUICK_CHATS = [
  'Chốt kèo đi bạn ơi!',
  'Dính Du thuyền 35 củ rồi 😭',
  'Pha Hút rồi, ôm tiền mặt thôi!',
  'Chúc mừng lên Cao Tốc 🚀',
  'Ngon quá, xin 1 slot ké!',
  'Đang kẹt tiền, ai mua giùm kèo với!',
  'Tới lượt rồi kìa 🎲',
  'Trả nợ thẻ tín dụng 20% gấp!'
];

export const PROFESSIONS = {
  teacher: {
    id: 'teacher',
    name: 'Giáo viên',
    difficulty: '⭐ Dễ thoát nhất (Nợ ít Q = 1,4 tr/th • C = 8,8 tr/th)',
    escapeTargetNote: 'Vay mua máy tính 8% + Thẻ tín dụng 20% • Sạch nợ giảm C còn 7,4 tr/th',
    icon: '📚',
    color: 0xf43f5e,
    L: 12.5,
    tau: 0.105,
    H_thue: 2.5,
    A: 2.8,
    G: 0.8,
    V: 0.0,
    initDebts: [
      { id: 'debt_tbike', name: 'Vay mua Máy tính & Xe máy dạy học (Lãi 8%)', principal: 10.0, monthly: 0.8, rate: 0.08, monthsLeft: 18, type: 'installment' },
      { id: 'debt_tcc', name: 'Dư nợ Thẻ tín dụng tiêu dùng (Lãi 20%)', principal: 3.0, monthly: 0.6, rate: 0.20, monthsLeft: 999, type: 'credit_card' }
    ],
    beta: 0.8,
    cash: 15.0,
    savings: 18.0,
    T_potential: 3.0,
    T_desc: 'Dạy thêm & luyện thi (+3,0 tr/tháng)',
    banLinh: 3,
    passiveName: 'Biên chế ổn định & Uy tín nhà giáo',
    passiveDesc: 'Chi phí sinh hoạt thấp nhất (chỉ cần P > 8,8 tr/tháng là thoát!). Đặc quyền nghề Giáo viên: Nhận cơ hội Mở Lớp Luyện Thi & Sách Tham Khảo sinh lời cao; lãi vay thế chấp giảm -0,1%/tháng.',
    weaknessDesc: 'Thẻ tín dụng lãi suất 20% ăn mòn lương nếu không tất toán sớm.'
  },
  office: {
    id: 'office',
    name: 'Nhân viên văn phòng',
    difficulty: '⭐⭐ Chuẩn (Nợ máy tính 8,5% + Thẻ TD 20% → Q = 3,3 tr/th)',
    escapeTargetNote: 'Tất toán Thẻ tín dụng (20%) & Máy tính (8,5%) giúp C giảm từ 14,5 xuống 11,2 tr/th',
    icon: '👔',
    color: 0x38bdf8,
    L: 18.5,
    tau: 0.105,
    H_thue: 4.5,
    A: 4.0,
    G: 0.8,
    V: 0.0,
    initDebts: [
      { id: 'debt_bike', name: 'Vay mua Máy tính Laptop & Xe ga (Lãi 8,5%)', principal: 20.0, monthly: 1.7, rate: 0.085, monthsLeft: 20, type: 'installment' },
      { id: 'debt_cc', name: 'Dư nợ Thẻ tín dụng (Lãi 20%)', principal: 8.0, monthly: 1.6, rate: 0.20, monthsLeft: 999, type: 'credit_card' }
    ],
    beta: 1.0,
    cash: 16.0,
    savings: 20.0,
    T_potential: 4.0,
    T_desc: 'Nhận kèo freelance & tư vấn (+4,0 tr/tháng)',
    banLinh: 2,
    passiveName: 'Mạng lưới đồng nghiệp công sở',
    passiveDesc: 'Mỗi 8 tháng nhận thưởng sáng kiến +2,5 tr. Đặc quyền nghề Văn phòng: Bắt gặp cơ hội Cơm Trưa Văn Phòng & Căn Hộ Dịch Vụ Cho Thuê Lại (Sublease) dòng tiền đều đặn.',
    weaknessDesc: 'Hay đi "chữa lành" Đà Lạt, đám cưới bạn thân và gánh lãi thẻ tín dụng 20%.'
  },
  driver: {
    id: 'driver',
    name: 'Tài xế công nghệ',
    difficulty: '⭐⭐⭐ Trung bình (Nợ trả góp xe 10% + Thẻ 20% → Q = 3,3 tr/th)',
    escapeTargetNote: 'Tất toán nợ xe trả góp (10%) & Thẻ (20%) giúp C giảm từ 13,9 xuống 10,6 tr/th',
    icon: '🛵',
    color: 0x10b981,
    L: 17.5,
    tau: 0.04,
    H_thue: 3.5,
    A: 3.8,
    G: 0.8,
    V: 1.8,
    initDebts: [
      { id: 'debt_appbike', name: 'Vay mua Xe chạy App trả góp (Lãi 10%)', principal: 25.0, monthly: 2.5, rate: 0.10, monthsLeft: 20, type: 'installment' },
      { id: 'debt_driver_cc', name: 'Thẻ tín dụng / Vay điện thoại (Lãi 20%)', principal: 4.0, monthly: 0.8, rate: 0.20, monthsLeft: 999, type: 'credit_card' }
    ],
    beta: 0.0,
    cash: 12.0,
    savings: 10.0,
    T_potential: 5.0,
    T_desc: 'Cày cuốc giờ cao điểm & ca đêm (+5,0 tr/tháng)',
    banLinh: 2,
    passiveName: 'Thông thuộc đường phố & Giờ giấc tự do',
    passiveDesc: 'Mỗi 6 tháng được tung lại xúc xắc 1 lần; tháng Tết nhân đôi T. Đặc quyền nghề Tài xế: Cơ hội Đội Xe Giao Hàng Nhanh & Trạm Sửa Xe Đường Phố tỷ suất lợi nhuận cực cao.',
    weaknessDesc: 'Rủi ro đường phố (ngập nước, hư xe) và không có bảo hiểm y tế công ty.'
  },
  it: {
    id: 'it',
    name: 'Kỹ sư IT',
    difficulty: '⭐⭐⭐⭐ Khó — Nợ Máy Tính 9%, Ô Tô 10%, Thẻ TD 20% (Q = 10,7 tr/th)',
    escapeTargetNote: 'Dập nợ Thẻ TD (20%), Máy tính (9%) & Ô tô (10%) giúp C giảm từ 29,2 xuống 18,5 tr/th!',
    icon: '💻',
    color: 0xa855f7,
    L: 35.0,
    tau: 0.16,
    H_thue: 6.0,
    A: 5.5,
    G: 1.4,
    V: 0.0,
    initDebts: [
      { id: 'debt_itgear', name: 'Vay mua Dàn Máy tính Mac Studio & Rig (Lãi 9%)', principal: 30.0, monthly: 2.7, rate: 0.09, monthsLeft: 24, type: 'installment' },
      { id: 'debt_itloan', name: 'Vay mua Ô tô trả góp (Lãi 10%)', principal: 40.0, monthly: 4.0, rate: 0.10, monthsLeft: 30, type: 'installment' },
      { id: 'debt_itcc', name: 'Dư nợ Thẻ tín dụng Platinum (Lãi 20%)', principal: 20.0, monthly: 4.0, rate: 0.20, monthsLeft: 999, type: 'credit_card' }
    ],
    beta: 1.2,
    cash: 18.0,
    savings: 16.0,
    T_potential: 7.5,
    T_desc: 'Nhận dự án Outsource phần mềm quốc tế (+7,5 tr/tháng)',
    banLinh: 1,
    passiveName: 'Đòn bẩy Công Nghệ & SaaS',
    passiveDesc: 'Ô Nhảy Việc nhận ngay 1 tháng lương trợ cấp. Đặc quyền Kỹ sư IT: Mở khóa cơ hội Viết App SaaS / AI Micro-tool và Thâu tóm Công ty Phần mềm với tỷ suất sinh lời vượt trội!',
    weaknessDesc: 'Gánh lãi Thẻ tín dụng 20%, Vay mua ô tô trả góp 10% và Vay mua máy tính 9% ngốn 10,7 tr/tháng!'
  },
  ceo: {
    id: 'ceo',
    name: 'CEO / Giám đốc điều hành',
    difficulty: '⭐⭐⭐⭐⭐ Cực Khó — Nợ Nhà 10%, Ô Tô 10%, Thẻ TD 20% (Q = 31,8 tr/th)',
    escapeTargetNote: 'Trả lãi Q = 31,8 tr/th! Tất toán Thẻ TD (20%), Ô tô (10%), Nhà (10%) giảm C từ 61,3 xuống 29,5 tr/th',
    icon: '👑',
    color: 0xf59e0b,
    L: 68.0,
    tau: 0.20,
    H_thue: 6.5,
    A: 6.0,
    G: 2.0,
    V: 1.4,
    initDebts: [
      { id: 'debt_ceohouse', name: 'Vay mua Nhà Biệt thự trả góp (Lãi 10%)', principal: 140.0, monthly: 14.0, rate: 0.10, monthsLeft: 36, type: 'installment' },
      { id: 'debt_ceocar', name: 'Vay mua Ô tô sang trả góp (Lãi 10%)', principal: 80.0, monthly: 8.0, rate: 0.10, monthsLeft: 36, type: 'installment' },
      { id: 'debt_ceocc', name: 'Dư nợ Thẻ tín dụng Signature VIP (Lãi 20%)', principal: 40.0, monthly: 8.0, rate: 0.20, monthsLeft: 999, type: 'credit_card' },
      { id: 'debt_ceoclub', name: 'Vay mua Hệ thống Máy tính & Thiết bị VP (Lãi 9%)', principal: 20.0, monthly: 1.8, rate: 0.09, monthsLeft: 24, type: 'installment' }
    ],
    beta: 1.2,
    cash: 35.0,
    savings: 30.0,
    T_potential: 12.0,
    T_desc: 'Tư vấn chiến lược HĐQT & M&A (+12,0 tr/tháng)',
    banLinh: 1,
    passiveName: 'Đặc Quyền M&A & Tái Cấu Trúc Nợ',
    passiveDesc: 'Chiết khấu 10% vốn tự có khi mua Cơ Hội Lớn. Đặc quyền CEO: Tiếp cận các thương vụ M&A Doanh Nghiệp & Trung Tâm Logistics tạo dòng tiền lớn, và ưu tiên tất toán Thẻ tín dụng 20% trước để giải phóng ngay +8,0 tr/tháng dòng tiền!',
    weaknessDesc: 'Dòng tiền ròng ban đầu mỏng (+6,8 tr/tháng trên mức lương 68 tr) BỞI VÌ gánh Vay mua nhà trả góp 10% (14 tr/th), Vay mua ô tô trả góp 10% (8 tr/th), Thẻ tín dụng 20% (8 tr/th) và Vay máy tính 9% (1,8 tr/th)!'
  }
};

export function getChildConfigForProf(profId) {
  const map = {
    teacher: { monthlyCost: 1.2, birthCost: 3.0,  publicSchoolAdd: 0.5, privateSchoolAdd: 2.0, label: 'Bình dân & Tự kèm con học' },
    driver:  { monthlyCost: 1.6, birthCost: 4.0,  publicSchoolAdd: 0.6, privateSchoolAdd: 2.5, label: 'Tiết kiệm thực tế' },
    office:  { monthlyCost: 2.0, birthCost: 5.0,  publicSchoolAdd: 0.8, privateSchoolAdd: 3.5, label: 'Chuẩn gia đình đô thị' },
    it:      { monthlyCost: 3.5, birthCost: 8.0,  publicSchoolAdd: 1.2, privateSchoolAdd: 5.5, label: 'Dịch vụ cao cấp & Sữa ngoại' },
    ceo:     { monthlyCost: 6.5, birthCost: 15.0, publicSchoolAdd: 2.0, privateSchoolAdd: 9.0, label: 'Bệnh viện Quốc tế VIP & Bảo mẫu riêng' }
  };
  return map[profId] || map.office;
}

export const NPC_PROFILES = [
  {
    id: 'npc_bacba',
    name: 'Bác Ba Ăn Chắc',
    quote: '“Có vàng trong tay, ngủ ngon.”',
    avatar: '🧓',
    color: 0xfacc15,
    profId: 'teacher',
    runwayMin: 9,
    ltvMax: 0.0,
    dscrMin: 0,
    w_cf: 0.2,
    w_g: 0.3,
    w_r: 0.9,
    w_L: 1.0,
    noise: 0.05,
    temptationProb: 0.0,
    strategySummary: 'Không bao giờ vay nợ. Giữ Runway 9 tháng, tiền dư chia 60% mua Vàng SJC & 40% gửi Tiết kiệm.'
  },
  {
    id: 'npc_anhtu',
    name: 'Anh Tư Lướt Sóng',
    quote: '“Đất vùng ven, cứ giữ là lên.”',
    avatar: '🕶️',
    color: 0xf97316,
    profId: 'it',
    runwayMin: 1,
    ltvMax: 0.70,
    dscrMin: -99,
    w_cf: 0.1,
    w_g: 0.7,
    w_r: 0.1,
    w_L: -0.3,
    noise: 0.25,
    temptationProb: 0.60,
    strategySummary: 'Đòn bẩy tối đa LTV 70%, chuộng Đất nền & Cổ phiếu thép/ngân hàng. Chấp nhận Cám Dỗ 60% để lấy le.'
  },
  {
    id: 'npc_chinam',
    name: 'Chị Năm Kiến Tạo',
    quote: '“Mỗi đồng phải đẻ ra đồng.”',
    avatar: '👩‍💼',
    color: 0xec4899,
    profId: 'office',
    runwayMin: 4,
    ltvMax: 0.50,
    dscrMin: 1.5,
    w_cf: 0.6,
    w_g: 0.15,
    w_r: 0.4,
    w_L: 0.3,
    noise: 0.10,
    temptationProb: 0.05,
    strategySummary: 'Dập nợ lãi cao trước, giữ Runway 4 tháng, đầu tư F&B/Dãy trọ có DSCR ≥ 1.5, tái đầu tư 100% thu nhập thụ động.'
  }
];

export const INNER_TRACK_TILES = [
  { idx: 0,  type: 'PAYDAY',      name: 'Ngày Lãnh Lương',     icon: '💰', color: 0x10b981, desc: 'Chốt sổ Thu-Chi 1 tháng & nhận dòng tiền ròng CF. (Chạm vạch P/C = 100% ở bất kỳ đâu sẽ thoát Rat Race ngay lập tức!).' },
  { idx: 1,  type: 'SMALL_DEAL',  name: 'Cơ Hội Nhỏ',          icon: '🌱', color: 0x38bdf8, desc: 'Rút thẻ đầu tư vốn ít (5–60 tr): xe cà phê, cổ phiếu, vàng nhẫn, hụi, bán hàng online.' },
  { idx: 2,  type: 'DOODAD',      name: 'Biến Cố Đời Thường',  icon: '⚡', color: 0xf43f5e, desc: 'Rút thẻ chi tiêu bắt buộc (thiệp cưới, ngập nước, họ hàng mượn tiền) hoặc tin vui.' },
  { idx: 3,  type: 'TRAD_MARKET', name: 'Chợ Truyền Thống',    icon: '🥬', color: 0x22c55e, desc: 'Đi chợ khéo: giảm 20% chi phí Ăn uống & sinh hoạt (A) trong 3 tháng tới.' },
  { idx: 4,  type: 'MARKET_WAVE', name: 'Sóng Thị Trường',     icon: '🌊', color: 0x6366f1, desc: 'Rút thẻ vĩ mô (Bơm/Nóng/Hút/Lạnh), tác động chỉ số Đất, Chứng khoán, Vàng, Lãi suất cho TẤT CẢ.' },
  { idx: 5,  type: 'SMALL_DEAL',  name: 'Cơ Hội Nhỏ',          icon: '🌱', color: 0x38bdf8, desc: 'Rút thẻ đầu tư vốn ít (5–60 tr).' },
  { idx: 6,  type: 'BANK',        name: 'Ngân Hàng',           icon: '🏦', color: 0x0ea5e9, desc: 'Gửi/rút sổ tiết kiệm (0,45%/tháng), vay thế chấp hoặc tất toán nợ xấu.' },
  { idx: 7,  type: 'DOODAD',      name: 'Biến Cố Đời Thường',  icon: '⚡', color: 0xf43f5e, desc: 'Rút thẻ chi tiêu đời thường hoặc áp lực văn hóa.' },
  { idx: 8,  type: 'BIG_DEAL',    name: 'Cơ Hội Lớn',          icon: '🏢', color: 0xf59e0b, desc: 'Rút thẻ đầu tư vốn dày (200–2.000 tr): dãy trọ, đất nền, nhượng quyền, căn hộ.' },

  { idx: 9,  type: 'PAYDAY',      name: 'Ngày Lãnh Lương',     icon: '💰', color: 0x10b981, desc: 'Chốt sổ Thu-Chi 1 tháng. Nhận dòng tiền ròng CF và kiểm tra P > C.' },
  { idx: 10, type: 'TEMPTATION',  name: 'Chạy Đua Sĩ Diện',    icon: '✨', color: 0xec4899, desc: 'Rút thẻ Cám Dỗ: mua tiêu sản "lấy le" hoặc tiêu 1 Bản Lĩnh để từ chối.' },
  { idx: 11, type: 'SMALL_DEAL',  name: 'Cơ Hội Nhỏ',          icon: '🌱', color: 0x38bdf8, desc: 'Rút thẻ đầu tư vốn ít (5–60 tr).' },
  { idx: 12, type: 'GOLD_SHOP',   name: 'Tiệm Vàng SJC',       icon: '🪙', color: 0xeab308, desc: 'Mua/bán vàng nhẫn SJC với chênh lệch ưu đãi giảm còn 1,5% (bình thường 3%).' },
  { idx: 13, type: 'DOODAD',      name: 'Biến Cố Đời Thường',  icon: '⚡', color: 0xf43f5e, desc: 'Rút thẻ chi tiêu bắt buộc hoặc tin vui bất ngờ.' },
  { idx: 14, type: 'MARKET_WAVE', name: 'Sóng Thị Trường',     icon: '🌊', color: 0x6366f1, desc: 'Rút thẻ chu kỳ vĩ mô áp dụng cho tất cả người chơi.' },
  { idx: 15, type: 'BABY',        name: 'Sinh Con',            icon: '👶', color: 0xf472b6, desc: 'Đón thành viên mới (KHÔNG giới hạn số con!): Chi phí viện phí & nuôi con hàng tháng phân hóa theo mức lương từng ngành nghề (Giáo viên +1,2tr/th → CEO +6,5tr/th).' },
  { idx: 16, type: 'SMALL_DEAL',  name: 'Cơ Hội Nhỏ',          icon: '🌱', color: 0x38bdf8, desc: 'Rút thẻ đầu tư vốn ít (5–60 tr).' },
  { idx: 17, type: 'DOODAD',      name: 'Biến Cố Đời Thường',  icon: '⚡', color: 0xf43f5e, desc: 'Rút thẻ chi tiêu đời thường.' },

  { idx: 18, type: 'PAYDAY',      name: 'Ngày Lãnh Lương',     icon: '💰', color: 0x10b981, desc: 'Chốt sổ Thu-Chi 1 tháng. Nhận dòng tiền ròng CF và kiểm tra P > C.' },
  { idx: 19, type: 'CAFE_HEM',    name: 'Cà Phê Hẻm',          icon: '☕', color: 0xa16207, desc: 'Nghe "Tin đồn" (xem trước 1 thẻ Sóng hoặc Cơ Hội Lớn với độ chính xác 70%).' },
  { idx: 20, type: 'BIG_DEAL',    name: 'Cơ Hội Lớn',          icon: '🏢', color: 0xf59e0b, desc: 'Rút thẻ đầu tư vốn dày (200–2.000 tr), hỗ trợ đòn bẩy LTV tối đa 70%.' },
  { idx: 21, type: 'DOODAD',      name: 'Biến Cố Đời Thường',  icon: '⚡', color: 0xf43f5e, desc: 'Rút thẻ chi tiêu đời thường.' },
  { idx: 22, type: 'STOCK_APP',   name: 'Sàn Chứng Khoán',     icon: '📊', color: 0x14b8a6, desc: 'Giao dịch cổ phiếu HOSE với phí ưu đãi chỉ 0,3% (bình thường 1,0%).' },
  { idx: 23, type: 'SMALL_DEAL',  name: 'Cơ Hội Nhỏ',          icon: '🌱', color: 0x38bdf8, desc: 'Rút thẻ đầu tư vốn ít (5–60 tr).' },
  { idx: 24, type: 'MARKET_WAVE', name: 'Sóng Thị Trường',     icon: '🌊', color: 0x6366f1, desc: 'Rút thẻ vĩ mô tác động toàn thị trường.' },
  { idx: 25, type: 'JOB_CHANGE',  name: 'Nhảy Việc / Thất Nghiệp', icon: '💼', color: 0x64748b, desc: 'Trả 1 tháng sinh hoạt phí từ tiền mặt, nghỉ 2 lượt rồi tung 1d6 tìm việc mới (ngoại lệ Giáo viên & IT).' },
  { idx: 26, type: 'DOODAD',      name: 'Biến Cố Đời Thường',  icon: '⚡', color: 0xf43f5e, desc: 'Rút thẻ chi tiêu đời thường.' },

  { idx: 27, type: 'PAYDAY',      name: 'Ngày Lãnh Lương',     icon: '💰', color: 0x10b981, desc: 'Chốt sổ Thu-Chi 1 tháng. Nhận dòng tiền ròng CF và kiểm tra P > C.' },
  { idx: 28, type: 'PAWN_SHOP',   name: 'Tiệm Cầm Đồ',         icon: '🏷️', color: 0xd97706, desc: 'Cầm tài sản nhận ngay 60% thị giá tiền mặt; chuộc lại trong 6 tháng với giá 105%.' },
  { idx: 29, type: 'SMALL_DEAL',  name: 'Cơ Hội Nhỏ',          icon: '🌱', color: 0x38bdf8, desc: 'Rút thẻ đầu tư vốn ít (5–60 tr).' },
  { idx: 30, type: 'DOODAD',      name: 'Biến Cố Đời Thường',  icon: '⚡', color: 0xf43f5e, desc: 'Rút thẻ chi tiêu đời thường.' },
  { idx: 31, type: 'IND_ZONE',    name: 'Khu Công Nghiệp',     icon: '🏭', color: 0x0284c7, desc: 'Tăng ca đột xuất: nhận ngay 0,5 × Lương cứng (L) tiền mặt!' },
  { idx: 32, type: 'TEMPTATION',  name: 'Chạy Đua Sĩ Diện',    icon: '✨', color: 0xec4899, desc: 'Rút thẻ Cám Dỗ: mua tiêu sản "lấy le" hoặc dùng 1 Bản Lĩnh để từ chối.' },
  { idx: 33, type: 'MARKET_WAVE', name: 'Sóng Thị Trường',     icon: '🌊', color: 0x6366f1, desc: 'Rút thẻ vĩ mô tác động toàn thị trường.' },
  { idx: 34, type: 'BIG_DEAL',    name: 'Cơ Hội Lớn',          icon: '🏢', color: 0xf59e0b, desc: 'Rút thẻ đầu tư vốn dày (200–2.000 tr).' },
  { idx: 35, type: 'DOODAD',      name: 'Biến Cố Đời Thường',  icon: '⚡', color: 0xf43f5e, desc: 'Rút thẻ chi tiêu đời thường.' }
];

export const OUTER_TRACK_TILES = [
  { idx: 0,  type: 'FT_INVEST', name: 'Cảng Biển Quốc Tế',           icon: '🚢', color: 0x38bdf8, cost: 1200, cf: 18, desc: 'Đầu tư lớn: Vốn 1.200 tr → Dòng tiền thụ động +18 tr/tháng.' },
  { idx: 1,  type: 'FT_WAVE',   name: 'Sóng Lớn Vĩ Mô',              icon: '🌪️', color: 0x6366f1, desc: 'Nhân quy mô dòng tiền doanh nghiệp trên Cao Tốc (+20% P hiện tại).' },
  { idx: 2,  type: 'FT_INVEST', name: 'Khu Nghỉ Dưỡng Ven Biển',     icon: '🏖️', color: 0x38bdf8, cost: 1800, cf: 26, desc: 'Đầu tư lớn: Vốn 1.800 tr → Dòng tiền thụ động +26 tr/tháng.' },
  { idx: 3,  type: 'FT_HAZARD', name: 'Tai Ương: Đối Tác Quịt Nợ',   icon: '⚠️', color: 0xf43f5e, desc: 'Mất 25% tiền mặt hiện có trên Đường Cao Tốc.' },
  { idx: 4,  type: 'FT_INVEST', name: 'Kho Logistics Tự Động',       icon: '📦', color: 0x38bdf8, cost: 950,  cf: 15, desc: 'Đầu tư lớn: Vốn 950 tr → Dòng tiền thụ động +15 tr/tháng.' },
  { idx: 5,  type: 'FT_DREAM',  name: 'Giấc Mơ: Nhà Vườn Cho Ba Mẹ Ở Quê', icon: '🏡', color: 0xf59e0b, cost: 3000, desc: 'GIẤC MƠ (3.000 tr): Mua trọn mảnh đất rộng và xây nhà vườn an dưỡng cho ba mẹ ở quê → CHIẾN THẮNG!' },

  { idx: 6,  type: 'FT_SCHOLAR',name: 'Quỹ Học Bổng Vùng Cao',       icon: '🎓', color: 0x10b981, cost: 300,  desc: 'Đóng góp từ thiện 300 tr: +150 Điểm Di Sản & được tung 2 xúc xắc trong 3 lượt kế tiếp.' },
  { idx: 7,  type: 'FT_INVEST', name: 'Chuỗi Nhượng Quyền Cà Phê Việt', icon: '☕', color: 0x38bdf8, cost: 1500, cf: 22, desc: 'Đầu tư lớn: Vốn 1.500 tr → Dòng tiền thụ động +22 tr/tháng.' },
  { idx: 8,  type: 'FT_WAVE',   name: 'Sóng Lớn Xuất Khẩu',          icon: '🚀', color: 0x6366f1, desc: 'Thương mại bùng nổ: Nhận ngay 1 tháng thu nhập thụ động P tiền mặt.' },
  { idx: 9,  type: 'FT_HAZARD', name: 'Tai Ương: Truy Thu Thuế & Kiện Tụng', icon: '⚖️', color: 0xf43f5e, desc: 'Phạt hành chính & phí luật sư: Trừ 400 tr tiền mặt.' },
  { idx: 10, type: 'FT_IPO',    name: 'Thương Vụ IPO Sàn HOSE',      icon: '🔔', color: 0xeab308, cost: 600,  desc: 'Đặt 600 tr vào IPO: Tung 1d6, ra 4–6 nhận gấp 3 lần vốn (1.800 tr)!' },
  { idx: 11, type: 'FT_DREAM',  name: 'Giấc Mơ: Quỹ Học Bổng Trẻ Em Nghèo', icon: '🌟', color: 0xf59e0b, cost: 4500, desc: 'GIẤC MƠ (4.500 tr): Sáng lập quỹ giáo dục vĩnh viễn cho trẻ em vùng cao → CHIẾN THẮNG!' },

  { idx: 12, type: 'FT_INVEST', name: 'Căn Hộ Penthouse Ven Sông',   icon: '🌆', color: 0x38bdf8, cost: 2200, cf: 30, desc: 'Đầu tư lớn: Vốn 2.200 tr → Dòng tiền thụ động +30 tr/tháng.' },
  { idx: 13, type: 'FT_WAVE',   name: 'Sóng Lớn Hạ Tầng Quốc Gia',   icon: '🌉', color: 0x6366f1, desc: 'Tất cả dự án trên Cao Tốc tăng dòng tiền thêm +8 tr/tháng.' },
  { idx: 14, type: 'FT_INVEST', name: 'Quỹ Cổ Phiếu Tăng Trưởng',    icon: '📈', color: 0x38bdf8, cost: 1100, cf: 16, desc: 'Đầu tư lớn: Vốn 1.100 tr → Dòng tiền thụ động +16 tr/tháng.' },
  { idx: 15, type: 'FT_HAZARD', name: 'Tai Ương: Thiên Tai Bão Lũ',  icon: '⛈️', color: 0xf43f5e, desc: 'Gián đoạn chuỗi cung ứng: Dòng tiền thụ động P giảm 10% (tối thiểu 5 tr).' },
  { idx: 16, type: 'FT_SCHOLAR',name: 'Quỹ Y Tế Cộng Đồng',          icon: '🏥', color: 0x10b981, cost: 400,  desc: 'Tài trợ 400 tr: +200 Điểm Di Sản & miễn nhiễm 1 lần Tai Ương.' },
  { idx: 17, type: 'FT_DREAM',  name: 'Giấc Mơ: Quán Nhỏ Đà Lạt Về Hưu', icon: '🌲', color: 0xf59e0b, cost: 5500, desc: 'GIẤC MƠ (5.500 tr): Sở hữu đồi thông & quán cà phê acoustic an nhiên tại Đà Lạt → CHIẾN THẮNG!' },

  { idx: 18, type: 'FT_INVEST', name: 'Startup AI Thuần Việt',       icon: '🤖', color: 0x38bdf8, cost: 1600, cf: 25, desc: 'Đầu tư lớn: Vốn 1.600 tr → Dòng tiền thụ động +25 tr/tháng.' },
  { idx: 19, type: 'FT_WAVE',   name: 'Sóng Lớn Vốn Ngoại FDI',      icon: '🌏', color: 0x6366f1, desc: 'Định giá tăng vọt: Nhận ngay +500 tr tiền mặt.' },
  { idx: 20, type: 'FT_INVEST', name: 'Nhà Máy Năng Lượng Tái Tạo', icon: '☀️', color: 0x38bdf8, cost: 2500, cf: 36, desc: 'Đầu tư lớn: Vốn 2.500 tr → Dòng tiền thụ động +36 tr/tháng.' },
  { idx: 21, type: 'FT_HAZARD', name: 'Tai Ương: Khủng Hoảng Thanh Khoản', icon: '📉', color: 0xf43f5e, desc: 'Đóng băng tín dụng: Trừ 30% tiền mặt hiện có.' },
  { idx: 22, type: 'FT_IPO',    name: 'IPO Kỳ Lân Công Nghệ',        icon: '🦄', color: 0xeab308, cost: 800,  desc: 'Đặt 800 tr vào IPO: Tung 1d6, ra 4–6 thu về 2.400 tr!' },
  { idx: 23, type: 'FT_DREAM',  name: 'Giấc Mơ: Du Ngoạn Vòng Quanh Thế Giới', icon: '✈️', color: 0xf59e0b, cost: 8000, desc: 'GIẤC MƠ (8.000 tr): Hành trình tự do tài chính vòng quanh thế giới cùng gia đình → CHIẾN THẮNG!' }
];

export const SMALL_DEALS_DECK = [
  {
    id: 'sd_cafe_cart',
    title: 'Góp vốn mở xe cà phê pha máy mang đi',
    cost: 30,
    assetType: 'business',
    b_cf: 1.5,
    r_cf: 0,
    d_cf: 0,
    canLoan: false,
    desc: 'Đầu tư 30 tr mở xe cà phê pha máy vỉa hè. Mang lại lợi nhuận kinh doanh B = +1,5 tr/tháng (dao động theo ε). Rủi ro: mỗi 12 tháng tung 1d6, ra 1 bị dẹp vỉa hè mất vốn.'
  },
  {
    id: 'sd_bank_stock',
    title: 'Lướt sóng cổ phiếu Ngân Hàng (HOSE)',
    cost: 15,
    maxLots: 6,
    assetType: 'stock_bank',
    b_cf: 0,
    r_cf: 0,
    d_cf: 0.08,
    canLoan: false,
    desc: 'Giá 15 tr/lô (mua tối đa 6 lô). Cổ tức đều đặn +0,08 tr/lô/tháng; thị giá biến động theo chỉ số Chứng khoán (CK).'
  },
  {
    id: 'sd_steel_stock',
    title: 'Lướt sóng cổ phiếu Thép chu kỳ',
    cost: 12,
    maxLots: 6,
    assetType: 'stock_steel',
    b_cf: 0,
    r_cf: 0,
    d_cf: 0,
    betaCK: 1.5,
    canLoan: false,
    desc: 'Giá 12 tr/lô. Không trả cổ tức nhưng biên độ giá nhạy gấp 1,5 lần chỉ số Chứng khoán (CK). Lên nhanh, xuống nhanh!'
  },
  {
    id: 'sd_sjc_gold',
    title: 'Mua 2 chỉ vàng nhẫn SJC tích trữ',
    cost: 20,
    goldChi: 2,
    assetType: 'gold',
    b_cf: 0,
    r_cf: 0,
    d_cf: 0,
    canLoan: false,
    desc: 'Mua 2 chỉ vàng nhẫn SJC theo thị giá hiện tại. Không tạo dòng tiền hàng tháng nhưng giữ giá theo chỉ số Vàng (GI), phòng thủ lạm phát.'
  },
  {
    id: 'sd_freelance_kit',
    title: 'Nâng cấp đồ nghề kích hoạt Nghề Tay Trái (+1,0 tr/tháng)',
    cost: 5,
    assetType: 'side_hustle',
    bonusT: 1.0,
    b_cf: 0,
    r_cf: 0,
    d_cf: 0,
    canLoan: false,
    desc: 'Bỏ ra 5 tr nâng cấp bộ đồ nghề: Kích hoạt ngay Nghề Tay Trái (T) và được CỘNG THÊM +1,0 tr/tháng vào lương tay trái cho đến hết chu kỳ 6 tháng! Hết 6 tháng, khoản cộng thêm +1,0 tr/tháng sẽ bỏ và reset về mức lương tay trái mặc định ban đầu (có thể mua lặp lại nhiều lần trong ván game).'
  },
  {
    id: 'sd_hui',
    title: 'Tham gia dây Hụi (Họ) khu phố',
    cost: 10,
    assetType: 'hui',
    b_cf: 0.5,
    r_cf: 0,
    d_cf: 0,
    canLoan: false,
    desc: 'Đóng 10 tr vào dây hụi thân quen, hưởng lời xoay vòng +0,5 tr/tháng và hốt hụi 20 tr sau 10 tháng. Rủi ro: mỗi 3 tháng tung 1d12, ra 1 bị bể hụi!'
  },
  {
    id: 'sd_online_shop',
    title: 'Bán hàng online chốt đơn Livestream',
    cost: 15,
    assetType: 'business',
    b_cf: 0.7,
    r_cf: 0,
    d_cf: 0,
    doubleEpsilon: true,
    canLoan: false,
    desc: 'Vốn nhập hàng 15 tr. Lợi nhuận kinh doanh B = +0,7 tr/tháng (biến động ε gấp đôi bình thường).'
  },
  {
    id: 'sd_laundry_mini',
    title: 'Góp cổ phần tiệm giặt sấy tự động trong hẻm',
    cost: 40,
    assetType: 'business',
    b_cf: 1.65,
    r_cf: 0,
    d_cf: 0,
    canLoan: false,
    desc: 'Vốn 40 tr đặt 3 máy giặt sấy tự động trong hẻm sinh viên. Tạo lợi nhuận B = +1,65 tr/tháng.'
  },
  {
    id: 'sd_teacher_class',
    forProf: ['teacher'],
    title: '[Giáo Viên] Mở lớp luyện thi & Bản quyền sách tham khảo',
    cost: 20,
    assetType: 'business_auto',
    b_cf: 1.15,
    r_cf: 0,
    d_cf: 0,
    halfEpsilon: true,
    canLoan: false,
    desc: 'Tận dụng uy tín chuyên môn để xuất bản bộ đề luyện thi online & lớp học trợ giảng quản lý: Vốn 20 tr → Dòng tiền thụ động B = +1,15 tr/tháng cực kỳ ổn định!'
  },
  {
    id: 'sd_office_bento',
    forProf: ['office'],
    title: '[Văn Phòng] Góp vốn Bếp Cơm Trưa Văn Phòng Healthy',
    cost: 35,
    assetType: 'business',
    b_cf: 1.6,
    r_cf: 0,
    d_cf: 0,
    canLoan: false,
    desc: 'Cung cấp suất ăn trưa healthy cho chính các tòa nhà văn phòng quen biết: Vốn 35 tr → Lợi nhuận thụ động B = +1,6 tr/tháng.'
  },
  {
    id: 'sd_driver_fleet',
    forProf: ['driver'],
    title: '[Tài Xế] Mua 3 xe máy cũ cho đồng nghiệp thuê chạy App',
    cost: 28,
    assetType: 'motel',
    b_cf: 0,
    r_cf: 1.45,
    d_cf: 0,
    canLoan: false,
    desc: 'Bạn rành xem máy xe cũ nên mua 3 chiếc xe bền bỉ cho tài xế mới thuê lại theo tuần: Vốn 28 tr → Tiền cho thuê R = +1,45 tr/tháng!'
  },
  {
    id: 'sd_it_saas',
    forProf: ['it'],
    title: '[Kỹ Sư IT] Phát hành App SaaS / AI Micro-Tool thu phí thuê bao',
    cost: 45,
    assetType: 'business_auto',
    b_cf: 2.3,
    r_cf: 0,
    d_cf: 0,
    halfEpsilon: true,
    canLoan: false,
    desc: 'Đầu tư 45 tr thuê server cloud & quảng cáo ra mắt công cụ AI tự động cho doanh nghiệp: Mang về dòng tiền thuê bao B = +2,3 tr/tháng!'
  },
  {
    id: 'sd_ceo_angel',
    forProf: ['ceo'],
    title: '[CEO] Mua lại cổ phần ưu đãi chuỗi Cà Phê &B2B Cung Ứng',
    cost: 110,
    assetType: 'business_auto',
    b_cf: 5.2,
    r_cf: 0,
    d_cf: 0,
    halfEpsilon: true,
    canLoan: false,
    desc: 'Nhờ quan hệ CEO, bạn mua lại 15% cổ phần chuỗi cung ứng suất ăn công nghiệp đang khát vốn lưu động: Vốn 110 tr → Cổ tức kinh doanh B = +5,2 tr/tháng!'
  }
];

export const BIG_DEALS_DECK = [
  {
    id: 'bd_suburb_land',
    title: 'Đất nền phân lô vùng ven đón sóng hạ tầng',
    cost: 900,
    downPayment: 270,
    loanAmount: 630,
    assetType: 'land',
    isSuburbMarked: true,
    b_cf: 0,
    r_cf: 0,
    d_cf: 0,
    canLoan: true,
    desc: 'Tổng giá 900 tr (Vốn tự có 270 tr / Vay thế chấp 630 tr → Lãi vay Q ≈ 5,36 tr/tháng). Đánh cược tăng giá theo chỉ số Đất (LI) và thẻ Hạ tầng thông xe (+30%).'
  },
  {
    id: 'bd_worker_motel',
    title: 'Xây dãy trọ công nhân 10 phòng',
    cost: 1000,
    downPayment: 300,
    loanAmount: 700,
    assetType: 'motel',
    b_cf: 0,
    r_cf: 15.2,
    d_cf: 0,
    canLoan: true,
    desc: 'Tổng vốn 1.000 tr (Tự có 300 tr / Vay 700 tr). Tiền thuê phòng R = +15,2 tr/tháng, trừ lãi vay ưu đãi ~5,95 tr → Dòng tiền ròng +9,25 tr/tháng!'
  },
  {
    id: 'bd_franchise_tea',
    title: 'Nhượng quyền chuỗi Trà Sữa / Bánh Mì',
    cost: 400,
    downPayment: 200,
    loanAmount: 200,
    assetType: 'business',
    b_cf: 10.5,
    r_cf: 0,
    d_cf: 0,
    canLoan: true,
    desc: 'Tổng vốn 400 tr (Tự có 200 tr + vay 200 tr). Tạo lợi nhuận kinh doanh B = +10,5 tr/tháng (trừ lãi vay ưu đãi còn ròng ~8,8 tr/tháng).'
  },
  {
    id: 'bd_auto_vending',
    title: 'Cổ phần hệ thống Máy bán nước & Giặt sấy tự động',
    cost: 250,
    downPayment: 125,
    loanAmount: 125,
    assetType: 'business_auto',
    b_cf: 6.4,
    r_cf: 0,
    d_cf: 0,
    halfEpsilon: true,
    canLoan: true,
    desc: 'Tổng vốn 250 tr (Tự có 125 tr / Vay 125 tr). Lợi nhuận tự động B = +6,4 tr/tháng (trừ lãi vay còn ròng ~5,3 tr/tháng), biên độ dao động ε chỉ bằng một nửa.'
  },
  {
    id: 'bd_ai_startup',
    title: 'Đầu tư thiên thần công ty Công nghệ / AI',
    cost: 200,
    downPayment: 200,
    loanAmount: 0,
    assetType: 'startup_ai',
    b_cf: 0,
    r_cf: 0,
    d_cf: 0,
    canLoan: false,
    desc: 'Vốn tự có 200 tr. Dòng tiền hàng tháng = 0, nhưng sau 12 tháng tung 1d6: 1–3 mất sạch, 4–5 nhân 3 lần vốn (600 tr), 6 nhân 8 lần vốn (1.600 tr)!'
  },
  {
    id: 'bd_condo_trap',
    title: 'Căn hộ 2 phòng ngủ "chờ tăng giá"',
    cost: 2000,
    downPayment: 600,
    loanAmount: 1400,
    assetType: 'condo',
    b_cf: 0,
    r_cf: 12.0,
    d_cf: 0,
    canLoan: true,
    desc: 'Tổng giá 2.000 tr (Tự có 600 tr / Vay 1.400 tr). Cho thuê R = +12,0 tr/tháng nhưng lãi vay Q = 11,9 tr/tháng → Ròng chỉ +0,1 tr/tháng (Bẫy dòng tiền!). Được hàng rào chống lạm phát tiền thuê nhà.'
  },
  {
    id: 'bd_teacher_center',
    forProf: ['teacher'],
    title: '[Giáo Viên] Thành lập Trung tâm Ngoại ngữ & Toán Tư Duy',
    cost: 180,
    downPayment: 70,
    loanAmount: 110,
    assetType: 'business_auto',
    b_cf: 4.8,
    r_cf: 0,
    d_cf: 0,
    halfEpsilon: true,
    canLoan: true,
    desc: 'Tổng vốn 180 tr (Vốn tự có chỉ 70 tr / Vay 110 tr). Đội ngũ giáo viên trẻ đứng lớp, mang lại lợi nhuận B = +4,8 tr/tháng (trừ lãi vay ưu đãi còn ròng ~3,8 tr/tháng — bước đệm vững chắc cho Giáo viên).'
  },
  {
    id: 'bd_office_sublease',
    forProf: ['office'],
    title: '[Văn Phòng] Thầu tòa nhà Căn hộ dịch vụ cho chuyên gia thuê',
    cost: 320,
    downPayment: 110,
    loanAmount: 210,
    assetType: 'motel',
    b_cf: 0,
    r_cf: 7.6,
    d_cf: 0,
    canLoan: true,
    desc: 'Tổng vốn 320 tr (Trả trước 110 tr / Vay 210 tr). Cải tạo 8 phòng căn hộ dịch vụ gần khu văn phòng: Tiền thuê R = +7,6 tr/tháng (trừ lãi vay còn ròng ~5,6 tr/tháng).'
  },
  {
    id: 'bd_driver_hub',
    forProf: ['driver'],
    title: '[Tài Xế] Mở Bưu cục Giao hàng Nhanh & Trạm Bảo dưỡng Xe',
    cost: 280,
    downPayment: 90,
    loanAmount: 190,
    assetType: 'business',
    b_cf: 6.9,
    r_cf: 0,
    d_cf: 0,
    canLoan: true,
    desc: 'Tổng vốn 280 tr (Tự có 90 tr / Vay 190 tr). Làm đại lý bưu cục chuyển phát kết hợp thay nhớt xe công nghệ: Lợi nhuận B = +6,9 tr/tháng (trừ lãi vay còn ròng ~5,1 tr/tháng)!'
  },
  {
    id: 'bd_it_platform',
    forProf: ['it'],
    title: '[Kỹ Sư IT] Thâu tóm Nền tảng Phần mềm Quản trị Doanh nghiệp (ERP/Cloud)',
    cost: 550,
    downPayment: 180,
    loanAmount: 370,
    assetType: 'business_auto',
    b_cf: 13.5,
    r_cf: 0,
    d_cf: 0,
    halfEpsilon: true,
    canLoan: true,
    desc: 'Tổng vốn 550 tr (Trả trước 180 tr / Vay 370 tr). Tự động hóa toàn bộ quy trình bảo trì bằng AI, mang lại dòng tiền thuê bao B = +13,5 tr/tháng (trừ lãi vay còn ròng ~9,8 tr/tháng — trụ cột để Kỹ sư IT tích lũy thoát bẫy lối sống!).'
  },
  {
    id: 'bd_ceo_mna',
    forProf: ['ceo'],
    title: '[CEO] Thương vụ M&A Thâu tóm Nhà máy Bao bì & Kho vận Logistics',
    cost: 1200,
    downPayment: 360,
    loanAmount: 840,
    assetType: 'business_auto',
    b_cf: 26.5,
    r_cf: 0,
    d_cf: 0,
    halfEpsilon: true,
    canLoan: true,
    desc: 'Thương vụ độc quyền cho CEO: Tổng định giá 1.200 tr (Tự có 360 tr — được giảm thêm 10% còn 324 tr nhờ nội tại CEO / Vay thế chấp 840 tr). Tái cấu trúc bộ máy tạo dòng tiền thụ động B = +26,5 tr/tháng (trừ lãi vay còn ròng ~18,5 tr/tháng)!'
  }
];

export const DOODADS_DECK = [
  {
    id: 'dd_dalat_healing',
    title: 'Đi Đà Lạt "Chữa Lành" 3 ngày 2 đêm mất 5 củ',
    type: 'mandatory',
    cost: 5.0,
    desc: 'Deadline dí quá căng nên rủ hội bạn lên Đà Lạt săn mây, ở homestay đồi thông, uống cà phê acoustic "chữa lành" 3 ngày 2 đêm: Bay sạch 5,0 củ (5,0 tr)!'
  },
  {
    id: 'dd_bestfriend_flight_wedding',
    title: 'Bạn thân chí cốt mời đám cưới ở xa (Bay máy bay 5 củ hoặc Đi phong bì 5 củ)',
    type: 'choice_bestfriend_wedding',
    costFlight: 5.0,
    costEnvelope: 5.0,
    desc: 'Bạn thân đại học tổ chức đám cưới ở Phú Quốc / Đà Nẵng! Bạn có thể chọn "Đặt vé máy bay & khách sạn bay ra dự cưới (-5,0 củ)" hoặc "Không bay được nên chuyển khoản đi phong bì dày mừng cưới (-5,0 củ)" (Có thể dùng 1 Khiên Bản Lĩnh để hóa giải!).'
  },
  {
    id: 'dd_concert_vip',
    title: 'Đu Concert Idol / Lễ hội Âm nhạc Quốc tế hạng vé VIP',
    type: 'mandatory',
    cost: 4.5,
    desc: 'Săn vé Concert đu Idol cùng hội đồng nghiệp để không bị tối cổ: Tốn ngay 4,5 củ (vé VIP + outfit + lightstick)!'
  },
  {
    id: 'dd_ Glamping_weekend',
    title: 'Cắm trại Glamping sang chảnh Hồ Trị An & Tiệc nướng BBQ',
    type: 'mandatory',
    cost: 3.5,
    desc: 'Đổi gió cuối tuần ở lều điều hòa Glamping ven hồ, thuê SUP chèo thuyền và ăn bò Wagyu nướng: Bay 3,5 củ!'
  },
  {
    id: 'dd_wedding_season',
    title: 'Mùa cưới ập đến (5 thiệp hồng trong 1 tháng)',
    type: 'choice_wedding',
    costFull: 5.0,
    costSkip: 2.5,
    desc: 'Tháng cao điểm mùa cưới nhận 5 thiệp hồng liên tiếp! Đi dự đủ tốn 5,0 củ. Nếu chọn "Vắng mặt gửi phong bì" tốn 2,5 củ nhưng tung 1d6: ra 1–2 bị "mang tiếng", mất 1 lượt!'
  },
  {
    id: 'dd_flood_bike',
    title: 'Hư xe ngập nước mùa mưa Sài Gòn',
    type: 'mandatory',
    cost: 4.0,
    driverCost: 6.0,
    driverLoseTurn: true,
    desc: 'Triều cường ngập lút bugi! Tốn 4,0 tr sửa xe (riêng Tài xế công nghệ tốn 6,0 tr và mất 1 lượt chạy xe).'
  },
  {
    id: 'dd_new_phone',
    title: 'Đổi điện thoại đời mới trả góp 0%',
    type: 'temptation_mini',
    principal: 16.0,
    monthly: 0.9,
    months: 18,
    desc: 'Cám dỗ nâng cấp điện thoại: trả góp +0,9 tr/tháng × 18 tháng (dư nợ 16 tr). Có thể tiêu 2 🛡️ Khiên Bản Lĩnh để từ chối!'
  },
  {
    id: 'dd_relative_loan',
    title: 'Họ hàng ở quê mượn tiền không hẹn ngày trả',
    type: 'choice_relative',
    loanCost: 10.0,
    desc: 'Cho mượn -10 tr (sau 12 tháng tung 1d6: ra 6 mới được trả lại). Nếu từ chối: tung 1d6, ra 1–2 bị "mang tiếng" trong họ, mất 1 lượt!'
  },
  {
    id: 'dd_parents_sick',
    title: 'Bố mẹ ở quê ốm cần gửi tiền về',
    type: 'parents_sick',
    cost: 8.0,
    desc: 'Chữ hiếu hàng đầu: Gửi ngay 8,0 tr về quê lo viện phí. Tung 1d6: nếu ra 6 là bệnh nặng cần chăm sóc dài ngày (+1,5 tr/tháng trong 6 tháng).'
  },
  {
    id: 'dd_funeral',
    title: 'Đám ma trong họ ở quê',
    type: 'funeral',
    cost: 3.0,
    loseTurn: true,
    desc: 'Tốn 3,0 tr tiền tàu xe & phúng điếu, đồng thời nghỉ 1 lượt để về quê lo hậu sự.'
  },
  {
    id: 'dd_child_tuition',
    title: 'Đóng tiền học phí / học thêm đầu kỳ cho con',
    type: 'child_tuition',
    cost: 3.0,
    desc: 'Nếu đã có con: đóng ngay 1 tháng học thêm & đồng phục cho mỗi bé (tính theo mức nuôi con từng ngành nghề × số con). Nếu chưa có con: không mất tiền, nhận +1,0 tr thưởng chuyên cần!'
  },
  {
    id: 'dd_hospital',
    title: 'Ốm nằm viện đột xuất',
    type: 'hospital',
    cost: 5.0,
    driverCost: 10.0,
    desc: 'Sốt xuất huyết phải nhập viện: Chi 5,0 tr (riêng Tài xế công nghệ không có bảo hiểm y tế công ty nên tốn 10,0 tr).'
  },
  {
    id: 'dd_traffic_fine',
    title: 'Phạt nguội giao thông qua camera',
    type: 'mandatory',
    cost: 0.8,
    driverCost: 0.8,
    desc: 'Vượt đèn vàng lúc vội đi làm: Nộp phạt kho bạc 0,8 tr.'
  },
  {
    id: 'dd_lucky_refund',
    title: 'Tin vui: Hoàn thuế TNCN & Trúng thưởng khuyến mãi!',
    type: 'lucky',
    gain: 5.0,
    desc: 'Cục Thuế hoàn thuế thu nhập cá nhân và trúng giải khuyến mãi siêu thị: Nhận ngay +5,0 tr tiền mặt!'
  },
  {
    id: 'dd_teacher_voice',
    forProf: ['teacher'],
    title: '[Biến cố Giáo Viên] Viêm thanh quản & Mua tài liệu giảng dạy mới',
    type: 'mandatory',
    cost: 2.5,
    desc: 'Đứng lớp giảng bài liên tục khiến bạn bị viêm thanh quản phải đi khám và mua sắm thiết bị trợ giảng, giáo án điện tử: Chi -2,5 tr.'
  },
  {
    id: 'dd_office_teambuilding',
    forProf: ['office'],
    title: '[Biến cố Văn Phòng] Quỹ Team Building, Sinh nhật Sếp & Đồng phục',
    type: 'mandatory',
    cost: 3.2,
    desc: 'Cả phòng rủ nhau đi resort cuối tuần kết hợp góp quà sinh nhật sếp và đóng quỹ phòng: Chi -3,2 tr khó lòng từ chối!'
  },
  {
    id: 'dd_driver_overhaul',
    forProf: ['driver'],
    title: '[Biến cố Tài Xế] Đại tu máy xe, thay lốp & Khoản phạt đánh giá 1 sao',
    type: 'mandatory',
    cost: 4.5,
    driverCost: 4.5,
    desc: 'Chạy cường độ cao làm mòn bộ nồi côn, phải thay cặp lốp mới và bị khóa app nửa ngày do khách hủy chuyến: Tốn -4,5 tr.'
  },
  {
    id: 'dd_it_ergonomic',
    forProf: ['it'],
    title: '[Biến cố Kỹ Sư IT] Đau cột sống cổ, mua ghế Công thái học & Cháy màn hình 4K',
    type: 'mandatory',
    cost: 9.5,
    desc: 'Ngồi code xuyên đêm dẫn đến thoát vị đĩa đệm nhẹ, phải đi vật lý trị liệu, sắm ghế Ergonomic và thay màn hình đồ họa bị sọc: Chi -9,5 tr!'
  },
  {
    id: 'dd_car_loan_bill',
    title: 'Đóng tiền vay mua Ô tô & Đại tu bảo hiểm xe định kỳ (16 củ)',
    type: 'mandatory',
    cost: 16.0,
    noCeoMultiplier: true,
    desc: 'Đến hạn đóng cục tiền vay mua ô tô, phí bảo hiểm thân vỏ và thay bộ lốp xe mới: Tổng chi 16,0 củ (Từ 10–20 tr → Cần 2 🛡️ Khiên Bản Lĩnh để hóa giải!).'
  },
  {
    id: 'dd_yacht_party_flex',
    title: 'Thuê Du Thuyền & Siêu Xe tổ chức tiệc "Lấy Le" (35 củ • Tối đa 1 lần/ván)',
    type: 'mandatory',
    cost: 35.0,
    maxOncePerGame: true,
    noCeoMultiplier: true,
    desc: 'Áp lực giữ thể diện với hội bạn nhà giàu: Bao trọn gói tiệc du thuyền ven sông Sài Gòn và thuê siêu xe check-in hết 35,0 củ (Chỉ xuất hiện tối đa 1 lần duy nhất trong ván • Cần 3 🛡️ Khiên Bản Lĩnh để hóa giải!).'
  },
  {
    id: 'dd_ceo_reception',
    forProf: ['ceo'],
    title: '[Biến cố CEO] Tiệc chiêu đãi Đối tác Chiến lược tại Khách sạn 5 sao',
    type: 'mandatory',
    cost: 12.0,
    noCeoMultiplier: true,
    desc: 'Đẳng cấp Giám đốc điều hành: Chi trả bữa tiệc rượu vang tiếp đoàn khách VIP tại khách sạn 5 sao hết -12,0 củ (Cần 2 🛡️ Khiên Bản Lĩnh để hóa giải).'
  },
  {
    id: 'dd_ceo_golf_club',
    forProf: ['ceo'],
    title: '[Biến cố CEO] Tài trợ Giải Golf Giao lưu CLB Doanh nhân Trẻ',
    type: 'mandatory',
    cost: 6.5,
    noCeoMultiplier: true,
    desc: 'Góp quỹ tài trợ cúp giải Golf cuối tuần để giữ mối quan hệ làm ăn với các chủ doanh nghiệp: Chi -6,5 củ (Cần 1 🛡️ Khiên Bản Lĩnh).'
  },
  {
    id: 'dd_ceo_singapore_summit',
    forProf: ['ceo'],
    title: '[Biến cố CEO] Bay đi dự Diễn đàn Đầu tư Khu vực tại Singapore',
    type: 'mandatory',
    cost: 8.0,
    noCeoMultiplier: true,
    desc: 'Vé máy bay khứ hồi và khách sạn Marina Bay tham dự hội nghị lãnh đạo doanh nghiệp: Chi -8,0 củ (Cần 1 🛡️ Khiên Bản Lĩnh).'
  },
  {
    id: 'dd_ceo_partner_housewarming',
    forProf: ['ceo'],
    title: '[Biến cố CEO] Mừng Tân gia Biệt thự Đối tác & Quỹ Từ thiện Hiệp hội',
    type: 'mandatory',
    cost: 5.5,
    noCeoMultiplier: true,
    desc: 'Mua tranh phong thủy mạ vàng mừng tân gia đối tác lớn và đóng quỹ hội doanh nhân: Chi -5,5 củ (Cần 1 🛡️ Khiên Bản Lĩnh).'
  },
  {
    id: 'dd_anniversary_parents',
    title: 'Tổ chức Tiệc Kỷ niệm Ngày cưới cho Bố Mẹ & Quà sức khỏe',
    type: 'mandatory',
    cost: 4.0,
    noCeoMultiplier: true,
    desc: 'Đặt bàn nhà hàng ấm cúng và mua yến sào, nhân sâm biếu bố mẹ nhân dịp kỷ niệm ngày cưới: Chi -4,0 củ.'
  },
  {
    id: 'dd_home_appliance_fix',
    title: 'Sửa máy lạnh hỏng mùa nắng nóng & Thay bình ắc quy xe',
    type: 'mandatory',
    cost: 3.0,
    noCeoMultiplier: true,
    desc: 'Giữa đợt nắng đỉnh điểm máy lạnh bị xì gas phải kêu thợ gấp và thay bình ắc quy xe: Chi -3,0 củ.'
  }
];

export const MARKET_WAVES_META = {
  BOM: [
    {
      id: 'mw_bom_1',
      phase: 'BOM',
      phaseName: 'Pha BƠM',
      title: 'Ngân hàng Nhà nước hạ lãi suất điều hành',
      desc: 'Lãi vay thế chấp λ giảm -0,10%/tháng; lãi tiết kiệm s giảm -0,05%/tháng; Đất (LI) +10%; Chứng khoán (CK) +12%.'
    },
    {
      id: 'mw_bom_2',
      phase: 'BOM',
      phaseName: 'Pha BƠM',
      title: 'Hạ tầng thông xe (Vành đai, Metro, Cao tốc)',
      desc: 'Đất nền vùng ven tăng giá +30% (LI chung +15%); tiền thuê Dãy trọ (R) của mọi chủ trọ tăng +10%!'
    },
    {
      id: 'mw_bom_3',
      phase: 'BOM',
      phaseName: 'Pha BƠM',
      title: 'Chứng khoán HOSE "Xanh Mướt" vượt đỉnh',
      desc: 'Dòng tiền F0 ồ ạt đổ vào thị trường: Chỉ số Chứng khoán (CK) tăng +15%!'
    },
    {
      id: 'mw_bom_4',
      phase: 'BOM',
      phaseName: 'Pha BƠM',
      title: 'Mùa du lịch & Lễ hội bùng nổ',
      desc: 'Sức mua tiêu dùng tăng mạnh: Hệ số thị trường f_t = 1,2 cho mọi khoản lợi nhuận kinh doanh (B) trong 3 tháng tới!'
    }
  ],
  NONG: [
    {
      id: 'mw_nong_1',
      phase: 'NONG',
      phaseName: 'Pha NÓNG',
      title: 'Cơn sốt đất ảo lan rộng khắp vùng ven',
      desc: 'Cò đất thổi giá từng ngày: Chỉ số Đất (LI) tăng nóng +25% trong 3 tháng (cảnh báo sắp tới pha Đóng băng!).'
    },
    {
      id: 'mw_nong_2',
      phase: 'NONG',
      phaseName: 'Pha NÓNG',
      title: 'Giá vàng SJC lập đỉnh lịch sử mới',
      desc: 'Người dân xếp hàng mua vàng: Chỉ số Vàng (GI) tăng +20%; chênh lệch mua-bán vàng nới rộng lên 5% trong 3 tháng.'
    },
    {
      id: 'mw_nong_3',
      phase: 'NONG',
      phaseName: 'Pha NÓNG',
      title: 'Lạm phát khiến chi phí sinh hoạt tăng 15%',
      desc: 'Giá xăng, điện, thực phẩm đồng loạt tăng: Hệ số lạm phát tích lũy M_π × 1,15; Chỉ số Vàng (GI) +5%.'
    }
  ],
  HUT: [
    {
      id: 'mw_hut_1',
      phase: 'HUT',
      phaseName: 'Pha HÚT',
      title: 'Siết tín dụng bất động sản',
      desc: 'Hết room tín dụng: Cấm vay mua BĐS mới trong 6 tháng; lãi vay thả nổi λ tăng +0,20%/tháng; Chỉ số Đất (LI) -8%.'
    },
    {
      id: 'mw_hut_2',
      phase: 'HUT',
      phaseName: 'Pha HÚT',
      title: 'Đóng băng thanh khoản Bất động sản',
      desc: 'Mất thanh khoản: Bán BĐS trong 6 tháng tới chỉ nhận được 70% thị giá; Chỉ số Đất (LI) giảm -15%.'
    },
    {
      id: 'mw_hut_3',
      phase: 'HUT',
      phaseName: 'Pha HÚT',
      title: 'Chứng khoán điều chỉnh mạnh — Call Margin!',
      desc: 'Chỉ số Chứng khoán (CK) sập -20%! Các khoản vay ký quỹ (margin) cổ phiếu bị bán giải chấp bắt buộc.'
    },
    {
      id: 'mw_hut_4',
      phase: 'HUT',
      phaseName: 'Pha HÚT',
      title: 'Tỷ giá căng thẳng, dòng vốn ngoại rút ra',
      desc: 'Vàng (GI) +8%; Chứng khoán (CK) -5%; Lãi vay thả nổi λ tăng +0,10%/tháng.'
    }
  ],
  LANH: [
    {
      id: 'mw_lanh_1',
      phase: 'LANH',
      phaseName: 'Pha LẠNH',
      title: 'Bão lũ & Thiên tai miền Trung – Nam Bộ',
      desc: 'Lợi nhuận F&B (B) giảm một nửa (×0,5) trong 2 tháng; tỷ lệ lấp đầy dãy trọ giảm -10% trong 2 tháng.'
    },
    {
      id: 'mw_lanh_2',
      phase: 'LANH',
      phaseName: 'Pha LẠNH',
      title: 'Ngân hàng Nhà nước bán vàng bình ổn thị trường',
      desc: 'Thu hẹp chênh lệch giá vàng: Chỉ số Vàng (GI) điều chỉnh giảm -10%.'
    },
    {
      id: 'mw_lanh_3',
      phase: 'LANH',
      phaseName: 'Pha LẠNH',
      title: 'Hồi phục kinh tế sau nhiễu loạn',
      desc: 'Thanh khoản ấm dần lên: Đất (LI) +5%; Chứng khoán (CK) +8%; Lãi vay λ giảm -0,05%/tháng.'
    }
  ]
};

export const TEMPTATION_DECK = [
  {
    id: 'tp_vespa',
    title: 'Vay mua Dàn Máy Tính Gaming / Macbook Pro M4 Max (Lãi 9%)',
    principal: 40,
    monthly: 3.6,
    months: 24,
    rate: 0.09,
    type: 'installment',
    desc: 'Sắm dàn máy tính xịn sò để "lấy le" ở quán cà phê: Dư nợ 40 tr, lãi suất trả góp 9% (3,6 tr/tháng). Không cộng vào tài sản!'
  },
  {
    id: 'tp_luxury_car',
    title: 'Vay mua Ô tô trả góp "lấy le" về quê ăn Tết (Lãi 10%)',
    principal: 150,
    monthly: 15.0,
    months: 36,
    rate: 0.10,
    type: 'installment',
    desc: 'Vay mua ô tô trả góp lãi suất 10%: Dư nợ 150 tr, chi trả 15,0 tr/tháng.'
  },
  {
    id: 'tp_luxury_bag',
    title: 'Đồng hồ / Túi hiệu quẹt Thẻ Tín Dụng (Lãi 20%)',
    principal: 25,
    monthly: 5.0,
    months: 999,
    rate: 0.20,
    type: 'credit_card',
    desc: 'Quẹt thẻ tín dụng sắm đồ hiệu dự tiệc: Dư nợ thẻ tín dụng +25 tr với lãi suất thẻ tín dụng 20% (5,0 tr/tháng, không tự giảm gốc cho tới khi tất toán)!'
  },
  {
    id: 'tp_travel_flex',
    title: 'Chuyến du lịch "Chữa Lành" Châu Âu quẹt Thẻ Tín Dụng (Lãi 20%)',
    principal: 30,
    monthly: 6.0,
    months: 999,
    rate: 0.20,
    type: 'credit_card',
    desc: 'Đi du lịch sống ảo bằng thẻ tín dụng: Dư nợ +30 tr, lãi thẻ tín dụng 20% (6,0 tr/tháng).'
  },
  {
    id: 'tp_house_decor',
    title: 'Vay mua Nhà / Nâng cấp Biệt thự trả góp cho "bề thế" (Lãi 10%)',
    principal: 120,
    monthly: 12.0,
    months: 36,
    rate: 0.10,
    type: 'installment',
    desc: 'Vay trả góp nâng cấp nhà cửa sang trọng với lãi suất 10%: Dư nợ 120 tr, trả 12,0 tr/tháng (Trên 30 tr → Cần 3 🛡️ Khiên Bản Lĩnh để từ chối).'
  },
  {
    id: 'tp_yacht_supercar',
    title: 'Mua Du Thuyền mini / Siêu Xe trả góp "lấy le" (350 tr • Tối đa 1 lần/ván)',
    principal: 350,
    monthly: 35.0,
    months: 36,
    rate: 0.10,
    maxOncePerGame: true,
    type: 'installment',
    desc: 'Chơi lớn tậu du thuyền hoặc siêu xe thể thao để lấy le: Dư nợ 350 tr, trả góp 35,0 tr/tháng (Chỉ xuất hiện tối đa 1 lần duy nhất trong ván • Cần 3 🛡️ Khiên Bản Lĩnh để từ chối!).'
  },
  {
    id: 'tp_massage_chair',
    title: 'Sắm Ghế Massage AI & Dàn Âm Thanh Hi-End trả góp (Lãi 9%)',
    principal: 20,
    monthly: 1.8,
    months: 24,
    rate: 0.09,
    type: 'installment',
    desc: 'Nghe lời nhân viên sale bùi tai sắm ghế massage và loa Hi-End trả góp: Dư nợ 20 tr, trả 1,8 tr/tháng (Cần 2 🛡️ Khiên Bản Lĩnh để từ chối).'
  },
  {
    id: 'tp_vip_golf_membership',
    title: 'Mua Thẻ Hội Viên Sân Golf & Resort 5 Sao quẹt Thẻ Tín Dụng (Lãi 20%)',
    principal: 18,
    monthly: 3.6,
    months: 999,
    rate: 0.20,
    type: 'credit_card',
    desc: 'Đua đòi thẻ hội viên VIP để check-in sang chảnh: Dư nợ thẻ tín dụng +18 tr, lãi 3,6 tr/tháng (Cần 2 🛡️ Khiên Bản Lĩnh để từ chối).'
  }
];
