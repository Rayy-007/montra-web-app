import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/context/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    './src/lib/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f3f4ff',
          100: '#e6e9fe',
          200: '#c3cafd',
          300: '#8d9afa',
          400: '#5b6cf9',
          500: '#3b49df',
          600: '#27348b',
          700: '#1b267a',
          800: '#10185f',
          900: '#080e49',
          950: '#050714',
        },
        surface: {
          'light-bg': '#ffffff',
          'light-sidebar': '#f6f7fb',
          'light-border': '#e7e9f2',
          'dark-bg': '#050714',
          'dark-sidebar': '#0a0e24',
          'dark-card': '#0b0f26',
          'dark-elevated': '#141936',
          'dark-border': '#1c2242',
        },
      },
    },
  },
  plugins: [],
};

export default config;
