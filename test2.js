const fs = require('fs');
const jsdom = require('jsdom');
const { JSDOM } = jsdom;

const html = fs.readFileSync('index.html', 'utf8');

const virtualConsole = new jsdom.VirtualConsole();
virtualConsole.on("error", (err) => {
  console.error("VirtualConsole error:", err);
});
virtualConsole.on("jsdomError", (err) => {
  console.error("jsdomError:", err);
});
virtualConsole.on("log", (log) => {
  console.log("VirtualConsole log:", log);
});

try {
  const dom = new JSDOM(html, { runScripts: "dangerously", virtualConsole });
} catch(e) {
  console.error(e);
}
