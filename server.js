import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 8080);
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';
const DIST_DIR = path.join(__dirname, 'dist');
const DATA_DIR = path.join(__dirname, 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

function todayKey() {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  return `DAILY-${y}-${m}-${d}`;
}

function createSeedStore() {
  const dailySeed = todayKey();
  const nowIso = new Date().toISOString();
  return {
    scores: [
      {
        id: 'seed-1',
        playerId: 'npc-kenji',
        displayName: 'Kenji_Binchotan',
        mode: 'daily',
        seed: dailySeed,
        score: 14820,
        perfectCount: 11,
        piecesServed: 14,
        avgCoverage: 74,
        maxStreak: 8,
        grade: 'S',
        createdAt: nowIso,
      },
      {
        id: 'seed-2',
        playerId: 'npc-haruka',
        displayName: 'HarukaTongs',
        mode: 'daily',
        seed: dailySeed,
        score: 12150,
        perfectCount: 9,
        piecesServed: 13,
        avgCoverage: 68,
        maxStreak: 6,
        grade: 'A',
        createdAt: nowIso,
      },
      {
        id: 'seed-3',
        playerId: 'npc-miso',
        displayName: 'ShioFirstSora',
        mode: 'daily',
        seed: dailySeed,
        score: 9430,
        perfectCount: 7,
        piecesServed: 11,
        avgCoverage: 62,
        maxStreak: 4,
        grade: 'B',
        createdAt: nowIso,
      },
      {
        id: 'seed-4',
        playerId: 'npc-master',
        displayName: 'OsakaGrillSensei',
        mode: 'score_attack',
        seed: 'YAK-MASTER',
        score: 18450,
        perfectCount: 14,
        piecesServed: 16,
        avgCoverage: 82,
        maxStreak: 11,
        grade: 'S',
        createdAt: nowIso,
      },
      {
        id: 'seed-5',
        playerId: 'npc-ren',
        displayName: 'Ren_Harami',
        mode: 'score_attack',
        seed: 'YAK-CLASSIC',
        score: 13200,
        perfectCount: 10,
        piecesServed: 13,
        avgCoverage: 71,
        maxStreak: 7,
        grade: 'A',
        createdAt: nowIso,
      },
    ],
    progress: {},
    challenges: {
      [dailySeed]: {
        seed: dailySeed,
        title: `Today's Chef Course (${dailySeed.replace('DAILY-', '')})`,
        mode: 'daily',
        creatorId: 'system',
        creatorName: 'Sumibi Dojo',
        topScore: 14820,
        createdAt: nowIso,
      },
      'YAK-MASTER': {
        seed: 'YAK-MASTER',
        title: 'Osaka Counter Classic',
        mode: 'score_attack',
        creatorId: 'system',
        creatorName: 'OsakaGrillSensei',
        topScore: 18450,
        createdAt: nowIso,
      },
    },
  };
}

function loadStore() {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const initial = createSeedStore();
      fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2));
      return initial;
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed.scores || !parsed.progress || !parsed.challenges) {
      throw new Error('Invalid store format');
    }
    return parsed;
  } catch {
    const initial = createSeedStore();
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2));
    return initial;
  }
}

function saveStore(store) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(store, null, 2));
  fs.renameSync(tmp, STORE_PATH);
}

let store = loadStore();

function sanitizeText(val, maxLen) {
  if (typeof val !== 'string') return '';
  return val.trim().replace(/[<>\r\n\t]/g, '').slice(0, maxLen);
}

function clampNum(val, min, max) {
  const n = Number(val);
  if (!Number.isFinite(n)) return null;
  return Math.max(min, Math.min(max, n));
}

const VALID_GRADES = new Set(['S', 'A', 'B', 'C', 'D']);
const VALID_MODES = new Set(['daily', 'score_attack']);
const ID_RE = /^[a-zA-Z0-9_-]{1,64}$/;
const SEED_RE = /^[A-Z0-9_-]{3,40}$/;

