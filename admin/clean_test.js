const mongoose = require('mongoose');
const fs = require('fs');
require('dotenv').config();

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/Srijes';
mongoose.connect(MONGODB_URI).then(async () => {
    const bookingSchema = new mongoose.Schema({}, { strict: false });
    const Booking = mongoose.model('Booking', bookingSchema);
    const res = await Booking.deleteMany({ $or: [{ date: { $exists: false } }, { date: null }, { date: '' }] });
    console.log('MongoDB deleted invalid bookings:', res.deletedCount);
    mongoose.disconnect();
}).catch(e => {
    console.error('MongoDB Error', e.message);
});

if (fs.existsSync('db.json')) {
    const db = JSON.parse(fs.readFileSync('db.json', 'utf8'));
    const initialCount = db.bookings.length;
    db.bookings = db.bookings.filter(b => b.date);
    if (initialCount !== db.bookings.length) {
        fs.writeFileSync('db.json', JSON.stringify(db, null, 2));
        console.log('db.json deleted invalid bookings:', initialCount - db.bookings.length);
    }
}
