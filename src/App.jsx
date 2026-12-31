import React, { useEffect, useRef, useState } from 'react';
import { checkMedicine, scanPack, shrinkPhoto, wakeServer, checkAlert, latestAlerts } from './api.js';
import * as I from './icons.jsx';
import Splash from './Splash.jsx';
import LearnScreen from './Learn.jsx';
import ReadAloud from './ReadAloud.jsx';
import { plainFor, VERDICT_EN, VERDICT_PCM, VERDICT_YO, TEST_MEDICINES, TRICK_TESTS } from './content.js';

// How long the opening animation shows. It always plays; there is no skip.
const SPLASH_MS = 3200;
// NAFDAC's free phone line, for the "Call NAFDAC" button on a bad result.
const NAFDAC_PHONE = '08001623322'; // NAFDAC complaints line, 0800-1-NAFDAC (checked on nafdac.gov.ng, Dec 2026)
const NAFDAC_SMS = '20543'; // NAFDAC's free PRASCOR SMS short code for consumer complaints (nafdac.gov.ng)

// ---------- examples judges can tap (all use real NAFDAC records) ----------
const ALERT_EXAMPLES = [
  { label: 'Real alert', text: 'BREAKING!!! NAFDAC warns that fake Augmentin 625mg tablets, batch AC3N, are in the market. Share with everyone you love!!!' },
  { label: 'Old alert', text: 'Please beware o. NAFDAC says Paludex artemether lumefantrine malaria tablets are counterfeit. Forward to all your groups.' },
  { label: 'Hoax', text: 'URGENT URGENT!!! NAFDAC SAYS DRINKING HOT WATER AND SALT KILLS MALARIA IN ONE DAY. FORWARD TO ALL GROUPS NOW!!!' },
];

const MED_STYLE = {
  match: { tone: 'good', icon: '✓', tag: 'Matches NAFDAC record' },
  mismatch: { tone: 'bad', icon: '!', tag: 'Does not match' },
  not_found: { tone: 'bad', icon: '✕', tag: 'Not registered' },
  expired: { tone: 'bad', icon: '⌛', tag: 'Expired pack' },
  flagged: { tone: 'bad', icon: '!', tag: 'Flagged by NAFDAC' },
  unknown: { tone: 'wait', icon: '?', tag: "Couldn't check" },
  bad_number: { tone: 'wait', icon: '?', tag: 'Check the number' },
};
const ALERT_STYLE = {
  official: { tone: 'good', icon: '✓', tag: 'Official NAFDAC alert' },
  old: { tone: 'wait', icon: '⏳', tag: 'Real, but old' },
  related: { tone: 'wait', icon: '≈', tag: 'Related alerts only' },
  myth: { tone: 'bad', icon: '✕', tag: 'Known health myth' },
  not_found: { tone: 'wait', icon: '!', tag: 'No official alert' },
  unknown: { tone: 'wait', icon: '?', tag: "Couldn't check" },
};

const prettyDate = (iso) => {
  const t = Date.parse(iso);
  return Number.isNaN(t) ? iso : new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
};

// ---------- small building blocks ----------
function Fact({ label, value }) {
  if (!value) return null;
  return <div className="fact"><dt>{label}</dt><dd>{value}</dd></div>;
}

function Verdict({ style, headline, explain, chips = [] }) {
  const shown = chips.filter(Boolean);
  return (
    <div className={`hero ${style.tone}`}>
      <span className="hero-mark" aria-hidden="true">{style.icon}</span>
      <div className="verdict">
        <span className="badge" aria-hidden="true">{style.icon}</span>
        <div>
          <p className="tag">{style.tag}</p>
          <h2>{headline}</h2>
        </div>
      </div>
      {shown.length > 0 && (
        <div className="hero-chips">{shown.map((c, i) => <span key={c} className={i === shown.length - 1 ? 'on' : ''}>{c}</span>)}</div>
      )}
      <p className="explain">{explain}</p>
    </div>
  );
}

