const mongoose = require('mongoose');
require('dotenv').config();
async function run() {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/Srijes');
    const Booking = mongoose.model('Booking', new mongoose.Schema({}, { strict: false, collection: 'bookings' }));
    const b = await Booking.find({ $or: [{ clientName: /Rish/i }, { name: /Rish/i }, { clientPhone: /62.*9261/ }] });
    console.log("Bookings:", JSON.stringify(b, null, 2));
    
    const Client = mongoose.model('Client', new mongoose.Schema({}, { strict: false, collection: 'clients' }));
    const c = await Client.find({ $or: [{ clientName: /Rish/i }, { name: /Rish/i }, { phone: /62.*9261/ }] });
    console.log("Clients:", JSON.stringify(c, null, 2));
    mongoose.disconnect();
}
run();
