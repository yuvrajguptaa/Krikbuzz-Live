import React from 'react';

export function BallBadge({ label, size = 'md' }) {
  const str = String(label ?? '0');
  let colorClass =
    'bg-slate-100 text-slate-700 border-slate-300 dark:bg-navy-800 dark:text-slate-300 dark:border-white/10';

  if (str === 'W') {
    colorClass =
      'bg-gradient-to-br from-red-500 to-rose-600 text-white border-red-400/60 font-extrabold shadow-[0_0_12px_-2px_rgba(239,68,68,0.55)]';
  } else if (str === '6') {
    colorClass =
      'bg-gradient-to-br from-emerald-400 to-emerald-600 text-navy-950 border-emerald-300/70 font-black shadow-[0_0_12px_-2px_rgba(16,185,129,0.6)]';
  } else if (str === '4') {
    colorClass =
      'bg-gradient-to-br from-sky-400 to-blue-600 text-white border-sky-300/60 font-extrabold shadow-[0_0_10px_-2px_rgba(56,189,248,0.5)]';
  } else if (str.startsWith('WD') || str.startsWith('NB')) {
    colorClass =
      'bg-amber-500/15 text-amber-700 border-amber-500/40 dark:text-amber-300 font-bold';
  } else if (str === '0') {
    colorClass =
      'bg-slate-200/80 text-slate-500 border-slate-300/80 dark:bg-white/[0.04] dark:text-slate-400 dark:border-white/[0.08] font-semibold';
  }

  const sizeClass =
    size === 'sm'
      ? 'min-w-[26px] h-[26px] px-1 text-[10px]'
      : size === 'lg'
        ? 'min-w-[36px] h-[36px] px-2 text-xs'
        : 'min-w-[30px] h-[30px] px-1.5 text-[11px]';

  return (
    <span
      className={`inline-flex items-center justify-center rounded-full border font-mono tabular-nums select-none transition-transform ${sizeClass} ${colorClass}`}
      aria-label={str === 'W' ? 'Wicket' : `${str} runs`}
    >
      {str === '0' ? '•' : str}
    </span>
  );
}
