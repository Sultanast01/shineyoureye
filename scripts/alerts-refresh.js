// Run: npm run alerts-refresh
// Saves NAFDAC's newest 200 public alerts to data/alerts-backup.json, used when the live site is down.
import fs from 'node:fs';
import { fetchLiveAlerts } from '../server/alerts.js';

try {
  const alerts = await fetchLiveAlerts();
  const out = { source: 'NAFDAC Recalls and Safety Alerts (nafdac.gov.ng)', savedOn: new Date().toISOString().slice(0, 10), alerts };
  fs.writeFileSync(new URL('../data/alerts-backup.json', import.meta.url), JSON.stringify(out, null, 1));
  console.log(`✅ Saved ${alerts.length} alerts. Newest: ${alerts[0].date} – ${alerts[0].title}`);
} catch (err) {
  console.log('❌ Could not reach NAFDAC:', err.message);
  process.exitCode = 1;
}
