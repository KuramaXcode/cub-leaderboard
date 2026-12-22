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
