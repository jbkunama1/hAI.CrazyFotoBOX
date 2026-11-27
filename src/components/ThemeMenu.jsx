/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useEffect, useRef } from 'react'
import { Check, Palette, X } from 'lucide-react'
import { THEMES } from '../lib/themes'

export default function ThemeMenu({ isOpen, onClose, activeTheme, onSelectTheme }) {
  const panelRef = useRef(null)

  useEffect(() => {
    if (!isOpen) return
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    const handleClickOutside = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target)) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKey)
    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      window.removeEventListener('keydown', handleKey)
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isOpen, onClose])

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-start sm:justify-end sm:p-4 sm:pt-16">
      <div
        className="fixed inset-0 bg-black/45 backdrop-blur-xs animate-fade-in"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-label="Design-Theme wählen"
        className="relative z-10 w-full sm:w-80 rounded-t-3xl sm:rounded-2xl border p-4 shadow-2xl animate-sheet-up safe-bottom"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-primary)',
        }}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full sm:hidden" style={{ backgroundColor: 'var(--border-strong)' }} />
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Palette className="h-4 w-4" style={{ color: 'var(--accent)' }} />
            <h2 className="font-display text-sm font-semibold">Studio-Themes</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="flex h-9 w-9 items-center justify-center rounded-xl transition-colors hover:opacity-80"
            style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-col gap-1.5">
          {THEMES.map((t) => {
            const selected = activeTheme === t.id
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  onSelectTheme(t.id)
                  onClose()
                }}
                className="flex min-h-[48px] w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left transition-all"
                style={{
                  backgroundColor: selected ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                  borderColor: selected ? 'var(--accent)' : 'var(--border-subtle)',
                }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex shrink-0 items-center -space-x-1">
                    {t.swatches.map((hex, idx) => (
                      <span
                        key={idx}
                        className="h-5 w-5 rounded-full border border-black/20"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                      {t.name}
                    </div>
                    <div className="truncate text-xs" style={{ color: 'var(--text-muted)' }}>
                      {t.description}
                    </div>
                  </div>
                </div>
                {selected && (
                  <Check className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
                )}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
