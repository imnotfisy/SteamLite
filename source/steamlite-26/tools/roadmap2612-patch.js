const fs = require('fs'); const f = __dirname + '/../docs/roadmap.json'; let s = fs.readFileSync(f, 'utf8');
const a = s.indexOf('"text": "A theme unlock'), b = s.indexOf('"note": "Nothing else changes in 26.12."');
if (a < 0 || b < 0) throw new Error('roadmap anchors');
const end = s.indexOf('\n', b);
s = s.slice(0, a) + `"text": "Customise: make your own look with modules, install them from a Gallery, GitHub or a file, and publish yours in one click. Plus a page header that stays on screen, and the Christmas theme on December 1.",
      "features": [
        "A Customise page with Themes, your modules and a Gallery",
        "Modules: colours, shapes, a logo, a background, what shows and your own CSS",
        "Publish a module to GitHub from the app",
        "A page header that stays on screen, and row by row scrolling in the library",
        "The Christmas theme, from December 1 to January 1"
      ],
      "note": "A module is only settings and CSS, never code."` + s.slice(end);
fs.writeFileSync(f, s); JSON.parse(s); console.log('ok');
