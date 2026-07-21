const fs = require('fs');

let html = fs.readFileSync('srijes-complete-module.html', 'utf8');

const errorString = `async function refreshData() {\\n            updateRegisterView();`;
const correctString = `async function refreshData() {
            updateRegisterView();`;

if (html.includes(errorString)) {
    html = html.replace(errorString, correctString);
    fs.writeFileSync('srijes-complete-module.html', html);
    console.log('Fixed literal \\n error.');
} else {
    console.log('Error string not found.');
}
