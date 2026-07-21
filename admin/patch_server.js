const fs = require('fs');
let code = fs.readFileSync('server.js', 'utf8');

const search = `    if (isConnected) { 
        try { 
            const updated = await Booking.findOneAndUpdate({ id: req.params.id }, req.body, { new: true });`;

const replace = `    delete req.body._id;
    if (isConnected) { 
        try { 
            const updated = await Booking.findOneAndUpdate({ id: req.params.id }, req.body, { new: true });`;

if (code.includes(search)) {
    code = code.replace(search, replace);
    fs.writeFileSync('server.js', code);
    console.log('Patched server.js successfully!');
} else {
    console.log('Could not find search string in server.js');
}