const app = express();
app.use(express.json({ limit: '64kb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/scores', (req, res) => {
  const mode = typeof req.query.mode === 'string' ? req.query.mode : '';
  const seed = typeof req.query.seed === 'string' ? req.query.seed.toUpperCase() : '';

  let list = store.scores.slice();
  if (mode && VALID_MODES.has(mode)) {
    list = list.filter((s) => s.mode === mode);
  }
  if (seed) {
    list = list.filter((s) => s.seed === seed);
  }
  list.sort((a, b) => b.score - a.score || b.perfectCount - a.perfectCount);
  res.json({ scores: list.slice(0, 50) });
});

app.post('/api/scores', (req, res) => {
  const body = req.body || {};
  const displayName = sanitizeText(body.displayName, 24);
  const mode = body.mode;
  const seed = sanitizeText(body.seed, 40).toUpperCase();
  const playerId = sanitizeText(body.playerId || 'guest', 64);
  const score = clampNum(body.score, 0, 500000);
  const perfectCount = clampNum(body.perfectCount, 0, 200);
  const piecesServed = clampNum(body.piecesServed, 0, 200);
  const avgCoverage = clampNum(body.avgCoverage, 0, 100);
  const maxStreak = clampNum(body.maxStreak, 0, 200);
  const grade = body.grade;

  if (!displayName || displayName.length < 1) {
    return res.status(400).json({ error: 'Display name is required (1-24 characters).' });
  }
  if (!VALID_MODES.has(mode)) {
    return res.status(400).json({ error: 'Invalid mode.' });
  }
  if (!SEED_RE.test(seed)) {
    return res.status(400).json({ error: 'Invalid seed format.' });
  }
  if (
    score === null ||
    perfectCount === null ||
    piecesServed === null ||
    avgCoverage === null ||
    maxStreak === null ||
    !VALID_GRADES.has(grade)
  ) {
    return res.status(400).json({ error: 'Invalid score metrics.' });
  }

  const entry = {
    id: crypto.randomUUID(),
    playerId: ID_RE.test(playerId) ? playerId : 'guest',
    displayName,
    mode,
    seed,
    score: Math.round(score),
    perfectCount: Math.round(perfectCount),
    piecesServed: Math.round(piecesServed),
    avgCoverage: Math.round(avgCoverage),
    maxStreak: Math.round(maxStreak),
    grade,
    createdAt: new Date().toISOString(),
  };

  store.scores.push(entry);
  if (store.challenges[seed] && entry.score > store.challenges[seed].topScore) {
    store.challenges[seed].topScore = entry.score;
  }
  saveStore(store);

  res.status(201).json({ entry });
});

app.get('/api/progress/:playerId', (req, res) => {
  const playerId = req.params.playerId;
  if (!ID_RE.test(playerId)) {
    return res.status(400).json({ error: 'Invalid player ID.' });
  }
  const existing = store.progress[playerId] || {
    playerId,
    displayName: 'Grill Apprentice',
    completedLessons: [],
    bestScoreAttack: 0,
    totalCutsCooked: 0,
    updatedAt: new Date().toISOString(),
  };
  res.json({ progress: existing });
});

app.put('/api/progress/:playerId', (req, res) => {
  const playerId = req.params.playerId;
  if (!ID_RE.test(playerId)) {
    return res.status(400).json({ error: 'Invalid player ID.' });
  }
  const body = req.body || {};
  const existing = store.progress[playerId] || {
    playerId,
    displayName: 'Grill Apprentice',
    completedLessons: [],
    bestScoreAttack: 0,
    totalCutsCooked: 0,
  };

  const displayName =
    body.displayName !== undefined ? sanitizeText(body.displayName, 24) : existing.displayName;
  const completedLessons = Array.isArray(body.completedLessons)
    ? Array.from(
        new Set(
          body.completedLessons
            .filter((x) => typeof x === 'string' && ID_RE.test(x))
            .slice(0, 16)
        )
      )
    : existing.completedLessons;
  const bestScoreAttack =
    body.bestScoreAttack !== undefined
      ? Math.max(existing.bestScoreAttack, Math.round(clampNum(body.bestScoreAttack, 0, 500000) ?? 0))
      : existing.bestScoreAttack;
  const totalCutsCooked =
    body.totalCutsCooked !== undefined
      ? Math.max(existing.totalCutsCooked, Math.round(clampNum(body.totalCutsCooked, 0, 100000) ?? 0))
      : existing.totalCutsCooked;

  const updated = {
    playerId,
    displayName: displayName || 'Grill Apprentice',
    completedLessons,
    bestScoreAttack,
    totalCutsCooked,
    updatedAt: new Date().toISOString(),
  };
  store.progress[playerId] = updated;
  saveStore(store);
  res.json({ progress: updated });
});

app.get('/api/challenges/:seed', (req, res) => {
  const seed = sanitizeText(req.params.seed, 40).toUpperCase();
  if (!SEED_RE.test(seed)) {
    return res.status(400).json({ error: 'Invalid seed.' });
  }
  const challenge = store.challenges[seed];
  if (!challenge) {
    return res.status(404).json({ error: 'Challenge seed not found.' });
  }
  res.json({ challenge });
});

app.post('/api/challenges', (req, res) => {
  const body = req.body || {};
  const seed = sanitizeText(body.seed, 40).toUpperCase();
  const title = sanitizeText(body.title, 60) || `Custom Course ${seed}`;
  const mode = VALID_MODES.has(body.mode) ? body.mode : 'score_attack';
  const creatorId = sanitizeText(body.creatorId || 'guest', 64);
  const creatorName = sanitizeText(body.creatorName, 24) || 'Grill Chef';
  const topScore = Math.round(clampNum(body.topScore ?? 0, 0, 500000) ?? 0);

  if (!SEED_RE.test(seed)) {
    return res.status(400).json({ error: 'Seed must be 3-40 chars (A-Z, 0-9, -, _).' });
  }

  const existing = store.challenges[seed];
  if (existing) {
    return res.status(200).json({ challenge: existing });
  }

  const challenge = {
    seed,
    title,
    mode,
    creatorId: ID_RE.test(creatorId) ? creatorId : 'guest',
    creatorName,
    topScore,
    createdAt: new Date().toISOString(),
  };
  store.challenges[seed] = challenge;
  saveStore(store);
  res.status(201).json({ challenge });
});

if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('*', (req, res) => {
    if (req.path.startsWith('/api/')) {
      return res.status(404).json({ error: 'API route not found.' });
    }
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, HOST, () => {
  console.log(`Sumibi Yakiniku Master listening at http://localhost:${PORT}`);
});
