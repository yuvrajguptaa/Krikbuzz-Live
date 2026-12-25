import React from 'react';
import { getTeamShort } from '../utils/formatters';

export function TeamCrest({ teamName = '', size = 'md' }) {
  const lower = String(teamName).toLowerCase();
  const isIndia = lower.includes('india');
  const isAus = lower.includes('australia');
  const short = getTeamShort(teamName);

  const dims =
    size === 'sm'
      ? 'h-6 w-6 text-[9px] rounded-md'
      : size === 'lg'
        ? 'h-11 w-11 text-xs rounded-xl'
        : 'h-8 w-8 text-[10px] rounded-lg';

  const style = isIndia
    ? 'bg-gradient-to-br from-sky-500 to-blue-700 text-white border-sky-400/40 shadow-sm'
    : isAus
      ? 'bg-gradient-to-br from-amber-400 to-yellow-600 text-navy-950 border-amber-300/50 shadow-sm'
      : 'bg-gradient-to-br from-emerald-500 to-teal-700 text-white border-emerald-400/40 shadow-sm';

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center border font-display font-extrabold tracking-tight select-none ${dims} ${style}`}
      aria-hidden="true"
    >
      {short}
    </span>
  );
}
