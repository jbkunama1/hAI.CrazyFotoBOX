/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { Download, Eye, Film, FolderArchive, RefreshCw, Trash2, X } from 'lucide-react'
import imageData from '../lib/imageData'
import modes from '../lib/modes'

export function GalleryActions({ hasReadyPhotos, gifInProgress, onDownloadZip, onShowPreview, onMakeGif }) {
  if (!hasReadyPhotos) return null

  return (
    <div className="flex shrink-0 items-center gap-2">
      <button
        type="button"
        onClick={onDownloadZip}
        title="Alle Bilder als ZIP herunterladen"
        className="flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 text-xs font-medium transition-colors"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-primary)',
        }}
      >
        <FolderArchive className="h-4 w-4 shrink-0" />
        <span>ZIP</span>
      </button>

      <button
        type="button"
        onClick={onShowPreview}
        title="GIF-Vorschau anzeigen"
        className="flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 text-xs font-medium transition-colors"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-primary)',
        }}
      >
        <Eye className="h-4 w-4 shrink-0" />
        <span>Vorschau</span>
      </button>

      <button
        type="button"
        onClick={onMakeGif}
        disabled={gifInProgress}
        className="flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 text-xs font-semibold transition-all disabled:opacity-60"
        style={{
          backgroundColor: 'var(--accent)',
          color: 'var(--accent-contrast)',
        }}
      >
        <Film className={`h-4 w-4 shrink-0 ${gifInProgress ? 'animate-spin' : ''}`} />
        <span>{gifInProgress ? 'Erstelle...' : 'Als GIF'}</span>
      </button>
    </div>
  )
}

export function GalleryThumbnail({ photo, onSelect, onDelete, onRetry, size = 'strip' }) {
  const { id, mode, isBusy, error } = photo
  const modeInfo = mode === 'custom' ? { name: 'Eigener', emoji: '✏️' } : modes[mode]
  const src = isBusy || error ? imageData.inputs[id] : imageData.outputs[id]

  return (
    <div
      className={`group relative shrink-0 ${
        size === 'grid' ? 'aspect-square w-full' : 'h-20 w-20 sm:h-24 sm:w-24'
      }`}
    >
      <button
        type="button"
        onClick={() => {
          if (error) {
            onRetry(id)
          } else if (!isBusy) {
            onSelect(id)
          }
        }}
        className="relative h-full w-full overflow-hidden rounded-2xl border text-left transition-transform active:scale-95"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: error ? '#ef4444' : 'var(--border-subtle)',
        }}
        aria-label={modeInfo?.name || 'Foto öffnen'}
      >
        {src ? (
          <img
            src={src}
            alt={modeInfo?.name || 'FotoBOX Aufnahme'}
            referrerPolicy="no-referrer"
            className={`h-full w-full object-cover ${isBusy || error ? 'opacity-45' : ''}`}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-xs" style={{ color: 'var(--text-muted)' }}>
            Kein Bild
          </div>
        )}

        {isBusy && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/55">
            <div
              className="animate-scan absolute left-0 top-0 h-0.5 w-full"
              style={{ backgroundColor: 'var(--accent)' }}
            />
            <span className="font-mono text-[10px] font-semibold text-white">
              Lädt...
            </span>
          </div>
        )}

        {error && !isBusy && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/70 px-1 text-center text-white">
            <RefreshCw className="h-4 w-4 text-red-400" />
            <span className="text-[10px] font-medium">Erneut</span>
          </div>
        )}

        <span
          className="absolute bottom-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-lg bg-black/65 text-xs backdrop-blur-xs"
          aria-hidden="true"
        >
          {modeInfo?.emoji || '✨'}
        </span>
      </button>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          onDelete(id)
        }}
        aria-label="Foto löschen"
        className="absolute -right-1.5 -top-1.5 flex h-7 w-7 items-center justify-center rounded-full border bg-red-600 text-white shadow-md transition-transform hover:scale-105"
        style={{ borderColor: 'var(--bg-surface)' }}
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  )
}

export function MobileGallerySheet({
  isOpen,
  onClose,
  photos,
  gifInProgress,
  onSelect,
  onDelete,
  onRetry,
  onDownloadZip,
  onShowPreview,
  onMakeGif,
}) {
  if (!isOpen) return null
  const hasReady = photos.some((p) => !p.isBusy && !p.error)

  return (
    <div className="fixed inset-0 z-50 flex items-end lg:hidden">
      <div
        className="fixed inset-0 bg-black/55 backdrop-blur-xs animate-fade-in"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-label="Fotogalerie"
        className="relative z-10 flex max-h-[82dvh] w-full flex-col rounded-t-3xl border-t shadow-2xl animate-sheet-up safe-bottom"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="mx-auto mt-3 h-1 w-10 rounded-full" style={{ backgroundColor: 'var(--border-strong)' }} />
        <div
          className="flex items-center justify-between border-b px-4 py-3"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div>
            <h2 className="font-display text-sm font-bold">Deine Aufnahmen</h2>
            <p className="font-mono text-xs" style={{ color: 'var(--text-muted)' }}>
              {photos.length} {photos.length === 1 ? 'Foto' : 'Fotos'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="flex h-11 w-11 items-center justify-center rounded-xl"
            style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-primary)' }}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {photos.length === 0 ? (
            <div className="py-12 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
              Noch keine Fotos vorhanden. Löse die Kamera aus oder lade ein Bild hoch.
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-3">
              {photos.map((photo) => (
                <GalleryThumbnail
                  key={photo.id}
                  photo={photo}
                  size="grid"
                  onSelect={(id) => {
                    onClose()
                    onSelect(id)
                  }}
                  onDelete={onDelete}
                  onRetry={onRetry}
                />
              ))}
            </div>
          )}
        </div>

        {hasReady && (
          <div
            className="flex items-center justify-between gap-2 border-t px-4 py-3"
            style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-canvas)' }}
          >
            <GalleryActions
              hasReadyPhotos={hasReady}
              gifInProgress={gifInProgress}
              onDownloadZip={onDownloadZip}
              onShowPreview={() => {
                onClose()
                onShowPreview()
              }}
              onMakeGif={() => {
                onClose()
                onMakeGif()
              }}
            />
          </div>
        )}
      </div>
    </div>
  )
}
