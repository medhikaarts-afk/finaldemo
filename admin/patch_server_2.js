const fs = require('fs');
let code = fs.readFileSync('server.js', 'utf8');

const search = `        try {
            await Booking.updateOne({ $or: [{ id: id }, { _id: id }] }, updatedData);`;

const replace = `        try {
            delete updatedData._id;
            let query = { id: id };
            if (id.length === 24 && /^[0-9a-fA-F]{24}$/.test(id)) {
                query = { $or: [{ id: id }, { _id: id }] };
            }
            await Booking.updateOne(query, updatedData);`;

if (code.includes(search)) {
    code = code.replace(search, replace);
    fs.writeFileSync('server.js', code);
    console.log('Patched server.js line 87 successfully!');
} else {
    console.log('Could not find search string in server.js');
}
