require('dotenv').config();
const mongoose = require('mongoose');

async function run() {
  await mongoose.connect(process.env.MONGODB_URI, {serverSelectionTimeoutMS: 5000});
  const Booking = mongoose.model('Booking', new mongoose.Schema({}, {strict:false}));
  const ids = ['B-1782566222164', 'B-1782565930905'];
  
  // Use ONLY `id: { $in: ids }` to avoid CastError on `_id`!
  const res = await Booking.deleteMany({ id: { $in: ids } });
  console.log('Deleted:', res.deletedCount);
  
  process.exit(0);
}
run().catch(console.error);
