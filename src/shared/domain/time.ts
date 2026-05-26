import { format } from 'date-fns';
import { toZonedTime } from 'date-fns-tz';

export function isInQuietHours(
  datetime: Date,
  qh: { startTime: string; endTime: string; timezone: string },
): boolean {
  const local = toZonedTime(datetime, qh.timezone);
  const t = format(local, 'HH:mm');
  if (qh.startTime > qh.endTime) return t >= qh.startTime || t < qh.endTime;
  return t >= qh.startTime && t < qh.endTime;
}
