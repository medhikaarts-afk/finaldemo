const fs = require('fs');
let lines = fs.readFileSync('server.js', 'utf8').split('\n');

const newCode = `    if (!updatedBooking) {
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
    const deleteIdx = localDb.bookings.findIndex(b => b.id === id || b._id === id);
    if (deleteIdx !== -1) {
        localDb.bookings.splice(deleteIdx, 1);
        saveLocal();
        notifyLiveClients();
        return res.json({ success: true });
    }
    res.status(404).json({ error: 'Booking not found' });
});`.split('\n');

let startIndex = -1;
let endIndex = -1;
for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes('if (!updatedBooking) {') && lines[i+2] && lines[i+2].includes('const idx = localDb.bookings.findIndex')) {
        startIndex = i;
        for (let j = i; j < i + 30; j++) {
            if (lines[j].includes("res.status(404).json({ error: 'Booking not found' });")) {
                endIndex = j + 1; // include the line with });
                break;
            }
        }
        break;
    }
}

if (startIndex !== -1 && endIndex !== -1) {
    const isWindows = lines[startIndex].endsWith('\r');
    if (isWindows) {
        for (let i=0; i<newCode.length; i++) {
            if (!newCode[i].endsWith('\r')) {
                newCode[i] = newCode[i] + '\r';
            }
        }
    }
    lines.splice(startIndex, endIndex - startIndex + 1, ...newCode);
    fs.writeFileSync('server.js', lines.join('\n'));
    console.log('Patch successfully applied!');
} else {
    console.log('Failed to find target lines.');
}
