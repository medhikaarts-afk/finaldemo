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

for (let tag of tags) {
    // get surrounding text snippet
    let snippet = html.substring(Math.max(0, tag.index - 30), Math.min(html.length, tag.index + 30)).replace(/\n/g, ' ');
    if (snippet.includes('class="app-container"')) {
        inAppContainer = true;
        depth = 0;
    }
    
    if (inAppContainer) {
        if (tag.type === 'start') {
            depth++;
            // try to guess context
            let innerMatch = html.substring(tag.index, tag.index + 100).match(/id="([^"]+)"/);
            if (innerMatch) currentContext = innerMatch[1];
        } else {
            depth--;
        }
        
        if (depth < 0) {
            console.log("Found extra closing div! Context: " + currentContext + " at index: " + tag.index);
            console.log("Snippet:", snippet);
            break;
        }
    }
}
