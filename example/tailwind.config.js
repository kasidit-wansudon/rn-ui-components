module.exports = {
  // In your app: './node_modules/rn-ui-components/src/**/*.tsx' and 'rn-ui-components/tailwind-preset'.
  content: ['./App.tsx', '../src/**/*.tsx'],
  presets: [require('nativewind/preset'), require('../tailwind-preset')],
};
