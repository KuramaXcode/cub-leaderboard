/* =============================================================
   CUB TELESALES LEADERBOARD — MONTHLY CONFIG
   Edit this file at the start of each month, then git push.
   No other file needs to change.
   ============================================================= */

window.TRACKER_CONFIG = {

  /* ── TARGETS ──────────────────────────────────────────────── */
  monthlyTarget:  220,   // KYCs each agent must hit
  barMax:         300,   // KYC count the leaderboard progress bars run to (100% = this)
  gate:           220,   // default gate (per-group gates live in TRACKER_GROUPS)
  teamTarget:     3300,  // team floor target (shown on progress bar)
  teamTargetAim:  3700,  // team aim / stretch target
  teamTargetMax:  4000,  // team max / moonshot (100% bar = this)

  /* ── SPECIAL MONTHLY CHALLENGES ──────────────────────────── */
  // Challenge 1 — blue card (e.g. LED Panda, first to hit a KYC milestone)
  challenge1Eyebrow:   'special challenge',
  incentivePrizeAt:    220,
  incentivePrizeLabel: 'win the led panda 🐼',
  incentivePrizeDesc:  'first agent to hit 220 kycs takes the trophy home',

  // Challenge 2 — purple card (fastest to monthly target)
  challenge2Eyebrow:   'special challenge',
  mysteryATitle:       '🎁 fastest to 280 kycs',
  mysteryADesc:        'first agent to close 280 kycs this month wins a prize',
  mysteryATarget:      280,   // differs from monthlyTarget (220)

  // Challenge 3 — green card (best single day)
  challenge3Eyebrow:   'special challenge',
  mysteryBTitle:       '🎁 best day on the floor',
  mysteryBDesc:        'most kycs completed in a single working day this month',
  mysteryBNote:        'record resets each month · prize announced end of month',

};

/* ── GROUPS ──────────────────────────────────────────────────
   Each group has its own monthly gate. `sprint` is the daily KYC
   count used to project the max possible KYCs for the month.
   No rupee amounts live here: incentives are being revised and are
   deliberately not shipped to the browser.
   The FIRST group is the default for any agent not listed in a
   group's `members` (matched case-insensitively on the sheet's RM name).
   ─────────────────────────────────────────────────────────── */
window.TRACKER_GROUPS = [
  {
    id: 'mg220', gate: 220, sprint: 15,
    members: ['Anjali Bharti', 'Antara', 'Fiza', 'Hanok', 'Khushboo', 'Kunal Kumar', 'Mayank',
              'Pratikshya', 'Rishabh Kumar', 'Sanjana', 'Sonali', 'Yashveer Singh', 'Yashveer', 'Satyam',
              'Arpit', 'Anoj', 'Nikhil', 'Nitika', 'Ritika'],
  },
];
