import { useEffect, useRef, useState } from 'react'
import { BrowserMultiFormatReader, type IScannerControls } from '@zxing/browser'
import { BarcodeFormat, DecodeHintType } from '@zxing/library'
import { cleanCode, validCode } from '../barcode'
import { Section } from './Screen'
import { Num } from './Num'

const hints = new Map([[DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.UPC_A, BarcodeFormat.EAN_8, BarcodeFormat.UPC_E]]])

function cameraMessage(e: unknown): string {
  const name = e instanceof Error ? e.name : ''
  if (!window.isSecureContext) return 'The camera needs the HTTPS app address. Type the number below instead.'
  if (name === 'NotAllowedError') return 'Camera access is off. Allow the camera when asked, or in Settings › Safari › Camera, then try again.'
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'No camera found. Type the number below instead.'
  return 'The camera could not start. Type the number below instead.'
}

/**
 * Live rear-camera scanner (iPhone Safari has no BarcodeDetector, so @zxing/browser
 * decodes the video). Typing the number is always available underneath.
 */
export function Scanner({ onCode }: { onCode: (code: string) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [typed, setTyped] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let controls: IScannerControls | undefined
    let done = false
    setError(null)
    new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 150 })
      .decodeFromConstraints({ audio: false, video: { facingMode: { ideal: 'environment' } } }, video.current!, (result, _err, c) => {
        if (!result || done) return
        const code = cleanCode(result.getText())
        if (!validCode(code)) return
        done = true
        c.stop()
        onCode(code)
      })
      .then((c) => {
        controls = c
        if (done) c.stop()
      })
      .catch((e) => setError(cameraMessage(e)))
    return () => {
      done = true
      controls?.stop()
    }
  }, [attempt, onCode])

  const code = cleanCode(typed)
  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-gutter pb-[max(16px,env(safe-area-inset-bottom))]">
      <h2 className="text-headline font-semibold">Scan a barcode</h2>
      <div className="relative mt-3 aspect-[4/3] overflow-hidden rounded-md bg-ink">
        <video ref={video} playsInline muted autoPlay className="size-full object-cover" aria-label="Camera view" />
        {/* aiming line across the middle, like a supermarket scanner */}
        {!error && <span aria-hidden className="absolute inset-x-6 top-1/2 h-0.5 -translate-y-1/2 bg-paper opacity-80" />}
        {error && <p className="absolute inset-0 grid place-items-center p-4 text-center text-subhead text-paper">{error}</p>}
      </div>
      <p className="py-2 text-footnote text-ink-2">
        {error ? (
          <button type="button" onClick={() => setAttempt(attempt + 1)} className="min-h-tap text-accent">
            Try the camera again
          </button>
        ) : (
          <Num>Hold the barcode about 15 cm away in good light. EAN-13 and UPC-A codes work.</Num>
        )}
      </p>
      <Section label="Or type the number">
        <form
          className="flex items-center gap-2 py-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (validCode(code)) onCode(code)
          }}
        >
          <input
            inputMode="numeric"
            autoComplete="off"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="8 or 13 digits"
            aria-label="Barcode number"
            className="num min-h-tap min-w-0 flex-1 rounded-md bg-paper-2 px-3 text-body outline-none placeholder:font-[family-name:var(--font-text)] placeholder:text-ink-2"
          />
          <button type="submit" disabled={!validCode(code)} className="pressable min-h-tap rounded-md bg-accent px-4 text-headline font-semibold text-paper disabled:opacity-40">
            Look up
          </button>
        </form>
      </Section>
    </div>
  )
}
