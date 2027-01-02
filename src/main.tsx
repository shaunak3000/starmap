import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { MAIN_DRAWERS } from './ui/drawers.ts'
import './index.css'
import './ui/ui.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App drawers={MAIN_DRAWERS} tour />
  </StrictMode>,
)
