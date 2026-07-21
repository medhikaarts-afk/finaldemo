require('dotenv').config();
const mongoose = require('mongoose');
const fs = require('fs');

async function run() {
    await mongoose.connect(process.env.MONGODB_URI, {serverSelectionTimeoutMS: 5000});
    const Client = mongoose.model('Client', new mongoose.Schema({}, {strict:false}));
    
    const clients = await Client.find({});
    let updatedCount = 0;
    
    for (let c of clients) {
        let ltvVal = 0;
        if (typeof c.ltv === 'string') {
            ltvVal = parseInt(c.ltv.replace(/[^\d]/g, '')) || 0;
        } else if (typeof c.ltv === 'number') {
            ltvVal = c.ltv;
        }
        
        if (ltvVal >= 10000 && !c.vip) {
            await Client.updateOne({ _id: c._id }, { $set: { vip: true } });
            updatedCount++;
            console.log(`Marked ${c.name} as VIP (LTV: ${c.ltv})`);
        }
    }
    console.log(`Updated ${updatedCount} clients in MongoDB.`);

    // Also update db.json
    try {
        const dbPath = './db.json';
        const db = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
        let localUpdated = 0;
        if (db.clients) {
            for (let c of db.clients) {
                let ltvVal = 0;
                if (typeof c.ltv === 'string') {
                    ltvVal = parseInt(c.ltv.replace(/[^\d]/g, '')) || 0;
                } else if (typeof c.ltv === 'number') {
                    ltvVal = c.ltv;
                }
                if (ltvVal >= 10000 && !c.vip) {
                    c.vip = true;
                    localUpdated++;
                }
            }
            fs.writeFileSync(dbPath, JSON.stringify(db, null, 2));
            console.log(`Updated ${localUpdated} clients in db.json.`);
        }
    } catch (e) {
        console.log("Error updating db.json", e.message);
    }

    process.exit(0);
}

run().catch(console.error);
