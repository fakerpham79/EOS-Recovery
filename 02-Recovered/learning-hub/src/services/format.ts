/**
 * Vietnamese-friendly formatting, search normalization, and XP helpers.
 */

export function normalizeText(input: string): string {
  return (input || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .trim();
}

export function matchesQuery(haystack: string, query: string): boolean {
  const q = normalizeText(query);
  if (!q) return true;
  return normalizeText(haystack).includes(q);
}

export function toLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(dateKey: string, delta: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + delta);
  return toLocalDateKey(dt);
}

export function formatDateVi(dateOrIso: string | Date): string {
  const dt = typeof dateOrIso === 'string'
    ? (/^\d{4}-\d{2}-\d{2}$/.test(dateOrIso)
      ? (() => { const [y, m, d] = dateOrIso.split('-').map(Number); return new Date(y, m - 1, d); })()
      : new Date(dateOrIso))
    : dateOrIso;
  if (Number.isNaN(dt.getTime())) return String(dateOrIso);
  return dt.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function formatDateTimeVi(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  if (mins === 0) return `${secs} giây`;
  if (secs === 0) return `${mins} phút`;
  return `${mins}p ${String(secs).padStart(2, '0')}g`;
}

export function formatTimer(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const XP_PER_LEVEL = 100;

export function getLevelInfo(xp: number) {
  const safeXp = Math.max(0, xp || 0);
  const level = Math.floor(safeXp / XP_PER_LEVEL) + 1;
  const currentXp = safeXp % XP_PER_LEVEL;
  const progress = (currentXp / XP_PER_LEVEL) * 100;
  const rank =
    level >= 10 ? 'Đại học giả' :
    level >= 7 ? 'Chiến lược gia' :
    level >= 5 ? 'Nhà nghiên cứu' :
    level >= 3 ? 'Học viên tinh anh' :
    level >= 2 ? 'Người khám phá' :
    'Tân thủ';
  return { level, currentXp, nextLevelXp: XP_PER_LEVEL, progress, totalXp: safeXp, rank };
}

export function computeStreakFromDates(dateKeys: string[], todayKey: string = toLocalDateKey()): {
  streak: number;
  longestStreak: number;
} {
  const unique = [...new Set(dateKeys.filter(Boolean))].sort();
  if (!unique.length) return { streak: 0, longestStreak: 0 };

  let longest = 1;
  let run = 1;
  for (let i = 1; i < unique.length; i++) {
    if (addDays(unique[i - 1], 1) === unique[i]) {
      run += 1;
      if (run > longest) longest = run;
    } else {
      run = 1;
    }
  }

  const set = new Set(unique);
  let cursor = set.has(todayKey) ? todayKey : addDays(todayKey, -1);
  if (!set.has(cursor)) return { streak: 0, longestStreak: longest };
  let current = 0;
  while (set.has(cursor)) {
    current += 1;
    cursor = addDays(cursor, -1);
  }
  return { streak: current, longestStreak: longest };
}

export function downloadJson(data: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function slugNoteTitle(note: { title?: string; body: string }): string {
  if (note.title && note.title.trim()) return note.title.trim();
  const first = (note.body || '').split('\n').find(l => l.trim().length > 0) || 'Ghi chú không tiêu đề';
  return first.replace(/^#+\s*/, '').slice(0, 80);
}

export function estimateReadingMinutes(markdown: string): number {
  const words = (markdown || '').trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}
