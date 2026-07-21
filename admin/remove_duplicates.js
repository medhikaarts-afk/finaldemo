const fs = require('fs');
const dbFile = 'db.json';

try {
  let db = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
  
  if (db.staff && Array.isArray(db.staff)) {
    console.log(`Original staff count: ${db.staff.length}`);
    
    // Deduplicate by name (case-insensitive)
    const uniqueStaff = [];
    const seenNames = new Set();
    
    // Keep the first instance of each staff name
    for (const staffMember of db.staff) {
      if (staffMember.name) {
        const normalizedName = staffMember.name.trim().toLowerCase();
        if (!seenNames.has(normalizedName)) {
          seenNames.add(normalizedName);
          uniqueStaff.push(staffMember);
        }
      }
    }
    
    db.staff = uniqueStaff;
    console.log(`New staff count: ${db.staff.length}`);
    
    fs.writeFileSync(dbFile, JSON.stringify(db, null, 2));
    console.log('Successfully updated db.json');
  } else {
    console.log('No staff array found in db.json');
  }
} catch (e) {
  console.error('Error processing db.json:', e);
}
