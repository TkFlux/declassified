import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        paper: {
          DEFAULT: '#f6f1e6',
          50: '#fbf8f1',
          100: '#f6f1e6',
          200: '#efe7d6',
          300: '#e3d8c2',
        },
        rule: {
          DEFAULT: '#ddd2bd',
          strong: '#c9bca3',
        },
        navy: {
          DEFAULT: '#1d2f4f',
          50: '#eef1f6',
          100: '#dbe1ec',
          200: '#b7c2d6',
          300: '#8b9cb9',
          400: '#5f7599',
          500: '#42597f',
          600: '#2b4268',
          700: '#1d2f4f',
          800: '#16243d',
          900: '#101b2e',
        },
        ink: {
          50: '#f4f6f8',
          100: '#e8ecf0',
          200: '#cfd8e0',
          300: '#a8b8c6',
          400: '#7a93a8',
          500: '#5a7690',
          600: '#465e75',
          700: '#3a4d60',
          800: '#324251',
          900: '#2c3845',
          950: '#1a222b',
        },
        stamp: {
          red: '#9f2d2d',
          amber: '#a8651a',
          green: '#2f6b45',
        },
      },
      fontFamily: {
        display: ['var(--font-display)', 'Georgia', 'serif'],
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(29, 47, 79, 0.06), 0 4px 14px rgba(29, 47, 79, 0.05)',
      },
    },
  },
  plugins: [],
};

export default config;
