import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { fadeClosedWindows } from './motion'
import '@fontsource-variable/inter'
import './styles.css'

const root = document.getElementById('root')!
fadeClosedWindows(root)
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
