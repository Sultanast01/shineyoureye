import React, { useEffect, useState } from 'react';
import * as I from './icons.jsx';
import { MYTHS, TOPICS, QUIZ } from './content.js';
import { playClips, stopSpeaking } from './speech.js';

// Today's date as "2026-12-29", used to pick the daily question and count the streak.
const dayKey = (d = new Date()) => d.toISOString().slice(0, 10);
const dayNumber = () => Math.floor(Date.now() / 86400000);

// The streak lives in this browser only (localStorage). Some browsers block it, so every use is wrapped.
function loadStreak() {
  try { return JSON.parse(localStorage.getItem('sye-streak')) ?? { last: null, count: 0, answered: null }; }
  catch { return { last: null, count: 0, answered: null }; }
}
function saveStreak(s) {
  try { localStorage.setItem('sye-streak', JSON.stringify(s)); } catch { /* streak just won't be saved */ }
}

function DailyQuiz({ streak, setStreak }) {
  const q = QUIZ[dayNumber() % QUIZ.length];
  const today = dayKey();
  const answer = streak.last === today ? streak.answered : null;

  function pick(choice) {
    const yesterday = dayKey(new Date(Date.now() - 86400000));
    const count = streak.last === yesterday ? streak.count + 1 : 1;
    const next = { last: today, count, answered: choice };
    setStreak(next); saveStreak(next);
  }

  return (
    <div className="quiz">
      <p className="quiz-top">Today's question</p>
      <h2 className="quiz-q">"{q.q}"</h2>
      {answer === null ? (
        <div className="quiz-btns">
          <button type="button" className="q-myth" onClick={() => pick('myth')}>Myth</button>
          <button type="button" className="q-fact" onClick={() => pick('fact')}>Fact</button>
        </div>
      ) : (
        <div className="quiz-answer" role="status">
          <b>{answer === q.answer ? 'Correct!' : 'Not quite.'}</b> It's a {q.answer}. {q.why}
          <span className="quiz-next">Come back tomorrow for a new one.</span>
        </div>
      )}
    </div>
  );
}

// One myth card. Tap it to flip from the myth to the fact.
const CARD_TONES = ['peach', 'mint', 'sun', 'lilac'];
function MythCard({ m, i, reading, onRead }) {
  const [open, setOpen] = useState(false);
  const tone = CARD_TONES[i % CARD_TONES.length];
  return (
    <div className={`myth-tile ${tone}${open ? ' open' : ''}`}>
      <button type="button" className="myth-face" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="myth-kind">{open ? 'FACT' : 'MYTH'}</span>
        {open && <span className="myth-was">{m.myth}</span>}
        <b>{open ? m.fact : m.myth}</b>
        <span className="myth-cta">{open ? 'Tap to see the myth' : 'Tap to see the truth →'}</span>
      </button>
      {open && (
        <div className="myth-foot">
          <button type="button" className="mini-read" onClick={onRead}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" /><path d="M16 9a4 4 0 0 1 0 6" /></svg>
            {reading ? 'Stop' : 'Read aloud'}
          </button>
          <span className="myth-src">{m.source}</span>
        </div>
      )}
    </div>
  );
}

export default function LearnScreen({ go, children }) {
  const [topic, setTopic] = useState('all');
  const [reading, setReading] = useState(null);
  const [streak, setStreak] = useState(loadStreak);
  useEffect(() => () => stopSpeaking(), []);

  const shown = MYTHS.filter((m) => topic === 'all' || m.topic === topic);
  // The streak counts only if it was kept up to yesterday or today.
  const alive = streak.count > 0 && (streak.last === dayKey() || streak.last === dayKey(new Date(Date.now() - 86400000)));

  function read(m) {
    if (reading === m.myth) { stopSpeaking(); setReading(null); return; }
    playClips([`myth-${m.id}`], `Myth: ${m.myth} Fact: ${m.fact}`, () => setReading(null));
    setReading(m.myth);
  }

  return (
    <div className="screen">
      <header className="title-row">
        <div><small>2 minutes a day</small><h1>Learn</h1></div>
        {alive && <span className="streak"><I.Flame width={18} /> {streak.count} {streak.count === 1 ? 'day' : 'days'}</span>}
      </header>

      <DailyQuiz streak={streak} setStreak={setStreak} />

      <div className="chips topics" role="group" aria-label="Topics">
        {TOPICS.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={topic === id} className={topic === id ? 'on' : ''} onClick={() => setTopic(id)}>{label}</button>
        ))}
      </div>

      <div className="myth-grid">
        {shown.map((m, i) => <MythCard key={m.myth} m={m} i={i} reading={reading === m.myth} onRead={() => read(m)} />)}
      </div>

      <button type="button" className="glass claim-box" onClick={() => go('alert')}>
        <I.Search width={20} /> Heard a health claim? Check it here
      </button>
      {children}
    </div>
  );
}
