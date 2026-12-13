import { defineConfig } from 'vite'

export default defineConfig({
  server: {
    watch: { ignored: ['**/.cache/**', '**/artifacts/**', '**/SILK.html', '**/SILK-gameplay.mp4'] },
  },
})
