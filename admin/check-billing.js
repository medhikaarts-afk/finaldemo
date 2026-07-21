const fs = require('fs'); 
const html = fs.readFileSync('medhika-complete-module.html', 'utf8'); 
const start = html.indexOf('<div id="view-item-billing"'); 
const end = html.indexOf('<div id="view-invoices"'); 
console.log('Difference:', end - start); 
const segment = html.substring(start, end); 
console.log('Opens:', (segment.match(/<div(?=[\s>])/gi)||[]).length, 'Closes:', (segment.match(/<\/div>/gi)||[]).length);
