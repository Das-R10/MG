export const CHRISTMAS_CUTOFF_DATE_IST = "2026-12-25";

/**
 * Returns the current calendar date (YYYY-MM-DD) in Asia/Kolkata timezone.
 */
export function getKolkataDateString(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/**
 * Temporary Christmas love letter visibility:
 * Visible up to and including December 25, 2026 in Asia/Kolkata.
 * Automatically hidden from December 26, 2026 00:00:00 IST onward.
 */
export function isChristmasLetterVisible(now: Date = new Date()): boolean {
  return getKolkataDateString(now) <= CHRISTMAS_CUTOFF_DATE_IST;
}
