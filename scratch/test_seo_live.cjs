const https = require('https');

https.get('https://dexterverse.online', r => {
  let html = '';
  r.on('data', c => html += c);
  r.on('end', () => {
    const titleMatch = html.match(/<title>([^<]+)<\/title>/);
    const schemaMatch = html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/);
    console.log('Title:', titleMatch ? titleMatch[1] : 'not found');
    const links = html.match(/<link[^>]+>/g) || [];
    console.log('Icon Links:');
    links.filter(l => l.includes('icon')).forEach(l => console.log(' ', l));
    if (schemaMatch) {
      console.log('Schema.org WebSite JSON-LD:', JSON.parse(schemaMatch[1]));
    }
  });
});
