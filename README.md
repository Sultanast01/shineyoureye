# ShineYourEye 👁

**Check a medicine against Nigeria's official drug register in seconds.**

Snap a photo of a medicine pack, or type its NAFDAC number (and the name you see on it). ShineYourEye checks it against
NAFDAC's public [Greenbook](https://greenbook.nafdac.gov.ng) and tells you:

- ✅ **Matches:** the number is registered to this medicine. Here is what the real tablet and pack should look like.
- ⚠️ **Does not match:** the number is real but belongs to a *different* drug or company, a common trick in fake medicines.
- ❌ **Not registered:** no product in the Greenbook has this number.

It also checks **forwarded "drug alert" messages** from WhatsApp and Telegram against NAFDAC's
[official public alerts](https://nafdac.gov.ng/category/recalls-and-alerts/): is it a real alert, an old one, or not found?
It writes a polite reply you can share back to the group, and points out hoax warning signs.

It never says a medicine is "safe". A fake can copy a real number, so every result ends with what to check next
(expiry date, scratch code, seal, batch number) and how to report a suspect drug to NAFDAC.

Built for **HackTheCure 2026**, Health Education & Misinformation track (27 Dec 2026 – 2 Jan 2027).

## How it works

1. The browser sends the number to our small Express server.
2. The server asks the Greenbook's own search for that one number, the same way its website does. Answers are cached for 12 hours. The server never downloads the whole register.
3. If the Greenbook can't be reached, it uses a small saved list of common medicines (`data/backup.json`) and says so on screen.
4. For photos, `server/vision.js` asks Gemini to *read* the pack (number, name, batch, expiry). The AI only reads; NAFDAC's register decides.
5. `server/verdict.js` compares the registered record with the name on the pack and writes the result.

## Run it on your computer

You need Node.js 20 or newer.

```bash
npm install
npm run greenbook-check   # can this computer reach NAFDAC's Greenbook?
npm run alerts-refresh    # save NAFDAC's newest 200 alerts as an offline backup
# Photo scanning needs a free Gemini API key (https://aistudio.google.com). In PowerShell:
#   $env:GEMINI_API_KEY="your key"   (never put the key in code or on GitHub)
npm run server            # terminal 1: the API on port 3001
npm run dev               # terminal 2: the app on http://localhost:5173
npm test                  # the tests
```

## Data

Alerts come from NAFDAC's website feed (Recalls and Safety Alerts). `data/alerts-sample.json` holds a few real alerts for offline use.


Product details come from NAFDAC's Greenbook (greenbook.nafdac.gov.ng). Every result links to the official record.
`data/backup.json` holds 25 common medicines, copied on 27 Dec 2026, for when the live site is unreachable.

## Licence

MIT © 2026 Foyinsola Odekunle

## Read aloud and Learn

- **Read it to me**: every medicine result can be read aloud in English or Pidgin, using the voice built into the phone or browser (free, no API key, nothing leaves the device). Yorùbá text is shown, and is read aloud on devices that have a Yorùbá voice.
- **In plain words**: for medicines we have texts for (malaria ACTs, paracetamol, common antibiotics, diclofenac), a short leaflet-based summary of what the medicine is for and how to take it. Texts live in `src/content.js`.
- **Learn tab**: a daily "Myth or fact?" question with a streak, and myth-vs-fact cards by topic (malaria, fake drugs, herbal, antibiotics, vaccines), each readable aloud.

All health texts in `src/content.js` must be checked against the medicine leaflet or the named source before release.