// A round glassy button with an icon (back, help).
function RoundBtn({ label, onClick, children }) {
  return <button type="button" className="round" aria-label={label} onClick={onClick}>{children}</button>;
}

// Screen title row: back button, title, and an optional button on the right.
function TopBar({ title, onBack, right }) {
  return (
    <header className="top-row">
      <RoundBtn label="Back to home" onClick={onBack}><I.Back width={20} /></RoundBtn>
      <span className="top-title">{title}</span>
      {right ?? <span className="round-gap" />}
    </header>
  );
}

const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };

function AlertLink({ a }) {
  return (
    <a className="alert-row" href={a.link} target="_blank" rel="noreferrer">
      <span className="alert-date">{prettyDate(a.date)}</span>
      <span className="alert-title">{a.title}</span>
    </a>
  );
}

function ShareReply({ text: reply }) {
  const [copied, setCopied] = useState(false);
  // Add this app's own address (localhost on a laptop, the Render link once deployed), so people can try it too.
  const text = reply.replace('(Checked with ShineYourEye)', `(Checked with ShineYourEye: ${window.location.origin})`);
  async function copy() {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* clipboard blocked: user can select the text */ }
  }
  return (
    <div className="glass reply">
      <h3>Reply to the group</h3>
      <p className="reply-text">{text}</p>
      <div className="reply-actions">
        <button type="button" className="soft" onClick={copy}><I.Copy width={18} /> {copied ? 'Copied!' : 'Copy'}</button>
        <a className="soft wa" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer"><I.Share width={18} /> WhatsApp</a>
        <a className="soft tg" href={`https://t.me/share/url?url=${encodeURIComponent('https://nafdac.gov.ng/category/recalls-and-alerts/')}&text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer"><I.Share width={18} /> Telegram</a>
      </div>
    </div>
  );
}

const Spinner = () => <span className="spinner" aria-hidden="true" />;

// ---------- Home ----------
function HomeScreen({ go, onQuickCheck, latest }) {
  const [q, setQ] = useState('');
  const first = latest?.alerts?.[0];
  return (
    <div className="screen home">
      <header className="home-top">
        <I.Eye size={44} />
        <div className="home-hi">
          <span>{greeting()}</span>
          <b>Hello there</b>
        </div>
        <button type="button" className="round" aria-label="Latest NAFDAC alerts" onClick={() => document.getElementById('latest')?.scrollIntoView({ behavior: 'smooth' })}>
          <I.Bell width={20} />{first && <i className="dot" />}
        </button>
      </header>

      <h1 className="home-title">Shine your eye<br /><span>before you take it.</span></h1>

      <form className="pill-search" onSubmit={(e) => { e.preventDefault(); if (q.trim()) onQuickCheck(q); }}>
        <I.Search width={20} className="muted-ico" />
        <input aria-label="NAFDAC number" placeholder="Type a NAFDAC number" value={q} onChange={(e) => setQ(e.target.value)} />
        <button type="submit" className="go" aria-label="Check this number"><I.Arrow width={20} /></button>
      </form>

      <div className="bento">
        <button type="button" className="tile-big" onClick={() => go('medicine')}>
          <span><small>Most used</small><b>Is my medicine real?</b></span>
          <I.CapsuleArt />
          <span className="tile-cta">Check now <I.Arrow width={16} /></span>
        </button>
        <button type="button" className="tile-small peach" onClick={() => go('alert')}>
          <span className="tile-ico"><I.Chat width={20} /></span>
          <b>Check a forwarded alert</b>
        </button>
        <button type="button" className="tile-small lilac" onClick={() => go('learn')}>
          <span className="daily">Daily</span>
          <b>Myth or<br />fact?</b>
          <I.PillFace />
        </button>
      </div>

      <section className="glass latest" id="latest">
        <div className="row-head"><h3>Latest from NAFDAC</h3><a href="https://nafdac.gov.ng/category/recalls-and-alerts/" target="_blank" rel="noreferrer">See all</a></div>
        {!latest && <p className="muted">Loading official alerts…</p>}
        {latest?.alerts?.length === 0 && <p className="muted">Couldn't load alerts right now.</p>}
        {latest?.alerts?.slice(0, 3).map((a) => (
          <a key={a.link} className="latest-row" href={a.link} target="_blank" rel="noreferrer">
            <span className="warn-ico"><I.Warning width={20} /></span>
            <span><b>{a.title}</b><small>{prettyDate(a.date)} · Public alert</small></span>
          </a>
        ))}
      </section>
    </div>
  );
}

// ---------- Medicine check ----------
function Scanned({ scan, photo }) {
  const bits = [['NAFDAC No.', scan.nrn], ['Name', scan.name], ['Strength', scan.strength], ['Company', scan.manufacturer], ['Batch', scan.batch], ['Expiry', scan.expiry]].filter(([, v]) => v);
  return (
    <div className="glass scanned">
      {photo && <img src={photo} alt="Your photo of the medicine pack" />}
      <div>
        <p className="card-title">What we read on your pack</p>
        {bits.length ? <dl>{bits.map(([k, v]) => <Fact key={k} label={k} value={v} />)}</dl> : <p>Nothing readable.</p>}
        <p className="hint">Wrong? Fix it in the boxes above and press Check again.</p>
      </div>
    </div>
  );
}

function MedicineResult({ result }) {
  const s = MED_STYLE[result.verdict] ?? MED_STYLE.unknown;
  const p = result.product;
  const [lang, setLang] = useState('en');
  // Plain words only when the number really belongs to this medicine.
  const plain = result.verdict === 'match' ? plainFor(p) : null;
  // "Read it to me" reads only the result. The plain-words card has its own button.
  const say = {
    en: VERDICT_EN[result.verdict] ?? result.headline,
    pcm: VERDICT_PCM[result.verdict] ?? null,
    yo: VERDICT_YO[result.verdict] ?? null,
  };
  return (
    <section className={`result ${s.tone}`} aria-live="polite">
      <Verdict style={s} headline={result.headline} explain={result.explain} chips={[result.seenName || p?.name, result.nrn, s.tag]} />
      <ReadAloud texts={say} clips={[`verdict-${result.verdict}`]} lang={lang} setLang={setLang} showText />
      {plain && (
        <div className="plain-card">
          <div className="plain-head">
            <h3><I.Book width={18} /> In plain words</h3>
            <ReadAloud texts={{ en: plain.en, pcm: plain.pcm, yo: plain.yo }} clips={plain.ids.map((id) => `plain-${id}`)} lang={lang} setLang={setLang} small />
          </div>
          <p>{plain[lang] ?? plain.en}</p>
          {!plain[lang] && lang !== 'en' && <p className="plain-small">Not in this language yet, so here it is in English.</p>}
          <p className="plain-small">From the medicine's leaflet. Your doctor's or pharmacist's advice comes first.</p>
        </div>
      )}
      {DANGER.includes(result.verdict) && <WhatToDo result={result} />}
      {result.notes?.map((n) => <p key={n} className="note">{n}</p>)}

      {result.alertsForNumber?.length > 0 && (
        <div className="warn-box">
          <p className="card-title">⚠️ NAFDAC has warned about this number</p>
          {result.alertsForNumber.map((a) => <AlertLink key={a.link} a={a} />)}
        </div>
      )}

      {p && (
        <div className="glass block">
          <h3>{result.verdict === 'mismatch' ? `What ${p.nrn} is really registered to` : 'What the real one looks like'}</h3>
          <dl>
            <Fact label="Name" value={p.name} />
            <Fact label="Registered by" value={p.company} />
            <Fact label="Contains" value={p.strength ? `${p.ingredient} (${p.strength})` : p.ingredient} />
            <Fact label="Form" value={p.form} />
            <Fact label="Looks like" value={p.looksLike} />
            <Fact label="Pack size" value={p.packSize} />
            <Fact label="Status" value={p.status} />
          </dl>
          <p className="hint">"Registered by" is the company that holds the NAFDAC licence. The pack may name a different factory as the maker (for example one in India). That is normal.</p>
          {p.link && <a className="link" href={p.link} target="_blank" rel="noreferrer">Open NAFDAC's official record ↗</a>}
        </div>
      )}


      {result.realOnes?.length > 0 && (
        <div className="glass block">
          <h3>"{result.seenName}" in the Greenbook</h3>
          <ul className="plain">{result.realOnes.map((r) => <li key={r.nrn}><b>{r.name}</b> · {r.company} · <code>{r.nrn}</code></li>)}</ul>
        </div>
      )}

      <div className="glass block">
        <h3>Before you take it</h3>
        <ul className="checks">{result.alwaysCheck?.map((c) => <li key={c}>{c}</li>)}</ul>
      </div>
      <p className="source">{result.source === 'live' ? '🟢 Checked live against NAFDAC Greenbook' : "🟡 NAFDAC's site didn't answer, so this used our saved copy of common medicines"}</p>
    </section>
  );
}

// Recent checks stay on this phone only (localStorage). Some browsers block it, so every use is wrapped.
function loadRecent() { try { return JSON.parse(localStorage.getItem('sye-recent')) ?? []; } catch { return []; } }
function saveRecent(item) {
  const list = [item, ...loadRecent().filter((r) => r.nrn !== item.nrn)].slice(0, 4);
  try { localStorage.setItem('sye-recent', JSON.stringify(list)); } catch { /* not saved, that's fine */ }
}

function MedicineScreen({ med, setMed, run, onScan, busy, error, canScan, goHome }) {
  const [showHelp, setShowHelp] = useState(false);
  const recent = loadRecent();
  return (
    <div className="screen">
      <TopBar title="Check a medicine" onBack={goHome} right={<RoundBtn label="Where do I find the number?" onClick={() => setShowHelp(!showHelp)}><I.Info width={20} /></RoundBtn>} />
      <h1 className="page-title">Let's check<br />your medicine</h1>
      {showHelp && <p className="glass tip">Look for <b>"NAFDAC Reg. No."</b> on the box or bottle label. It looks like <b>04-8969</b> or <b>A4-0445</b>.</p>}

      <div className="seg" role="group" aria-label="How to check">
        <button type="button" onClick={onScan} disabled={!canScan || Boolean(busy)}><I.Camera width={18} /> {busy === 'scan' ? 'Reading…' : 'Scan pack'}</button>
        <button type="button" className="on" aria-pressed="true"><I.Keyboard width={18} /> Type number</button>
      </div>

      <form className="glass form" onSubmit={(e) => { e.preventDefault(); run(); }}>
        <label htmlFor="nrn">NAFDAC Reg. No.</label>
        <div className="nrn-box">
          <input id="nrn" className="nrn-input" autoComplete="off" placeholder="04-8969" value={med.nrn} onChange={(e) => setMed({ ...med, nrn: e.target.value })} />
          {/^[a-z0-9]{2}-?\d{4,6}$/i.test(med.nrn.trim()) && <span className="nrn-ok" aria-hidden="true"><I.Check width={16} /></span>}
        </div>
        <div className="two">
          <div>
            <label htmlFor="name">Medicine name</label>
            <input id="name" autoComplete="off" placeholder="Lonart" value={med.name} onChange={(e) => setMed({ ...med, name: e.target.value })} />
          </div>
          <div>
            <label htmlFor="expiry">Expiry <span className="optional">(opt.)</span></label>
            <input id="expiry" autoComplete="off" placeholder="MM/YY" value={med.expiry} onChange={(e) => setMed({ ...med, expiry: e.target.value })} />
          </div>
        </div>
        <button type="submit" className="primary" disabled={Boolean(busy)}>{busy === 'check' ? <><Spinner /> Checking with NAFDAC…</> : <>Check with NAFDAC <span className="primary-arrow"><I.Arrow width={16} /></span></>}</button>
        {error && <p className="error" role="alert">{error}</p>}
      </form>

      {med.scan && <Scanned scan={med.scan} photo={med.photo} />}
      {med.result && <MedicineResult result={med.result} />}

      {recent.length > 0 && !med.result && (
        <>
          <div className="row-head"><h3>Recently checked</h3><small>On this phone only</small></div>
          <div className="recent">
            {recent.map((r) => (
              <button type="button" key={r.nrn} disabled={Boolean(busy)} onClick={() => run({ nrn: r.nrn, name: r.name, expiry: '' })}>
                <span className={`r-ico ${r.good ? 'good' : 'bad'}`}>{r.good ? <I.Check width={16} /> : <I.Close width={16} />}</span>
                <span><b>{r.name || r.nrn}</b><small className={r.good ? '' : 'bad'}>{r.label}</small></span>
              </button>
            ))}
          </div>
        </>
      )}
      <TestMedicines disabled={Boolean(busy)} onPick={(m) => run({ nrn: m.nrn, name: m.name, expiry: '' })} />
    </div>
  );
}

// ---------- Real medicines to test with ----------
function TestMedicines({ onPick, disabled }) {
  const [all, setAll] = useState(false);
  const shown = all ? TEST_MEDICINES : TEST_MEDICINES.slice(0, 4);
  return (
    <section className="glass tests" aria-labelledby="tests-title">
      <h2 id="tests-title" className="card-title">Try with real medicines</h2>
      <p className="hint">Real NAFDAC numbers you can test with. Any registered medicine works, not just these.</p>
      <div className="tricks">
        {TRICK_TESTS.map((t) => (
          <button type="button" key={t.label} className={`trick ${t.tone}`} disabled={disabled} onClick={() => onPick(t)}>{t.label}</button>
        ))}
      </div>
      <ul className="test-list">
        {shown.map((m) => (
          <li key={m.nrn}>
            <button type="button" disabled={disabled} onClick={() => onPick(m)}>
              <span className="t-name">{m.name}<span className="t-use">{m.use}</span></span>
              <span className="t-nrn">{m.nrn}</span>
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="t-more" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${TEST_MEDICINES.length}`}</button>
    </section>
  );
}

