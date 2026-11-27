/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useState, useEffect } from 'react'
import { Download, Film, Share2, SplitSquareHorizontal, X } from 'lucide-react'
import imageData from '../lib/imageData'
import modes from '../lib/modes'

export default function PhotoModal({
  focusedPhoto,
  gifUrl,
  isPreviewingGif,
  previewImage,
  onClose,
  onDownload,
  onShare,
  onCreateGifFromPreview,
}) {
  const [showOriginal, setShowOriginal] = useState(false)

  useEffect(() => {
    setShowOriginal(false)
  }, [focusedPhoto?.id, gifUrl, isPreviewingGif])

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [onClose])

  if (!focusedPhoto && !gifUrl && !isPreviewingGif) return null

  const isSinglePhoto = Boolean(focusedPhoto && !gifUrl && !isPreviewingGif)
  const displaySrc = gifUrl
    ? gifUrl
    : isPreviewingGif
      ? previewImage
      : showOriginal
        ? imageData.inputs[focusedPhoto.id]
        : imageData.outputs[focusedPhoto.id]

  const modeInfo =
    focusedPhoto?.mode === 'custom'
      ? { name: 'Eigener Effekt', emoji: '✏️' }
      : focusedPhoto
        ? modes[focusedPhoto.mode]
        : null

  const title = gifUrl
    ? 'Animiertes GIF'
    : isPreviewingGif
      ? 'GIF-Vorschau'
      : modeInfo?.name || 'Aufnahme'

  const subtitle = gifUrl
    ? 'Bereit zum Speichern oder Teilen'
    : isPreviewingGif
      ? 'Live-Sequenz aus Original & Effekt'
      : showOriginal
        ? 'Original-Aufnahme'
        : focusedPhoto?.preFilter && focusedPhoto.preFilter !== 'none'
          ? `Vorfilter: ${modes[focusedPhoto.preFilter]?.name || ''}`
          : 'Fertige Aufnahme'

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in"
      style={{ backgroundColor: 'var(--bg-scrim)', backdropFilter: 'blur(12px)' }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label={title}
        className="w-full max-w-lg overflow-hidden rounded-3xl border shadow-2xl animate-sheet-up"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center justify-between gap-3 border-b px-4 py-3"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="min-w-0">
            <h2 className="truncate font-display text-sm font-bold">{title}</h2>
            <p className="truncate text-xs" style={{ color: 'var(--text-muted)' }}>
              {subtitle}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {isSinglePhoto && imageData.inputs[focusedPhoto.id] && (
              <button
                type="button"
                onClick={() => setShowOriginal((prev) => !prev)}
                className="flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 text-xs font-medium transition-colors"
                style={{
                  backgroundColor: showOriginal ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                  borderColor: showOriginal ? 'var(--accent)' : 'var(--border-subtle)',
                  color: showOriginal ? 'var(--accent)' : 'var(--text-primary)',
                }}
              >
                <SplitSquareHorizontal className="h-4 w-4 shrink-0" />
                <span>{showOriginal ? 'Effekt' : 'Original'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Schließen"
              className="flex h-10 w-10 items-center justify-center rounded-xl transition-colors"
              style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-primary)' }}
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="relative aspect-square w-full bg-black">
          {displaySrc ? (
            <img
              src={displaySrc}
              alt={title}
              referrerPolicy="no-referrer"
              className="h-full w-full object-contain"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-sm text-white/70">
              Vorschau wird geladen...
            </div>
          )}
        </div>

        <div
          className="flex items-center gap-3 border-t p-4"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          {isPreviewingGif ? (
            <button
              type="button"
              onClick={onCreateGifFromPreview}
              className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-transform active:scale-[0.98]"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
            >
              <Film className="h-4 w-4" />
              <span>Jetzt GIF erstellen</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onDownload}
                className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-transform active:scale-[0.98]"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
              >
                <Download className="h-4 w-4" />
                <span>Speichern</span>
              </button>
              <button
                type="button"
                onClick={onShare}
                className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold transition-transform active:scale-[0.98]"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <Share2 className="h-4 w-4" />
                <span>Teilen</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
