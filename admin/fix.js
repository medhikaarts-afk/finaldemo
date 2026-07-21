const fs = require('fs');

let c = fs.readFileSync('server.js', 'utf8');

// 1. Fix the inventory deletion route that got corrupted
const brokenInventoryRoute = `        try {
            await Inventory.deleteOne({ $or: [{ id: req.params.id }, { name: req.params.id }] });
            return res.json({ success: true });
    return res.json({ success: true, message: "All bookings and appointments cleared" });
});

app.delete('/api/bookings/:id', async (req, res) => {
    const id = req.params.id;
    if (isConnected) {
        try {
            const result = await Booking.deleteOne({ id: id });
            if (result.deletedCount > 0) {
                notifyLiveClients();
                return res.json({ success: true });
            }
        } catch (e) { }
    }
    const idx = localDb.bookings.findIndex(b => b.id === id || b._id === id);
    if (idx !== -1) {
        localDb.bookings.splice(idx, 1);
        saveLocal();
        notifyLiveClients();
        return res.json({ success: true });
    }
    res.status(404).json({ error: 'Booking not found' });
});`;

const correctInventoryRoute = `        try {
            await Inventory.deleteOne({ $or: [{ id: req.params.id }, { name: req.params.id }] });
            return res.json({ success: true });
        } catch (e) { }
    }
    const idx = localDb.inventory.findIndex(i => i.id === req.params.id || i.name === req.params.id);
    if (idx !== -1) {
        localDb.inventory.splice(idx, 1);
        saveLocal();
        return res.json({ success: true });
    }
    res.status(404).json({ error: 'Item not found' });
});`;

c = c.replace(brokenInventoryRoute, correctInventoryRoute);

// 2. Fix the bookings confirm route which is currently corrupted around line 1130
const brokenBookingsRoute = `    if (!updatedBooking) {
    }
    const idx = localDb.bookings.findIndex(b => b.id === id || b._id === id);
    if (idx !== -1) {
        localDb.bookings.splice(idx, 1);
        saveLocal();
        notifyLiveClients();
        return res.json({ success: true });
    }
    res.status(404).json({ error: 'Booking not found' });
});`;

const correctBookingsRoute = `    if (!updatedBooking) {
        return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    let whatsappSent = false;
    try {
        const phone = customerPhone || updatedBooking.clientPhone || updatedBooking.phone;
        const name = customerName || updatedBooking.clientName || updatedBooking.name;
        if (phone) {
            await sendWhatsAppConfirmation(phone, name, updatedBooking.total, updatedBooking.id || id);
            whatsappSent = true;
        }
    } catch (err) {
        console.error('WhatsApp Error:', err);
    }

    notifyLiveClients();
    return res.status(200).json({ success: true, appointment: updatedBooking, whatsappSent });
});

app.delete('/api/bookings', async (req, res) => {
    if (isConnected) {
        try {
            await Booking.deleteMany({});
            await Event.deleteMany({});
        } catch (e) {
            console.error(e);
        }
    }
    localDb.bookings = [];
    localDb.events = [];
    saveLocal();
    notifyLiveClients();
    return res.json({ success: true, message: "All bookings and appointments cleared" });
});

app.delete('/api/bookings/:id', async (req, res) => {
    const id = req.params.id;
    if (isConnected) {
        try {
            const result = await Booking.deleteOne({ id: id });
            if (result.deletedCount > 0) {
                notifyLiveClients();
                return res.json({ success: true });
            }
        } catch (e) { }
    }
    const idx = localDb.bookings.findIndex(b => b.id === id || b._id === id);
    if (idx !== -1) {
        localDb.bookings.splice(idx, 1);
        saveLocal();
        notifyLiveClients();
        return res.json({ success: true });
    }
    res.status(404).json({ error: 'Booking not found' });
});`;

c = c.replace(brokenBookingsRoute, correctBookingsRoute);

fs.writeFileSync('server.js', c);
console.log('Fixed server.js');
