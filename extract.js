const fs = require('fs');
const html = fs.readFileSync('index.html', 'utf8');

const jsMatch = html.match(/<script>([\s\S]*?)<\/script>/);
const cssMatch = html.match(/<style>([\s\S]*?)<\/style>/);

if (jsMatch) fs.writeFileSync('src/app.js', jsMatch[1]);
if (cssMatch) fs.writeFileSync('src/style.css', cssMatch[1]);

const newHtml = html
    .replace(/<style>[\s\S]*?<\/style>/, '<link rel="stylesheet" href="style.css">')
    .replace(/<script>[\s\S]*?<\/script>/, '<script src="app.js"></script>');
    
fs.writeFileSync('src/index.html', newHtml);
console.log('Extraction complete.');
