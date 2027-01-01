import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { Crash } from './Crash'
import { Intro } from './Intro'
import { fadeClosed } from './motion'
import { hushPeek, startPeek } from './peek'
import { guardClicks } from './windows'
import '@fontsource-variable/inter'
import './styles.css'

const root = document.getElementById('root')!
startPeek()
guardClicks()
fadeClosed(root, hushPeek)
createRoot(root).render(
  <StrictMode>
    <Crash>
      <App />
      <Intro />
    </Crash>
  </StrictMode>,
)
