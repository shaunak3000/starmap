import type { DrawerDef } from './Rail.tsx'
import { AboutControls, FigureControls, LayerControls } from './LayersPanel.tsx'
import { DisplayControls, TimeControls, ViewControls } from './ViewPanel.tsx'

export const MAIN_DRAWERS: DrawerDef[] = [
  { id: 'view', label: 'View', content: ViewControls },
  { id: 'time', label: 'Time', content: TimeControls },
  { id: 'layers', label: 'Layers', content: LayerControls },
  { id: 'figures', label: 'Figures', content: FigureControls },
  { id: 'display', label: 'Display', content: DisplayControls },
  { id: 'about', label: 'About', content: AboutControls },
]
