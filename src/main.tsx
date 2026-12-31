import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { fadeClosedWindows } from './motion'
import { hushPeek, startPeek } from './peek'
import '@fontsource-variable/inter'
import './styles.css'

const root = document.getElementById('root')!
startPeek()
fadeClosedWindows(root, hushPeek)
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