// ---------- What to do when a medicine looks fake ----------
const DANGER = ['flagged', 'not_found', 'mismatch', 'expired'];

function WhatToDo({ result }) {
  const expired = result.verdict === 'expired';
  const steps = expired
    ? ["Don't take it. Expired medicine may not work, or may harm you.", 'Take it back to where you bought it and ask for a new pack.', 'Already took some and feel unwell? See a health worker now.']
    : ["Stop. Don't take it, and don't give it to anyone.", 'Keep the pack and receipt. They help NAFDAC trace the seller.', 'Already took some and feel unwell? See a health worker now.'];
  const name = result.seenName || result.product?.name || '';
  // NAFDAC's free SMS line for reporting suspected fakes (PRASCOR, short code 20543, all networks).
  const sms = `Suspected fake medicine: ${name || 'unknown name'}, NAFDAC No. ${result.nrn}. Bought at: `;
  const warn = `Shine your eye! I checked ${name ? `${name} ` : ''}(NAFDAC No. ${result.nrn}) on ShineYourEye: ${result.headline}. Please don't buy or take it. Check yours here: ${window.location.origin}`;
  return (
    <div className="glass todo">
      <h3>What to do now</h3>
      <ol>{steps.map((t) => <li key={t}>{t}</li>)}</ol>
      <div className="todo-actions">
        {!expired && <a className="danger-btn" href={`tel:${NAFDAC_PHONE}`}><I.Phone width={18} /> Call NAFDAC</a>}
        {!expired && <a className="calm-btn" href={`sms:${NAFDAC_SMS}?&body=${encodeURIComponent(sms)}`}><I.Chat width={18} /> Text NAFDAC (free)</a>}
        <a className="calm-btn" href={`https://wa.me/?text=${encodeURIComponent(warn)}`} target="_blank" rel="noreferrer"><I.Share width={18} /> Warn my group</a>
      </div>
    </div>
  );
}

