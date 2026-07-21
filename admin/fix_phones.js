const fs = require('fs');
const mongoose = require('mongoose');
require('dotenv').config();

async function run() {
    let fixedDb = 0;
    if (fs.existsSync('db.json')) {
        const db = JSON.parse(fs.readFileSync('db.json', 'utf8'));
        db.bookings.forEach(b => {
            if (b.clientPhone && b.clientPhone.includes('*')) {
                const client = db.clients.find(c => c.name === b.clientName || c.clientName === b.clientName);
                if (client && client.phone && !client.phone.includes('*')) {
                    b.clientPhone = client.phone;
                    fixedDb++;
                }
            }
        });
        if (fixedDb > 0) {
            fs.writeFileSync('db.json', JSON.stringify(db, null, 2));
            console.log('Fixed ' + fixedDb + ' masked phone numbers in db.json using client records.');
        } else {
            console.log('No phone numbers fixed in db.json.');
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
        for (const b of corruptedBookings) {
            const client = await Client.findOne({ $or: [{ name: b.clientName }, { clientName: b.clientName }] });
            if (client && client.phone && !client.phone.includes('*')) {
                await Booking.updateOne({ _id: b._id }, { $set: { clientPhone: client.phone } });
                fixedMongo++;
            }
        }
        console.log('Fixed ' + fixedMongo + ' masked phone numbers in MongoDB.');
    } catch (e) {
        console.error('MongoDB error:', e.message);
    } finally {
        mongoose.disconnect();
    }
}

run();
