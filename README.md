<p align="center">
  <img src="docs/banner.png" alt="ShineYourEye: check a medicine against NAFDAC's official register before you take it" width="100%">
</p>

<p align="center">
  <a href="https://shineyoureye.onrender.com"><b>Try it live</b></a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#run-it-on-your-computer">Run it</a> ·
  <a href="#what-it-cant-do">What it can't do</a>
</p>

<p align="center">
  <img alt="React 18" src="https://img.shields.io/badge/React-18-12a08a">
  <img alt="Express on Node 20" src="https://img.shields.io/badge/Express-Node%2020-0f3d3a">
  <img alt="Data: NAFDAC Greenbook" src="https://img.shields.io/badge/data-NAFDAC%20Greenbook-ffcf5c">
  <img alt="24 tests" src="https://img.shields.io/badge/tests-20%20passing-12a08a">
  <img alt="MIT licence" src="https://img.shields.io/badge/licence-MIT-0f3d3a">
</p>

**ShineYourEye** checks a medicine's NAFDAC number against NAFDAC's official [Greenbook](https://greenbook.nafdac.gov.ng) register, and checks forwarded "NAFDAC warns…" messages against [NAFDAC's real alerts](https://nafdac.gov.ng/category/recalls-and-alerts/). It reads results aloud in **English, Pidgin and Yorùbá**, so people who don't read small print can use it too.

Built for **HackTheCure 2026**, Health Education & Misinformation track.

## What it does

<p align="center">
  <img src="docs/screens-1.png" alt="Home screen, a green match result for Lonart-DS, and a red result for a fake NAFDAC number" width="100%">
</p>

- **Check a medicine:** type the NAFDAC number and name, or **scan the pack** with your camera. You get one clear result:
  - 🟢 **Matches:** the number is registered to this medicine. The app shows what the real tablets look like, so you can compare.
  - 🔴 **Flagged:** NAFDAC has publicly warned that this number is used on fakes.
  - 🔴 **Does not match:** the number is real but belongs to a *different* medicine, or a different version (like Lonart vs Lonart-DS). This is a common faker's trick.
  - 🔴 **Not registered:** no product in the Greenbook has this number.
- **What to do now:** red results come with simple steps, **Call NAFDAC**, **Text NAFDAC** (free, using NAFDAC's own SMS short code 20543) and **Warn my group** for WhatsApp.
- **In plain words:** a short, leaflet-based summary of common medicines (malaria, paracetamol, antibiotics and more).

<p align="center">
  <img src="docs/screens-2.png" alt="A hoax alert spotted, the Learn tab with a daily myth or fact question, and the scan screen" width="100%">
</p>

- **Check an alert:** paste a forwarded message. The app tells you if NAFDAC really issued it, if it's old news, if it repeats a **known health myth** (like "salt water kills malaria"), or if there's no official alert. It points out hoax warning signs and writes a reply you can send back to the group.
- **Learn:** a daily "myth or fact?" question with a streak, and cards that flip from a common health myth to the fact.
- **Read it to me:** recorded voices in English and Yorùbá, and the phone's own voice for Pidgin.

## How it works

```mermaid
flowchart LR
    A[Phone<br/>React app] -- number or photo --> B[Express server]
    B -- photo only --> C[Google Gemini<br/>reads the pack]
    B -- NAFDAC number --> D[NAFDAC Greenbook<br/>official register]
    B -- number or message --> E[NAFDAC alerts]
    B --> F{Verdict rules}
    F --> A
```

1. The app sends the number (or a photo, shrunk on the phone) to the server.
2. For a photo, **Gemini only reads** the name, number and expiry. It never decides the result.
3. The server looks the number up in NAFDAC's Greenbook, one number at a time, the same way the Greenbook website does. Answers are cached for 12 hours.
4. The verdict rules (`server/verdict.js`) compare what's on the pack with NAFDAC's record, and check NAFDAC's alerts for that exact number.
5. If NAFDAC's sites are slow, the server uses a saved copy of common medicines and alerts, and says so on the result.

The Gemini key stays on the server. No accounts, no database: recent checks and the Learn streak stay on your phone.

## Try it yourself

| Type this number | With this name | You should see |
| --- | --- | --- |
| `04-9927` | Lonart-DS | 🟢 Matches |
| `04-6433` | Projeanil | 🔴 Flagged by NAFDAC |
| `04-8969` | Coartem | 🔴 Does not match (number belongs to Lonart) |
| `04-8969` | Lonart-DS | 🔴 Different version of the medicine |

The app also has a **"Try with real medicines"** list with 12 real NAFDAC numbers.

## Run it on your computer

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
npm run server   # window 1: the server on port 3001
npm run dev      # window 2: the app on http://localhost:5173
npm test         # the 24 tests
```

Photo scanning needs a free [Gemini API key](https://aistudio.google.com). Set it in the same window **before** `npm run server`, and never put it in code or on GitHub:

```powershell
$env:GEMINI_API_KEY="your key"
```

Useful extras: `npm run greenbook-check` tests whether your computer can reach NAFDAC's Greenbook, and `npm run alerts-refresh` saves NAFDAC's newest alerts as an offline copy.

<details>
<summary><b>Project layout</b></summary>

```
server/
  index.js      routes, rate limit, serves the built app
  greenbook.js  looks numbers up in NAFDAC's Greenbook (cached, with a saved copy)
  alerts.js     NAFDAC's public alerts, alert matching, hoax signs
  verdict.js    turns a lookup into match / mismatch / flagged / not found
  vision.js     asks Gemini to read a pack photo
  clean.js      tidies NAFDAC numbers and names
src/
  App.jsx       the screens
  Learn.jsx     daily question and myth cards
  ReadAloud.jsx read-aloud button and language switch
  content.js    plain-words texts, verdict lines, myths, test medicines
public/audio/   recorded voice lines (English, and yo/ for Yorùbá)
data/           saved copies of NAFDAC data for when the live sites are slow
tests/          node --test tests
```

</details>

## What it can't do

- **No app can see inside a pill.** A fake can copy a real number or be refilled into a real box. A green result is a good sign, not a guarantee. Always compare the pack and tablets with the official description.
- ShineYourEye is **not a pharmacist**. If you suspect a fake, keep the pack and receipt, show a pharmacist, and report it to NAFDAC.
- Forwarded messages written in Pidgin may only match "related" alerts for now.

## Data

- Product details: NAFDAC's [Greenbook](https://greenbook.nafdac.gov.ng). Every result links to the official record.
- Alerts: NAFDAC's [Recalls and Safety Alerts](https://nafdac.gov.ng/category/recalls-and-alerts/).
- Health texts in `src/content.js` come from medicine leaflets and the named sources. They should be checked by a pharmacist before wider release.

## Licence

MIT © 2026 Foyinsola Odekunle
