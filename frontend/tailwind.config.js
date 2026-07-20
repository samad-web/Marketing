/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      screens: {
        'xs': '0px',
        'sm': '375px',
        'md': '640px',
        'tablet': '768px',
        'lg': '960px',
        'xl': '1024px',
        'desktop': '1280px',
        'xl-desktop': '1440px',
        '2xl-desktop': '1920px',
      },
      // Bridge the design-token CSS variables into Tailwind utilities.
      colors: {
        paper: 'var(--paper)',
        'paper-2': 'var(--paper-2)',
        surface: 'var(--surface)',
        'surface-2': 'var(--surface-2)',
        ink: 'var(--ink)',
        'ink-2': 'var(--ink-2)',
        'ink-3': 'var(--ink-3)',
        line: 'var(--line)',
        'line-2': 'var(--line-2)',
        brand: 'var(--brand)',
        'brand-ink': 'var(--brand-ink)',
        pop: 'var(--pop)',
      },
      fontFamily: {
        display: ['Bricolage Grotesque', 'sans-serif'],
        ui: ['Hanken Grotesk', 'system-ui', 'sans-serif'],
        mono: ['Space Mono', 'ui-monospace', 'monospace'],
      },
      borderRadius: {
        DEFAULT: 'var(--radius)',
        sm: 'var(--radius-sm)',
        lg: 'var(--radius-lg)',
      },
    },
  },
  plugins: [],
};
