import { config } from '../config';

/** YYYY-MM-DD → Date at UTC midnight (how Prisma stores @db.Date). */
export const toDbDate = (iso: string) => new Date(`${iso}T00:00:00Z`);

/** Date from a @db.Date column → YYYY-MM-DD. */
export const fromDbDate = (d: Date) => d.toISOString().slice(0, 10);

/** Today's date in the hotel's time zone, YYYY-MM-DD. */
export function hotelToday(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: config.HOTEL_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}
