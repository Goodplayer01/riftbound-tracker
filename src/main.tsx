import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { Intro } from './Intro'
import { fadeClosed } from './motion'
import { hushPeek, startPeek } from './peek'
import { guardWindows } from './windows'
import '@fontsource-variable/inter'
import './styles.css'

const root = document.getElementById('root')!
startPeek()
guardWindows()
fadeClosed(root, hushPeek)
createRoot(root).render(
  <StrictMode>
    <App />
    <Intro />
  </StrictMode>,
)
