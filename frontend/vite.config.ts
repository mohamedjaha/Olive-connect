import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'

// Le bouton Google Identity Services s'ouvre dans une popup et communique
// avec la page via window.postMessage. Une politique COOP "same-origin"
// bloquerait ce canal : on autorise explicitement les popups, en dev comme
// en preview. La meme valeur doit etre posee sur l'hebergeur en production.
const environnements = {
  headers: {
    'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
  },
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
  server: { port: 5173, ...environnements, proxy: { '/api': 'http://localhost:8081' } },
  preview: { port: 4173, ...environnements },
})
