import fs from 'fs';

// Load artplayer in node
const code = fs.readFileSync('./public/vendor/artplayer.js', 'utf8');

// Mock window and document
const windowMock = {
  document: {
    createElement: (tag) => {
      const el = {
        tagName: tag.toUpperCase(),
        style: {},
        classList: { add: () => {}, remove: () => {}, contains: () => false },
        appendChild: () => {},
        setAttribute: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        querySelector: () => null,
        querySelectorAll: () => [],
      };
      return el;
    },
    body: { appendChild: () => {} },
  },
  navigator: { userAgent: 'Mozilla/5.0' },
  location: { href: 'http://localhost:3005' },
  addEventListener: () => {},
  removeEventListener: () => {},
  setTimeout,
  clearTimeout,
  requestAnimationFrame: (cb) => setTimeout(cb, 16),
  cancelAnimationFrame: (id) => clearTimeout(id),
  Element: class Element {}
};

try {
  const fn = new Function('window', 'document', 'navigator', 'Element', code + '\nreturn window.Artplayer || Artplayer;');
  const Artplayer = fn(windowMock, windowMock.document, windowMock.navigator, windowMock.Element);
  console.log('Artplayer loaded:', typeof Artplayer);
} catch(e) {
  console.error('Artplayer load error:', e);
}
