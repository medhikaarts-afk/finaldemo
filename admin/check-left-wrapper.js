const fs = require('fs');
const html = fs.readFileSync('medhika-complete-module.html', 'utf8');

const startStr = '<div style="display:flex; flex-direction:column; gap:24px;"> <!-- Left Wrapper Column -->';
const endStr = '</div> <!-- End Left Wrapper Column -->';
const start = html.indexOf(startStr);
const end = html.indexOf(endStr) + endStr.length;
const segment = html.substring(start, end);

const opens = (segment.match(/<div(?=[\s>])/gi) || []).length;
const closes = (segment.match(/<\/div>/gi) || []).length;

console.log('Left Wrapper Opens:', opens, 'Closes:', closes);
