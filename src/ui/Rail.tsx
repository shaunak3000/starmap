import { type ComponentType, type ReactNode, useEffect } from 'react'
import { type DrawerId, useStarmap } from '../state/store.ts'
import { AboutControls, FigureControls, LayerControls } from './LayersPanel.tsx'
import { DisplayControls, TimeControls, ViewControls } from './ViewPanel.tsx'

/** 24-unit stroke icons, drawn inline so the rail needs no icon font or emoji. */
const ICONS: Record<DrawerId, ReactNode> = {
  view: <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" />,
  time: <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm0-14v5l3 3" />,
  layers: <path d="M12 3 2 8l10 5 10-5-10-5zm-10 9 10 5 10-5M2 16l10 5 10-5" />,
  figures: <path d="M4 18 9 7l5 6 6-8M4 18h.01M9 7h.01M14 13h.01M20 5h.01" />,
  display: <path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2m10-10 2-2M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z" />,
  about: <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm0-10v5m0-8h.01" />,
}

const DRAWERS: { id: DrawerId; label: string; content: ComponentType }[] = [
  { id: 'view', label: 'View', content: ViewControls },
  { id: 'time', label: 'Time', content: TimeControls },
  { id: 'layers', label: 'Layers', content: LayerControls },
  { id: 'figures', label: 'Figures', content: FigureControls },
  { id: 'display', label: 'Display', content: DisplayControls },
  { id: 'about', label: 'About', content: AboutControls },
]

/**
 * Every control lives behind one of these icons, and at most one drawer is
 * open at a time, so with nothing open the sky has the whole screen. Click an
 * icon again, or press Esc, to close its drawer.
 */
export function Rail() {
  const open = useStarmap((state) => state.openDrawer)
  const set = useStarmap((state) => state.set)

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.target instanceof HTMLInputElement) return
      set('openDrawer', null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, set])

  const drawer = DRAWERS.find((d) => d.id === open)
  const Content = drawer?.content

  return (
    <>
      <nav className="rail panel" aria-label="Controls">
        {DRAWERS.map((d) => (
          <button
            key={d.id}
            type="button"
            className="rail-button"
            aria-pressed={open === d.id}
            aria-controls="drawer"
            onClick={() => set('openDrawer', open === d.id ? null : d.id)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              {ICONS[d.id]}
            </svg>
            <span>{d.label}</span>
          </button>
        ))}
      </nav>

      {drawer && Content && (
        <aside id="drawer" className={`drawer drawer-${drawer.id} panel`} aria-label={drawer.label}>
          <div className="drawer-head">
            <span className="drawer-title">{drawer.label}</span>
            <button type="button" className="image-close" aria-label="Close" onClick={() => set('openDrawer', null)}>
              ×
            </button>
          </div>
          <div className="drawer-body">
            <Content />
          </div>
        </aside>
      )}
    </>
  )
}
