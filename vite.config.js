import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  base: './',
  define: {
    'import.meta.env.VITE_APE_BASE': JSON.stringify('https://api.wearables-ape.io'),
    'import.meta.env.VITE_META_WAND_BASE': JSON.stringify('https://graph.oculus.com'),
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
})
