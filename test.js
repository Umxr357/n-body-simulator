const fs = require('fs');
const jsdom = require('jsdom');
const { JSDOM } = jsdom;

const html = fs.readFileSync('index.html', 'utf8');
const dom = new JSDOM(html, { runScripts: "dangerously" });

dom.window.onerror = function(msg, file, line, col, error) {
    console.error("JSDOM Error:", msg, line, col);
};

// Also catch uncaught exceptions
process.on('uncaughtException', (err) => {
    console.error("Uncaught Exception:", err);
});
