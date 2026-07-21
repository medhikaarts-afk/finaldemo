const fs = require('fs');
const mongoose = require('mongoose');

const DB_FILE = 'db.json';
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/Srijes';

async function clearBookings() {
  // Clear local db.json
  try {
    if (fs.existsSync(DB_FILE)) {
      let db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
      if (db.bookings && Array.isArray(db.bookings)) {
        const initialCount = db.bookings.length;
        db.bookings = [];
        fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
        console.log(`Successfully cleared ${initialCount} bookings from db.json`);
      } else {
        console.log('No bookings array found in db.json');
      }
    } else {
        console.log('db.json not found');
    }
  } catch (e) {
    console.error('Error processing db.json:', e.message);
  }

  // Clear MongoDB
  try {
    console.log('Attempting to connect to MongoDB to clear bookings...');
    await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    const bookingSchema = new mongoose.Schema({}, { strict: false });
    const Booking = mongoose.models.Booking || mongoose.model('Booking', bookingSchema);
    
    const result = await Booking.deleteMany({});
    console.log(`Successfully cleared ${result.deletedCount} bookings from MongoDB`);
    
    await mongoose.connection.close();
  } catch (err) {
    console.log('MongoDB connection or deletion failed (it might be offline, which is fine):', err.message);
  }
  
  process.exit(0);
}

clearBookings();
