const fs = require('fs');
const html = fs.readFileSync('medhika-complete-module.html', 'utf8');

const startStr = '<div id="view-dashboard"';
const endStr = '<div id="view-new-booking"';
const start = html.indexOf(startStr);
const end = html.indexOf(endStr);
const segment = html.substring(start, end);

let lines = segment.split('\n');
console.log(lines.slice(Math.max(0, lines.length - 30)).join('\n'));
