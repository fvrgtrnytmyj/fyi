/**
 * PKM System TailwindCSS Configuration
 * CM3020 Final Project - Template 4.1 AI Orchestration
 * 
 * Custom design system for Personal Knowledge Management interface
 * Optimized for accessibility, dark mode, and knowledge visualization
 */

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class', // Enable class-based dark mode for PKM system
  theme: {
    extend: {
      // PKM System Brand Colors
      colors: {
        // Primary neural network inspired palette
        'neural': {
          50: '#f0f9ff',
          100: '#e0f2fe', 
          500: '#2563eb',
          600: '#1d4ed8',
          700: '#1e40af',
          900: '#1e3a8a'
        },
        // Knowledge graph visualization colors
        'knowledge': {
          entity: '#059669',
          relation: '#dc2626', 
          concept: '#7c3aed',
          document: '#ea580c'
        },
        // PKM specific semantic colors
        'primary': '#2563eb',
        'secondary': '#64748b',
        'accent': '#059669',
        'neutral': '#1f2937',
        'base-100': '#ffffff',
        'info': '#0ea5e9',
        'success': '#10b981',
        'warning': '#f59e0b',
        'error': '#ef4444',
      },
      
      // Typography for knowledge content
      fontFamily: {
        'sans': ['Inter', 'system-ui', 'sans-serif'],
        'mono': ['JetBrains Mono', 'Consolas', 'Monaco', 'monospace'],
        'display': ['Cal Sans', 'Inter', 'system-ui', 'sans-serif']
      },
      
      // Custom shadows for depth in UI
      boxShadow: {
        'neural': '0 4px 6px -1px rgba(37, 99, 235, 0.1), 0 2px 4px -1px rgba(37, 99, 235, 0.06)',
        'knowledge': '0 8px 25px -5px rgba(5, 150, 105, 0.1), 0 4px 10px -5px rgba(5, 150, 105, 0.04)',
        'elegant': '0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -1px rgba(0, 0, 0, 0.03)',
        'deep': '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
      },
      
      // Animation for knowledge graph interactions
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'bounce-subtle': 'bounce 2s infinite',
        'fade-in': 'fadeIn 0.5s ease-in-out',
        'slide-up': 'slideUp 0.3s ease-out'
      },
      
      // Custom spacing for PKM layouts
      spacing: {
        '18': '4.5rem',
        '88': '22rem',
        '128': '32rem'
      }
    },
  },
  plugins: [
    require("daisyui"),
    // Custom PKM plugin for knowledge graph styles
    function({ addUtilities }) {
      const newUtilities = {
        '.pkm-gradient': {
          background: 'linear-gradient(135deg, #2563eb 0%, #059669 100%)',
        },
        '.knowledge-card': {
          '@apply bg-white dark:bg-gray-800 rounded-lg shadow-elegant border border-gray-200 dark:border-gray-700': {},
        },
        '.neural-text': {
          '@apply bg-gradient-to-r from-neural-600 to-knowledge-entity bg-clip-text text-transparent': {},
        }
      }
      addUtilities(newUtilities)
    }
  ],
  daisyui: {
    themes: [
      {
        corporate: {
          "primary": "#2563eb",
          "secondary": "#64748b", 
          "accent": "#059669",
          "neutral": "#1f2937",
          "base-100": "#ffffff",
          "info": "#0ea5e9",
          "success": "#10b981",
          "warning": "#f59e0b",
          "error": "#ef4444",
        },
        dark: {
          "primary": "#3b82f6",
          "secondary": "#6b7280", 
          "accent": "#10b981",
          "neutral": "#1f2937",
          "base-100": "#1f2937",
          "info": "#0ea5e9",
          "success": "#10b981",
          "warning": "#f59e0b",
          "error": "#ef4444",
        },
      },
    ],
    base: true,
    styled: true,
    utils: true,
  },
}
