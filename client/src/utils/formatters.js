export function formatRelativeTime(isoString) {
  if (!isoString) return 'Never';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(isoString).getTime()) / 1000));
  if (diffSec < 3) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `${min}m ago`;
  return new Date(isoString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function formatTimeShort(isoString) {
  if (!isoString) return '';
  return new Date(isoString).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getTeamFlag(teamName) {
  const lower = String(teamName || '').toLowerCase();
  if (lower.includes('india')) return '🇮🇳';
  if (lower.includes('australia')) return '🇦🇺';
  return '🏏';
}

export function getTeamShort(teamName) {
  const lower = String(teamName || '').toLowerCase();
  if (lower.includes('india')) return 'IND';
  if (lower.includes('australia')) return 'AUS';
  return String(teamName || 'TM').slice(0, 3).toUpperCase();
}

export function getInitials(name) {
  if (!name) return '?';
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

const AVATAR_PALETTES = [
  'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
  'bg-sky-500/20 text-sky-300 border-sky-500/30',
  'bg-amber-500/20 text-amber-300 border-amber-500/30',
  'bg-violet-500/20 text-violet-300 border-violet-500/30',
  'bg-rose-500/20 text-rose-300 border-rose-500/30',
  'bg-teal-500/20 text-teal-300 border-teal-500/30',
];

export function getAvatarColorClass(seed = '') {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash << 5) - hash + seed.charCodeAt(i);
    hash |= 0;
  }
  return AVATAR_PALETTES[Math.abs(hash) % AVATAR_PALETTES.length];
}
