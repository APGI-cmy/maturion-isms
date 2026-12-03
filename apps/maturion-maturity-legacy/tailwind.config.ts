import type { Config } from 'tailwindcss';
import animate from 'tailwindcss-animate';

// Bind the existing CSS design tokens; the legacy application was missing this file.
const color = (name: string) => `hsl(var(--${name}))`;
export default {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        border: color('border'), input: color('input'), ring: color('ring'),
        background: color('background'), foreground: color('foreground'),
        ...Object.fromEntries(['primary', 'secondary', 'destructive', 'muted', 'accent', 'popover', 'card'].map(name => [name, { DEFAULT: color(name), foreground: color(`${name}-foreground`) }])),
        sidebar: { DEFAULT: color('sidebar-background'), foreground: color('sidebar-foreground'), primary: color('sidebar-primary'), 'primary-foreground': color('sidebar-primary-foreground'), accent: color('sidebar-accent'), 'accent-foreground': color('sidebar-accent-foreground'), border: color('sidebar-border'), ring: color('sidebar-ring') },
      },
      borderRadius: { lg: 'var(--radius)', md: 'calc(var(--radius) - 2px)', sm: 'calc(var(--radius) - 4px)' },
      keyframes: {
        'accordion-down': { from: { height: '0' }, to: { height: 'var(--radix-accordion-content-height)' } },
        'accordion-up': { from: { height: 'var(--radix-accordion-content-height)' }, to: { height: '0' } },
      },
      animation: { 'accordion-down': 'accordion-down 0.2s ease-out', 'accordion-up': 'accordion-up 0.2s ease-out' },
    },
  },
  plugins: [animate],
} satisfies Config;
