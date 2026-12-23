import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true
  },
  build: {
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks: {
          exceljs: ['exceljs'],
          'occupation-dict': ['./src/data/myanmarOccupationDict.js'],
          vendor: ['react', 'react-dom', 'framer-motion', 'lucide-react', 'papaparse'],
        },
      },
    },
  },
})
