import base from './tailwind.config.js'

const frappeUi = './node_modules/frappe-ui/src'
const components =
  'Badge,Button,Dialog,Icon,InputLabeling,ItemListRow,Select,Spinner,TabButtons,TextInput,Tooltip,shared'

/** @type {import('tailwindcss').Config} */
export default {
  ...base,
  content: [
    './index.html',
    './src/*.{vue,ts}',
    './src/{pages,components}/**/*.{vue,ts}',
    `${frappeUi}/components/{${components}}/**/*.{vue,ts}`,
    `${frappeUi}/{composables,utils}/**/*.ts`,
  ],
}
