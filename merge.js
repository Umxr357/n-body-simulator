const fs = require('fs');
const css = fs.readFileSync('src/style.css', 'utf8');
const js = fs.readFileSync('src/app.js', 'utf8');
let html = fs.readFileSync('src/index.html', 'utf8');

html = html.replace('<link rel="stylesheet" href="style.css">', '<style>\n' + css + '\n</style>');
html = html.replace('<script src="app.js"></script>', '<script>\n' + js + '\n</script>');

fs.writeFileSync('index.html', html);
console.log('Merge complete.');
