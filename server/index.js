// The ShineYourEye server.
//   GET  /api/health                     is the server awake?
//   GET  /api/check?nrn=04-8969&name=…   check a NAFDAC number (and, optionally, the name on the pack)
//   POST /api/scan  { image }            read a photo of the pack with AI, then run the same check
//   POST /api/alert { message }          check a forwarded "drug alert" against NAFDAC's official alerts
// In production it also serves the built React app from /dist.
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { findByNrn, findByName, backupInfo } from './greenbook.js';
import { normaliseNrn, looksLikeNrn } from './clean.js';
import { buildVerdict, ALWAYS_CHECK } from './verdict.js';
import { readPack, parseExpiry, visionEnabled } from './vision.js';
import { getAlerts, buildAlertVerdict, alertsMentioningNrn } from './alerts.js';

const app = express();
const PORT = process.env.PORT || 3001;
const here = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(here, '..', 'dist');

app.disable('x-powered-by');
app.set('trust proxy', 1);

// A small rate limit per visitor, so nobody floods NAFDAC's website through us.
const hits = new Map();
function rateLimit(req, res, next) {
  const now = Date.now();
  const recent = (hits.get(req.ip) || []).filter((t) => now - t < 60_000);
  if (recent.length >= 20) return res.status(429).json({ error: 'Slow down a little, then try again in a minute.' });
  recent.push(now);
  hits.set(req.ip, recent);
  next();
}

const text = (v, max) => (typeof v === 'string' ? v.slice(0, max).trim() : '');

app.get('/api/health', (_req, res) => res.json({ ok: true, scan: visionEnabled(), backup: backupInfo }));

// The shared check: used for typed numbers and for numbers read from a photo.
async function runCheck({ rawNrn, seenName = '', packExpiry = null }) {
  if (!looksLikeNrn(rawNrn)) {
    return { ...buildVerdict({ nrn: rawNrn, seenName, validNumber: false }), alwaysCheck: ALWAYS_CHECK };
  }
  const nrn = normaliseNrn(rawNrn);
  const { product, source, liveError } = await findByNrn(nrn);
  if (liveError) console.warn(`Greenbook live lookup failed (${liveError}); used backup.`);
  const result = buildVerdict({ nrn, seenName, product, source, packExpiry });
  // Has NAFDAC named this exact number in a public alert? (Fake numbers sometimes are.)
  const { alerts } = await getAlerts();
  result.alertsForNumber = alertsMentioningNrn(nrn, alerts).slice(0, 3);
  if (result.alertsForNumber.length && ['not_found', 'unknown'].includes(result.verdict)) {
    Object.assign(result, {
      verdict: 'flagged',
      headline: 'NAFDAC has warned that this number is fake',
      explain: "This exact NAFDAC number appears in an official NAFDAC alert about counterfeit medicine. Don't take it. Show it to a pharmacist and report it to NAFDAC.",
    });
  }
  // For a mismatch, show where the drug the user named is really registered, if we can find it.
  if (result.verdict === 'mismatch' && seenName) {
    const { products } = await findByName(seenName);
    result.realOnes = products.slice(0, 3);
  }
  return { ...result, alwaysCheck: ALWAYS_CHECK };
}

app.get('/api/check', rateLimit, async (req, res) => {
  res.json(await runCheck({ rawNrn: text(req.query.nrn, 30), seenName: text(req.query.name, 80), packExpiry: parseExpiry(text(req.query.expiry, 30)) }));
});

// Photos arrive as a data URL ("data:image/jpeg;base64,..."). The app shrinks them first, so 6 MB is plenty.
// Turn Gemini's error into a plain sentence, so "busy" only shows when it really is busy.
function scanErrorMessage(err) {
  if (err.name === 'TimeoutError') return 'Reading the photo took too long. Try again, or type the number.';
  if (err.status === 400 && /api key/i.test(err.message)) return "The server's photo-reader key isn't working. Type the number for now.";
  if (err.status === 401 || err.status === 403) return "The server's photo-reader key isn't allowed to do this. Type the number for now.";
  if (err.status === 429) return "The photo reader has hit its free limit for now. Try again in a minute, or type the number.";
  if (err.busy) return 'The photo reader is busy right now. Try again in a moment, or type the number.';
  return 'Something went wrong reading the photo. Try again, or type the number.';
}

app.post('/api/scan', rateLimit, express.json({ limit: '6mb' }), async (req, res) => {
  if (!visionEnabled()) return res.status(503).json({ error: 'Photo scanning is off on this server. Type the NAFDAC number instead.' });
  const m = String(req.body?.image ?? '').match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!m) return res.status(400).json({ error: "That file doesn't look like a photo. Try again with a JPG or PNG." });
  try {
    const scan = await readPack(m[2], m[1]);
    if (!scan.isMedicinePack) return res.json({ scan, needsRetake: "This doesn't look like a medicine pack. Take a photo of the box or label." });
    if (!scan.nrn) return res.json({ scan, needsRetake: "We couldn't read a NAFDAC number. Take a closer, sharper photo of the part that says \"NAFDAC Reg. No.\", or type it in." });
    res.json({ scan, ...(await runCheck({ rawNrn: scan.nrn, seenName: scan.name, packExpiry: parseExpiry(scan.expiry) })) });
  } catch (err) {
    console.warn('Scan failed:', err.message);
    res.status(502).json({ error: scanErrorMessage(err) });
  }
});

app.get('/api/alerts/latest', async (_req, res) => {
  const { alerts, source, savedOn } = await getAlerts();
  res.json({ source, savedOn: savedOn ?? null, alerts: alerts.slice(0, 6) });
});

app.post('/api/alert', rateLimit, express.json({ limit: '20kb' }), async (req, res) => {
  const message = text(req.body?.message, 4000);
  if (message.length < 15) return res.status(400).json({ error: 'Paste the whole message you received, so we can check it.' });
  res.json(buildAlertVerdict(message, await getAlerts()));
});

if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (_req, res) => res.sendFile(path.join(distDir, 'index.html')));
}

app.listen(PORT, () => console.log(`ShineYourEye server on http://localhost:${PORT}`));
