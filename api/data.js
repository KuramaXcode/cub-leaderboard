// Leaderboard data feed.
// Source: "Conversion Dashboard - CC" → "Conversion Data" tab (view-by-link CSV export).
// Returns the latest month's conversions on every card for the CUB team's agents
// (agents with at least one CUB conversion that month), as
// Date, Phone Number, vKYC Status, RM, Card — with the phone column left blank,
// since the frontend only uses Date, RM and Card (see tracker/data.js parseCSV).
const SHEET_ID = '11Hk4P_OL7yPBq-MPwE03n2B0NdEcSslRlBgbLcRjeAo';
const GID = '635526849';
const CARD = 'CUB';

const MONTHS = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];

// RFC 4180-ish CSV parser (handles quoted fields with commas, quotes and newlines).
function parseCsv(text) {
  const rows = [];
  let row = [], field = '', i = 0, inQuotes = false;
  while (i < text.length) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i += 2; continue; }
        inQuotes = false; i++; continue;
      }
      field += c; i++; continue;
    }
    if (c === '"') { inQuotes = true; i++; continue; }
    if (c === ',') { row.push(field); field = ''; i++; continue; }
    if (c === '\r') { i++; continue; }
    if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; i++; continue; }
    field += c; i++;
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  return rows;
}

function monthKey(dateStr) {
  const m = String(dateStr || '').trim().match(/^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/);
  if (!m) return null;
  const mi = MONTHS.indexOf(m[2].toLowerCase());
  if (mi < 0) return null;
  return parseInt(m[3], 10) * 12 + mi;
}

function csvCell(v) {
  const s = String(v == null ? '' : v);
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function buildFeed(text) {
  const rows = parseCsv(text);
  if (!rows.length) throw new Error('empty sheet');
  const header = rows[0].map(h => h.trim().toLowerCase());
  const idx = name => header.indexOf(name);
  const iDate = idx('date'), iStatus = idx('vkyc status'), iRm = idx('rm'), iCard = idx('card');
  if ([iDate, iStatus, iRm, iCard].some(i => i < 0)) {
    throw new Error('expected columns Date, vKYC Status, RM, Card not found');
  }

  // Pass 1: every valid row, plus the latest month that has CUB conversions.
  const kept = [];
  let latest = -1;
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    const card = String(row[iCard] || '').trim().toUpperCase();
    if (!card || card.startsWith('#')) continue;
    const rm = String(row[iRm] || '').trim();
    if (!rm || rm.startsWith('#')) continue;
    const key = monthKey(row[iDate]);
    if (key == null) continue;
    if (card === CARD && key > latest) latest = key;
    kept.push({ key, date: row[iDate].trim(), status: String(row[iStatus] || '').trim(), rm, card });
  }

  // CUB team = agents with at least one CUB conversion in that month.
  // Their conversions on every card are included; other agents are left out.
  const team = new Set();
  for (const k of kept) if (k.key === latest && k.card === CARD) team.add(k.rm.toLowerCase());

  const out = ['Date,Phone Number,vKYC Status,RM,Card'];
  for (const k of kept) {
    if (k.key !== latest || !team.has(k.rm.toLowerCase())) continue;
    out.push([k.date, '', k.status, k.rm, k.card].map(csvCell).join(','));
  }
  return out.join('\n') + '\n';
}

async function handler(req, res) {
  const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${GID}`;
  try {
    const upstream = await fetch(url, { redirect: 'follow' });
    if (!upstream.ok) throw new Error(`sheets ${upstream.status}`);
    const ct = upstream.headers.get('content-type') || '';
    if (ct.includes('text/html')) throw new Error('sheet is not shared for link viewing');
    const csv = buildFeed(await upstream.text());
    res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=300');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.status(200).send(csv);
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
}

module.exports = handler;
module.exports.buildFeed = buildFeed;
