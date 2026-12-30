// Reads a photo of a medicine pack with Google Gemini and pulls out the details we check.
// The AI only READS the pack here. Whether the medicine is registered is decided by
// NAFDAC's Greenbook, never by the AI.

const BASE = 'https://generativelanguage.googleapis.com/v1beta';
// gemini-3.6-flash is fast and good at reading print. Reading a label needs very little "thinking",
// so we ask for the lowest level each model allows (thinking is what made it slow).
const MODEL = () => process.env.GEMINI_MODEL || 'gemini-3.6-flash';
const THINKING = { 'gemini-3.6-flash': 'minimal', 'gemini-3.8-flash': 'low', 'gemini-3-flash-preview': 'minimal' };

export const visionEnabled = () => Boolean(process.env.GEMINI_API_KEY);

const PROMPT = `You are reading a photo of a medicine pack, bottle or blister from Nigeria.
Copy ONLY what is printed. Never guess or invent anything. Use null when you can't read something clearly.

Return JSON with exactly these keys:
{
  "nafdac_number": the NAFDAC registration number, usually printed near "NAFDAC Reg. No." or "NAFDAC No." and shaped like "04-8969" or "A4-1680",
  "product_name": the brand name of the medicine, e.g. "Lonart",
  "strength": e.g. "20/120 mg",
  "manufacturer": the company name printed on the pack,
  "batch_number": the batch or lot number,
  "expiry_date": the expiry date exactly as printed (e.g. "03/2027" or "EXP 2027-03"),
  "is_medicine_pack": true if this photo shows a medicine package, otherwise false,
  "readable": true if the text is clear enough to read, otherwise false
}`;

// Models sometimes wrap JSON in ``` fences. Pull out the first {...} block.
export function extractJson(text) {
  const t = String(text || '').replace(/```(?:json)?/gi, '');
  const start = t.indexOf('{');
  const end = t.lastIndexOf('}');
  if (start < 0 || end < start) throw new Error('The AI reply had no JSON');
  return JSON.parse(t.slice(start, end + 1));
}

// Turn "03/2027", "EXP: 2027-03", "MAR 2027", "31/03/2027" into the LAST day of that month (YYYY-MM-DD).
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
export function parseExpiry(raw) {
  const s = String(raw ?? '').toLowerCase().replace(/exp(iry)?(\s*date)?[.:]?/g, ' ').trim();
  if (!s) return null;
  let month, year;
  let m;
  if ((m = s.match(/\b(\d{4})[-/.](\d{1,2})(?:[-/.]\d{1,2})?\b/))) { year = +m[1]; month = +m[2]; }
  else if ((m = s.match(/\b(?:\d{1,2}[-/.])?(\d{1,2})[-/.](\d{2}|\d{4})\b/))) { month = +m[1]; year = +m[2]; }
  else if ((m = s.match(/\b([a-z]{3})[a-z]*[\s.\-/]*(\d{2}|\d{4})\b/)) && MONTHS.includes(m[1])) { month = MONTHS.indexOf(m[1]) + 1; year = +m[2]; }
  else return null;
  if (year < 100) year += 2000;
  if (month < 1 || month > 12 || year < 2000 || year > 2100) return null;
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${year}-${String(month).padStart(2, '0')}-${String(last).padStart(2, '0')}`;
}

async function callGemini(model, base64, mimeType, timeoutMs, useThinking = true) {
  const res = await fetch(`${BASE}/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: PROMPT }, { inline_data: { mime_type: mimeType, data: base64 } }] }],
      generationConfig: {
        temperature: 0,
        responseMimeType: 'application/json',
        ...(useThinking && THINKING[model] ? { thinkingConfig: { thinkingLevel: THINKING[model] } } : {}),
      },
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    // Keep Google's own reason (it never contains the key), so the server window shows what really went wrong.
    let why = '';
    try { why = (await res.json())?.error?.message ?? ''; } catch { /* no JSON body */ }
    const err = new Error(`Gemini ${res.status} from ${model}: ${why.slice(0, 200)}`);
    err.status = res.status;
    err.busy = [429, 500, 503, 504].includes(res.status);
    throw err;
  }
  const data = await res.json();
  return extractJson(data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') ?? '');
}

// Backup models when the main one is busy. Set GEMINI_FALLBACK_MODELS to override.
// If the main model is busy or out of free quota, these lighter ones are tried next.
const DEFAULT_FALLBACKS = ['gemini-3.5-flash-lite', 'gemini-3.8-flash'];
function modelQueue() {
  const set = process.env.GEMINI_FALLBACK_MODELS;
  const extra = set !== undefined ? set.split(',').map((s) => s.trim()).filter(Boolean) : DEFAULT_FALLBACKS;
  return [...new Set([MODEL(), ...extra])];
}

// Ask one model; if Google refuses the thinking setting, ask again without it.
async function askModel(model, base64, mimeType, timeoutMs) {
  try { return await callGemini(model, base64, mimeType, timeoutMs, true); }
  catch (err) {
    if (err.status === 400 && /thinking/i.test(err.message)) return callGemini(model, base64, mimeType, timeoutMs, false);
    throw err;
  }
}

// All models together get 40 seconds, so the app (which waits 55) always hears back.
const TOTAL_MS = 40_000;

export async function readPack(base64, mimeType) {
  let lastErr;
  const deadline = Date.now() + TOTAL_MS;
  for (const model of modelQueue()) {
    const left = deadline - Date.now();
    if (left < 5_000) break;
    try {
      const r = await askModel(model, base64, mimeType, Math.min(25_000, left));
      return {
        nrn: typeof r.nafdac_number === 'string' ? r.nafdac_number : '',
        name: typeof r.product_name === 'string' ? r.product_name : '',
        strength: typeof r.strength === 'string' ? r.strength : '',
        manufacturer: typeof r.manufacturer === 'string' ? r.manufacturer : '',
        batch: typeof r.batch_number === 'string' ? r.batch_number : '',
        expiry: typeof r.expiry_date === 'string' ? r.expiry_date : '',
        isMedicinePack: r.is_medicine_pack !== false,
        readable: r.readable !== false,
      };
    } catch (err) {
      lastErr = err;
      console.warn(`Photo reader: ${err.message}`);
      // 404 = this model isn't open to this key, so try the next one. Other non-busy errors (bad key) won't get better.
      if (!err.busy && err.status !== 404 && err.name !== 'TimeoutError') break;
    }
  }
  throw lastErr ?? new Error('No AI model answered');
}
