import { describe, expect, it } from 'vitest'
import { sgToday, showWeighInBanner } from './weighIn'

describe('weigh-in banner', () => {
  it('uses the Singapore date', () => {
    expect(sgToday(new Date('2026-12-03T15:59:00Z'))).toBe('2026-12-03') // 23:59 in Singapore
    expect(sgToday(new Date('2026-12-03T16:00:00Z'))).toBe('2026-12-04') // midnight in Singapore
  })

  it('shows only while today has no weight and it was not dismissed or used today', () => {
    expect(showWeighInBanner('2026-12-04', false, null)).toBe(true)
    expect(showWeighInBanner('2026-12-04', false, '2026-12-03')).toBe(true) // yesterday's dismissal
    expect(showWeighInBanner('2026-12-04', false, '2026-12-04')).toBe(false)
    expect(showWeighInBanner('2026-12-04', true, null)).toBe(false)
    expect(showWeighInBanner('2026-12-04', undefined, null)).toBe(false) // still loading
  })
})
