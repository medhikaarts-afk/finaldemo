const fs = require('fs');
const html = fs.readFileSync('c:/Users/S Pavani/Downloads/sync/sync/admin/medhika-complete-module.html', 'utf8');
const mainStart = html.indexOf('<main class');
const mainEnd = html.indexOf('</main>');
const mainHtml = html.substring(mainStart, mainEnd + 7);
const lines = mainHtml.split('\n');
let depth = 0;
for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  if (line.includes('<div id="view-')) {
    console.log('View starts at line ' + i + ' depth ' + depth + ' : ' + line.trim());
  }
  const opens = (line.match(/<div/g) || []).length;
  const closes = (line.match(/<\/div>/g) || []).length;
  depth += opens - closes;
}
