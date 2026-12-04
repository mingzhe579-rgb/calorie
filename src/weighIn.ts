// The Diary's daily weigh-in banner: shown while today (Asia/Singapore) has no weight, until it
// is dismissed or used for an import that day. That day is kept on this device only.

const KEY = 'nutri.weighInBanner'

/** Today's date in Singapore as 'YYYY-MM-DD', whatever the phone's time zone. */
export const sgToday = (now = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Singapore' }).format(now)

/** The last day the banner was dismissed or used, or null (also when storage is unavailable). */
export function bannerDoneOn(): string | null {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

export function markBannerDone(day: string) {
  try {
    localStorage.setItem(KEY, day)
  } catch {
    // Private mode or blocked storage: the banner just comes back next open.
  }
}

export const showWeighInBanner = (day: string, hasWeight: boolean | undefined, doneOn: string | null) => hasWeight === false && doneOn !== day
