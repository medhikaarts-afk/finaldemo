const fs = require('fs');
let html = fs.readFileSync('srijes-complete-module.html', 'utf8');
html = html.replace(/b\.date\.includes\('T'\)/g, "(b.date && b.date.includes('T'))");
// Fix double checks if they were already safe
html = html.replace(/b\.date && \(b\.date && b\.date\.includes\('T'\)\)/g, "(b.date && b.date.includes('T'))");
fs.writeFileSync('srijes-complete-module.html', html);
console.log('Fixed dashboard');
