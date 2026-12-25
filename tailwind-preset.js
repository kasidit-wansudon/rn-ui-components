const plugin = require('tailwindcss/plugin');

/** Channels, so that Tailwind can add the opacity: `bg-ui-accent/20`. */
const light = {
  page: '250 249 246',
  surface: '255 255 255',
  sunken: '241 239 233',
  ink: '28 32 30',
  soft: '92 99 95',
  line: '216 213 204',
  accent: '18 92 76',
  'on-accent': '255 255 255',
  danger: '176 42 32',
  'on-danger': '255 255 255',
};
const dark = {
  page: '18 21 20',
  surface: '28 32 30',
  sunken: '40 45 43',
  ink: '238 240 237',
  soft: '165 173 168',
  line: '64 71 68',
  accent: '116 205 180',
  'on-accent': '10 40 33',
  danger: '247 146 134',
  'on-danger': '66 10 5',
};

const variables = (colors) =>
  Object.fromEntries(Object.entries(colors).map(([name, value]) => [`--ui-${name}`, value]));

module.exports = {
  theme: {
    extend: {
      colors: {
        ui: Object.fromEntries(
          Object.keys(light).map((name) => [name, `rgb(var(--ui-${name}) / <alpha-value>)`]),
        ),
      },
    },
  },
  plugins: [
    plugin(({ addBase }) =>
      addBase({
        ':root': variables(light),
        '@media (prefers-color-scheme: dark)': { ':root': variables(dark) },
      }),
    ),
  ],
  palettes: { light, dark },
};
