// Run: npm run greenbook-check
// Checks that this computer can reach NAFDAC's Greenbook and read a real record.
import { searchLive } from '../server/greenbook.js';

try {
  const products = await searchLive('04-8969', { length: 5 });
  const lonart = products.find((p) => p.nrn === '04-8969');
  if (!lonart) throw new Error('Reached the Greenbook, but 04-8969 was not in the answer.');
  console.log('✅ Greenbook reachable. 04-8969 is:', lonart.name, 'by', lonart.company);
  console.log('   Looks like:', lonart.looksLike);
} catch (err) {
  console.log('❌ Could not read the Greenbook:', err.message);
  console.log('   The app will still work using the small backup list in data/backup.json.');
  process.exitCode = 1;
}
