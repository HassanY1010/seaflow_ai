import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        navy: '#123B5D',
        primary: '#1769AA',
        teal: '#159A91',
        surface: '#FFFFFF',
        bg: '#F5F8FB',
        ink: '#1D2939',
        muted: '#667085',
        success: '#159B65',
        warning: '#D99A25',
        danger: '#D64545',
      },
      fontFamily: {
        sans: ['var(--font-cairo)', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

export default config;
