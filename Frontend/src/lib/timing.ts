// How often the app re-reads things and how long it waits, in one place (milliseconds).

/** Wait for typing to stop before searching, so each keystroke doesn't send a request */
export const SEARCH_DEBOUNCE_MS = 400;
/** Badges and counters that other people change (unread notifications, open disputes) */
export const BADGE_REFRESH_MS = 60_000;
/** A claim being looked at: the other party may decide while it is open */
export const CLAIM_REFRESH_MS = 30_000;
/** How long fetched data counts as fresh before a screen asks again */
export const DATA_FRESH_MS = 30_000;
/** How long "who is signed in" is trusted before it is checked again */
export const SESSION_FRESH_MS = 60_000;
