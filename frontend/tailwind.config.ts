import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-geist-sans)', 'sans-serif'],
        mono: ['var(--font-geist-mono)', 'monospace'],
      },
      colors: {
        navy: {
          950: '#0A0E17',
          900: '#101624',
          800: '#161E31',
          700: '#1E2942',
        },
        ice: '#DCE3EE',
        accent: '#45FAEE',
      },
    },
  },
  plugins: [],
};

export default config;
