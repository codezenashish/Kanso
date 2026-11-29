/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        paper: { light: '#F2EEE5', dark: '#1B1B1A' },
        ink: { light: '#262522', dark: '#F1ECE3' },
        muted: { light: '#625D53', dark: '#BDB6A9' },
        rule: { light: '#D6CFC1', dark: '#45423C' },
      },
    },
  },
};
