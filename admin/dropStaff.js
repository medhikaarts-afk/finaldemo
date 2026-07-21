const mongoose = require('mongoose');
require('dotenv').config();

const MONGODB_URI = process.env.MONGODB_URI || "mongodb://admin:admin123@ac-4s8u0ws-shard-00-00.vswnjgg.mongodb.net:27017,ac-4s8u0ws-shard-00-01.vswnjgg.mongodb.net:27017,ac-4s8u0ws-shard-00-02.vswnjgg.mongodb.net:27017/Srijes?ssl=true&authSource=admin&retryWrites=true&w=majority&appName=medhikaadmin";

mongoose.connect(MONGODB_URI).then(async () => {
    console.log("Connected to MongoDB Atlas!");
    
    // Define a schema with strict:false to just drop everything in the collection
    const Staff = mongoose.models.Staff || mongoose.model('Staff', new mongoose.Schema({}, { strict: false, collection: 'staff' }));
    const Staffs = mongoose.models.staffs || mongoose.model('staffs', new mongoose.Schema({}, { strict: false, collection: 'staffs' }));
    
    try {
        let res1 = await Staff.deleteMany({});
        console.log("Deleted from 'staff' collection:", res1.deletedCount);
    } catch(e) { console.log(e.message); }
    
    try {
        let res2 = await Staffs.deleteMany({});
        console.log("Deleted from 'staffs' collection:", res2.deletedCount);
    } catch(e) { console.log(e.message); }

    console.log("Done wiping staff from MongoDB!");
    process.exit(0);
}).catch(err => {
    console.error("MongoDB Connection Failed. Please ensure your IP is whitelisted in Atlas.");
    console.error(err.message);
    process.exit(1);
});
