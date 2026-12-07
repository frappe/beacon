import frappeUIPreset from 'frappe-ui/tailwind'

/** @type {import('tailwindcss').Config} */
export default {
  presets: [frappeUIPreset],
  content: ['./index.html', './src/**/*.{vue,ts}', './node_modules/frappe-ui/src/**/*.{vue,ts}'],
  theme: {
    extend: {
      backgroundColor: {
        'surface-gray-0': 'var(--surface-gray-0)',
      },
      borderColor: {
        'outline-gray-1.5': 'var(--outline-gray-1-5)',
      },
    },
  },
}
