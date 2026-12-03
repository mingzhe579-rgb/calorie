// Diary photos (SPEC.md M13): resized on the phone, stored as blobs in Dexie.
import { useEffect, useState } from 'react'
import { db } from './db'
import { parseISODate, toISODate } from './date'

export const PHOTO_MAX = 1280
export const THUMB_MAX = 160
const QUALITY = 0.75

/** Width and height scaled down to fit within `max` on the longer side, keeping the aspect ratio. Never scales up. */
export function fitWithin(width: number, height: number, max: number): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height))
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

async function loadImage(file: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode() // the browser applies the camera's EXIF orientation
    return img
  } finally {
    URL.revokeObjectURL(url)
  }
}

function toJpeg(img: HTMLImageElement, max: number): Promise<Blob> {
  const { width, height } = fitWithin(img.naturalWidth, img.naturalHeight, max)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d')!.drawImage(img, 0, 0, width, height)
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('encode'))), 'image/jpeg', QUALITY))
}

/** A picked or taken photo → a ≤1280 px JPEG (~200 KB) and a 160 px thumbnail. */
export async function preparePhoto(file: Blob): Promise<{ blob: Blob; thumb: Blob }> {
  const img = await loadImage(file)
  const [blob, thumb] = await Promise.all([toJpeg(img, PHOTO_MAX), toJpeg(img, THUMB_MAX)])
  return { blob, thumb }
}

/** A photo in the amount sheet: saved ones keep their id, new ones have none yet. */
export type PhotoDraft = { id?: number; blob: Blob; thumb: Blob }

/** An entry's photos, in the order they were added. */
export const entryPhotos = (diaryId: number) => db.photos.where('diaryId').equals(diaryId).sortBy('createdAt')

/** Make an entry's photos match the sheet's list: drop the ones removed, add the new ones. */
export async function savePhotos(diaryId: number, date: string, drafts: PhotoDraft[]) {
  const keep = new Set(drafts.map((d) => d.id))
  const now = Date.now()
  await db.transaction('rw', db.photos, async () => {
    await db.photos.where('diaryId').equals(diaryId).filter((p) => !keep.has(p.id)).delete()
    await db.photos.bulkAdd(drafts.filter((d) => d.id === undefined).map((d, i) => ({ diaryId, date, blob: d.blob, thumb: d.thumb, createdAt: now + i })))
  })
}

/** An object URL for a blob, revoked when the blob changes or the component goes. */
export function useBlobUrl(blob: Blob | undefined): string | undefined {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!blob) return setUrl(undefined)
    const u = URL.createObjectURL(blob)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [blob])
  return url
}

export async function photoStorage(before?: string): Promise<{ count: number; bytes: number }> {
  let count = 0
  let bytes = 0
  await (before ? db.photos.where('date').below(before) : db.photos.toCollection()).each((p) => {
    count++
    bytes += p.blob.size + p.thumb.size
  })
  return { count, bytes }
}

export const formatBytes = (n: number) => (n < 1e6 ? `${Math.round(n / 1e3)} KB` : `${(n / 1e6).toFixed(1)} MB`)

/** Photos of diary days before the cut-off (N months before today). */
export const olderThan = (months: number, today: string) => {
  const cut = parseISODate(today)
  cut.setMonth(cut.getMonth() - months)
  return toISODate(cut)
}

export const deletePhotosBefore = (date: string) => db.photos.where('date').below(date).delete()

