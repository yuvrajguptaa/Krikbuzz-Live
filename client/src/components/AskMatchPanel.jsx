import React, { useState, useRef } from 'react';
import { Bot, Send, Mic, MicOff, Volume2, ShieldCheck, Sparkles } from 'lucide-react';
import { matchApi } from '../services/api';

const QUICK_QUESTIONS = [
  'Who is the top scorer?',
  'What is the current run rate?',
  'Who has taken the most wickets?',
  'Which over was the most expensive?',
  'How many boundaries have been scored?',
  'Give me the current match summary.',
];

export function AskMatchPanel({ matchId }) {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [history, setHistory] = useState([]);
  const recognitionRef = useRef(null);

  const supportsVoice =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  const submitQuestion = async (qText) => {
    const trimmed = String(qText || '').trim();
    if (!trimmed || loading) return;

    setLoading(true);
    setQuestion('');
    setHistory((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: 'user', text: trimmed },
    ]);

    try {
      const res = await matchApi.askMatch(matchId, trimmed);
      setHistory((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.answer,
          dataSeq: res.dataSeq,
          updatedAt: res.updatedAt,
          intent: res.intent,
          source: res.source,
        },
      ]);
    } catch (err) {
      setHistory((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: err.message || 'Unable to reach match assistant right now.',
          error: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const toggleVoice = () => {
    if (!supportsVoice) return;
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new SpeechRecognition();
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.maxAlternatives = 1;

    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) submitQuestion(transcript);
      setListening(false);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);

    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const speakText = (txt) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(txt);
    utter.rate = 1.02;
    window.speechSynthesis.speak(utter);
  };

  return (
    <div className="broadcast-card flex flex-col h-[430px] overflow-hidden">
      <div className="broadcast-card-header">
        <div className="flex items-center gap-2">
          <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
            <Bot className="h-3.5 w-3.5" aria-hidden="true" />
          </div>
          <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Ask the Match
          </h2>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
          <ShieldCheck className="h-2.5 w-2.5" />
          Grounded AI
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
        {history.length === 0 ? (
          <div className="space-y-3">
            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.06] p-3 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              <div className="flex items-center gap-1.5 font-bold text-emerald-600 dark:text-emerald-400 mb-1">
                <Sparkles className="h-3 w-3" />
                Verified Match Analyst
              </div>
              Every stat comes straight from live MongoDB records — zero invented numbers.
            </div>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => submitQuestion(q)}
                  className="rounded-full border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-white/[0.03] px-2.5 py-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:border-emerald-500/50 hover:text-emerald-600 dark:hover:text-emerald-300 transition-colors text-left"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          history.map((item) => (
            <div
              key={item.id}
              className={`flex ${item.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                  item.role === 'user'
                    ? 'bg-emerald-500 text-navy-950 font-semibold rounded-tr-sm'
                    : item.error
                      ? 'bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-300'
                      : 'bg-slate-100 dark:bg-white/[0.05] text-slate-800 dark:text-slate-200 rounded-tl-sm'
                }`}
              >
                <p>{item.text}</p>
                {item.role === 'assistant' && !item.error && (
                  <div className="mt-2 pt-1.5 border-t border-slate-200/70 dark:border-white/[0.06] flex items-center justify-between gap-2 text-[10px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    <span>SEQ #{item.dataSeq ?? 0}</span>
                    {typeof window !== 'undefined' && 'speechSynthesis' in window && (
                      <button
                        type="button"
                        onClick={() => speakText(item.text)}
                        className="inline-flex items-center gap-1 font-sans hover:text-emerald-400 transition-colors"
                        aria-label="Read answer aloud"
                      >
                        <Volume2 className="h-3 w-3" />
                        Listen
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))
        )}
        {loading && (
          <div className="inline-flex items-center gap-2 rounded-xl bg-slate-100 dark:bg-white/[0.05] px-3 py-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-ping" />
            Verifying live match stats...
          </div>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitQuestion(question);
        }}
        className="border-t border-slate-200/80 dark:border-white/[0.06] p-3 bg-slate-50/50 dark:bg-navy-950/30 flex items-center gap-2"
      >
        {supportsVoice && (
          <button
            type="button"
            onClick={toggleVoice}
            className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border transition-colors ${
              listening
                ? 'border-red-500 bg-red-500/20 text-red-400 animate-pulse'
                : 'border-slate-200 dark:border-white/[0.09] bg-white dark:bg-navy-850 text-slate-600 dark:text-slate-300 hover:text-emerald-400'
            }`}
            aria-label={listening ? 'Stop voice input' : 'Ask with voice'}
          >
            {listening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
          </button>
        )}
        <label htmlFor="ask-match-input" className="sr-only">
          Ask a question about the match
        </label>
        <input
          id="ask-match-input"
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask about score, batters, wickets..."
          className="flex-1 min-w-0 rounded-xl border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-navy-850 px-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading || !question.trim()}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-navy-950 hover:bg-emerald-400 disabled:opacity-45 transition-colors"
          aria-label="Submit question"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
    </div>
  );
}
