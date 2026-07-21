const fs = require('fs');
const html = fs.readFileSync('medhika-complete-module.html', 'utf8');

let depth = 0;
let inAppContainer = false;
let startTagRegex = /<div(?=[\s>])/gi;
let endTagRegex = /<\/div>/gi;

let tags = [];
let match;

while ((match = startTagRegex.exec(html)) !== null) {
    tags.push({ type: 'start', index: match.index });
}
while ((match = endTagRegex.exec(html)) !== null) {
    tags.push({ type: 'end', index: match.index });
}

tags.sort((a, b) => a.index - b.index);

let currentContext = "";

let depthAtStart = {};
let viewSections = html.matchAll(/<div[^>]*id="view-([^"]+)"[^>]*class="[^"]*view-section[^"]*"/gi);
for (let v of viewSections) {
    depthAtStart[v.index] = v[1];
}

let activeView = null;
let activeViewStartDepth = 0;

for (let tag of tags) {
    let snippet = html.substring(Math.max(0, tag.index - 30), Math.min(html.length, tag.index + 30)).replace(/\n/g, ' ');
    if (snippet.includes('class="app-container"')) {
        inAppContainer = true;
        depth = 0;
    }
    
    if (inAppContainer) {
        if (depthAtStart[tag.index]) {
            activeView = depthAtStart[tag.index];
            activeViewStartDepth = depth;
        }

        if (tag.type === 'start') {
            depth++;
        } else {
            depth--;
        }

        if (activeView && depth === activeViewStartDepth) {
            console.log(`View ${activeView} closed correctly at depth ${depth}`);
            activeView = null;
        } else if (activeView && depth < activeViewStartDepth) {
            console.log(`View ${activeView} closed PREMATURELY! Extra </div> found inside it.`);
            let lines = html.substring(0, tag.index).split('\n').length;
            console.log(`Error at line ${lines}. Snippet: ${snippet}`);
            break;
        }
    }
}
