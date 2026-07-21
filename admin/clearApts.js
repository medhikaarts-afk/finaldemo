// Clear appointments from admin MongoDB / db.json for the logged-in staff
const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, 'db.json');

try {
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    const db = JSON.parse(raw);

    let cleared = 0;
    if (db.staff && Array.isArray(db.staff)) {
        db.staff.forEach(s => {
            if (s.appointments && s.appointments.length > 0) {
                console.log(`Clearing ${s.appointments.length} appointments for: ${s.name || s.id}`);
                cleared += s.appointments.length;
                s.appointments = [];
            }
            // Also reset appointment-related counters
            s.completedToday = 0;
            s.todayAppointments = 0;
            s.currentClient = null;
            s.nextClient = null;
            s.nextTime = null;
        });
    }

    fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf8');
    console.log(`✅ Done! Cleared ${cleared} total appointments from db.json`);
} catch(e) {
    console.error('❌ Error:', e.message);
}
