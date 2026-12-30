// Prints every recordable line as JSON, for scripts/make-voice.py.
import { voiceLines } from '../src/content.js';
console.log(JSON.stringify(voiceLines(), null, 2));
