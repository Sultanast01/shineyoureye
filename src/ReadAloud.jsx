import React, { useEffect, useState } from 'react';
import { canSpeak, playClips, speak, stopSpeaking } from './speech.js';
import { RECORDED } from './content.js';

const LANGS = [['en', 'English'], ['pcm', 'Pidgin'], ['yo', 'Yorùbá']];

// "Read it to me" button plus a language switch.
// texts = { en, pcm, yo }: what to say in each language. A missing language falls back to a short note.
// clips = recorded English lines to play instead of the phone voice (see scripts/make-voice.py).
// small = just a little "Read" button (no language switch), for the plain-words card.
// showText = show the sentence being read, so the words on screen match the voice.
export default function ReadAloud({ texts, clips, lang, setLang, small = false, showText = false }) {
  const [speaking, setSpeaking] = useState(false);
  const [note, setNote] = useState('');

  // Stop talking when the result changes or the screen closes.
  useEffect(() => () => stopSpeaking(), []);
  useEffect(() => { setSpeaking(false); setNote(''); }, [texts.en, lang]);

  if (!canSpeak() && !clips?.length) return null;

  function toggle() {
    if (speaking) { stopSpeaking(); setSpeaking(false); return; }
    const text = texts[lang];
    if (!text) { setNote("We don't have this in that language yet. Try English."); return; }
    const done = () => setSpeaking(false);
    // Use real recordings when every line for this language has one; otherwise the phone's voice.
    const recorded = clips?.length && (lang === 'en' || clips.every((id) => RECORDED[lang]?.includes(id)));
    const ok = recorded ? playClips(clips, text, done, lang) : speak(text, lang, done);
    if (!ok) { setNote("The Yorùbá recording for this one isn't added yet. The Yorùbá words are on screen."); return; }
    setNote('');
    setSpeaking(true);
  }

  function pick(id) {
    stopSpeaking(); setSpeaking(false); setNote(''); setLang(id);
  }

  const icon = <svg width={small ? 15 : 18} height={small ? 15 : 18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" /><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" /></svg>;

  if (small) {
    return (
      <span className="ra-small-wrap">
        <button type="button" className="mini-read" onClick={toggle} aria-pressed={speaking}>{icon} {speaking ? 'Stop' : 'Read'}</button>
        {note && <span className="ra-note" role="status">{note}</span>}
      </span>
    );
  }

  return (
    <div className="readaloud">
      <div className="ra-row">
        <button type="button" className="ra-btn" onClick={toggle} aria-pressed={speaking}>
          {icon}
          {speaking ? 'Stop reading' : 'Read it to me'}
        </button>
        <div className="ra-langs" role="group" aria-label="Language">
          {LANGS.map(([id, label]) => (
            <button key={id} type="button" aria-pressed={lang === id} className={lang === id ? 'on' : ''} onClick={() => pick(id)}>{label}</button>
          ))}
        </div>
      </div>
      {showText && lang !== 'en' && texts[lang] && <p className="ra-said" lang={lang === 'yo' ? 'yo' : 'pcm'}>“{texts[lang]}”</p>}
      {note && <p className="ra-note" role="status">{note}</p>}
    </div>
  );
}
