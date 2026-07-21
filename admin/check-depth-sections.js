const fs = require('fs');
const html = fs.readFileSync('medhika-complete-module.html', 'utf8');
const segment = html.substring(html.indexOf('<div id="view-dashboard"'), html.indexOf('<div id="view-new-booking"'));

let depth = 0;
let lines = segment.split('\n');

for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    let opens = (line.match(/<div(?=[\s>])/gi) || []).length;
    let closes = (line.match(/<\/div>/gi) || []).length;
    depth += opens - closes;
    if (line.includes('End Left Wrapper Column')) console.log('Depth at End Left Wrapper Column:', depth);
    if (line.includes('id="mini-calendar-container"')) console.log('Depth at mini-calendar:', depth);
}
console.log('Final depth:', depth);
