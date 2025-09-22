/**
 * PKM System Vite Configuration
 * CM3020 Final Project - Template 4.1 AI Orchestration
 * 
 * Custom configuration optimized for:
 * - React 18+ with Fast Refresh
 * - TailwindCSS with JIT compilation
 * - Development server optimizations for API proxy
 * - Production builds with chunk optimization
 */

import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// PKM System specific configuration
export default defineConfig({
  plugins: [
    react({
      // Enable Fast Refresh for better development experience
      fastRefresh: true,
      // Custom JSX pragma for PKM components
      jsxImportSource: '@emotion/react'
    }), 
    tailwindcss({
      // Custom content paths for PKM component scanning
      content: ['./src/**/*.{js,jsx,ts,tsx}', './index.html']
    })
  ],
  
  // Development server configuration for PKM system
  server: {
    port: 5173,
    host: true,
    // Proxy API calls to backend during development
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
        secure: false
      }
    }
  },
  
  // Build optimizations for PKM system
  build: {
    target: 'esnext',
    minify: 'esbuild',
    sourcemap: true,
    rollupOptions: {
      output: {
        // Custom chunk splitting for PKM modules
        manualChunks: {
          'vendor': ['react', 'react-dom'],
          'ui': ['@radix-ui/react-dialog', '@radix-ui/react-tabs'],
          'pkm-core': ['./src/lib', './src/components']
        }
      }
    }
  },
  
  // Custom alias for PKM system imports
  resolve: {
    alias: {
      '@': './src',
      '@components': './src/components',
      '@lib': './src/lib',
      '@utils': './src/utils'
    }
  }
})
