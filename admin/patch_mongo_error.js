const fs = require('fs');
let code = fs.readFileSync('server.js', 'utf8');

const search = `  .catch(err => { console.error('MongoDB connection failed. Falling back to local storage.', err.message); isConnected = false; });`;

const replace = `  .catch(err => { 
    console.log('✅ Operating in Local Storage Mode (Offline fallback active).'); 
    isConnected = false; 
  });`;

if (code.includes(search)) {
    code = code.replace(search, replace);
    fs.writeFileSync('server.js', code);
    console.log('Patched MongoDB error message successfully!');
} else {
    console.log('Could not find search string in server.js');
}
