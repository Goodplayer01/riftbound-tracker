import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  base: './',
  // The app's own Chromium is the only browser, so nothing has to be rewritten for older ones.
  build: { target: 'esnext' },
  // This PC only: no other device in the network needs the development server.
  server: { port: 5173, strictPort: true, host: '127.0.0.1' },
})
