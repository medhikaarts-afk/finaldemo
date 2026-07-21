const fs = require('fs');
let c = fs.readFileSync('server.js', 'utf8');

const badStr1 = `    // ---------------------------------------------------

            } catch (e) { }
        }`;

const badStr2 = `    // ---------------------------------------------------\r\n\r\n            } catch (e) { }\r\n        }`;

const goodStr = `    // ---------------------------------------------------

    res.json(result);
});
app.put('/api/bookings/:id', async (req, res) => {
    const id = req.params.id;
    let query = { id: id };
    if (id.length === 24 && /^[0-9a-fA-F]{24}$/.test(id)) {
        query = { id: id };
    }

    let currentBooking = localDb.bookings.find(b => b.id === id || b._id === id);
    let isStatusChangingToCompleted = false;

    if (isConnected) {
        try { currentBooking = await Booking.findOne(query); } catch (e) { }
    }

    if (currentBooking && req.body.status && req.body.status.toLowerCase() === 'completed' && (!currentBooking.status || currentBooking.status.toLowerCase() !== 'completed')) {
        isStatusChangingToCompleted = true;
    }

    if (currentBooking && req.body.status && req.body.status.toLowerCase() === 'confirmed' && (!currentBooking.status || currentBooking.status.toLowerCase() !== 'confirmed')) {
        const phone = currentBooking.clientPhone || currentBooking.contact || currentBooking.phone || req.body.clientPhone || req.body.phone;
        const name = currentBooking.clientName || currentBooking.name || req.body.clientName || req.body.name;
        if (phone) {
            sendWhatsAppConfirmation(phone, name, currentBooking.total || req.body.total || '0', currentBooking.id || id).catch(e => console.error("WhatsApp Error:", e));
        }
    }

    // Process consumables deduction if completing and not already deducted
    if (isStatusChangingToCompleted && !currentBooking.consumablesDeducted) {
        let cost = 0;
        const serviceIds = currentBooking.services || [];

        let allServices = localDb.services;
        let allInventory = localDb.inventory;
        if (isConnected) {
            try {
                allServices = await Service.find(getDbFilter(req));
                allInventory = await Inventory.find(getDbFilter(req));
            } catch (e) { }
        }`;

if (c.includes(badStr1)) {
    c = c.replace(badStr1, goodStr);
} else if (c.includes(badStr2)) {
    c = c.replace(badStr2, goodStr);
} else {
    // try a regex approach
    const regex = /\/\/ ---------------------------------------------------\s+\} catch \(e\) \{ \}\s+\}/g;
    c = c.replace(regex, goodStr);
}

fs.writeFileSync('server.js', c);
console.log('Fixed server.js');
