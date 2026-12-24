import typography from '@tailwindcss/typography';

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{astro,html,js,md,ts}', './content/**/*.md'],
  theme: {
    extend: {
      colors: {
        ink: '#111111',
        body: '#2B2B29',
        muted: '#62625E',
        subtle: '#858580',
        line: '#EAEAE8',
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'system-ui', 'sans-serif'],
        serif: ['"Instrument Serif"', 'Georgia', 'serif'],
      },
      typography: {
        editorial: {
          css: {
            '--tw-prose-body': '#2B2B29',
            '--tw-prose-headings': '#111111',
            '--tw-prose-lead': '#111111',
            '--tw-prose-links': '#111111',
            '--tw-prose-bold': '#111111',
            '--tw-prose-counters': '#858580',
            '--tw-prose-bullets': '#A0A09A',
            '--tw-prose-hr': '#EAEAE8',
            '--tw-prose-quotes': '#2B2B29',
            '--tw-prose-quote-borders': '#D4D4D0',
            maxWidth: '56ch',
            fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, system-ui, sans-serif',
            fontSize: '0.985rem',
            lineHeight: '1.72',
            letterSpacing: '-0.011em',
            p: {
              marginTop: '1.15em',
              marginBottom: '1.15em',
            },
            'p:first-of-type': {
              marginTop: '0',
            },
            'p:last-of-type': {
              marginBottom: '0',
            },
            h2: {
              fontFamily: '"Instrument Serif", Georgia, serif',
              fontWeight: '400',
              fontSize: '1.65rem',
              lineHeight: '1.18',
              letterSpacing: '-0.015em',
              marginTop: '2em',
              marginBottom: '0.5em',
            },
            a: {
              fontWeight: '450',
              textDecoration: 'none',
              paddingBottom: '2px',
              backgroundImage: 'linear-gradient(#111111, #111111), linear-gradient(#CCCCCC, #CCCCCC)',
              backgroundSize: '0% 1px, 100% 1px',
              backgroundPosition: '100% 100%, 0 100%',
              backgroundRepeat: 'no-repeat',
              transition: 'background-size 240ms cubic-bezier(0.22, 1, 0.36, 1)',
            },
            'a:hover': {
              backgroundSize: '100% 1px, 100% 1px',
              backgroundPosition: '0% 100%, 0 100%',
            },
          },
        },
      },
    },
  },
  plugins: [typography],
};