// ---------- Scan screen (camera guide) ----------
// The phone's own camera takes the photo (most reliable on cheap Android phones).
// This screen just shows people how to frame the pack first, like the mockup.
function ScanScreen({ onShoot, onGallery, onType, onClose }) {
  return (
    <div className="scan">
      <div className="scan-top">
        <button type="button" className="round dark" onClick={onClose} aria-label="Close"><I.Close width={20} /></button>
        <span>Scan a pack</span>
        <span className="round-gap" aria-hidden="true" />
      </div>
      <p className="scan-hint">Fit the <b>front of the pack</b> and the <b>NAFDAC number</b> inside the box</p>
      <div className="scan-frame" aria-hidden="true">
        <i className="c tl" /><i className="c tr" /><i className="c bl" /><i className="c br" />
        <div className="scan-pack">
          <span className="sp-band">Your medicine</span>
          <span className="sp-nrn">NAFDAC Reg. No. 04-8969</span>
        </div>
        <div className="scan-line" />
      </div>
      <p className="scan-pill"><I.Torch width={16} /> Good light helps</p>
      <div className="scan-sheet">
        <div className="scan-bar">
          <button type="button" className="sq" onClick={onGallery} aria-label="Choose a photo from your gallery"><I.Gallery width={24} /></button>
          <button type="button" className="shutter" onClick={onShoot} aria-label="Open camera and take photo"><span /></button>
          <button type="button" className="sq" onClick={onType} aria-label="Type the number instead"><I.Keyboard width={24} /></button>
        </div>
        <p>The photo is only read to find the name and number. NAFDAC's register decides the result.</p>
      </div>
    </div>
  );
}

