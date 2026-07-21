const mongoose = require('mongoose');
const fs = require('fs');
require('dotenv').config();

const FIX_MAP = {
    'pavani s': '7893574755',
    'lakshmi': '8985761088',
    'rishithaa': '628199261'
};

async function run() {
    let fixedDb = 0;
    if (fs.existsSync('db.json')) {
        const db = JSON.parse(fs.readFileSync('db.json', 'utf8'));
        
        // Fix clients
        db.clients.forEach(c => {
            const name = (c.name || c.clientName || '').toLowerCase();
            if (FIX_MAP[name] && c.phone && c.phone.includes('*')) {
                c.phone = FIX_MAP[name];
                fixedDb++;
            }
        });

        // Fix bookings
        db.bookings.forEach(b => {
            const name = (b.clientName || '').toLowerCase();
            if (FIX_MAP[name] && b.clientPhone && b.clientPhone.includes('*')) {
                b.clientPhone = FIX_MAP[name];
                fixedDb++;
            }
        });

        if (fixedDb > 0) {
            fs.writeFileSync('db.json', JSON.stringify(db, null, 2));
            console.log(`Fixed ${fixedDb} hardcoded phone numbers in db.json`);
        }
    }

    try {
        await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/Srijes');
        const Client = mongoose.model('Client', new mongoose.Schema({}, { strict: false, collection: 'clients' }));
        const Booking = mongoose.model('Booking', new mongoose.Schema({}, { strict: false, collection: 'bookings' }));
        
        let fixedMongo = 0;

        for (const [name, realPhone] of Object.entries(FIX_MAP)) {
            const regex = new RegExp('^' + name + '$', 'i');
            
            // Fix clients in Mongo
            const clients = await Client.find({ $or: [{ name: regex }, { clientName: regex }], phone: { $regex: /\\*/ } });
            for (const c of clients) {
                await Client.updateOne({ _id: c._id }, { $set: { phone: realPhone } });
                fixedMongo++;
            }

            // Fix bookings in Mongo
            const bookings = await Booking.find({ clientName: regex, clientPhone: { $regex: /\\*/ } });
            for (const b of bookings) {
                await Booking.updateOne({ _id: b._id }, { $set: { clientPhone: realPhone } });
                fixedMongo++;
            }
        }

        console.log(`Fixed ${fixedMongo} hardcoded phone numbers in MongoDB`);
    } catch (e) {
        console.error('MongoDB error:', e);
    } finally {
        mongoose.disconnect();
    }
}

run();
