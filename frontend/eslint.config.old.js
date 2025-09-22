/**
 * ESLint Configuration for PKM System Frontend
 * CM3020 Final Project - Template 4.1 AI Orchestration
 * 
 * Custom linting rules optimized for React 18+ and PKM architecture
 */

import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'

export default [
  // Global ignores for PKM system
  {
    ignores: [
      'dist/**', 
      'node_modules/**', 
      'coverage/**',
      '*.config.js',
      'public/**'
    ]
  },
  
  // Main configuration for PKM React components
  {
    files: ['**/*.{js,jsx}'],
    languageOptions: {
      ecmaVersion: 2024,
      globals: {
        ...globals.browser,
        // PKM system specific globals
        PKM_INIT_TIME: 'readonly'
      },
      parserOptions: {
        ecmaVersion: 'latest',
        sourceType: 'module',
        ecmaFeatures: {
          jsx: true
        }
      }
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh
    },
    rules: {
      ...js.configs.recommended.rules,
      ...reactHooks.configs.recommended.rules,
      
      // PKM system specific rules
      'react-refresh/only-export-components': [
        'warn',
        { allowConstantExport: true }
      ],
      
      // Knowledge graph data handling
      'no-unused-vars': ['error', { 
        argsIgnorePattern: '^_',
        varsIgnorePattern: '^_' 
      }],
      
      // PKM async operations
      'no-await-in-loop': 'warn',
      'prefer-const': 'error',
      
      // Development logging
      'no-console': process.env.NODE_ENV === 'production' ? 'error' : 'warn'
    }
  }
]
        ecmaFeatures: { jsx: true },
        sourceType: 'module',
      },
    },
    rules: {
      'no-unused-vars': ['error', { varsIgnorePattern: '^[A-Z_]' }],
    },
  },
])
