/** India Standard Time helpers (UTC+05:30, no DST). Independent of the server's own timezone. */
const IST_OFFSET_MIN = 5 * 60 + 30;

export interface IstNow {
  /** Fractional hour of day in IST, 0 <= h < 24 (e.g. 16.25 = 16:15). */
  hour: number;
  /** Day of week in IST: 0 = Sunday ... 6 = Saturday. */
  day: number;
}

export function istNow(date = new Date()): IstNow {
  const shifted = new Date(date.getTime() + IST_OFFSET_MIN * 60_000);
  return {
    hour: shifted.getUTCHours() + shifted.getUTCMinutes() / 60 + shifted.getUTCSeconds() / 3600,
    day: shifted.getUTCDay(),
  };
}
