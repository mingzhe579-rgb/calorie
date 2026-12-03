import { describe, expect, it } from 'vitest'
import { fitWithin, olderThan, PHOTO_MAX, THUMB_MAX } from './photos'

describe('fitWithin', () => {
  it('scales a landscape photo to 1280 on the long side, keeping the aspect ratio', () => {
    expect(fitWithin(4032, 3024, PHOTO_MAX)).toEqual({ width: 1280, height: 960 })
  })
  it('scales a portrait photo the same way', () => {
    const r = fitWithin(3024, 4032, PHOTO_MAX)
    expect(r).toEqual({ width: 960, height: 1280 })
    expect(r.width / r.height).toBeCloseTo(3024 / 4032, 3)
  })
  it('keeps odd ratios within a pixel and makes the 160 px thumbnail', () => {
    const r = fitWithin(4000, 1000, THUMB_MAX)
    expect(r).toEqual({ width: 160, height: 40 })
    const s = fitWithin(3000, 1999, PHOTO_MAX)
    expect(Math.abs(s.width / s.height - 3000 / 1999)).toBeLessThan(1 / s.height)
  })
  it('never scales a small photo up', () => {
    expect(fitWithin(800, 600, PHOTO_MAX)).toEqual({ width: 800, height: 600 })
  })
})

describe('olderThan', () => {
  it('gives the cut-off date N months back', () => {
    expect(olderThan(3, '2026-12-03')).toBe('2026-09-03')
    expect(olderThan(12, '2026-12-03')).toBe('2025-12-03')
  })
})
