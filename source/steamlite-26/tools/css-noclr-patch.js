const fs=require('fs');const f=__dirname+'/../core/modules.js';let s=fs.readFileSync(f,'utf8');
const rep=(a,b)=>{if(!s.includes(a))throw new Error(a.slice(0,60));s=s.replace(a,b)};
rep("function sanitizeCss(css, assets = {}) {","// with a theme included, the colours are the theme's: CSS that sets a colour, a shadow, a background or a filter is removed\nconst COLOUR_PROP = /^(color|background(-[a-z-]+)?|border(-(top|right|bottom|left|block|inline)(-(start|end))?)?(-color)?|border-image(-[a-z]+)?|outline(-color)?|box-shadow|text-shadow|fill|stroke|accent-color|caret-color|text-decoration(-color)?|scrollbar-color|column-rule(-color)?|filter|backdrop-filter|mix-blend-mode|-webkit-text-fill-color|-webkit-text-stroke(-color)?)$/;\nfunction sanitizeCss(css, assets = {}, noColour = false) {");
rep("      if (!/^-?[a-z][a-z0-9-]*$/.test(prop)) { removed.push('a property'); return ''; }","      if (!/^-?[a-z][a-z0-9-]*$/.test(prop)) { removed.push('a property'); return ''; }\n      if (noColour && COLOUR_PROP.test(prop)) { removed.push(prop + ': the theme sets the colours'); return ''; }");
rep("sanitizeCss(m.css, assets);","sanitizeCss(m.css, assets, !!out.base);");
fs.writeFileSync(f,s);
