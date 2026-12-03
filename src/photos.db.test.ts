import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { entryPhotos, savePhotos } from './photos'

const jpeg = (n: number) => new Blob([new Uint8Array([0xff, 0xd8, n])], { type: 'image/jpeg' })
const tag = async (b: Blob) => new Uint8Array(await b.arrayBuffer())[2]

describe('savePhotos', () => {
  it('keeps several photos per entry, removes the dropped ones and adds new ones in order', async () => {
    await savePhotos(1, '2026-12-03', [{ blob: jpeg(1), thumb: jpeg(1) }, { blob: jpeg(2), thumb: jpeg(2) }])
    await savePhotos(2, '2026-12-03', [{ blob: jpeg(9), thumb: jpeg(9) }]) // another entry, untouched
    const [first, second] = await entryPhotos(1)
    expect([await tag(first.blob), await tag(second.blob)]).toEqual([1, 2])

    // The sheet drops the first and adds two more.
    await savePhotos(1, '2026-12-03', [second, { blob: jpeg(3), thumb: jpeg(3) }, { blob: jpeg(4), thumb: jpeg(4) }])
    const now = await entryPhotos(1)
    expect(await Promise.all(now.map((p) => tag(p.blob)))).toEqual([2, 3, 4])
    expect(now[0].id).toBe(second.id) // kept, not re-added
    expect(await entryPhotos(2)).toHaveLength(1)
  })
})
