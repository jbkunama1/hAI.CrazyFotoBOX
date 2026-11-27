/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useMemo, useState } from 'react'
import { Search, Sliders, Sparkles, Wand2, X } from 'lucide-react'
import modes, { CATEGORIES } from '../lib/modes'

const CATEGORY_LABELS = {
  All: 'Alle',
  Filters: 'Filters',
  Artistic: 'Artistic',
  Thematic: 'Thematic',
  'Text Overlays': 'Text Overlays',
  Frames: 'Frames',
  Overlays: 'Overlays',
}

export default function EffectBrowser({
  activeMode,
  onSelectMode,
  customPrompt,
  onChangeCustomPrompt,
  onClose,
  isMobileSheet = false,
}) {
  const [selectedCategory, setSelectedCategory] = useState('All')
  const [searchQuery, setSearchQuery] = useState('')

  const allEntries = useMemo(
    () => Object.entries(modes).map(([key, value]) => ({ key, ...value })),
    []
  )

  const filteredSections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const matching = allEntries.filter((item) => {
      const catMatch = selectedCategory === 'All' || item.category === selectedCategory
      if (!catMatch) return false
      if (!q) return true
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.prompt.toLowerCase().includes(q)
      )
    })

    const grouped = []
    for (const cat of CATEGORIES) {
      const items = matching.filter((item) => item.category === cat)
      if (items.length > 0) {
        grouped.push({ category: cat, items })
      }
    }
    return grouped
  }, [allEntries, selectedCategory, searchQuery])

  const activeInfo = useMemo(() => {
    if (activeMode === 'custom') {
      return {
        name: 'Eigener KI-Effekt',
        category: 'Studio',
        isInstantFilter: false,
        prompt: customPrompt.trim() || 'Beschreibe unten deinen eigenen Bildstil.',
      }
    }
    return modes[activeMode]
  }, [activeMode, customPrompt])

  const tabs = ['All', ...CATEGORIES]

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Header */}
      <div
        className="flex shrink-0 items-center justify-between gap-3 border-b px-4 py-3"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="min-w-0">
          <h2 className="font-display text-sm font-bold tracking-tight">
            Effekte & Filter
          </h2>
          <p className="truncate text-xs" style={{ color: 'var(--text-muted)' }}>
            {allEntries.length + 1} Stile · Filter sofort, KI per Klick
          </p>
        </div>
        {isMobileSheet && onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors"
            style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-primary)' }}
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Search & Category Tabs */}
      <div
        className="shrink-0 space-y-2.5 border-b px-4 py-3"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div
          className="flex items-center gap-2 rounded-xl border px-3"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <Search className="h-4 w-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Effekt oder Filter suchen..."
            className="h-10 w-full bg-transparent text-sm outline-none placeholder:opacity-60"
            style={{ color: 'var(--text-primary)' }}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Suche leeren"
              className="flex h-8 w-8 items-center justify-center rounded-lg"
              style={{ color: 'var(--text-muted)' }}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {tabs.map((tab) => {
            const active = selectedCategory === tab
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setSelectedCategory(tab)}
                className="min-h-[36px] shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors"
                style={{
                  backgroundColor: active ? 'var(--accent)' : 'var(--bg-elevated)',
                  color: active ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                }}
              >
                {CATEGORY_LABELS[tab] || tab}
              </button>
            )
          })}
        </div>
      </div>

      {/* Active Mode Info & Custom Prompt */}
      <div
        className="shrink-0 border-b px-4 py-3"
        style={{
          borderColor: 'var(--border-subtle)',
          backgroundColor: 'var(--bg-canvas)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="truncate font-display text-sm font-semibold">
              {activeInfo?.name}
            </span>
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
              · {activeInfo?.isInstantFilter ? 'Sofort-Filter' : activeInfo?.category}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onSelectMode('custom', false)}
            className="flex min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors"
            style={{
              backgroundColor: activeMode === 'custom' ? 'var(--accent-soft)' : 'var(--bg-surface)',
              borderColor: activeMode === 'custom' ? 'var(--accent)' : 'var(--border-subtle)',
              color: activeMode === 'custom' ? 'var(--accent)' : 'var(--text-secondary)',
            }}
          >
            <Wand2 className="h-3.5 w-3.5" />
            Eigener Prompt
          </button>
        </div>

        {activeMode === 'custom' ? (
          <textarea
            rows={2}
            value={customPrompt}
            onChange={(e) => onChangeCustomPrompt(e.target.value)}
            placeholder="Beschreibe deinen eigenen KI-Effekt (z. B. Ölmalerei im Sonnenuntergang)..."
            className="mt-2.5 w-full resize-none rounded-xl border p-2.5 text-sm outline-none"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
            }}
          />
        ) : (
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            {activeInfo?.prompt}
          </p>
        )}
      </div>

      {/* Categorized Effect Grid */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-5">
        {filteredSections.length === 0 ? (
          <div className="py-12 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
            Keine Effekte für &bdquo;{searchQuery}&ldquo; gefunden.
          </div>
        ) : (
          filteredSections.map(({ category, items }) => (
            <section key={category}>
              <div className="mb-2 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  {category === 'Filters' ? (
                    <Sliders className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--text-muted)' }} />
                  )}
                  <h3 className="font-display text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    {category}
                  </h3>
                </div>
                <span className="font-mono text-xs" style={{ color: 'var(--text-muted)' }}>
                  {items.length}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {items.map((item) => {
                  const isSelected = activeMode === item.key
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        onSelectMode(item.key, true)
                      }}
                      className="flex min-h-[48px] items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-all active:scale-[0.98]"
                      style={{
                        backgroundColor: isSelected ? 'var(--accent-soft)' : 'var(--bg-surface)',
                        borderColor: isSelected ? 'var(--accent)' : 'var(--border-subtle)',
                      }}
                    >
                      {item.isInstantFilter ? (
                        <span
                          className="h-6 w-6 shrink-0 rounded-lg border border-black/15"
                          style={{
                            background: 'linear-gradient(135deg, #f59e0b 0%, #ef4444 45%, #3b82f6 100%)',
                            filter: item.cssFilter,
                          }}
                          aria-hidden="true"
                        />
                      ) : (
                        <span className="text-base leading-none shrink-0" aria-hidden="true">
                          {item.emoji}
                        </span>
                      )}
                      <span
                        className="truncate text-xs font-medium"
                        style={{
                          color: isSelected ? 'var(--text-primary)' : 'var(--text-secondary)',
                        }}
                      >
                        {item.name}
                      </span>
                    </button>
                  )
                })}
              </div>
            </section>
          ))
        )}
      </div>
    </div>
  )
}
