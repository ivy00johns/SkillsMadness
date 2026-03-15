import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}', './index.html'],
  theme: {
    extend: {
      colors: {
        bg: {
          base: '#0a0a1a',
          panel: '#111127',
          card: '#1a1a35',
          input: '#1a1a35',
        },
        text: {
          primary: '#e2e8f0',
          secondary: '#94a3b8',
          muted: '#64748b',
        },
        skill: {
          roles: '#10b981',
          meta: '#f59e0b',
          workflows: '#c084fc',
          contracts: '#4a9eff',
          standalone: '#ef4444',
          orchestrator: '#4a9eff',
        },
        sync: {
          synced: '#10b981',
          stale: '#f59e0b',
          missing: '#ef4444',
          orphaned: '#8b5cf6',
          conflict: '#f97316',
        },
      },
      fontFamily: {
        mono: ['JetBrains Mono', 'Fira Code', 'Menlo', 'monospace'],
      },
    },
  },
  plugins: [],
};

export default config;
