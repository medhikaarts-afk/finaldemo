const fs = require('fs');
const mongoose = require('mongoose');
require('dotenv').config();

function matchMasked(masked, real) {
    if (!real) return false;
    let m = masked.trim();
    let r = real.trim();
    if (m.length !== r.length) return false;
    
    // Check if non-asterisk characters match
    for (let i = 0; i < m.length; i++) {
        if (m[i] !== '*' && m[i] !== r[i]) {
            return false;
        }
    }
    return true;
}

async function run() {
    let fixedDb = 0;
    if (fs.existsSync('db.json')) {
        const db = JSON.parse(fs.readFileSync('db.json', 'utf8'));
        db.bookings.forEach(b => {
            if (b.clientPhone && b.clientPhone.includes('*')) {
                // Try case insensitive name match first
                let client = db.clients.find(c => {
                    let cName = (c.name || c.clientName || '').toLowerCase();
                    let bName = (b.clientName || '').toLowerCase();
                    return cName === bName;
                });
                
                // If not found by name, try to find any client whose phone matches the masked pattern
                if (!client) {
                    client = db.clients.find(c => matchMasked(b.clientPhone, c.phone));
                }

                if (client && client.phone && !client.phone.includes('*')) {
                    b.clientPhone = client.phone;
                    fixedDb++;
                }
            }
        });
        if (fixedDb > 0) {
            fs.writeFileSync('db.json', JSON.stringify(db, null, 2));
            console.log('Fixed ' + fixedDb + ' MORE masked phone numbers in db.json using advanced matching.');
        } else {
            console.log('No more phone numbers fixed in db.json.');
        }
    }

    const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/Srijes';
    try {
        await mongoose.connect(MONGODB_URI);
        const bookingSchema = new mongoose.Schema({}, { strict: false, collection: 'bookings' });
        const Booking = mongoose.model('Booking', bookingSchema);
        
        const clientSchema = new mongoose.Schema({}, { strict: false, collection: 'clients' });
        const Client = mongoose.model('Client', clientSchema);

        const corruptedBookings = await Booking.find({ clientPhone: { $regex: /\\*/ } });
        let fixedMongo = 0;
        const allClients = await Client.find({});

        for (const b of corruptedBookings) {
            let client = allClients.find(c => {
                let cName = (c.name || c.clientName || '').toLowerCase();
                let bName = (b.clientName || '').toLowerCase();
                return cName === bName;
            });

            if (!client) {
                client = allClients.find(c => matchMasked(b.clientPhone, c.phone));
            }

            if (client && client.phone && !client.phone.includes('*')) {
                await Booking.updateOne({ _id: b._id }, { $set: { clientPhone: client.phone } });
                fixedMongo++;
            }
        }
        console.log('Fixed ' + fixedMongo + ' MORE masked phone numbers in MongoDB.');
    } catch (e) {
        console.error('MongoDB error:', e.message);
    } finally {
        mongoose.disconnect();
    }
}

run();