// ---------- Alert check ----------
function AlertResult({ result }) {
  const s = ALERT_STYLE[result.verdict] ?? ALERT_STYLE.unknown;
  return (
    <section className={`result ${s.tone}`} aria-live="polite">
      <Verdict style={s} headline={result.headline} explain={result.explain} />
      {result.myth && (
        <div className="glass block">
          <h3>The myth and the fact</h3>
          <dl>
            <Fact label="Myth" value={result.myth.myth} />
            <Fact label="Fact" value={result.myth.fact} />
            <Fact label="Source" value={result.myth.source} />
          </dl>
        </div>
      )}
      {result.matches?.length > 0 && result.verdict !== 'not_found' && result.verdict !== 'myth' && (
        <div className="glass block">
          <h3>{result.verdict === 'official' || result.verdict === 'old' ? 'The official NAFDAC notice' : 'Closest NAFDAC alerts'}</h3>
          {result.matches.slice(0, result.verdict === 'not_found' ? 0 : 3).map((a) => <AlertLink key={a.link} a={a} />)}
        </div>
      )}
      {result.hoaxSigns?.length > 0 && (
        <div className="glass block">
          <h3>Warning signs in this message</h3>
          <ul className="checks warn">{result.hoaxSigns.map((h) => <li key={h}>{h}</li>)}</ul>
        </div>
      )}
      {result.reply && <ShareReply text={result.reply} />}
      <p className="source">{result.source === 'live' ? `🟢 Compared with ${result.checkedCount} official NAFDAC alerts, live` : `🟡 NAFDAC's site didn't answer, so we compared with our saved copy (${result.savedOn ?? 'recent'})`}</p>
    </section>
  );
}

