const fs = require('fs');
const dbFile = 'd:/SALON PROJECT/sync/admin/db.json';
let db = JSON.parse(fs.readFileSync(dbFile, 'utf8'));

db.staff.forEach(st => {
    if (['balaji', 'sai', 'Deepak '].includes(st.name)) {
        st.gender = 'male';
    }
});

fs.writeFileSync(dbFile, JSON.stringify(db, null, 2));
console.log('db.json updated.');
