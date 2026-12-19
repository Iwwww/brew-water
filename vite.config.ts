import { defineConfig } from 'vite'
export default defineConfig({
  base: './',
  build: {
    chunkSizeWarningLimit: 1050,
    rolldownOptions: {
      output: { codeSplitting: { groups: [{ name: 'excel', test: /node_modules[\\/]exceljs/ }] } },
      onwarn(warning, warn) {
        if (
          warning.code === 'MODULE_LEVEL_DIRECTIVE' &&
          warning.message.includes('use client') &&
          warning.message.includes('lucide-react')
        )
          return
        warn(warning)
      },
    },
  },
})
