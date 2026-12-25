import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { MessageSquare, Send, ShieldAlert, ShieldCheck } from 'lucide-react';
import { matchApi } from '../services/api';
import { appendChatMessage } from '../redux/matchSlice';
import { addToast } from '../redux/uiSlice';
import { getInitials, getAvatarColorClass, formatTimeShort } from '../utils/formatters';

export function FanChatPanel({ matchId, messages = [] }) {
  const dispatch = useDispatch();
  const { user } = useSelector((s) => s.auth);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState('');
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSend = async (e) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    setSending(true);
    setChatError('');
    try {
      const res = await matchApi.sendChat(matchId, trimmed);
      dispatch(appendChatMessage(res.message));
      setText('');
    } catch (err) {
      setChatError(err.message);
      dispatch(
        addToast({
          type: err.status === 429 ? 'warning' : 'error',
          message: err.message,
        })
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="broadcast-card flex flex-col h-[430px] overflow-hidden">
      <div className="broadcast-card-header">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-emerald-500" aria-hidden="true" />
          <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Fan Chat
          </h2>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
          <ShieldCheck className="h-2.5 w-2.5" />
          AI Safe · 5/10s
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center px-6 space-y-1.5">
            <MessageSquare className="h-6 w-6 text-slate-400 opacity-50" />
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Quiet in the stands
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Be the first fan to drop a cheer!
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isMe = user && msg.userId === user.id;
            return (
              <div
                key={msg.id}
                className={`flex items-start gap-2 ${isMe ? 'flex-row-reverse' : ''}`}
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold ${getAvatarColorClass(msg.userName)}`}
                >
                  {getInitials(msg.userName)}
                </span>
                <div
                  className={`max-w-[80%] rounded-2xl px-3 py-2 text-xs ${
                    isMe
                      ? 'bg-emerald-500 text-navy-950 font-medium rounded-tr-sm'
                      : 'bg-slate-100 dark:bg-white/[0.05] text-slate-800 dark:text-slate-200 rounded-tl-sm'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3 mb-0.5">
                    <span className="font-bold text-[10px] opacity-85 truncate">
                      {msg.userName}
                    </span>
                    <span className="font-mono text-[9px] opacity-60 tabular-nums shrink-0">
                      {formatTimeShort(msg.createdAt)}
                    </span>
                  </div>
                  {/* Plain text rendering prevents XSS */}
                  <p className="break-words whitespace-pre-wrap leading-snug">
                    {msg.text}
                  </p>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {chatError && (
        <div className="mx-3 mb-2 flex items-center gap-1.5 rounded-lg bg-red-500/10 border border-red-500/30 px-2.5 py-1.5 text-[11px] text-red-600 dark:text-red-300">
          <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{chatError}</span>
        </div>
      )}

      <div className="border-t border-slate-200/80 dark:border-white/[0.06] p-3 bg-slate-50/50 dark:bg-navy-950/30">
        {!user ? (
          <div className="text-center text-xs text-slate-500 dark:text-slate-400 py-1">
            <Link to="/login" className="font-bold text-emerald-500 hover:underline">
              Sign in
            </Link>{' '}
            to join the live conversation.
          </div>
        ) : (
          <form onSubmit={handleSend} className="space-y-1.5">
            <div className="flex items-center gap-2">
              <label htmlFor="fan-chat-input" className="sr-only">
                Chat message
              </label>
              <input
                id="fan-chat-input"
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={300}
                placeholder="Say something about the match..."
                className="flex-1 min-w-0 rounded-xl border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-navy-850 px-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={sending || !text.trim()}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-navy-950 hover:bg-emerald-400 disabled:opacity-45 transition-colors"
                aria-label="Send chat message"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </div>
            {text.length > 200 && (
              <div className="text-right font-mono text-[10px] text-slate-400 tabular-nums">
                {text.length}/300
              </div>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
