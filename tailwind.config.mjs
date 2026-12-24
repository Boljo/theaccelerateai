/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.astro'],
  theme: {
    extend: {
      colors: {
        ink: '#111111',
        body: '#2B2B29',
        muted: '#62625E',
        subtle: '#70706B',
        line: '#EAEAE8',
      },
      borderColor: {
        DEFAULT: '#EAEAE8',
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'system-ui', 'sans-serif'],
        serif: ['"Instrument Serif"', 'Georgia', 'serif'],
      },
    },
  },
  plugins: [],
};
