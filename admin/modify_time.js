const fs = require('fs');
let html = fs.readFileSync('medhika-complete-module.html', 'utf8');

html = html.replace(/21 \* 60/g, '22 * 60');

// Also update comments next to it so it says 10:00 PM instead of 9:00 PM
html = html.replace(/const endTimeMins = 22 \* 60; \/\/ 9:00 PM/g, 'const endTimeMins = 22 * 60; // 10:00 PM');

fs.writeFileSync('medhika-complete-module.html', html);
console.log('Done');
