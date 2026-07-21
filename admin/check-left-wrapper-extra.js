const fs = require('fs');
const html = fs.readFileSync('medhika-complete-module.html', 'utf8');
const startStr = '<div style="display:flex; flex-direction:column; gap:24px;"> <!-- Left Wrapper Column -->';
const endStr = '</div> <!-- End Left Wrapper Column -->';
const segment = html.substring(html.indexOf(startStr), html.indexOf(endStr));

let depth = 0;
let lines = segment.split('\n');
for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    let opens = (line.match(/<div(?=[\s>])/gi) || []).length;
    let closes = (line.match(/<\/div>/gi) || []).length;
    depth += opens - closes;
    if (depth < 0) {
        console.log(`Depth dropped to ${depth} at line ${i} of Left Wrapper. Line text: ${line.trim()}`);
    }
}
console.log('Final depth of Left Wrapper before its own closing tag:', depth);
