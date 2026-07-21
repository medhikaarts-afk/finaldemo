const fs = require('fs');
const html = fs.readFileSync('medhika-complete-module.html', 'utf8');

const startStr = '<div id="view-dashboard"';
const endStr = '<div id="view-new-booking"';
const start = html.indexOf(startStr);
const end = html.indexOf(endStr);
const segment = html.substring(start, end);

let depth = 0;
let lines = segment.split('\n');
for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    let opens = (line.match(/<div(?=[\s>])/gi) || []).length;
    let closes = (line.match(/<\/div>/gi) || []).length;
    depth += opens - closes;
    if (depth < 0) {
        console.log(`Depth ${depth} at line ${i}. Text: ${line.trim()}`);
    }
}
console.log('Final depth of view-dashboard:', depth);