function AlertScreen({ latest }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const ref = useRef(null);
  useEffect(() => { if (result) ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, [result]);

  async function run(message = text) {
    setBusy(true); setError(''); setResult(null);
    try { setResult(await checkAlert(message)); } catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  return (
    <div className="screen">
      <header className="title-row">
        <div><small>Got a forwarded message?</small><h1>Check an alert</h1></div>
        <span className="title-ico blue" aria-hidden="true"><I.Chat width={26} /></span>
      </header>
      <form className="glass form" onSubmit={(e) => { e.preventDefault(); run(); }}>
        <label htmlFor="msg">Paste the WhatsApp or Telegram message</label>
        <textarea id="msg" rows={6} placeholder="Paste the whole message here…" value={text} onChange={(e) => setText(e.target.value)} />
        <button type="submit" className="primary" disabled={busy || text.trim().length < 15}>{busy ? <><Spinner /> Checking NAFDAC's alerts…</> : 'Check message'}</button>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="chips"><span>Try:</span>{ALERT_EXAMPLES.map((ex) => (
          <button type="button" key={ex.label} className="chip" disabled={busy} onClick={() => { setText(ex.text); run(ex.text); }}>{ex.label}</button>
        ))}</div>
      </form>
      <div ref={ref}>{result && <AlertResult result={result} />}</div>
      {latest?.alerts?.length > 0 && (
        <>
          <div className="row-head"><h3>Latest NAFDAC alerts</h3><a href="https://nafdac.gov.ng/category/recalls-and-alerts/" target="_blank" rel="noreferrer">See all</a></div>
          <div className="alert-cards">
            {latest.alerts.slice(0, 4).map((a) => (
              <a key={a.link} className="glass alert-card" href={a.link} target="_blank" rel="noreferrer">
                <span className={/recall/i.test(a.title) ? 'kind recall' : 'kind'}>{/recall/i.test(a.title) ? 'Recall' : 'Alert'}</span>
                <b>{a.title}</b>
                <small>{prettyDate(a.date)}</small>
              </a>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// ---------- Help ----------
function HelpCards() {
  return (
    <div className="help-cards">
      <h2 className="section-title">How ShineYourEye works</h2>
      <div className="glass">
        <ol className="plain">
          <li>We look up the NAFDAC number in NAFDAC's <b>Greenbook</b>, the official list of approved products.</li>
          <li>We check it belongs to the medicine on your pack, and show what the real one looks like.</li>
          <li>For forwarded messages, we compare them with NAFDAC's <b>official public alerts</b>.</li>
        </ol>
      </div>
      <div className="glass" id="report">
        <p className="card-title">Suspect a fake?</p>
        <ul className="checks">
          <li>Don't take it. Keep the pack and receipt.</li>
          <li>Show it to a pharmacist.</li>
          <li>Report it to NAFDAC through <a href="https://nafdac.gov.ng" target="_blank" rel="noreferrer">nafdac.gov.ng</a> or NAFDAC's Med Safety app.</li>
        </ul>
      </div>
      <div className="glass note-card">
        <p className="card-title">What we can't do</p>
        <p>No app can see inside a pill. A fake can copy a real number or be poured into a real box. A "match" is a good sign, not a guarantee. ShineYourEye is not a pharmacist.</p>
      </div>
    </div>
  );
}

// ---------- App shell ----------
const TABS = [
  { id: 'home', label: 'Home', Icon: I.Home },
  { id: 'medicine', label: 'Medicine', Icon: I.Pill },
  { id: 'alert', label: 'Alerts', Icon: I.Chat },
  { id: 'learn', label: 'Learn', Icon: I.Book },
];

export default function App() {
  const [tab, setTab] = useState('home');
  const [med, setMed] = useState({ nrn: '', name: '', expiry: '', result: null, scan: null, photo: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [canScan, setCanScan] = useState(true);
  const [latest, setLatest] = useState(null);
  const fileRef = useRef(null);
  const galleryRef = useRef(null);
  const [splash, setSplash] = useState(true);

  // The opening animation always plays, then the app opens on Home. The server wakes up behind it.
  useEffect(() => { const t = setTimeout(() => setSplash(false), SPLASH_MS); return () => clearTimeout(t); }, []);

  useEffect(() => {
    wakeServer().then((h) => { if (h.scan === false) setCanScan(false); });
    latestAlerts().then(setLatest).catch(() => setLatest({ alerts: [] }));
  }, []);
  useEffect(() => { window.scrollTo({ top: 0 }); }, [tab]);

  async function runMedicine(values = med) {
    const v = { ...med, ...values };
    if (!v.nrn.trim()) { setError('Type the NAFDAC number from the pack first.'); return; }
    setTab('medicine'); setBusy('check'); setError(''); setMed({ ...v, result: null, scan: values === med ? med.scan : null });
    try {
      const result = await checkMedicine(v.nrn, v.name, v.expiry);
      setMed((m) => ({ ...m, result }));
      remember(result);
      setTimeout(() => document.querySelector('.result')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    } catch (err) {
      setError(err.name === 'TimeoutError' ? 'That took too long. Please try again.' : err.message);
    } finally { setBusy(false); }
  }

  // Keep the last few checks on this phone, for the "Recently checked" row.
  function remember(result) {
    if (!result?.nrn || !MED_STYLE[result.verdict] || result.verdict === 'bad_number' || result.verdict === 'unknown') return;
    saveRecent({ nrn: result.nrn, name: result.seenName || result.product?.name || '', good: result.verdict === 'match', label: MED_STYLE[result.verdict].tag });
  }

  function startScan() {
    if (!canScan) { setTab('medicine'); setError('Photo scanning is off on this server. Type the NAFDAC number instead.'); return; }
    setError(''); setTab('scan');
  }

  async function onPhoto(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setTab('medicine'); setBusy('scan'); setError(''); setMed((m) => ({ ...m, result: null, scan: null }));
    try {
      const photo = await shrinkPhoto(file);
      setMed((m) => ({ ...m, photo }));
      const r = await scanPack(photo);
      setMed((m) => ({ ...m, scan: r.scan, nrn: r.scan?.nrn || '', name: r.scan?.name || '', expiry: r.scan?.expiry || '', result: r.needsRetake ? null : r }));
      if (!r.needsRetake) remember(r);
      if (r.needsRetake) setError(r.needsRetake);
      else setTimeout(() => document.querySelector('.result')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    } catch (err) {
      setError(err.name === 'TimeoutError' ? 'Reading the photo took too long. Try again, or type the number.' : err.message);
    } finally { setBusy(false); }
  }

  if (splash) return <Splash />;

  return (
    <div className={tab === 'scan' ? 'app dark' : 'app'}>
      {tab !== 'scan' && <div className="glow" aria-hidden="true" />}
      <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden onChange={onPhoto} />
      <input ref={galleryRef} type="file" accept="image/*" hidden onChange={onPhoto} />
      {tab === 'scan' && (
        <ScanScreen onShoot={() => fileRef.current?.click()} onGallery={() => galleryRef.current?.click()} onType={() => setTab('medicine')} onClose={() => setTab('home')} />
      )}
      {tab !== 'scan' && (<>
      <main>
        {tab === 'home' && <HomeScreen go={setTab} latest={latest} onQuickCheck={(nrn) => runMedicine({ nrn, name: '', expiry: '' })} />}
        {tab === 'medicine' && <MedicineScreen med={med} setMed={setMed} run={runMedicine} onScan={startScan} busy={busy} error={error} canScan={canScan} goHome={() => setTab('home')} />}
        {tab === 'alert' && <AlertScreen latest={latest} />}
        {tab === 'learn' && <LearnScreen go={setTab}><HelpCards /></LearnScreen>}
        <p className="footnote">ShineYourEye is not a pharmacist. It compares what's on your pack or message with NAFDAC's public data.</p>
      </main>
      <nav className="tabbar" aria-label="Main">
        {TABS.slice(0, 2).map(({ id, label, Icon }) => (
          <button key={id} type="button" className={tab === id ? 'active' : ''} aria-label={label} aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}><Icon width={24} /></button>
        ))}
        <button type="button" className="scan-fab" aria-label="Scan a medicine pack" onClick={startScan}><I.ScanIcon width={26} /></button>
        {TABS.slice(2).map(({ id, label, Icon }) => (
          <button key={id} type="button" className={tab === id ? 'active' : ''} aria-label={label} aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}><Icon width={24} /></button>
        ))}
      </nav>
      </>)}
    </div>
  );
}
