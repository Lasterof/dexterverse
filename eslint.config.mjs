import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';

export default defineConfig([
  ...nextVitals,
  globalIgnores(['.next/**', 'public/vendor/**', 'dexter-website-audit/**', 'data/**', 'tests/fixtures/**', 'scripts/**', 'scratch/**']),
  {
    plugins: nextVitals[0].plugins,
    rules: {
      // Posters and stills come from an image CDN that already resizes and converts them (lib/img.js);
      // next/image would proxy them through this server a second time.
      '@next/next/no-img-element': 'off',
      // Reported, not blocking: the remaining cases read browser storage or the address bar after
      // hydration (must not run on the server) or reset a control when its series changes.
      'react-hooks/set-state-in-effect': 'warn'
    }
  }
]);
