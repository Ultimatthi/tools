// Balanced boards: a JavaScript port of dealing.py (create_board, create_session, board_to_pbn)
// with the DDS double-dummy solver as WebAssembly (dds.js, the same DDS that endplay uses).
// Change against the Python original: the balancing loop regenerates a RANDOM board, not the one with the
// largest |par|, so big swings (slams) are not thinned out. Fewer than 2 boards are refused.
// Module worker: message in {n}; out {t:'stage'|'deal'|'done'|'error', ...}
const say = m => postMessage(m);
let dds = null, count = 0;

// ---- constants (as dealing.py) ----
const POS = ['N', 'E', 'S', 'W'];                       // dealer, also DDS player 0..3
const VULS = ['None', 'NS', 'EW', 'All'];               // PBN names of none, northsouth, eastwest, both
const DDS_VUL = { None: 0, All: 1, NS: 2, EW: 3 };      // DDS / endplay numbering
const RANKS = 'AKQJT98765432';

// unbiased random integer below n from the browser's crypto source
const rnd = n => { const a = new Uint32Array(1), lim = Math.floor(2 ** 32 / n) * n; let x; do { crypto.getRandomValues(a); x = a[0]; } while (x >= lim); return x % n; };
const choice = a => a[rnd(a.length)];

// endplay generate_deal(): a uniformly random deal, 'N:S.H.D.C ...'
function generateDeal() {
  const c = [...Array(52).keys()];
  for (let i = 51; i > 0; i--) { const j = rnd(i + 1); [c[i], c[j]] = [c[j], c[i]]; }
  const hands = [0, 1, 2, 3].map(h => c.slice(h * 13, h * 13 + 13));
  return 'N:' + hands.map(h => [0, 1, 2, 3].map(s => h.filter(x => (x / 13 | 0) === s).sort((a, b) => a - b).map(x => RANKS[x % 13]).join('')).join('.')).join(' ');
}

// endplay par(): CalcDDtablePBN, then DealerPar. Score from North-South's point of view.
function par(deal, dealer, vul) {
  const M = dds, p = M._malloc(80), t = M._malloc(80), r = M._malloc(8 + 100);
  try {
    M.stringToUTF8(deal, p, 80);
    let e = M.ccall('CalcDDtablePBN', 'number', ['number', 'number'], [p, t]); if (e !== 1) throw new Error('DDS error ' + e);
    const table = [...Array(5)].map((_, s) => [...Array(4)].map((_, h) => M.getValue(t + 4 * (s * 4 + h), 'i32')));
    e = M.ccall('DealerPar', 'number', ['number', 'number', 'number', 'number'], [t, r, dealer, vul]); if (e !== 1) throw new Error('DDS error ' + e);
    const n = M.getValue(r, 'i32'), contracts = [];
    for (let i = 0; i < n; i++) contracts.push(...expand(M.UTF8ToString(r + 8 + i * 10, 10)));
    return { score: M.getValue(r + 4, 'i32'), contracts, table };
  } finally { M._free(p); M._free(t); M._free(r); }
}
// DDS text '4S-NS+1', '5D*-EW-3', '6N-N' -> one contract per declarer, as endplay prints them with SHDC: '4SN+1', '4SS+1'
function expand(s) {
  const m = /^(\d)([SHDCN])(\*{0,2})-(NS|EW|[NESW])([+-]\d+)?$/.exec(s.trim());
  if (!m) return ['Pass'];
  const [, lvl, st, dbl, side, res] = m;
  return side.split('').map(seat => `${lvl}${st === 'N' ? 'NT' : st}${seat}${'x'.repeat(dbl.length)}${res || '='}`);
}

// ---- board / session creation (as dealing.py) ----
function createBoard(number) {
  const i = number - 1, deal = generateDeal(), dealer = i % 4, vul = VULS[((i / 4 | 0) + i % 4) % 4];
  const p = par(deal, dealer, DDS_VUL[vul]);
  say({ t: 'deal', k: ++count });
  return { number, deal, dealer: POS[dealer], vul, parContract: p.contracts, parScore: p.score, table: p.table };
}

function createSession(n) {
  // a single board can practically never be balanced: par scores are almost never within ±50
  if (n < 2) throw new Error('a balanced session needs at least 2 boards');
  const indices = [...Array(n)].map((_, k) => k + 1);
  const missing = choice(indices), sample = indices.filter(i => i !== missing);
  // Step 1: all boards except the missing one
  const boards = {};
  let sum = 0;
  for (const i of sample) { boards[i] = createBoard(i); sum += boards[i].parScore; }
  // Step 2: a pool of 32 candidates for the missing slot
  let cands = [...Array(32)].map(() => createBoard(missing));
  for (;;) {
    const best = cands.reduce((a, c) => Math.abs(sum + c.parScore) < Math.abs(sum + a.parScore) ? c : a);
    const total = sum + best.parScore;
    if (Math.abs(total) <= 50) { boards[missing] = best; return { boards: indices.map(i => boards[i]), total }; }
    // Step 3: regenerate a random board and try again
    const k = choice(sample);
    sum -= boards[k].parScore; boards[k] = createBoard(k); sum += boards[k].parScore;
  }
}

// ---- PBN (board_to_pbn and write_pbn_file), plus the DD table DDS already computed ----
// DoubleDummyTricks: 20 hex digits, declarer N S E W, each NT S H D C (DDS table: [strain S H D C NT][hand N E S W])
const ddHex = tab => [0, 2, 1, 3].map(h => [4, 0, 1, 2, 3].map(s => tab[s][h].toString(16)).join('')).join('');
const boardToPbn = b => [
  `[Board "${b.number}"]`, `[Dealer "${b.dealer}"]`, `[Vulnerable "${b.vul}"]`, `[Deal "${b.deal}"]`,
  `[DoubleDummyTricks "${ddHex(b.table)}"]`, `[OptimumScore "NS ${b.parScore}"]`, `[ParContract "${b.parContract.join(';')}"]`,
].join('\n');

// for tests in Node: the same functions, without the worker
if (typeof process === 'object' && process.versions?.node) globalThis.__dealing = { setDds: M => { dds = M; }, par, createSession, boardToPbn, generateDeal };

onmessage = async e => {
  try {
    if (!dds) {
      say({ t: 'stage', s: 'dds' });
      const { default: Loader } = await import('./dds.js');
      const M = await Loader();
      M.ccall('SetMaxThreads', null, ['number'], [0]);
      dds = M;
    }
    say({ t: 'stage', s: 'deal' });
    count = 0;
    const { boards, total } = createSession(e.data.n);
    say({ t: 'done', pbn: boards.map(boardToPbn).join('\n\n'), sum: total, deals: count });
  } catch (err) {
    say({ t: 'error', s: String(err && err.message || err) });
  }
};
