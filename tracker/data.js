/* CUB TeleSales Performance Tracker — data model.
   Parses the CSV (first 5 cols: Date, Phone, vKYC Status, RM, Card).
   Each row = one conversion. Working days = unique dates per agent.

   EARNINGS LOGIC — daily rate, not monthly average:
     Each day, an agent's KYC count for that day determines their rate tier.
     Earnings = Σ(dayRate × dayKyc) across all working days.
     This is the "daily payout" model confirmed by the PNL tracker.

   DAYS REMAINING — calendar-based, 6-of-7 roster:
     calendarDaysLeft = 30 − today (or month-end date).
     workingDaysLeft  = floor(calendarDaysLeft × 6/7).                     */
(function () {

  // Pull from config.js if loaded, else fall back to hardcoded defaults
  const _cfg = window.TRACKER_CONFIG || {};
  const CONFIG = {
    monthlyTarget:       _cfg.monthlyTarget       || 300,
    teamTarget:          _cfg.teamTarget           || 1800,
    teamTargetAim:       _cfg.teamTargetAim        || 2400,
    teamTargetMax:       _cfg.teamTargetMax        || 3400,
    barMax:              _cfg.barMax               || _cfg.monthlyTarget || 300,
    gate:                _cfg.gate                 || 225,
    totalWorkingDays:    25,   // auto-computed from month in parseCSV
    monthDays:           30,   // auto-computed from month in parseCSV
    challenge1Eyebrow:   _cfg.challenge1Eyebrow    || 'special challenge',
    incentivePrizeAt:    _cfg.incentivePrizeAt     || 200,
    incentivePrizeLabel: _cfg.incentivePrizeLabel  || 'win the led panda 🐼',
    incentivePrizeDesc:  _cfg.incentivePrizeDesc   || 'first agent to hit 200 kycs takes the trophy home',
    challenge2Eyebrow:   _cfg.challenge2Eyebrow    || 'special challenge',
    mysteryATitle:       _cfg.mysteryATitle        || '🎁 fastest to 300 kycs',
    mysteryADesc:        _cfg.mysteryADesc         || 'first agent to close 300 kycs this month wins a prize',
    mysteryATarget:      _cfg.mysteryATarget       || null,
    challenge3Eyebrow:   _cfg.challenge3Eyebrow    || 'special challenge',
    mysteryBTitle:       _cfg.mysteryBTitle        || '🎁 best day on the floor',
    mysteryBDesc:        _cfg.mysteryBDesc         || 'most kycs completed in a single working day this month',
    mysteryBNote:        _cfg.mysteryBNote         || 'record resets each month · prize announced end of month',
  };

  const DEFAULT_SLABS = [
    { min: 17, rate: 120, label: '17+' },
    { min: 15, rate: 100, label: '15–16' },
    { min: 12, rate:  80, label: '12–14' },
    { min: 11, rate:  60, label: '11' },
    { min: 10, rate:  50, label: '10' },
    { min:  9, rate:  40, label: '9' },
    { min:  0, rate:   0, label: '<9' },
  ];

  // Payout groups (own gate + ladder). Falls back to one group built from
  // TRACKER_SLABS / CONFIG.gate if config.js has no TRACKER_GROUPS.
  const GROUPS = (window.TRACKER_GROUPS && window.TRACKER_GROUPS.length)
    ? window.TRACKER_GROUPS
    : [{ id: 'default', gate: CONFIG.gate,
         slabs: (window.TRACKER_SLABS && window.TRACKER_SLABS.length) ? window.TRACKER_SLABS : DEFAULT_SLABS,
         members: [] }];
  const DEFAULT_GROUP = GROUPS[0];
  const SLABS = DEFAULT_GROUP.slabs;   // default ladder, used by the payout-tiers panel

  const _norm = n => String(n || '').trim().toLowerCase();
  const _groupByName = {};
  GROUPS.forEach(g => (g.members || []).forEach(m => { _groupByName[_norm(m)] = g; }));
  function groupFor(name) {
    const g = _groupByName[_norm(name)];
    if (!g && GROUPS.length > 1) console.warn('[tracker] "' + name + '" is not in any payout group — using ' + DEFAULT_GROUP.id);
    return g || DEFAULT_GROUP;
  }

  // Chronological comparator for "DD-Mon-YYYY" date strings.
  const MONTHS_ORDER = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  function compareDateStr(a, b) {
    const pa = a.match(/^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/);
    const pb = b.match(/^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/);
    if (!pa || !pb) return 0;
    const ya = parseInt(pa[3]), yb = parseInt(pb[3]);
    if (ya !== yb) return ya - yb;
    const mi = MONTHS_ORDER.indexOf(pa[2]), mj = MONTHS_ORDER.indexOf(pb[2]);
    if (mi !== mj) return mi - mj;
    return parseInt(pa[1]) - parseInt(pb[1]);
  }

  /* Given agents (each with a chronological .history of {date, cum}),
     find who first reached `target` cumulative KYCs — i.e. the actual
     milestone winner, not just whoever leads on total KYC right now. */
  function firstToReach(agents, target) {
    if (!target || target <= 0) return null;
    let best = null;
    for (const a of agents) {
      const hit = (a.history || []).find(h => h.cum >= target);
      if (!hit) continue;
      if (!best || compareDateStr(hit.date, best.date) < 0) {
        best = { agent: a, date: hit.date };
      }
    }
    return best;
  }

  function rateForDay(kyc, group) {
    const n = Math.floor(kyc + 1e-9);
    for (const s of (group || DEFAULT_GROUP).slabs) if (n >= s.min) return s.rate;
    return 0;
  }
  function rateForAvg(avg, group) {
    return rateForDay(avg, group);
  }
  function slabForAvg(avg, group) {
    const slabs = (group || DEFAULT_GROUP).slabs;
    const a = Math.floor(avg + 1e-9);
    for (const s of slabs) if (a >= s.min) return s;
    return slabs[slabs.length - 1];
  }

  function inr(n) {
    return '₹' + Math.round(n).toLocaleString('en-IN');
  }
  function inrPlain(n) {
    return Math.round(n).toLocaleString('en-IN');
  }

  /* Remaining working days from today to month end (6-of-7 roster). */
  function calcRemainingDays() {
    const now = new Date();
    // If we're in a different month, default to 0
    const dayOfMonth = now.getDate();
    const calendarLeft = Math.max(0, CONFIG.monthDays - dayOfMonth);
    const workingLeft = Math.floor(calendarLeft * 6 / 7);
    return { calendarDaysLeft: calendarLeft, workingDaysLeft: workingLeft };
  }

  /* Parse CSV text → RAW agent array for the most recent month.
     Each row = one conversion. Only first 5 cols used:
       0=Date, 1=Phone, 2=vKYC Status, 3=RM, 4=Card

     Returns { raw, monthLabel, asOf, calendarDaysLeft, workingDaysLeft }
     where each raw entry has: { name, kyc, days, dailyEarnings }           */
  function parseCSV(text) {
    const lines = text.split(/\r?\n/);
    const rows = lines.slice(1).filter(l => l.trim().length > 0);

    function parseDate(d) {
      const m = d.trim().match(/^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/);
      if (!m) return null;
      return { day: parseInt(m[1]), mon: m[2], year: parseInt(m[3]),
               month: m[2] + '-' + m[3], dateStr: d.trim() };
    }

    // Build: monthMap[month][agentName] = { kyc, dates: Set, dailyKycs: {dateStr: count} }
    const monthMap = {};

    for (const line of rows) {
      const cols = line.split(',');
      if (cols.length < 5) continue;
      const dateStr = cols[0].trim();
      const rm = cols[3].trim();
      const card = (cols[4] || '').trim().toUpperCase() || 'OTHER';
      if (!dateStr || !rm) continue;

      const parsed = parseDate(dateStr);
      if (!parsed) continue;

      const { month, dateStr: ds } = parsed;
      if (!monthMap[month]) monthMap[month] = {};
      if (!monthMap[month][rm]) monthMap[month][rm] = { kyc: 0, dates: new Set(), dailyKycs: {}, cards: {} };
      monthMap[month][rm].kyc++;
      monthMap[month][rm].cards[card] = (monthMap[month][rm].cards[card] || 0) + 1;
      monthMap[month][rm].dates.add(ds);
      monthMap[month][rm].dailyKycs[ds] = (monthMap[month][rm].dailyKycs[ds] || 0) + 1;
    }

    const months = Object.keys(monthMap).sort((a, b) => {
      const [ma, ya] = a.split('-'); const [mb, yb] = b.split('-');
      const ya2 = parseInt(ya), yb2 = parseInt(yb);
      if (ya2 !== yb2) return ya2 - yb2;
      return MONTHS_ORDER.indexOf(ma) - MONTHS_ORDER.indexOf(mb);
    });

    if (!months.length) return { raw: [], monthLabel: 'unknown', asOf: '', calendarDaysLeft: 0, workingDaysLeft: 0 };

    const latestMonth = months[months.length - 1];
    const agentData = monthMap[latestMonth];
    const [mon, yr] = latestMonth.split('-');

    // Compute daily earnings + best single day per agent
    const raw = Object.entries(agentData).map(([name, d]) => {
      const group = groupFor(name);
      let dailyEarnings = 0;
      let bestDayKyc = 0;
      for (const kyc of Object.values(d.dailyKycs)) {
        dailyEarnings += rateForDay(kyc, group) * kyc;
        if (kyc > bestDayKyc) bestDayKyc = kyc;
      }
      // Chronological running total — lets the UI tell who crossed a
      // milestone FIRST, not just who currently has the most KYCs.
      const sortedDates = [...d.dates].sort(compareDateStr);
      let cum = 0;
      const history = sortedDates.map(ds => {
        cum += d.dailyKycs[ds];
        return { date: ds, cum };
      });
      return { name, kyc: d.kyc, days: d.dates.size, dailyEarnings, bestDayKyc, history, cards: d.cards };
    }).sort((a, b) => b.kyc - a.kyc);

    // Month label
    const MONTH_NAMES = {
      Jan:'january', Feb:'february', Mar:'march', Apr:'april',
      May:'may', Jun:'june', Jul:'july', Aug:'august',
      Sep:'september', Oct:'october', Nov:'november', Dec:'december'
    };
    const monthLabel = (MONTH_NAMES[mon] || mon.toLowerCase()) + ' ' + yr;

    // Latest data date → "as of" label
    const allDates = Object.values(agentData).flatMap(d => [...d.dates]);
    allDates.sort(compareDateStr);
    const lastDate = allDates[allDates.length - 1] || '';
    const asOf = lastDate ? lastDate.replace(/-\d{4}$/, '') : '';

    // Update monthDays for the detected month (June=30, others vary)
    const MONTH_DAYS = { Jan:31, Feb:28, Mar:31, Apr:30, May:31, Jun:30, Jul:31, Aug:31, Sep:30, Oct:31, Nov:30, Dec:31 };
    CONFIG.monthDays = MONTH_DAYS[mon] || 30;
    CONFIG.totalWorkingDays = Math.floor(CONFIG.monthDays * 6 / 7);

    const { calendarDaysLeft, workingDaysLeft } = calcRemainingDays();

    return { raw, monthLabel, asOf, calendarDaysLeft, workingDaysLeft };
  }

  /* derive() builds the full agent model from raw input.
     workingDaysLeft — remaining working days in the month (calendar-based).
     If not provided, falls back to CONFIG-based calculation.               */
  function derive(rawInput, workingDaysLeft) {
    const raw = rawInput || [];
    const leaderKyc = raw.length ? Math.max(...raw.map(a => a.kyc)) : 0;

    // Use passed remaining days, or compute from today
    const remDays = workingDaysLeft !== undefined
      ? workingDaysLeft
      : calcRemainingDays().workingDaysLeft;

    const agents = raw.map((a, i) => {
      const avg = a.days > 0 ? a.kyc / a.days : 0;
      const group = groupFor(a.name);
      const slab = slabForAvg(avg, group);
      const gate = group.gate;

      // DAILY EARNINGS: pre-computed in parseCSV; use if available, else fall back
      const earnings = a.dailyEarnings !== undefined ? a.dailyEarnings : slab.rate * a.kyc;
      const unlocked = a.kyc >= gate;

      // Projected MAX if sprinting at the top tier every remaining day
      const topSlab = group.slabs[0];
      const projSprintEarnings = topSlab.min * topSlab.rate * remDays;
      const projEarnings = earnings + projSprintEarnings;
      const projKyc = a.kyc + topSlab.min * remDays;   // sprint = top-tier daily KYCs for this agent's ladder

      const reqForTarget = remDays > 0 ? (CONFIG.monthlyTarget - a.kyc) / remDays : 0;
      const reqForGate   = remDays > 0 ? Math.max(0, (gate - a.kyc) / remDays) : 0;

      // Next earning tier nudge: what daily rate would push them to the next tier?
      let nextTier = null;
      const boundaries = group.slabs.map(s => s.min).filter(m => m > 0).sort((x, y) => x - y);
      for (const boundary of boundaries) {
        if (boundary > Math.floor(avg + 1e-9)) {
          nextTier = { avg: boundary, rate: rateForAvg(boundary, group) };
          break;
        }
      }

      let status = 'ontrack';
      if (reqForTarget > avg + 3) status = 'behind';
      if (reqForTarget > topSlab.min) status = 'urgent';

      return {
        id: 'a' + i, name: a.name, kyc: a.kyc, days: a.days, cards: a.cards || {},
        avg, slab, group, gate, earnings, unlocked, remDays,
        projKyc, projEarnings,
        reqForTarget, reqForGate, nextTier, status,
        bestDayKyc: a.bestDayKyc || 0,
        history: a.history || [],
        gapToLeader: leaderKyc - a.kyc,
        toGate: Math.max(0, gate - a.kyc),
        toTarget: Math.max(0, CONFIG.monthlyTarget - a.kyc),
      };
    });

    agents.sort((x, y) => y.kyc - x.kyc);
    agents.forEach((a, i) => { a.rank = i + 1; });

    const totalKyc = agents.reduce((s, a) => s + a.kyc, 0);
    const team = {
      totalKyc,
      target: CONFIG.teamTarget,
      targetAim: CONFIG.teamTargetAim,
      targetMax: CONFIG.teamTargetMax,
      pct: totalKyc / CONFIG.teamTargetMax,
      pctMin: totalKyc / CONFIG.teamTarget,
      pctAim: totalKyc / CONFIG.teamTargetAim,
      remDays,
      kycNeeded: Math.max(0, CONFIG.teamTarget - totalKyc),
      kycToAim: Math.max(0, CONFIG.teamTargetAim - totalKyc),
      kycToMax: Math.max(0, CONFIG.teamTargetMax - totalKyc),
      crossedGate: agents.filter(a => a.unlocked).length,
      perAgentPace: remDays > 0 && agents.length > 0
        ? (CONFIG.teamTargetAim - totalKyc) / remDays / agents.length
        : 0,
    };

    const paceKing = [...agents].sort((a, b) => b.avg - a.avg)[0] || agents[0];
    const bestDayAgent = [...agents].sort((a, b) => b.bestDayKyc - a.bestDayKyc)[0] || agents[0];
    const closestUnlock = [...agents]
      .filter(a => !a.unlocked)
      .sort((a, b) => a.toGate - b.toGate)[0]
      || [...agents].sort((a, b) => a.toGate - b.toGate)[0]
      || agents[0];

    return { agents, team, paceKing, closestUnlock, bestDayAgent };
  }

  /* '220' or '220 / 170' when groups differ — for headers. */
  const gateLabel = [...new Set(GROUPS.map(g => g.gate))].sort((x, y) => y - x).join(' / ');

  /* Card colours for the stacked bars. CUB uses the hero accent colour. */
  const CARD_COLORS = { RBL: '#F74C32', HDFC: '#2EE0FF', IOB: '#FF8533' };
  const CARD_FALLBACK = ['#FF42F7', '#80FF86', '#C2F6FF', '#FFC2FC'];
  function cardColor(card, accentColor) {
    if (card === 'CUB') return accentColor;
    if (CARD_COLORS[card]) return CARD_COLORS[card];
    let h = 0; for (const ch of card) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return CARD_FALLBACK[h % CARD_FALLBACK.length];
  }
  /* [[card, count], ...] with CUB first, then by count. */
  function cardEntries(cards) {
    return Object.entries(cards || {}).sort((x, y) =>
      (x[0] === 'CUB' ? -1 : y[0] === 'CUB' ? 1 : y[1] - x[1]));
  }
  /* Team totals per card, for the legend. */
  function teamCards(agents) {
    const t = {};
    (agents || []).forEach(a => Object.entries(a.cards || {}).forEach(([c, n]) => { t[c] = (t[c] || 0) + n; }));
    return cardEntries(t);
  }

  window.TRACKER = { CONFIG, SLABS, GROUPS, groupFor, gateLabel, parseCSV, derive, rateForDay, rateForAvg, slabForAvg, inr, inrPlain, calcRemainingDays, firstToReach, cardColor, cardEntries, teamCards };

})();
