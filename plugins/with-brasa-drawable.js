// Adds the Brasa mascot as Android vector drawables ("brasa_happy", "brasa_rest"), which the home
// screen widgets load by name. Same shapes and colors as the in-app SVG (src/components/ui.tsx).
const { withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const BODY = 'M50 6c6 22 30 30 30 58a30 30 0 0 1-60 0c0-12 6-20 12-26 1 10 5 16 11 18C42 36 44 22 50 6z';
const NAVY = '#FF173A34';
const stroke = (d) =>
  `<path android:pathData="${d}" android:strokeColor="${NAVY}" android:strokeWidth="4" android:strokeLineCap="round" android:fillColor="#00000000" />`;
const dot = (cx) => `<path android:pathData="M${cx - 4.5} 62a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0 -9 0z" android:fillColor="${NAVY}" />`;

const vector = (fill, face) => `<vector xmlns:android="http://schemas.android.com/apk/res/android"
  android:width="100dp" android:height="100dp" android:viewportWidth="100" android:viewportHeight="100">
  <path android:pathData="${BODY}" android:fillColor="${fill}" android:strokeColor="${NAVY}" android:strokeWidth="4" android:strokeLineJoin="round" />
  ${face}
</vector>
`;

const FILES = {
  'brasa_happy.xml': vector('#FFE8612C', `${dot(40)}\n  ${dot(60)}\n  ${stroke('M41 74q9 8 18 0')}`),
  'brasa_rest.xml': vector('#FFF2C14E', stroke('M36 64q4 4 8 0M56 64q4 4 8 0M42 78h16')),
};

module.exports = (config) =>
  withDangerousMod(config, [
    'android',
    (cfg) => {
      const dir = path.join(cfg.modRequest.platformProjectRoot, 'app/src/main/res/drawable');
      fs.mkdirSync(dir, { recursive: true });
      for (const [name, xml] of Object.entries(FILES)) fs.writeFileSync(path.join(dir, name), xml);
      return cfg;
    },
  ]);
