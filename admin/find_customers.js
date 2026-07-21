const mongoose = require('mongoose');
const fs = require('fs');
require('dotenv').config();

async function run() {
    console.log('--- db.json ---');
    if (fs.existsSync('db.json')) {
        const db = JSON.parse(fs.readFileSync('db.json', 'utf8'));
        const names = ['pavani', 'lakshmi', 'rishithaa'];
        names.forEach(n => {
            const matches = db.clients.filter(c => (c.name||'').toLowerCase().includes(n) || (c.clientName||'').toLowerCase().includes(n));
            matches.forEach(m => console.log(`DB.json Client: ${m.name} - ${m.phone}`));
            const bMatches = db.bookings.filter(b => (b.clientName||'').toLowerCase().includes(n));
            bMatches.forEach(m => console.log(`DB.json Booking: ${m.clientName} - ${m.clientPhone}`));
        });
    }

    console.log('\n--- MongoDB ---');
    try {
        await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/Srijes');
        const Client = mongoose.model('Client', new mongoose.Schema({}, { strict: false, collection: 'clients' }));
        const Booking = mongoose.model('Booking', new mongoose.Schema({}, { strict: false, collection: 'bookings' }));
        
        for (const n of ['pavani', 'lakshmi', 'rishithaa']) {
            const regex = new RegExp(n, 'i');
            const clients = await Client.find({ $or: [{ name: regex }, { clientName: regex }] });
            clients.forEach(c => console.log(`Mongo Client: ${c.name} - ${c.phone}`));
            const bookings = await Booking.find({ clientName: regex });
            bookings.forEach(b => console.log(`Mongo Booking: ${b.clientName} - ${b.clientPhone}`));
        }
    } catch (e) { console.error(e); } finally { mongoose.disconnect(); }
}
run();
