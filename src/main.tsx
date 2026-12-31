import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { Intro } from './Intro'
import { fadeClosedWindows } from './motion'
import { hushPeek, startPeek } from './peek'
import { guardWindows } from './windows'
import '@fontsource-variable/inter'
import './styles.css'

const root = document.getElementById('root')!
startPeek()
guardWindows()
fadeClosedWindows(root, hushPeek)
createRoot(root).render(
  <StrictMode>
    <App />
    <Intro />
  </StrictMode>,
)
