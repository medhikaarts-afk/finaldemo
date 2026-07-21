const fs = require('fs'); 
const html = fs.readFileSync('medhika-complete-module.html', 'utf8'); 
const start = html.indexOf('<div id="view-dashboard"'); 
const end = html.indexOf('<div id="view-new-booking"'); 
const segment = html.substring(start, end); 
const opens = (segment.match(/<div/g) || []).length; 
const closes = (segment.match(/<\/div>/g) || []).length; 
console.log('Opens:', opens, 'Closes:', closes);
