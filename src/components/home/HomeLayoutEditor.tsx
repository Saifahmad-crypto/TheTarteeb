import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowDown, ArrowUp } from '@phosphor-icons/react'
import { useSettings } from '../../hooks/useSettings'
import { cn } from '../../lib/cn'
import { DEFAULT_HOME_LAYOUT, moveHomeCard, reorderHomeCard } from '../../lib/homeLayout'
import { isModuleOn } from '../../modules/registry'
import { Button } from '../ui/Button'
import type { HomeCardId, HomeLayoutSettings } from '../../types'

const CARD_LABEL_KEYS: Record<HomeCardId, string> = {
  todaysThree: 'home.layout.todaysThree',
  deadlines: 'home.layout.deadlines',
  habits: 'home.layout.habits',
  namaz: 'home.layout.namaz'
}

/**
 * Reorder/show-hide editor for Home base cards (Phase 18b). The quick
 * input always stays first and module visibility still decides what
 * exists; this only orders and hides within that.
 */
export function HomeLayoutEditor() {
  const { t } = useTranslation()
  const { settings, updateSettings } = useSettings()
  const layout = settings.homeLayout
  const [undoLayout, setUndoLayout] = useState<HomeLayoutSettings | null>(null)

  async function apply(next: HomeLayoutSettings) {
    setUndoLayout(layout)
    await updateSettings({ homeLayout: next })
  }

  function move(id: HomeCardId, dir: -1 | 1) {
    void apply({ ...layout, order: moveHomeCard(layout.order, id, dir) })
  }

  const [draggedId, setDraggedId] = useState<HomeCardId | null>(null)

  function toggleHidden(id: HomeCardId) {
    const hidden = layout.hidden.includes(id)
      ? layout.hidden.filter((h) => h !== id)
      : [...layout.hidden, id]
    void apply({ ...layout, hidden })
  }

  return (
    <div>
      <p className="label-text leading-relaxed text-muted">{t('home.customize.desc')}</p>
      <div className="mt-3 space-y-1.5">
        {layout.order.map((id, index) => {
          const hidden = layout.hidden.includes(id)
          const moduleGated = id === 'namaz' && !isModuleOn(settings.modules, 'namaz')
          return (
            <div
              key={id}
              draggable
              onDragStart={() => setDraggedId(id)}
              onDragEnd={() => setDraggedId(null)}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault()
                if (draggedId && draggedId !== id) {
                  void apply({ ...layout, order: reorderHomeCard(layout.order, draggedId, id) })
                }
                setDraggedId(null)
              }}
              className={cn(
                'flex min-h-[44px] flex-wrap items-center gap-2 rounded-[3px] border border-line bg-surface px-3 py-1.5',
                draggedId === id && 'opacity-50'
              )}
            >
              <span className="min-w-0 flex-1">
                <span className={cn('block truncate text-sm text-ink', hidden && 'text-muted line-through')}>
                  {t(CARD_LABEL_KEYS[id])}
                </span>
                {moduleGated && (
                  <span className="block label-text text-muted">({t('modules.offMarker')})</span>
                )}
              </span>
              <button
                type="button"
                aria-label={t('home.customize.up', { card: t(CARD_LABEL_KEYS[id]) })}
                disabled={index === 0}
                onClick={() => move(id, -1)}
                className="focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted transition-colors hover:text-ink disabled:opacity-30"
              >
                <ArrowUp size={15} />
              </button>
              <button
                type="button"
                aria-label={t('home.customize.down', { card: t(CARD_LABEL_KEYS[id]) })}
                disabled={index === layout.order.length - 1}
                onClick={() => move(id, 1)}
                className="focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted transition-colors hover:text-ink disabled:opacity-30"
              >
                <ArrowDown size={15} />
              </button>
              <button
                type="button"
                role="switch"
                aria-checked={!hidden}
                aria-label={t(hidden ? 'home.customize.show' : 'home.customize.hide', {
                  card: t(CARD_LABEL_KEYS[id])
                })}
                onClick={() => toggleHidden(id)}
                className={cn(
                  'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-ring',
                  !hidden ? 'bg-accent' : 'bg-line'
                )}
              >
                <span
                  className={cn(
                    'block h-4 w-4 rounded-full bg-on-accent shadow-sm transition-transform',
                    !hidden ? 'translate-x-[24px]' : 'translate-x-0.5'
                  )}
                />
              </button>
            </div>
          )
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => void apply({ ...DEFAULT_HOME_LAYOUT, hideContextualUntil: layout.hideContextualUntil })}
        >
          {t('home.customize.reset')}
        </Button>
        {undoLayout && (
          <span className="inline-flex items-center gap-2" role="status">
            <span className="label-text text-muted">{t('home.customize.applied')}</span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                const previous = undoLayout
                setUndoLayout(null)
                void updateSettings({ homeLayout: previous })
              }}
            >
              {t('home.customize.undo')}
            </Button>
          </span>
        )}
      </div>
    </div>
  )
}
