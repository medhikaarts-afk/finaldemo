require('dotenv').config();
const mongoose = require('mongoose');

const MONGODB_URI = process.env.MONGODB_URI;

async function run() {
  if (!MONGODB_URI) {
    console.log("No MONGODB_URI found in .env");
    process.exit(1);
  }

  try {
    console.log("Connecting to MongoDB Atlas...");
    await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 15000 });
    console.log("Connected to MongoDB Atlas!");

    // Models
    const bookingSchema = new mongoose.Schema({}, { strict: false });
    const Booking = mongoose.models.Booking || mongoose.model('Booking', bookingSchema);

    const staffSchema = new mongoose.Schema({}, { strict: false });
    const Staff = mongoose.models.Staff || mongoose.model('Staff', staffSchema);

    // 1. Clear all bookings
    const delRes = await Booking.deleteMany({});
    console.log(`Deleted ${delRes.deletedCount} bookings from MongoDB.`);

    // 2. Remove duplicate staff
    const allStaff = await Staff.find({});
    const uniqueStaff = [];
    const seenNames = new Set();
    const toDeleteIds = [];

    for (const s of allStaff) {
      if (s.name) {
        const normalized = s.name.trim().toLowerCase();
        if (!seenNames.has(normalized)) {
          seenNames.add(normalized);
          uniqueStaff.push(s);
        } else {
          toDeleteIds.push(s._id);
        }
      }
    }

    if (toDeleteIds.length > 0) {
      const staffDelRes = await Staff.deleteMany({ _id: { $in: toDeleteIds } });
      console.log(`Deleted ${staffDelRes.deletedCount} duplicate staff members from MongoDB.`);
    } else {
      console.log("No duplicate staff members found in MongoDB.");
    }

    await mongoose.disconnect();
    console.log("Done!");
    process.exit(0);

  } catch (err) {
    console.error("Error:", err);
    process.exit(1);
  }
}

run();
