import i18n from '@/i18n';

function locale(): string {
  return i18n.language || 'en';
}

export function formatClock(value: string | number | Date): string {
  return new Date(value).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });
}

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/** "Today", "Yesterday" or a short date. */
export function formatDay(value: string | number | Date): string {
  const date = new Date(value);
  const days = Math.round((startOfDay(new Date()) - startOfDay(date)) / 86_400_000);
  if (days === 0) return i18n.t('common.today');
  if (days === 1) return i18n.t('common.yesterday');
  return date.toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Time for today, otherwise the day. Used in lists. */
export function formatListTime(value: string | number | Date): string {
  const date = new Date(value);
  return startOfDay(date) === startOfDay(new Date()) ? formatClock(date) : formatDay(date);
}

export function isSameDay(a: number, b: number): boolean {
  return startOfDay(new Date(a)) === startOfDay(new Date(b));
}

/** m:ss (or h:mm:ss) from milliseconds. */
export function formatDuration(milliseconds: number): string {
  const total = Math.max(0, Math.round(milliseconds / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const padded = String(seconds).padStart(2, '0');
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${padded}` : `${minutes}:${padded}`;
}

export function formatLastSeen(value: string | null): string {
  if (!value) return i18n.t('common.offline');
  const date = new Date(value);
  const when = startOfDay(date) === startOfDay(new Date()) ? formatClock(date) : `${formatDay(date)} ${formatClock(date)}`;
  return i18n.t('common.lastSeen', { time: when });
}

/** "Today" / "Tomorrow" / a weekday and date, without the time. For booking calls. */
export function formatUpcomingDay(value: string | number | Date): string {
  const date = new Date(value);
  const days = Math.round((startOfDay(date) - startOfDay(new Date())) / 86_400_000);
  if (days === 0) return i18n.t('common.today');
  if (days === 1) return i18n.t('schedule.tomorrow');
  return date.toLocaleDateString(locale(), { weekday: 'short', day: 'numeric', month: 'short' });
}

/** "Today, 14:30" or "Fri 12 Dec, 09:00": when a scheduled call is. */
export function formatScheduleTime(value: string | number | Date): string {
  return `${formatUpcomingDay(value)}, ${formatClock(value)}`;
}
