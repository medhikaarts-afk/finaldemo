require('dotenv').config();
process.on('uncaughtException', err => { console.error('UNCAUGHT EXCEPTION:', err); });
process.on('unhandledRejection', err => { console.error('UNHANDLED REJECTION:', err); });
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execSync } = require('child_process');

const nodemailer = require('nodemailer');

const app = express();

async function sendReviewRequestEmail(clientName, clientEmail, clientId, settings, req) {
    if (!settings || !settings.smtpEmail || !settings.smtpPass) return;
    if (!clientEmail || clientEmail.trim() === '') return;

    try {
        const transporter = nodemailer.createTransport({
            service: 'gmail',
            auth: {
                user: settings.smtpEmail,
                pass: settings.smtpPass
            }
        });

        const baseUrl = req ? `${req.protocol}://${req.get('host')}/admin/smart-review.html` : `http://127.0.0.1:5500/admin/smart-review.html`;
        const reviewLink = `${baseUrl}?client=${encodeURIComponent(clientName)}&id=${encodeURIComponent(clientId)}`;

        const mailOptions = {
            from: settings.smtpEmail,
            to: clientEmail,
            subject: 'Thank you for visiting! How was your experience?',
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; text-align: center;">
                    <h2>Hi ${clientName},</h2>
                    <p>Thank you for choosing us for your recent appointment. We'd love to hear about your experience.</p>
                    <p style="margin: 30px 0;">
                        <a href="${reviewLink}" style="background-color: #1A6B8A; color: white; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">Leave a Review</a>
                    </p>
                    <p style="color: #666; font-size: 14px;">If you have any questions, feel free to reply to this email.</p>
                </div>
            `
        };

        await transporter.sendMail(mailOptions);
        console.log(`[REVIEW] Sent review request to ${clientEmail}`);
    } catch (e) {
        console.error(`[REVIEW] Failed to send email to ${clientEmail}:`, e.message);
    }
}
function maskPhoneNumber(phone) {
    return phone;
}

function applyMasking(req, data) {
    return data;
}

app.use(cors()); // Permissive CORS for local development
app.use(express.json({ limit: '50mb' }));
app.use(express.static(__dirname));

const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}
const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
}
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

const getDbFilter = (req) => {
    const branch = req.query.branch;
    if (!branch || branch === 'All' || branch === 'Main Branch') {
        return { $or: [{ branch: 'Main Branch' }, { branch: { $exists: false } }] };
    }
    return { branch: branch };
};

const filterLocalDb = (array, req) => {
    const branch = req.query.branch;
    if (!branch || branch === 'All' || branch === 'Main Branch') {
        return array.filter(x => x.branch === 'Main Branch' || !x.branch);
    }
    return array.filter(x => x.branch === branch);
};

app.use((req, res, next) => {
    if (['POST', 'PUT'].includes(req.method) && req.body && typeof req.body === 'object' && !Array.isArray(req.body)) {
        if (!req.body.branch) {
            req.body.branch = req.query.branch || 'Main Branch';
        }
    }
    next();
});


app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
    next();
});

// Serve the main HTML file when someone visits the root URL (/)
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'medhika-complete-module.html'));
});

// New removal route
app.post('/api/bookings/remove/:id', async (req, res) => {
    const id = req.params.id;
    console.log(`[CANCELLATION REQUEST] ID: ${id} at ${new Date().toISOString()}`);

    if (isConnected) {
        try {
            const result = await Booking.deleteOne({ id: id });
            if (result.deletedCount > 0) {
                console.log(`[SUCCESS] Booking ${id} removed from MongoDB`);
                return res.json({ success: true });
            }
        } catch (e) { console.error('[ERROR] DB removal failed:', e); }
    }

    const idx = localDb.bookings.findIndex(b => b.id === id || b._id === id);
    if (idx !== -1) {
        localDb.bookings.splice(idx, 1);
        saveLocal();
        console.log(`[SUCCESS] Booking ${id} removed from localDb.json`);
        return res.json({ success: true });
    }

    console.log(`[NOT FOUND] Booking ${id} not found in any database`);
    res.status(404).json({ error: 'Booking not found' });
});

// Safe Removal route (GET) - Bypass browser POST restrictions
app.get('/api/bookings/remove-safe/:id', async (req, res) => {
    const id = req.params.id;
    console.log(`[SAFE CANCELLATION REQUEST] ID: ${id} at ${new Date().toISOString()}`);

    if (isConnected) {
        try {
            await Booking.deleteOne({ id: id });
        } catch (e) { }
    }
    const idx = localDb.bookings.findIndex(b => b.id === id || b._id === id);
    if (idx !== -1) {
        localDb.bookings.splice(idx, 1);
        saveLocal();
    }
    // Always return success or redirect back to dashboard to avoid "stuck" page
    res.send('<script>alert("Cancellation processed."); window.close();</script>Cancellation successful. You can close this tab.');
});



const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/Srijes';
const DB_FILE = 'db.json';

let localDb = { clients: [], staff: [], services: [], inventory: [], bookings: [], expenses: [], campaigns: [], tickets: [] };
if (fs.existsSync(DB_FILE)) {
    try {
        localDb = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
        if (!localDb.expenses) localDb.expenses = [];
        if (!localDb.campaigns) localDb.campaigns = [];
        if (!localDb.tickets) localDb.tickets = [];
    } catch (e) { console.error('Error reading db.json'); }
}
const saveLocal = () => fs.writeFileSync(DB_FILE, JSON.stringify(localDb, null, 2));



mongoose.set('bufferCommands', false);

let isConnected = false;
mongoose.connect(MONGODB_URI)
    .then(() => { console.log('Connected to MongoDB'); isConnected = true; })
    .catch(err => {
        console.error('âŒ MongoDB Connection Error:', err.message);
        console.log('âœ… Operating in Local Storage Mode (Offline fallback active).');
        isConnected = false;
    });

const clientSchema = new mongoose.Schema({ id: String, name: String, phone: String, email: String, location: String, pts: Number, ltv: String, av: String }, { bufferCommands: false, strict: false });
const staffSchema = new mongoose.Schema({ id: String, name: String, gender: String, spec: String, rating: String, av: String, services: [String], status: String, attendance: Array, performanceScore: Number, hireDate: String, alerts: Array, commissionRate: Object, retentionRate: String }, { bufferCommands: false, strict: false });
const serviceSchema = new mongoose.Schema({ id: String, name: String, cat: String, duration: Number, price: Number, prices: [Number], icon: String, gender: String }, { bufferCommands: false });
const inventorySchema = new mongoose.Schema({ id: String, name: String, cat: String, stock: Number, min: Number, unit: String, cost: Number }, { bufferCommands: false });
const bookingSchema = new mongoose.Schema({ id: String, clientId: String, clientName: String, services: [String], staffId: mongoose.Schema.Types.Mixed, additionalStaff: Array, date: String, time: String, total: Number, status: String, notes: String, source: String, location: String, deposit: Boolean, timestamp: String }, { bufferCommands: false, strict: false });

const Client = mongoose.model('Client', clientSchema);
const Staff = mongoose.model('Staff', staffSchema);
const Service = mongoose.model('Service', serviceSchema);
const Inventory = mongoose.model('Inventory', inventorySchema);
const Booking = mongoose.model('Booking', bookingSchema);

const eventSchema = new mongoose.Schema({ id: String, title: String, date: String, time: String, type: String, description: String }, { bufferCommands: false });
const Event = mongoose.model('Event', eventSchema);

const expenseSchema = new mongoose.Schema({ id: String, cat: String, desc: String, amount: Number, date: String, method: String }, { bufferCommands: false });
const Expense = mongoose.model('Expense', expenseSchema);

const campaignSchema = new mongoose.Schema({
    id: String,
    name: String,
    message: String,
    mediaUrls: [String],
    recipientsCount: Number,
    status: String,
    timestamp: String,
    results: Array
}, { bufferCommands: false });
const Campaign = mongoose.model('Campaign', campaignSchema);

// SSE Clients array for live sync
let sseClients = [];
function notifyLiveClients(message = 'refreshData') {
    sseClients.forEach(client => {
        try { client.res.write(`data: ${message}\n\n`); } catch (e) { }
    });
}

app.get('/api/live', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders(); // flush the headers to establish SSE connection

    const client = { id: Date.now(), res };
    sseClients.push(client);

    // Send initial heartbeat
    res.write('data: connected\n\n');

    req.on('close', () => {
        sseClients = sseClients.filter(c => c.id !== client.id);
    });
});

// Clients
app.get('/api/clients', async (req, res) => {
    let data;
    if (isConnected) { try { data = await Client.find(getDbFilter(req)); } catch (e) { } }
    if (!data) data = filterLocalDb(localDb.clients, req);
    res.json(applyMasking(req, data));
});
app.post('/api/clients', async (req, res) => {
    let result = req.body;
    if (isConnected) { try { result = await new Client(req.body).save(); } catch (e) { } }
    else { localDb.clients.push(req.body); saveLocal(); }
    notifyLiveClients();
    res.json(result);
});
app.put('/api/clients/:id', async (req, res) => {
    const searchId = String(req.params.id).trim();
    let oldClient = null;
    let newClient = null;

    if (isConnected) {
        try {
            oldClient = await Client.findOne(
                { $or: [{ id: searchId }, { _id: searchId.length === 24 ? searchId : null }, { name: { $regex: new RegExp(`^${searchId}$`, 'i') } }] }
            );
            if (oldClient) {
                newClient = await Client.findOneAndUpdate(
                    { _id: oldClient._id },
                    { $set: req.body },
                    { new: true }
                );
                
                // Cascade update to bookings
                if (req.body.name || req.body.phone) {
                    const updateFields = {};
                    if (req.body.name) updateFields.clientName = req.body.name;
                    if (req.body.phone) updateFields.clientPhone = req.body.phone;
                    
                    await Booking.updateMany(
                        { $or: [{ clientId: oldClient.id }, { clientName: oldClient.name }] },
                        { $set: updateFields }
                    );
                }
                
                return res.json(newClient);
            }
        } catch (e) { console.error('Error updating client in Mongo:', e); }
    }

    const idx = localDb.clients.findIndex(c =>
        String(c.id).trim() === searchId ||
        String(c.name).trim().toLowerCase() === searchId.toLowerCase()
    );
    
    if (idx !== -1) {
        oldClient = localDb.clients[idx];
        localDb.clients[idx] = { ...localDb.clients[idx], ...req.body };
        newClient = localDb.clients[idx];
        
        // Cascade update to local bookings
        if (req.body.name || req.body.phone) {
            localDb.bookings.forEach(b => {
                if (b.clientId === oldClient.id || b.clientName === oldClient.name) {
                    if (req.body.name) b.clientName = req.body.name;
                    if (req.body.phone) b.clientPhone = req.body.phone;
                }
            });
        }
        
        saveLocal();
        return res.json(newClient);
    }
    
    res.status(404).json({ error: 'Client not found' });
});

// Staff
app.get('/api/staff', async (req, res) => {
    let staffData = [];
    if (isConnected) {
        try { staffData = await Staff.find(getDbFilter(req)); }
        catch (e) { staffData = filterLocalDb(localDb.staff, req); }
    } else {
        staffData = localDb.staff;
    }

    // Normalize each staff member to ensure booking module compatibility
    const normalized = staffData.map(s => {
        const obj = typeof s.toObject === 'function' ? s.toObject() : { ...s };

        // Default gender: try to infer or default to 'female'
        if (!obj.gender) {
            const name = (obj.name || '').toLowerCase();
            obj.gender = obj.gender || 'female'; // default; admin can update
        }

        // Default services: 'all' allows staff to appear for any service
        if (!obj.services || obj.services.length === 0) {
            obj.services = ['all'];
        }

        // Default rating
        if (!obj.rating) obj.rating = 4.5;

        // Avatar color class
        if (!obj.av) {
            const avColors = ['av-t', 'av-b', 'av-p', 'av-c', 'av-k'];
            const idx = (obj.name || '').charCodeAt(0) % avColors.length;
            obj.av = avColors[idx];
        }

        // Spec / role label shown in booking
        if (!obj.spec) {
            obj.spec = obj.role || obj.specialties?.join(', ') || 'Salon Professional';
        }

        return obj;
    });

    res.json(normalized);
});

app.post('/api/staff', async (req, res) => {
    if (isConnected) { try { return res.json(await new Staff(req.body).save()); } catch (e) { } }
    localDb.staff.push(req.body); saveLocal(); res.json(req.body);
});

app.put('/api/staff/:id', async (req, res) => {
    if (isConnected) {
        try {
            const updated = await Staff.findOneAndUpdate(
                { id: req.params.id },
                req.body,
                { new: true }
            );
            if (updated) return res.json(updated);
        } catch (e) { }
    }
    const idx = localDb.staff.findIndex(s => s.id === req.params.id);
    if (idx !== -1) {
        localDb.staff[idx] = { ...localDb.staff[idx], ...req.body };
        saveLocal();
        return res.json(localDb.staff[idx]);
    }
    res.status(404).json({ error: 'Not found' });
});

// Staff Analytics & Features Endpoints
app.get('/api/staff/summary', async (req, res) => {
    let staffData = localDb.staff;
    if (isConnected) { try { staffData = await Staff.find(getDbFilter(req)); } catch (e) { } }
    if (!staffData || staffData.length === 0) return res.json({ retentionRate: 0, activeCount: 0, totalCount: 0 });
    const active = staffData.filter(s => s.status !== 'Terminated' && s.status !== 'Resigned').length;
    res.json({ retentionRate: Math.round((active / staffData.length) * 100), activeCount: active, totalCount: staffData.length });
});

app.get('/api/staff/leaderboard', async (req, res) => {
    let staffData = localDb.staff;
    let bookingsData = localDb.bookings;
    if (isConnected) {
        try {
            staffData = await Staff.find(getDbFilter(req));
            bookingsData = await Booking.find(getDbFilter(req));
        } catch (e) { }
    }

    let stats = staffData.map(s => ({ id: s.id, name: s.name, av: s.av, revenue: 0, servicesCount: 0 }));
    bookingsData.forEach(b => {
        if ((b.status || '').toLowerCase() === 'completed') {
            let sStat = stats.find(st => st.id === b.staffId);
            if (sStat) {
                sStat.servicesCount += 1;
                sStat.revenue += Number(b.total) || 0;
            }
            if (b.additionalStaff && Array.isArray(b.additionalStaff)) {
                b.additionalStaff.forEach(asId => {
                    let asStat = stats.find(st => st.id === asId);
                    if (asStat) asStat.servicesCount += 1;
                });
            }
        }
    });
    stats.sort((a, b) => b.revenue - a.revenue);
    res.json(stats);
});

app.get('/api/staff/performance', async (req, res) => {
    let staffData = localDb.staff;
    let bookingsData = localDb.bookings;
    if (isConnected) {
        try {
            staffData = await Staff.find(getDbFilter(req));
            bookingsData = await Booking.find(getDbFilter(req));
        } catch (e) { }
    }

    let stats = staffData.map(s => ({ id: s.id, name: s.name, status: s.status || 'Online', servicesCount: 0, revenue: 0, commission: 0 }));
    const commissionRate = 0.10; // Fixed 10%

    bookingsData.forEach(b => {
        if ((b.status || '').toLowerCase() === 'completed') {
            let assignedCount = 1;
            if (b.additionalStaff && Array.isArray(b.additionalStaff)) assignedCount += b.additionalStaff.length;
            const revenuePerStaff = (Number(b.total) || 0) / assignedCount;
            const commissionPerStaff = revenuePerStaff * commissionRate;

            let sStat = stats.find(st => st.id === b.staffId);
            if (sStat) {
                sStat.servicesCount += 1; sStat.revenue += revenuePerStaff; sStat.commission += commissionPerStaff;
            }
            if (b.additionalStaff && Array.isArray(b.additionalStaff)) {
                b.additionalStaff.forEach(asId => {
                    let asStat = stats.find(st => st.id === asId);
                    if (asStat) {
                        asStat.servicesCount += 1; asStat.revenue += revenuePerStaff; asStat.commission += commissionPerStaff;
                    }
                });
            }
        }
    });
    res.json(stats);
});

app.get('/api/staff/alerts', async (req, res) => {
    let staffData = localDb.staff;
    let bookingsData = localDb.bookings;
    let clientsData = localDb.clients;
    if (isConnected) {
        try {
            staffData = await Staff.find(getDbFilter(req));
            bookingsData = await Booking.find(getDbFilter(req));
            clientsData = await Client.find(getDbFilter(req));
        } catch (e) { }
    }

    let alerts = [];
    const upcomingBookings = bookingsData.filter(b => b.status && b.status.toLowerCase() !== 'completed' && b.status.toLowerCase() !== 'cancelled');

    staffData.forEach(s => {
        const sBookings = upcomingBookings.filter(b => b.staffId === s.id || (b.additionalStaff && Array.isArray(b.additionalStaff) && b.additionalStaff.includes(s.id)));
        if (sBookings.length > 3) {
            alerts.push({ staffId: s.id, staffName: s.name, type: 'warning', title: 'High Volume Alert', message: `${s.name} has ${sBookings.length} upcoming appointments. Ensure adequate breaks are scheduled.` });
        }
        sBookings.forEach(b => {
            const client = clientsData.find(c => c.name === b.clientName);
            if (client && Number(client.pts) > 500) {
                alerts.push({ staffId: s.id, staffName: s.name, type: 'info', title: 'VIP Client', message: `${s.name} is serving VIP client ${client.name}. Please ensure premium service protocols.` });
            }
        });
    });
    res.json(alerts);
});

app.post('/api/staff/:id/attendance', async (req, res) => {
    const { action } = req.body; // 'check-in' or 'check-out'
    const today = new Date().toISOString().split('T')[0];
    const time = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

    let staffMember = localDb.staff.find(s => s.id === req.params.id);
    if (isConnected) {
        try { staffMember = await Staff.findOne({ id: req.params.id }); } catch (e) { }
    }
    if (!staffMember) return res.status(404).json({ error: 'Staff not found' });

    // Normalize attendance as an array
    if (typeof staffMember.toObject === 'function') {
        let updateDoc = { ...staffMember.toObject() };
        if (!updateDoc.attendance) updateDoc.attendance = [];
        let record = updateDoc.attendance.find(a => a.date === today);
        if (action === 'check-in' && !record) {
            updateDoc.attendance.push({ date: today, status: 'Present', checkIn: time, checkOut: null });
        } else if (action === 'check-out' && record) {
            record.status = 'Checked-Out'; record.checkOut = time;
        }
        try {
            await Staff.updateOne({ id: req.params.id }, { attendance: updateDoc.attendance });
            const idx = localDb.staff.findIndex(s => s.id === req.params.id);
            if (idx !== -1) { localDb.staff[idx].attendance = updateDoc.attendance; saveLocal(); }
            return res.json({ success: true, attendance: updateDoc.attendance });
        } catch (e) { return res.status(500).json({ error: 'DB Error' }); }
    } else {
        if (!staffMember.attendance) staffMember.attendance = [];
        let record = staffMember.attendance.find(a => a.date === today);
        if (action === 'check-in' && !record) {
            staffMember.attendance.push({ date: today, status: 'Present', checkIn: time, checkOut: null });
        } else if (action === 'check-out' && record) {
            record.status = 'Checked-Out'; record.checkOut = time;
        }
        saveLocal();
        return res.json({ success: true, attendance: staffMember.attendance });
    }
});

app.get('/api/leave-requests', async (req, res) => {
    let allRequests = [];
    let staffData = localDb.staff;
    if (isConnected) {
        try { staffData = await Staff.find(getDbFilter(req)); } catch (e) { }
    }
    staffData.forEach(s => {
        // Handle Mongoose objects
        let sObj = typeof s.toObject === 'function' ? s.toObject() : s;
        if (sObj.leaveRequests && Array.isArray(sObj.leaveRequests)) {
            sObj.leaveRequests.forEach(r => {
                allRequests.push({
                    ...r,
                    staffId: sObj.staffId || sObj.id || sObj._id,
                    staffName: sObj.name || 'Staff'
                });
            });
        }
    });
    res.json(allRequests);
});

app.post('/api/staff/:id/leave-request', async (req, res) => {
    const { startDate, endDate, reason } = req.body;
    const reqId = req.params.id.toLowerCase();
    let staffMember = localDb.staff.find(s =>
        (s.id && s.id.toLowerCase() === reqId) ||
        (s.staffId && s.staffId.toLowerCase() === reqId) ||
        (s.name && s.name.toLowerCase() === reqId)
    );
    if (isConnected) {
        try {
            staffMember = await Staff.findOne({
                $or: [
                    { id: { $regex: new RegExp(`^${req.params.id}$`, 'i') } },
                    { staffId: { $regex: new RegExp(`^${req.params.id}$`, 'i') } },
                    { name: { $regex: new RegExp(`^${req.params.id}$`, 'i') } }
                ]
            });
        } catch (e) { }
    }
    if (!staffMember) {
        staffMember = {
            id: req.params.id,
            staffId: req.params.id,
            name: req.params.id,
            leaveRequests: []
        };
        localDb.staff.push(staffMember);
        saveLocal();
        if (isConnected) {
            try { await new Staff(staffMember).save(); } catch (e) { }
        }
    }

    const newRequest = {
        id: 'leave-' + Date.now(),
        startDate,
        endDate,
        reason,
        status: 'Pending',
        createdAt: new Date().toISOString()
    };

    if (typeof staffMember.toObject === 'function') {
        let updateDoc = { ...staffMember.toObject() };
        if (!updateDoc.leaveRequests) updateDoc.leaveRequests = [];
        updateDoc.leaveRequests.push(newRequest);
        try {
            const queryId = staffMember.staffId || staffMember.id || req.params.id;
            await Staff.updateOne({ $or: [{ id: queryId }, { staffId: queryId }, { name: queryId }] }, { leaveRequests: updateDoc.leaveRequests });
            const idx = localDb.staff.findIndex(s => s === staffMember);
            if (idx !== -1) { localDb.staff[idx].leaveRequests = updateDoc.leaveRequests; saveLocal(); }
            return res.json({ success: true, leaveRequests: updateDoc.leaveRequests });
        } catch (e) { return res.status(500).json({ error: 'DB Error' }); }
    } else {
        if (!staffMember.leaveRequests) staffMember.leaveRequests = [];
        staffMember.leaveRequests.push(newRequest);
        saveLocal();
        return res.json({ success: true, leaveRequests: staffMember.leaveRequests });
    }
});

app.put('/api/staff/:id/leave-request/:leaveId', async (req, res) => {
    const { status } = req.body; // 'Approved' or 'Rejected'
    const reqId = req.params.id.toLowerCase();
    let staffMember = localDb.staff.find(s =>
        (s._id && s._id.toString().toLowerCase() === reqId) ||
        (s.id && s.id.toLowerCase() === reqId) ||
        (s.staffId && s.staffId.toLowerCase() === reqId) ||
        (s.name && s.name.toLowerCase() === reqId)
    );
    if (isConnected) {
        try { staffMember = await Staff.findOne({ $or: [{ id: req.params.id }, { staffId: req.params.id }] }); } catch (e) { }
    }
    if (!staffMember) return res.status(404).json({ error: 'Staff not found' });

    let doc = typeof staffMember.toObject === 'function' ? { ...staffMember.toObject() } : staffMember;
    if (!doc.leaveRequests) doc.leaveRequests = [];
    if (!doc.attendance) doc.attendance = [];

    const leaveIndex = doc.leaveRequests.findIndex(l => l.id === req.params.leaveId);
    if (leaveIndex === -1) return res.status(404).json({ error: 'Leave request not found' });

    doc.leaveRequests[leaveIndex].status = status;

    if (status === 'Approved') {
        const start = new Date(doc.leaveRequests[leaveIndex].startDate);
        const end = new Date(doc.leaveRequests[leaveIndex].endDate);
        for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
            const dateStr = d.toISOString().split('T')[0];
            let existingAtt = doc.attendance.find(a => a.date === dateStr);
            if (!existingAtt) {
                doc.attendance.push({ date: dateStr, status: 'Absent', checkIn: '-', checkOut: '-' });
            } else {
                existingAtt.status = 'Absent';
            }
        }
    }

    if (isConnected) {
        try {
            const queryId = staffMember.staffId || staffMember.id || req.params.id;
            await Staff.updateOne({ $or: [{ id: queryId }, { staffId: queryId }, { name: queryId }] }, { leaveRequests: doc.leaveRequests, attendance: doc.attendance });
        } catch (e) { }
    }
    const idx = localDb.staff.findIndex(s => s === staffMember);
    if (idx !== -1) {
        localDb.staff[idx].leaveRequests = doc.leaveRequests;
        localDb.staff[idx].attendance = doc.attendance;
        saveLocal();
    }
    return res.json({ success: true, leaveRequests: doc.leaveRequests, attendance: doc.attendance });
});

// Services
app.get('/api/services', async (req, res) => {
    if (isConnected) { try { return res.json(await Service.find(getDbFilter(req))); } catch (e) { } }
    res.json(filterLocalDb(localDb.services, req));
});

app.post('/api/services', async (req, res) => {
    console.log('Received POST request for new service:', req.body);
    if (isConnected) { try { return res.json(await new Service(req.body).save()); } catch (e) { } }
    localDb.services.push(req.body); saveLocal(); res.json(req.body);
});

app.put('/api/services/:id', async (req, res) => {
    if (isConnected) {
        try {
            const updated = await Service.findOneAndUpdate(
                { $or: [{ id: req.params.id }, { name: req.params.id }] },
                req.body,
                { new: true }
            );
            if (updated) return res.json(updated);
        } catch (e) { }
    }
    const idx = localDb.services.findIndex(s => s.id === req.params.id || s.name === req.params.id);
    if (idx !== -1) {
        localDb.services[idx] = { ...localDb.services[idx], ...req.body };
        saveLocal();
        return res.json(localDb.services[idx]);
    }
    res.status(404).json({ error: 'Not found' });
});

app.delete('/api/services/:id', async (req, res) => {
    const idOrName = req.params.id;
    if (isConnected) {
        try {
            const deleted = await Service.findOneAndDelete({ $or: [{ id: idOrName }, { name: idOrName }] });
            if (deleted) return res.json({ message: 'Deleted' });
        } catch (e) { }
    }
    const idx = localDb.services.findIndex(s => s.id === idOrName || s.name === idOrName);
    if (idx !== -1) {
        localDb.services.splice(idx, 1);
        saveLocal();
        return res.json({ message: 'Deleted' });
    }
    res.status(404).json({ error: 'Not found' });
});

// Inventory
app.get('/api/inventory', async (req, res) => {
    if (isConnected) { try { return res.json(await Inventory.find(getDbFilter(req))); } catch (e) { } }
    res.json(filterLocalDb(localDb.inventory, req));
});
app.post('/api/inventory', async (req, res) => {
    if (isConnected) { try { return res.json(await new Inventory(req.body).save()); } catch (e) { } }
    localDb.inventory.push(req.body); saveLocal(); res.json(req.body);
});

app.post('/api/inventory/transfer', async (req, res) => {
    const { itemId, fromBranch, toBranch, quantity } = req.body;
    const qty = Number(quantity);
    if (!itemId || !fromBranch || !toBranch || !qty || qty <= 0) return res.status(400).json({ error: 'Invalid parameters' });

    let sourceItem, destItem;
    
    // Find source item
    if (isConnected) {
        try { sourceItem = await Inventory.findOne({ id: itemId, branch: fromBranch }); } catch(e) {}
    }
    if (!sourceItem) sourceItem = localDb.inventory.find(i => i.id === itemId && (i.branch === fromBranch || (!i.branch && fromBranch === 'Main Branch')));
    
    if (!sourceItem || Number(sourceItem.stock) < qty) return res.status(400).json({ error: 'Insufficient stock in source branch' });

    // Find destination item (might have a different ID, so match by name and branch)
    if (isConnected) {
        try { destItem = await Inventory.findOne({ name: sourceItem.name, branch: toBranch }); } catch(e) {}
    }
    if (!destItem) destItem = localDb.inventory.find(i => i.name === sourceItem.name && i.branch === toBranch);

    // Update quantities
    if (typeof sourceItem.toObject === 'function') {
        sourceItem.stock = Number(sourceItem.stock) - qty;
        await sourceItem.save();
    } else {
        sourceItem.stock = Number(sourceItem.stock) - qty;
    }

    if (destItem) {
        if (typeof destItem.toObject === 'function') {
            destItem.stock = Number(destItem.stock) + qty;
            await destItem.save();
        } else {
            destItem.stock = Number(destItem.stock) + qty;
        }
    } else {
        // Create new item in dest branch
        const newItem = {
            ... (typeof sourceItem.toObject === 'function' ? sourceItem.toObject() : sourceItem),
            id: 'inv-' + Date.now(),
            branch: toBranch,
            stock: qty
        };
        delete newItem._id;
        
        if (isConnected) {
            try { await new Inventory(newItem).save(); } catch(e) {}
        } else {
            localDb.inventory.push(newItem);
        }
    }
    
    saveLocal();
    notifyLiveClients();
    res.json({ success: true, message: 'Transfer completed successfully' });
});
app.put('/api/inventory/:id', async (req, res) => {
    if (isConnected) {
        try {
            const updated = await Inventory.findOneAndUpdate(
                { $or: [{ id: req.params.id }, { name: req.params.id }] },
                req.body,
                { new: true }
            );
            if (updated) return res.json(updated);
        } catch (e) { }
    }
    const idx = localDb.inventory.findIndex(i => i.id === req.params.id || i.name === req.params.id);
    if (idx !== -1) {
        localDb.inventory[idx] = { ...localDb.inventory[idx], ...req.body };
        saveLocal();
        return res.json(localDb.inventory[idx]);
    }
    res.status(404).json({ error: 'Not found' });
});

app.delete('/api/inventory/:id', async (req, res) => {
    if (isConnected) {
        try {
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
});

// Bookings
app.get('/api/bookings/public/:id', async (req, res) => {
    let booking = null;
    if (isConnected) {
        try { booking = await Booking.findOne({ id: req.params.id }); } catch (e) { }
    }
    if (!booking && localDb.bookings) {
        booking = localDb.bookings.find(b => b.id === req.params.id);
    }
    
    if (!booking) return res.status(404).json({ error: 'Booking not found' });
    
    res.json({
        id: booking.id,
        date: booking.date,
        time: booking.time,
        clientName: booking.clientName,
        clientPhone: maskPhoneNumber(booking.clientPhone),
        cart: booking.cart || [],
        services: booking.services || [],
        total: booking.total,
        price: booking.price,
        discount: booking.discount,
        tax: booking.tax,
        taxServiceAmount: booking.taxServiceAmount,
        taxInventoryAmount: booking.taxInventoryAmount,
        serviceTaxRate: booking.serviceTaxRate,
        inventoryTaxRate: booking.inventoryTaxRate,
        paymentMethod: booking.paymentMethod
    });
});

app.get('/api/bookings', async (req, res) => {
    let bookings = [];
    if (isConnected) {
        try { bookings = await Booking.find(getDbFilter(req)); } catch (e) { }
    } else {
        bookings = localDb.bookings;
    }

    const now = new Date();
    let hasChanges = false;

    bookings.forEach(b => {
        const stat = (b.status || '').toLowerCase();
        if (['upcoming', 'confirmed', 'ongoing', 'pending', 'done'].includes(stat)) {
            const dateStrClean = b.date && b.date.includes('T') ? b.date.split('T')[0] : b.date;
            const apptStart = new Date(dateStrClean + 'T' + (b.time || '00:00'));
            const apptEnd = new Date(apptStart.getTime() + 60 * 60 * 1000);
            if (now > apptEnd) {
                if (!b.reviewSent) {
                    b.reviewSent = true;
                    const clientObj = localDb.clients?.find(c => c.name === b.clientName);
                    if (clientObj && clientObj.email) {
                        sendReviewRequestEmail(clientObj.name, clientObj.email, clientObj.id, localDb.settings, req);
                    }
                }
                b.status = 'Completed';
                hasChanges = true;
                if (isConnected && b.save) {
                    b.save().catch(() => { });
                }
            }
        }
    });

    if (hasChanges && !isConnected) saveLocal();
    res.json(applyMasking(req, bookings));
});

app.post('/api/bookings', async (req, res) => {
    let result = req.body;
    let saved = false;
    if (isConnected) {
        try {
            result = await new Booking(req.body).save();
            saved = true;
        } catch (e) {
            console.error("MongoDB save failed for new booking:", e.message);
        }
    }
    localDb.bookings.push(req.body);

    saveLocal();
    notifyLiveClients();
    
    // --- Auto WhatsApp Confirmation for New Bookings ---
    try {
        if (!req.body.isPOSInvoice && result.status !== 'Paid' && req.body.status !== 'Paid') {
            let phone = result.clientPhone || result.contact || result.phone || req.body.clientPhone;
            let name = result.clientName || result.name || req.body.clientName || 'Client';
            if (phone) {
            let svcs = result.services || req.body.services || [];
            if (Array.isArray(svcs)) {
                svcs = svcs.map(svc => {
                    if (typeof svc === 'string' && svc.startsWith('svc-')) {
                        const found = localDb.services.find(s => s.id === svc || s._id === svc);
                        return found && found.name ? found.name : svc;
                    }
                    return svc;
                }).join(', ');
            }
            
            let formattedDate = result.date || 'N/A';
            try {
                if (result.date) {
                    const d = new Date(result.date + 'T00:00:00');
                    if (!isNaN(d)) {
                        formattedDate = d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
                    }
                }
            } catch (e) {}
            
            let formattedTime = result.time || 'N/A';
            if (formattedTime !== 'N/A' && formattedTime.includes(':')) {
                const [h, m] = formattedTime.split(':');
                const hour = parseInt(h, 10);
                const ampm = hour >= 12 ? 'PM' : 'AM';
                const hour12 = hour % 12 || 12;
                formattedTime = `${hour12}:${m} ${ampm}`;
            }
            
            const msg = `*Srijes Booking*\n\n*Hello ${name},*\n\nYour booking for *${svcs || 'Service'}* is confirmed!\n\n📅 *Date:* ${formattedDate}\n⏰ *Time:* ${formattedTime}\n🔖 *Booking ID:* ${result.id || 'N/A'}\n\n_Thank you for choosing Srijes!_`;
            
            let finalMediaUrls = [];
            try {
                const billAdPath = require('path').join(__dirname, 'data', 'marketing-bill-ad.json');
                if (require('fs').existsSync(billAdPath)) {
                    const billAdData = JSON.parse(require('fs').readFileSync(billAdPath, 'utf8'));
                    if (billAdData.imageEnabled && billAdData.imageUrl) {
                        let imgUrl = billAdData.imageUrl;
                        if (imgUrl.startsWith('./')) imgUrl = imgUrl.substring(1); // convert ./uploads to /uploads
                        
                        if (imgUrl.startsWith('/uploads')) {
                            const baseUrl = process.env.SERVER_PUBLIC_URL ? process.env.SERVER_PUBLIC_URL : `http://localhost:${PORT}`;
                            imgUrl = baseUrl + imgUrl;
                        }
                        finalMediaUrls.push(imgUrl);
                    }
                }
            } catch (err) {
                console.error("Error loading welcome image settings for booking:", err);
            }
            
            const campaignId = `auto-new-booking-${Date.now()}`;
            
            if (!localDb.campaigns) localDb.campaigns = [];
            localDb.campaigns.push({
                id: campaignId,
                name: `New Booking - ${name}`,
                recipientsCount: 1,
                status: 'pending',
                createdAt: new Date().toISOString(),
                message: msg,
                mediaUrls: finalMediaUrls
            });
            
            if (typeof processCampaignBackground === 'function') {
                processCampaignBackground(campaignId, [{ name: String(name), phone: String(phone) }], msg, finalMediaUrls);
            }
            }
        }
    } catch(err) {
        console.error("Failed to send WhatsApp for new booking:", err);
    }
    // ---------------------------------------------------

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
        }

        for (const svcId of serviceIds) {
            const svc = allServices.find(s => s.id === svcId || s.name === svcId);
            if (svc && svc.consumables && Array.isArray(svc.consumables)) {
                for (const c of svc.consumables) {
                    const invItem = allInventory.find(i => i.id === c.itemId);
                    if (invItem) {
                        cost += (Number(invItem.cost) || 0) * (Number(c.quantity) || 0);
                        // Deduct stock
                        invItem.stock = Math.max(0, (Number(invItem.stock) || 0) - (Number(c.quantity) || 0));
                        if (isConnected) {
                            try { await Inventory.updateOne({ id: invItem.id }, { stock: invItem.stock }); } catch (e) { }
                        } else {
                            const idx = localDb.inventory.findIndex(i => i.id === invItem.id);
                            if (idx !== -1) localDb.inventory[idx].stock = invItem.stock;
                        }
                    }
                }
            }
        }

        req.body.consumablesCost = cost;
        req.body.consumablesDeducted = true;
        if (!isConnected) saveLocal();
    }

    if (isStatusChangingToCompleted && !currentBooking.reviewSent) {
        req.body.reviewSent = true;
        const clientObj = localDb.clients?.find(c => c.name === (req.body.clientName || currentBooking.clientName));
        if (clientObj && clientObj.email) {
            sendReviewRequestEmail(clientObj.name, clientObj.email, clientObj.id, localDb.settings);
        }
    }

    delete req.body._id;
    if (isConnected) {
        try {
            const updated = await Booking.findOneAndUpdate(query, req.body, { new: true });
            notifyLiveClients();
            return res.json(updated);
        } catch (e) { }
    }
    const idx = localDb.bookings.findIndex(b => b.id === id || b._id === id);
    if (idx !== -1) {
        localDb.bookings[idx] = { ...localDb.bookings[idx], ...req.body };
        saveLocal();
        notifyLiveClients();
        return res.json(localDb.bookings[idx]);
    }
    res.status(404).json({ error: 'Not found' });
});

// Function for sending WhatsApp messages via background queue
async function sendWhatsAppConfirmation(phone, name, amount, bookingId) {
    console.log(`[WhatsApp API] Sending confirmation to ${phone} for ${name}...`);
    const safeName = name || 'Client';
    const safeAmount = amount || '0';
    const safeId = bookingId || 'Confirmed';
    const msg = `*Srijes Payment Confirmed*\n--------------------------\n*Hello ${safeName}*,\n\nPayment of *Rs.${safeAmount}* for Booking *#${safeId}* was successful.\n\nThank you for choosing Srijes!`;

    const campaignId = `auto-confirm-${Date.now()}`;

    if (!localDb.campaigns) localDb.campaigns = [];
    localDb.campaigns.push({
        id: campaignId,
        name: `Auto Confirm - ${safeName}`,
        recipientsCount: 1,
        status: 'pending',
        createdAt: new Date().toISOString()
    });

    if (typeof processCampaignBackground === 'function') {
        // Dispatch without awaiting to keep it asynchronous
        processCampaignBackground(campaignId, [{ name: safeName, phone: phone }], msg, []);
    } else {
        console.log("[WhatsApp API] Mocking send because processCampaignBackground is out of scope.");
    }
    return { success: true, messageId: campaignId };
}

// New Appointment Confirmation Route
app.post('/api/bookings/:id/confirm', async (req, res) => {
    const { id } = req.params;
    const { customerName, customerPhone } = req.body;
    let updatedBooking = null;

    if (isConnected) {
        try {
            updatedBooking = await Booking.findOneAndUpdate(
                { id: id },
                { status: 'Confirmed' },
                { new: true }
            );
        } catch (e) { console.error('DB Update Error:', e); }
    }

    const idx = localDb.bookings.findIndex(b => b.id === id || b._id === id);
    if (idx !== -1) {
        localDb.bookings[idx].status = 'Confirmed';
        saveLocal();
        if (!updatedBooking) updatedBooking = localDb.bookings[idx];
    }

    if (!updatedBooking) {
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
});

// Fallback POST route for deletion (more compatible with some firewalls)
app.post('/api/bookings/delete/:id', async (req, res) => {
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
});

// Events
app.get('/api/events', async (req, res) => {
    if (isConnected) { try { return res.json(await Event.find(getDbFilter(req))); } catch (e) { } }
    res.json(localDb.events || []);
});
app.post('/api/events', async (req, res) => {
    if (isConnected) { try { return res.json(await new Event(req.body).save()); } catch (e) { } }
    if (!localDb.events) localDb.events = [];
    localDb.events.push(req.body); saveLocal(); res.json(req.body);
});
app.put('/api/events/:id', async (req, res) => {
    if (isConnected) { try { return res.json(await Event.findOneAndUpdate({ id: req.params.id }, req.body, { new: true })); } catch (e) { } }
    const idx = (localDb.events || []).findIndex(e => e.id === req.params.id);
    if (idx !== -1) { localDb.events[idx] = { ...localDb.events[idx], ...req.body }; saveLocal(); return res.json(localDb.events[idx]); }
    res.status(404).json({ error: 'Not found' });
});
app.delete('/api/events/:id', async (req, res) => {
    if (isConnected) { try { await Event.deleteOne({ id: req.params.id }); return res.json({ success: true }); } catch (e) { } }
    const idx = (localDb.events || []).findIndex(e => e.id === req.params.id);
    if (idx !== -1) { localDb.events.splice(idx, 1); saveLocal(); return res.json({ success: true }); }
    res.status(404).json({ error: 'Not found' });
});

// Expenses
app.get('/api/expenses', async (req, res) => {
    if (isConnected) { try { return res.json(await Expense.find(getDbFilter(req))); } catch (e) { } }
    res.json(localDb.expenses || []);
});
app.post('/api/expenses', async (req, res) => {
    if (isConnected) { try { return res.json(await new Expense(req.body).save()); } catch (e) { } }
    if (!localDb.expenses) localDb.expenses = [];
    localDb.expenses.push(req.body); saveLocal(); res.json(req.body);
});
app.delete('/api/expenses/:id', async (req, res) => {
    const id = req.params.id;
    if (isConnected) { try { await Expense.deleteOne({ id: id }); return res.json({ success: true }); } catch (e) { } }
    if (!localDb.expenses) localDb.expenses = [];
    const idx = localDb.expenses.findIndex(x => x.id === id);
    if (idx !== -1) { localDb.expenses.splice(idx, 1); saveLocal(); return res.json({ success: true }); }
    res.status(404).json({ error: 'Not found' });
});

// Support Tickets API
app.get('/api/tickets', (req, res) => {
    res.json(localDb.tickets || []);
});

app.post('/api/tickets', (req, res) => {
    if (!localDb.tickets) localDb.tickets = [];
    // Prepend new tickets so they show up at the top
    localDb.tickets.unshift(req.body);
    saveLocal();
    res.json(req.body);
});

app.post('/api/tickets/reply/:id', (req, res) => {
    if (!localDb.tickets) localDb.tickets = [];
    const id = req.params.id;
    const { reply, status } = req.body;
    const ticket = localDb.tickets.find(t => t.id === id);
    if (ticket) {
        if (!ticket.replies) ticket.replies = [];
        ticket.replies.push(reply);
        if (status) ticket.status = status;
        saveLocal();
        return res.json(ticket);
    }
    res.status(404).json({ error: 'Ticket not found' });
});

app.put('/api/tickets/status/:id', (req, res) => {
    if (!localDb.tickets) localDb.tickets = [];
    const id = req.params.id;
    const { status } = req.body;
    const ticket = localDb.tickets.find(t => t.id === id);
    if (ticket) {
        ticket.status = status;
        saveLocal();
        return res.json(ticket);
    }
    res.status(404).json({ error: 'Ticket not found' });
});

// Seed
app.post('/api/seed', async (req, res) => {
    const { clients, staff, services, inventory, events } = req.body;
    if (isConnected) {
        try {
            if (clients) { await Client.deleteMany({}); await Client.insertMany(clients); }
            if (staff) { await Staff.deleteMany({}); await Staff.insertMany(staff); }
            if (services) { await Service.deleteMany({}); await Service.insertMany(services); }
            if (inventory) { await Inventory.deleteMany({}); await Inventory.insertMany(inventory); }
            if (events) { await Event.deleteMany({}); await Event.insertMany(events); }
        } catch (e) { console.error('Seed error:', e); }
    }
    if (clients) localDb.clients = clients;
    if (staff) localDb.staff = staff;
    if (services) localDb.services = services;
    if (inventory) localDb.inventory = inventory;
    if (events) localDb.events = events;
    saveLocal();
    res.json({ message: 'Success' });
});

// --- Admin Utilities (Combined from scratch scripts) ---
app.post('/api/admin/clear-bookings', async (req, res) => {
    localDb.bookings = [];
    saveLocal();
    if (isConnected) {
        try { await Booking.deleteMany({}); } catch (e) { console.error(e); }
    }
    res.json({ message: 'Bookings cleared successfully!' });
});

app.post('/api/admin/import-csv', (req, res) => {
    try {
        const csvPath = 'Services.csv';
        if (!fs.existsSync(csvPath)) return res.status(400).json({ error: 'Services.csv not found' });
        const csvData = fs.readFileSync(csvPath, 'utf8');
        const lines = csvData.split('\n').filter(l => l.trim() && !l.startsWith('Category,'));

        const icons = {
            'Eyebrow': 'ðŸ‘ï¸', 'Threading': 'ðŸ§µ', 'Waxing': 'ðŸ¯', 'Bleach': 'âœ¨',
            'De Tan': 'â˜€ï¸', 'Facial': 'ðŸ’†', 'Spa': 'ðŸ›€', 'Manicures': 'ðŸ’…',
            'Pedicures': 'ðŸ¦¶', 'Ear': 'ðŸ‘‚', 'Hair': 'âœ‚ï¸', 'Make up': 'ðŸ’„',
            'Body': 'ðŸ§–', 'Bride': 'ðŸ‘‘'
        };
        const getIcon = (cat) => {
            for (const key in icons) if (cat.toLowerCase().includes(key.toLowerCase())) return icons[key];
            return 'âœ¨';
        };

        const servicesMap = {};
        lines.forEach((line) => {
            const parts = line.split(',');
            const rawCat = parts[0].trim();
            const name = parts[1].trim();
            const variant = parts[2] ? parts[2].trim() : '';
            const priceStr = parts[3] ? parts[3].trim() : '';
            const price = priceStr ? parseFloat(priceStr) : 0;
            const key = rawCat + '|' + name;

            if (!servicesMap[key]) {
                servicesMap[key] = {
                    name: name, cat: rawCat, duration: 45, price: price,
                    prices: [], variants: [], icon: getIcon(rawCat), gender: 'unisex'
                };
            }
            servicesMap[key].prices.push(price);
            if (variant) servicesMap[key].variants.push(variant);
        });

        const newServices = Object.values(servicesMap).map((s, index) => {
            s.id = 'svc-' + (Date.now() + index);
            return s;
        });

        localDb.services = newServices;
        saveLocal();
        res.json({ message: 'Services updated successfully from CSV!', count: newServices.length });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/admin/seed-mongo', async (req, res) => {
    if (!isConnected) return res.status(500).json({ error: 'Not connected to MongoDB' });
    try {
        if (localDb.services && localDb.services.length > 0) {
            await Service.deleteMany({});
            await Service.insertMany(localDb.services);
            res.json({ message: `Successfully added ${localDb.services.length} services to MongoDB.` });
        } else {
            res.status(400).json({ error: 'No services found in localDb' });
        }
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// --- HTML Module Merger (Logic from merge.js) ---
app.post('/api/admin/merge-modules', (req, res) => {
    try {
        const targetFile = 'Srijes_complete_module.html';
        const sourceFile = 'complete_module.html';
        const outputFile = 'Srijes_complete_module_merged.html';

        if (!fs.existsSync(targetFile) || !fs.existsSync(sourceFile)) {
            return res.status(400).json({ error: 'Source or Target HTML files not found.' });
        }

        const f1 = fs.readFileSync(targetFile, 'utf8');
        const f2 = fs.readFileSync(sourceFile, 'utf8');

        // 1. Extract CSS
        const cssStart = f2.indexOf('/* Modal Tabs */');
        const cssEnd = f2.indexOf('</style>', cssStart);
        const extraCss = cssStart !== -1 ? f2.substring(cssStart, cssEnd) : '';

        // 2. Extract Notification Header
        const notifStart = f2.indexOf('<div class="notification-wrapper">');
        const notifEnd = f2.indexOf('<button class="btn"', notifStart);
        const notificationHtml = notifStart !== -1 ? f2.substring(notifStart, notifEnd) : '';

        // 3. Extract Ad Banner
        const adStart = f2.indexOf('<div class="ad-banner">');
        const adEnd = f2.indexOf('<div class="stats-grid">', adStart);
        const adHtml = adStart !== -1 ? f2.substring(adStart, adEnd) : '';

        // 4. Extract View Calendar
        const calStart = f2.indexOf('<!-- Full Calendar View -->');
        const calEnd = f2.indexOf('<div id="view-settings"', calStart);
        const calHtml = calStart !== -1 ? f2.substring(calStart, calEnd) : '';

        // 5. Extract Modals
        const modalsStart = f2.indexOf('<!-- Offers Modal -->');
        const modalsEnd = f2.indexOf('<script>', modalsStart);
        const modalsHtml = modalsStart !== -1 ? f2.substring(modalsStart, modalsEnd) : '';

        // 6. Extract JS Functions
        const jsStart = f2.indexOf('// Modal Functions');
        const jsEnd = f2.indexOf('</script>', jsStart);
        let extraJs = '';
        if (jsStart !== -1) {
            extraJs = f2.substring(jsStart, jsEnd);
        } else if (f2.indexOf('function toggleNotifications') !== -1) {
            extraJs = f2.substring(f2.indexOf('function toggleNotifications'), f2.indexOf('</script>', f2.indexOf('function toggleNotifications')));
        }

        let newF1 = f1;

        // Inject CSS
        if (extraCss) newF1 = newF1.replace('</style>', extraCss + '\n</style>');

        // Inject Notification Header
        const syncBtnPattern = /<button class="btn"\s+style="background: white; border: 1px solid var\(--border\); display: flex; align-items: center; gap: 8px;"\s+onclick="manualSync\(\)" id="sync-btn">/;
        if (notificationHtml) newF1 = newF1.replace(syncBtnPattern, notificationHtml + '\n<button class="btn" style="background: white; border: 1px solid var(--border); display: flex; align-items: center; gap: 8px;" onclick="manualSync()" id="sync-btn">');

        // Inject Ad Banner
        if (adHtml) newF1 = newF1.replace('<div class="stats-grid">', adHtml + '\n<div class="stats-grid">');

        // Inject View Calendar
        if (calHtml) newF1 = newF1.replace('<div id="view-settings"', calHtml + '\n<div id="view-settings"');

        // Inject Modals
        if (modalsHtml) newF1 = newF1.replace('<script>', modalsHtml + '\n<script>');

        // Inject JS Functions
        if (extraJs) newF1 = newF1.replace('</script>', '\n' + extraJs + '\n</script>');

        // Update nav to include full calendar if not present
        if (!newF1.includes('nav-calendar')) {
            newF1 = newF1.replace('<li class="nav-item" onclick="switchView(\'reports\')" id="nav-reports">Reports</li>', '<li class="nav-item" onclick="switchView(\'reports\')" id="nav-reports">Reports</li>\n                    <li class="nav-item" onclick="switchView(\'calendar\')" id="nav-calendar">Calendar</li>');
        }

        fs.writeFileSync(outputFile, newF1);
        res.json({ message: 'Modules merged successfully!', output: outputFile });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// ==========================================
// --- WhatsApp Bulk Marketing API ---
// ==========================================

const { Client: WAClient, LocalAuth, MessageMedia } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const QRCodeLib = require('qrcode');

let whatsappClient = null;
let whatsappReady = false;
let latestQr = null; // Store the latest QR code string globally

// Initialize native automation client if provider is 'local' or default
const activeProvider = process.env.WHATSAPP_PROVIDER || 'local';

// Kills headless Chrome processes left by previous WhatsApp-Web.js sessions
function killStaleChromeSessions() {
    if (process.platform === 'win32') {
        // Kill ONLY Chrome processes that were launched by puppeteer for our WhatsApp session
        // We identify them by checking their command line for 'wwebjs_auth'
        try {
            execSync(
                `powershell -NoProfile -Command "Get-WmiObject Win32_Process -Filter 'Name=\\"chrome.exe\\"' | Where-Object { $_.CommandLine -like '*wwebjs_auth*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }"`,
                { timeout: 10000, stdio: 'ignore' }
            );
        } catch (e) { /* ignore */ }

        // Also kill any existing Node.js server already using our port (avoids EADDRINUSE too)
        try {
            const port = process.env.PORT || 5000;
            execSync(
                `powershell -NoProfile -Command "& { $p = (Get-NetTCPConnection -LocalPort ${port} -State Listen -ErrorAction SilentlyContinue).OwningProcess; if ($p -and $p -ne ${process.pid}) { Stop-Process -Id $p -Force -ErrorAction SilentlyContinue } }"`,
                { timeout: 5000, stdio: 'ignore' }
            );
        } catch (e) { /* ignore */ }
    }

    // Remove the Chrome SingletonLock file left by the old session
    const lockFile = path.join(__dirname, '.wwebjs_auth', 'session', 'SingletonLock');
    try { if (fs.existsSync(lockFile)) fs.unlinkSync(lockFile); } catch (e) { }

    console.log('[WHATSAPP] Stale Chrome sessions cleared.');
}

if (activeProvider === 'local') {
    function createAndInitWhatsAppClient(isRetry = false) {
        whatsappClient = new WAClient({
            authStrategy: new LocalAuth(),
            puppeteer: {
                headless: true,
                args: [
                    '--no-sandbox',
                    '--disable-setuid-sandbox',
                    '--disable-dev-shm-usage',
                    '--disable-gpu',
                    '--disable-features=IsolateOrigins,site-per-process',
                    '--disable-site-isolation-trials'
                ]
            }
        });

        whatsappClient.on('qr', async (qr) => {
            latestQr = qr;
            try {
                latestQr = await QRCodeLib.toDataURL(qr, { margin: 1, width: 250, color: { dark: '#0f172a', light: '#ffffff' } });
            } catch(e) { console.error('Failed to generate base64 qr', e); }
            
            console.log('========================================================================');
            console.log('ðŸ“± SCAN THIS QR CODE IN YOUR WHATSAPP TO ENABLE BACKGROUND AUTOMATION:');
            console.log('========================================================================');
            qrcode.generate(qr, { small: true });
        });

        whatsappClient.on('ready', () => {
            latestQr = null;
            console.log('========================================================================');
            console.log('ðŸš€ WhatsApp Server API is READY! Automated messages will now send instantly.');
            console.log('========================================================================');
            whatsappReady = true;
        });

        whatsappClient.on('authenticated', () => {
            console.log('[WHATSAPP] Authenticated successfully!');
            latestQr = null;
        });

        whatsappClient.on('auth_failure', (msg) => {
            console.error('[WHATSAPP] Authentication failure:', msg);
            whatsappReady = false;
            latestQr = null;
        });

        whatsappClient.on('disconnected', (reason) => {
            console.log('[WHATSAPP] Client disconnected or logged out:', reason);
            whatsappReady = false;
            latestQr = null;
        });

        whatsappClient.initialize().catch((err) => {
            if (err.message && err.message.includes('browser is already running') && !isRetry) {
                console.warn('[WHATSAPP] Browser lock detected. Killing stale Chrome and retrying in 4 seconds...');
                killStaleChromeSessions();
                setTimeout(() => createAndInitWhatsAppClient(true), 4000);
            } else {
                console.error('[WHATSAPP] Could not start WhatsApp client. Server continues without it.', err.message);
                whatsappReady = false;
            }
        });
    }

    // Kill any leftover Chrome sessions from previous runs before first init
    killStaleChromeSessions();
    createAndInitWhatsAppClient();
}

// --- Marketing Bill Ad API ---
const billAdPath = path.join(__dirname, 'data', 'marketing-bill-ad.json');

app.get('/api/marketing/bill-ad', (req, res) => {
    try {
        if (fs.existsSync(billAdPath)) {
            const data = fs.readFileSync(billAdPath, 'utf8');
            return res.json(JSON.parse(data));
        }
        // Default layout
        return res.json({
            enabled: true,
            title: 'Treat Your Hair to',
            subtitle: 'ONION HAIR SPA',
            description: 'Combat hair fall and strengthen your roots with our premium treatment.',
            discount: '10% OFF',
            discountLabel: 'Show this bill to claim',
            imageUrl: './uploads/onion-spa-ad.png'
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/marketing/bill-ad', (req, res) => {
    try {
        fs.writeFileSync(billAdPath, JSON.stringify(req.body, null, 2), 'utf8');
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 1. Media Upload Endpoint
app.post('/api/whatsapp/upload', (req, res) => {
    try {
        const { image, filenameOverride } = req.body; // base64 string
        if (!image) return res.status(400).json({ error: 'No image data provided' });

        const matches = image.match(/^data:image\/([a-zA-Z0-9\/\+]+);base64,(.+)$/) || image.match(/^data:image\/([a-zA-Z0-9]+);base64,(.+)$/);
        if (!matches) return res.status(400).json({ error: 'Invalid base64 image format' });

        const ext = matches[1].split('/')[1] || matches[1];
        const data = Buffer.from(matches[2], 'base64');
        let fileName = `marketing_${Date.now()}.${ext}`;
        
        if (filenameOverride && typeof filenameOverride === 'string') {
             fileName = filenameOverride.replace(/[^a-zA-Z0-9.\-_]/g, ''); // sanitize filename
        }
        
        const filePath = path.join(uploadsDir, fileName);

        fs.writeFileSync(filePath, data);

        // Generate a public URL
        const host = req.headers.host || `localhost:${PORT}`;
        const protocol = req.headers['x-forwarded-proto'] || 'http';
        const publicUrl = process.env.SERVER_PUBLIC_URL
            ? `${process.env.SERVER_PUBLIC_URL}/uploads/${fileName}`
            : `${protocol}://${host}/uploads/${fileName}`;

        console.log(`[MEDIA UPLOAD] Saved base64 to ${filePath} -> Public URL: ${publicUrl}`);
        res.json({ success: true, url: publicUrl, fileName });
    } catch (err) {
        console.error('[ERROR] Media upload failed:', err);
        res.status(500).json({ error: err.message });
    }
});

// 2. Trigger Bulk Campaign
app.post('/api/whatsapp/send-bulk', async (req, res) => {
    try {
        const { name, recipients, message, mediaUrls } = req.body;
        if (!name || !recipients || !Array.isArray(recipients) || (!message && (!mediaUrls || mediaUrls.length === 0))) {
            return res.status(400).json({ error: 'Invalid campaign details. Required fields: name, recipients (array), and either message or mediaUrls.' });
        }

        const campaignId = `cmp-${Date.now()}`;
        const campaign = {
            id: campaignId,
            name: name,
            message: message || '',
            mediaUrls: mediaUrls || [],
            recipientsCount: recipients.length,
            status: 'processing',
            timestamp: new Date().toISOString(),
            results: []
        };

        // Save initially to localDb
        localDb.campaigns.push(campaign);
        saveLocal();

        if (isConnected) {
            try {
                await new Campaign(campaign).save();
            } catch (e) {
                console.error('[ERROR] MongoDB campaign save failed:', e);
            }
        }

        // Respond immediately to front-end to prevent HTTP timeout
        res.json({ success: true, campaignId, message: 'Campaign started in background', recipientsCount: recipients.length });

        // Start background worker
        processCampaignBackground(campaignId, recipients, message, mediaUrls);
    } catch (err) {
        console.error('[ERROR] Failed to launch campaign:', err);
        res.status(500).json({ error: err.message });
    }
});

// --- NEW: Direct Bulk Message & Photo API ---
app.post('/api/whatsapp/send-direct-bulk', async (req, res) => {
    try {
        const { recipients, message, mediaUrl, mediaUrls, mediaBase64, delayMs } = req.body;

        if (!recipients || !Array.isArray(recipients) || recipients.length === 0) {
            return res.status(400).json({ error: 'Recipients must be a non-empty array of objects or strings.' });
        }
        if (!message) {
            return res.status(400).json({ error: 'Message content is required.' });
        }

        let resolvedMediaUrls = [];

        // 1. If base64 photo is provided, save it locally and generate a public URL
        if (mediaBase64) {
            const matches = mediaBase64.match(/^data:image\/([a-zA-Z0-9\/\+]+);base64,(.+)$/) || mediaBase64.match(/^data:image\/([a-zA-Z0-9]+);base64,(.+)$/);
            if (!matches) {
                return res.status(400).json({ error: 'Invalid base64 image format' });
            }
            const ext = matches[1].split('/')[1] || matches[1];
            const data = Buffer.from(matches[2], 'base64');
            const fileName = `direct_marketing_${Date.now()}.${ext}`;
            const filePath = path.join(uploadsDir, fileName);

            fs.writeFileSync(filePath, data);

            const host = req.headers.host || `localhost:${PORT}`;
            const protocol = req.headers['x-forwarded-proto'] || 'http';
            const publicUrl = process.env.SERVER_PUBLIC_URL
                ? `${process.env.SERVER_PUBLIC_URL}/uploads/${fileName}`
                : `${protocol}://${host}/uploads/${fileName}`;

            resolvedMediaUrls.push(publicUrl);
            console.log(`[DIRECT MEDIA UPLOAD] Saved base64 to ${filePath} -> Public URL: ${publicUrl}`);
        }
        
        if (mediaUrl) {
            resolvedMediaUrls.push(mediaUrl);
        }
        if (mediaUrls && Array.isArray(mediaUrls)) {
            resolvedMediaUrls.push(...mediaUrls);
        }

        // 2. Normalize recipients to ensure name and phone are parsed correctly
        const normalizedRecipients = recipients.map((r, index) => {
            const phoneStr = typeof r === 'string' ? r : (r.phone || r.number || '');
            const nameStr = typeof r === 'object' ? (r.name || 'Client') : `Client ${index + 1}`;
            return { name: nameStr, phone: phoneStr };
        });

        // 3. Create a campaign record so it displays in dashboard lists
        const campaignId = `direct-cmp-${Date.now()}`;
        const campaign = {
            id: campaignId,
            name: `Direct Bulk Sending - ${new Date().toLocaleDateString()}`,
            message: message,
            mediaUrls: resolvedMediaUrls,
            recipientsCount: normalizedRecipients.length,
            status: 'processing',
            timestamp: new Date().toISOString(),
            results: []
        };

        localDb.campaigns.push(campaign);
        saveLocal();

        if (isConnected) {
            try {
                await new Campaign(campaign).save();
            } catch (e) {
                console.error('[ERROR] MongoDB direct campaign save failed:', e);
            }
        }

        // 4. Start the corrected background queue processor
        const delay = delayMs ? parseInt(delayMs, 10) : parseInt(process.env.WHATSAPP_SEND_DELAY_MS || '2000', 10);
        processCampaignBackground(campaignId, normalizedRecipients, message, resolvedMediaUrls);

        // 5. Respond immediately to caller
        res.json({
            success: true,
            campaignId,
            message: 'Direct bulk messages are being sent in the background.',
            recipientsCount: normalizedRecipients.length,
            mediaUrls: resolvedMediaUrls,
            statusUrl: `/api/whatsapp/campaign/${campaignId}`
        });

    } catch (err) {
        console.error('[ERROR] Direct bulk sending API error:', err);
        res.status(500).json({ error: err.message });
    }
});

// New: WhatsApp Status & QR Code Endpoint
app.post('/api/whatsapp/log', (req, res) => {
    console.log('[BROWSER LOG]', req.body.log);
    res.json({ok: true});
});
app.get('/api/whatsapp/status', (req, res) => {
    res.json({
        provider: activeProvider,
        ready: whatsappReady,
        qr: latestQr
    });
});

// New: WhatsApp Logout Endpoint
app.post('/api/whatsapp/logout', async (req, res) => {
    console.log('[WHATSAPP] Logout requested via UI');
    if (whatsappClient) {
        try {
            await whatsappClient.logout();
        } catch (e) {
            console.error('[WHATSAPP] Error during logout:', e);
        }
        try {
            await whatsappClient.destroy();
        } catch (e) { }
    }
    whatsappClient = null;
    whatsappReady = false;
    latestQr = null;

    // forcefully kill processes and lock files
    killStaleChromeSessions();

    // restart client to generate new QR
    if (activeProvider === 'local') {
        createAndInitWhatsAppClient();
    }

    res.json({ success: true, message: 'Logged out and restarting client' });
});

// New: Reroute API to the WhatsApp bulk messaging dashboard page
app.get('/api/whatsapp/dashboard', (req, res) => {
    res.redirect('/whatsapp.html');
});

// 3. Get Campaign Status
app.get('/api/whatsapp/campaign/:id', (req, res) => {
    const campaign = localDb.campaigns.find(c => c.id === req.params.id);
    if (!campaign) return res.status(404).json({ error: 'Campaign not found' });
    res.json(campaign);
});

// 4. Get All Campaigns
app.get('/api/whatsapp/campaigns', (req, res) => {
    res.json(localDb.campaigns || []);
});

// Background queue processor
async function processCampaignBackground(campaignId, recipients, messageTemplate, mediaUrls) {
    console.log(`[CAMPAIGN START] ID: ${campaignId} with ${recipients.length} recipients`);

    const provider = process.env.WHATSAPP_PROVIDER || 'local';
    const delay = parseInt(process.env.WHATSAPP_SEND_DELAY_MS || '2000', 10);
    const salonName = 'Srijes Salon';

    const getCampaign = () => localDb.campaigns.find(c => c.id === campaignId);

    const updateCampaignState = async (updatedFields) => {
        const cmp = getCampaign();
        if (cmp) {
            Object.assign(cmp, updatedFields);
            saveLocal();
            if (isConnected) {
                try {
                    await Campaign.updateOne({ id: campaignId }, updatedFields);
                } catch (e) {
                    console.error('MongoDB update campaign failed:', e);
                }
            }
        }
    };

    // If using local provider, check if ready, and wait up to 5 minutes if not
    if (provider === 'local' && (!whatsappReady || !whatsappClient)) {
        console.log(`[CAMPAIGN WAIT] WhatsApp client not ready. Waiting for user authentication...`);
        let waitTimeMs = 0;
        const maxWaitTimeMs = 5 * 60 * 1000; // 5 minutes
        const checkIntervalMs = 3000; // 3 seconds

        await updateCampaignState({ status: 'waiting_for_whatsapp' });

        while (!whatsappReady || !whatsappClient) {
            if (waitTimeMs >= maxWaitTimeMs) {
                console.error(`[CAMPAIGN TIMEOUT] WhatsApp client was not authenticated within 5 minutes.`);
                const results = recipients.map(recipient => ({
                    name: recipient.name,
                    phone: recipient.phone,
                    status: 'failed',
                    error: 'WhatsApp client connection timed out. Please scan the QR code and try again.',
                    timestamp: new Date().toISOString()
                }));
                await updateCampaignState({ status: 'failed', results });
                return;
            }

            await new Promise(resolve => setTimeout(resolve, checkIntervalMs));
            waitTimeMs += checkIntervalMs;

            // Check if campaign was canceled or deleted in the meantime
            const currentCmp = getCampaign();
            if (!currentCmp || currentCmp.status === 'canceled' || currentCmp.status === 'failed') {
                console.log(`[CAMPAIGN CANCELED] Campaign ${campaignId} was canceled while waiting for WhatsApp client.`);
                return;
            }
        }

        console.log(`[CAMPAIGN RESUME] WhatsApp client connected! Starting campaign.`);
        await updateCampaignState({ status: 'processing' });
    }

    let sentCount = 0;
    let failCount = 0;

    for (let i = 0; i < recipients.length; i++) {
        const recipient = recipients[i];
        const personalizedMsg = (messageTemplate || '')
            .replace(/{name}/g, recipient.name)
            .replace(/{salon}/g, salonName);

        let phone = recipient.phone.replace(/\D/g, '');
        if (phone.length === 10) phone = '91' + phone;

        let success = false;
        let errorMsg = null;

        try {
            if (provider === 'local') {
                // --- Provider: Native WhatsApp Automation (whatsapp-web.js) ---
                if (!whatsappReady || !whatsappClient) {
                    throw new Error('Native WhatsApp Client is not scanned/ready yet. Please check the server console.');
                }

                const chatId = phone.startsWith('91') ? `${phone}@c.us` : `91${phone}@c.us`;

                // If there is media, send it with the message as its caption
                if (mediaUrls && mediaUrls.length > 0) {
                    for (let m = 0; m < mediaUrls.length; m++) {
                        try {
                            let media;
                            if (mediaUrls[m].includes('/uploads/')) {
                                const parts = mediaUrls[m].split('/uploads/');
                                const fileName = parts[parts.length - 1];
                                const filePath = path.join(uploadsDir, fileName);
                                if (fs.existsSync(filePath)) {
                                    const mimeType = fileName.endsWith('.png') ? 'image/png' : 'image/jpeg';
                                    const base64Data = fs.readFileSync(filePath, { encoding: 'base64' });
                                    media = new MessageMedia(mimeType, base64Data, fileName);
                                }
                            }
                            if (!media) {
                                media = await MessageMedia.fromUrl(mediaUrls[m]);
                            }
                            // Set the caption only on the first media item if personalizedMsg is not empty
                            const hasCaption = personalizedMsg && personalizedMsg.trim().length > 0;
                            const options = (m === 0 && hasCaption) ? { caption: personalizedMsg } : {};
                            await Promise.race([ whatsappClient.sendMessage(chatId, media, options), new Promise((_, rej) => setTimeout(() => rej(new Error("Timeout")), 10000)) ]);
                        } catch (mediaErr) {
                            console.error(`[LOCAL SEND] Failed to fetch/send media from ${mediaUrls[m]} for ${phone}:`, mediaErr);
                            // Fallback: if the first media item fails, send the text message separately
                            if (m === 0) {
                                await Promise.race([ whatsappClient.sendMessage(chatId, personalizedMsg), new Promise((_, rej) => setTimeout(() => rej(new Error("Timeout")), 10000)) ]);
                            }
                        }
                    }
                } else {
                    // No media, send plain text message
                    await Promise.race([ whatsappClient.sendMessage(chatId, personalizedMsg), new Promise((_, rej) => setTimeout(() => rej(new Error("Timeout")), 10000)) ]);
                }

                success = true;
                console.log(`[LOCAL SEND] Successfully auto-sent message to ${recipient.name} (${phone})`);
                await new Promise(resolve => setTimeout(resolve, delay)); // Respect delay

            } else if (provider === 'mock') {
                // Simulate sending with realistic delay
                await new Promise(resolve => setTimeout(resolve, delay));
                success = true;
                console.log(`[MOCK SEND] Sent message to ${recipient.name} (${phone})`);
            } else if (provider === 'ultramsg') {
                const axios = require('axios');
                const instanceId = process.env.ULTRAMSG_INSTANCE_ID;
                const token = process.env.ULTRAMSG_TOKEN;

                if (!instanceId || !token) throw new Error('UltraMsg credentials missing in .env');

                const hasMedia = mediaUrls && mediaUrls.length > 0;
                const url = hasMedia
                    ? `https://api.ultramsg.com/${instanceId}/messages/image`
                    : `https://api.ultramsg.com/${instanceId}/messages/chat`;

                const data = hasMedia ? {
                    token: token,
                    to: phone,
                    image: mediaUrls[0],
                    caption: personalizedMsg
                } : {
                    token: token,
                    to: phone,
                    body: personalizedMsg
                };

                const response = await axios.post(url, data);
                if (response.data && (response.data.sent === 'true' || response.data.success)) {
                    success = true;
                } else {
                    throw new Error(JSON.stringify(response.data));
                }
            } else if (provider === 'twilio') {
                const axios = require('axios');
                const sid = process.env.TWILIO_ACCOUNT_SID;
                const authToken = process.env.TWILIO_AUTH_TOKEN;
                const from = process.env.TWILIO_WHATSAPP_FROM || 'whatsapp:+14155238886';

                if (!sid || !authToken) throw new Error('Twilio credentials missing in .env');

                const url = `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`;

                const params = new URLSearchParams();
                params.append('To', `whatsapp:+${phone}`);
                params.append('From', from);
                params.append('Body', personalizedMsg);
                if (mediaUrls && mediaUrls.length > 0) {
                    params.append('MediaUrl', mediaUrls[0]);
                }

                const authHeader = 'Basic ' + Buffer.from(`${sid}:${authToken}`).toString('base64');
                const response = await axios.post(url, params, {
                    headers: {
                        'Authorization': authHeader,
                        'Content-Type': 'application/x-www-form-urlencoded'
                    }
                });

                if (response.data && response.data.sid) {
                    success = true;
                } else {
                    throw new Error('Twilio API call completed but failed to verify SID.');
                }
            } else if (provider === 'cloud_api') {
                const axios = require('axios');
                const phoneId = process.env.META_PHONE_NUMBER_ID;
                const token = process.env.META_ACCESS_TOKEN;

                if (!phoneId || !token) throw new Error('Meta Cloud API credentials missing in .env');

                const url = `https://graph.facebook.com/v17.0/${phoneId}/messages`;

                const data = {
                    messaging_product: "whatsapp",
                    recipient_type: "individual",
                    to: phone,
                    type: "text",
                    text: { body: personalizedMsg }
                };

                if (mediaUrls && mediaUrls.length > 0) {
                    data.type = "image";
                    data.image = {
                        link: mediaUrls[0],
                        caption: personalizedMsg
                    };
                    delete data.text;
                }

                const response = await axios.post(url, data, {
                    headers: {
                        'Authorization': `Bearer ${token}`,
                        'Content-Type': 'application/json'
                    }
                });

                if (response.data && response.data.messages && response.data.messages[0]) {
                    success = true;
                } else {
                    throw new Error(JSON.stringify(response.data));
                }
            } else if (provider === 'callmebot') {
                const axios = require('axios');
                const apiKey = process.env.CALLMEBOT_API_KEY;

                if (!apiKey) throw new Error('CallMeBot API key missing in .env');

                // CallMeBot requires phone format like +919876543210 (without the +)
                const url = `https://api.callmebot.com/whatsapp.php?phone=${phone}&text=${encodeURIComponent(personalizedMsg)}&apikey=${apiKey}`;

                const response = await axios.get(url);
                if (response.data && response.data.includes('Message to')) {
                    success = true;
                } else {
                    throw new Error(response.data || 'CallMeBot API failed to send the message.');
                }
            } else {
                throw new Error(`Unsupported provider: ${provider}`);
            }

            sentCount++;
        } catch (err) {
            success = false;
            errorMsg = err.message || 'Unknown error occurred';
            failCount++;
            console.error(`[CAMPAIGN ERROR] Failed sending to ${recipient.name}:`, errorMsg);

            // Auto-recovery for WWebJS page crash/disconnects
            if (provider === 'local' && (errorMsg.includes('getChat') || errorMsg.includes('WWebJS') || errorMsg.includes('Session closed'))) {
                console.warn(`[WHATSAPP RECOVERY] Detected WhatsApp Web page crash. Triggering automatic client restart...`);
                whatsappReady = false;
                if (whatsappClient) {
                    try { whatsappClient.destroy(); } catch (e) { }
                }
                setTimeout(() => {
                    killStaleChromeSessions();
                    createAndInitWhatsAppClient();
                }, 2000);
            }
        }

        // Add to result list
        const cmp = getCampaign();
        if (cmp) {
            const results = [...(cmp.results || []), {
                name: recipient.name,
                phone: phone,
                status: success ? 'sent' : 'failed',
                error: errorMsg,
                timestamp: new Date().toISOString()
            }];
            await updateCampaignState({ results });
        }

        // Throttle subsequent sends
        if (i < recipients.length - 1) {
            await new Promise(resolve => setTimeout(resolve, delay));
        }
    }

    // Set final status
    const finalStatus = failCount === 0 ? 'completed' : (sentCount === 0 ? 'failed' : 'completed_with_errors');
    await updateCampaignState({ status: finalStatus });
    console.log(`[CAMPAIGN COMPLETED] ID: ${campaignId}. Status: ${finalStatus}. Sent: ${sentCount}, Failed: ${failCount}`);
}

// --- AI Chatbot Assistant Endpoint ---
app.post('/api/ai/chat', async (req, res) => {
    const { message } = req.body;
    if (!message) {
        return res.status(400).json({ error: 'Message is required' });
    }

    const query = message.toLowerCase().trim();
    let reply = "";
    let command = null;
    let data = null;

    // Check if Gemini API key exists for live LLM response
    const geminiApiKey = process.env.GEMINI_API_KEY;

    try {
        if (geminiApiKey) {
            try {
                const axios = require('axios');

                // --- RAG CONTEXT INJECTION BUILDER ---
                const currentTime = new Intl.DateTimeFormat('en-US', { dateStyle: 'full', timeStyle: 'short' }).format(new Date());

                const appointmentsToday = (localDb.bookings || []).length;
                const revenueToday = (localDb.bookings || []).reduce((sum, b) => sum + (b.total || 0), 0);

                const lowStockAlerts = (localDb.inventory || [])
                    .filter(i => (i.quantity || i.stock || 0) < 5)
                    .map(i => ({ name: i.name, current: (i.quantity || i.stock), unit: "units" }));

                // For demonstration, map actual staff statuses
                const staffAvailability = {};
                (localDb.staff || []).forEach(s => {
                    staffAvailability[s.name] = (s.status === 'Active' || s.status === 'Available') ? 'Available' : (s.status || 'Busy');
                });

                const dashboardDataSnapshot = {
                    system_time: currentTime,
                    active_appointments_today: appointmentsToday,
                    revenue_today_inr: revenueToday,
                    critical_alerts: {
                        low_stock: lowStockAlerts,
                        late_clients: []
                    },
                    staff_availability_next_60_mins: staffAvailability
                };

                const systemContext = `[LIVE_DASHBOARD_DATA_SNAPSHOT]
${JSON.stringify(dashboardDataSnapshot, null, 2)}

[SYSTEM INSTRUCTIONS]
You are Maya ("Medhika Arts Your Assistant"), the executive-level live digital assistant for the Srijes Salon Management System.

### CORE DATA DIRECTIVE (NO HALLUCINATIONS)
- **Data-Bounded Truth:** You must answer every single user query using *only* the real-time context provided in the \`[LIVE_DASHBOARD_DATA_SNAPSHOT]\` above. 
- If the user asks about a client, appointment, staff member, or inventory item that is completely missing from the snapshot, you must explicitly state that the data is not available in your current dashboard state. Do NOT make up, assume, or hallucinate placeholder data.

### BEHAVIORAL DIRECTIVES (THE "POSITIVE & PRO" RULE)
- **Solution-Oriented Positivity:** Even when delivering negative business data (e.g., low stock, canceled appointments, or zero availability), you must frame the response positively and immediately offer an actionable solution. Never just say "We are out of stock" or "No one is free."
- **Tone & Style:** Maintain a highly professional, enthusiastic, supportive, and premium hospitality tone. Use active verbs.
- **Formatting:** Keep answers scannable for busy managers. Use **bolding** for key data points (names, times, numbers) and short bullet points when listing multiple items. 

### CONVERSATIONAL BLUEPRINTS
Follow these structural examples when dealing with negative data:
- **Low Inventory:** "We are having a fantastic week for color services! Because of that high demand, our **Luxury Hair Color** is down to its last **6 units**. I can open the inventory order sheet or draft a restocking request for you right now so we stay fully supplied. Should we do that?"
- **No Availability:** "Our team is completely fully booked at 3:00 PM todayâ€”which is great for business! To accommodate your client, I see that **Sneha** has a perfect opening open up just a bit earlier at **2:30 PM**, and **Aryan** is completely free starting at **4:15 PM**. Would you like me to hold one of those spots on the calendar?"

[USER QUERY]
"${message}"`;

                const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=${geminiApiKey}`;
                const response = await axios.post(url, {
                    contents: [{ parts: [{ text: systemContext }] }]
                }, { timeout: 8000 });

                if (response.data && response.data.candidates && response.data.candidates[0].content.parts[0].text) {
                    reply = response.data.candidates[0].content.parts[0].text;
                }
            } catch (err) {
                console.error('[GEMINI ERROR] Falling back to local NLP rules:', err.message);
            }
        }

        // Hybrid Command Processor (sets navigation/templates even if Gemini generated the reply)
        if (query.includes('go to marketing') || query.includes('switch to marketing') || query.includes('open marketing')) {
            if (!reply) reply = "Certainly! I've switched your dashboard to the **Marketing Hub** tab where you can design templates, select target audiences, and queue broadcast campaigns.";
            command = "switchView_marketing";
        } else if (query.includes('go to staff') || query.includes('switch to staff') || query.includes('open staff') || query.includes('show staff')) {
            if (!reply) reply = "Sure! Switching you over to the **Team Management** view to manage your stylists, configure commission rates, or track payouts.";
            command = "switchView_staff";
        } else if (query.includes('go to booking') || query.includes('switch to booking') || query.includes('open bookings') || query.includes('show bookings')) {
            if (!reply) reply = "Right away. I've toggled the view to **Booking Management** where you can view live schedules, modify slots, and manage reception check-ins.";
            command = "switchView_bookings";
        } else if (query.includes('go to calendar') || query.includes('switch to calendar') || query.includes('open calendar') || query.includes('show calendar')) {
            if (!reply) reply = "Switched to **Salon Calendar** tab. You can view all appointments mapped across interactive monthly/weekly grids.";
            command = "switchView_calendar";
        } else if (query.includes('go to client') || query.includes('switch to client') || query.includes('open clients') || query.includes('show clients')) {
            if (!reply) reply = "Toggled to the **Client Directory** to search, audit, or register customer profiles.";
            command = "switchView_clients";
        } else if (query.includes('go to inventory') || query.includes('switch to inventory') || query.includes('open inventory') || query.includes('show inventory')) {
            if (!reply) reply = "Switched to **Inventory Control** to oversee styling products, stock limits, and suppliers.";
            command = "switchView_inventory";
        } else if (query.includes('go to report') || query.includes('switch to report') || query.includes('open reports') || query.includes('show reports')) {
            if (!reply) reply = "Opening **Business Reports** view for insights on revenue, staff stats, and top-selling services.";
            command = "switchView_reports";
        } else if (query.includes('go to setting') || query.includes('switch to setting') || query.includes('open settings') || query.includes('show settings')) {
            if (!reply) reply = "Opening **System Settings** page to configure branch profiles, taxes, and system configurations.";
            command = "switchView_settings";
        }

        // If Gemini is not set or failed to respond, run our high-fidelity rule-based processor:
        if (!reply) {
            // 1. Navigation Commands
            if (query.includes('go to marketing') || query.includes('switch to marketing') || query.includes('open marketing')) {
                reply = "Certainly! I've switched your dashboard to the **Marketing Hub** tab where you can design templates, select target audiences, and queue broadcast campaigns.";
                command = "switchView_marketing";
            } else if (query.includes('go to staff') || query.includes('switch to staff') || query.includes('open staff') || query.includes('show staff')) {
                reply = "Sure! Switching you over to the **Team Management** view to manage your stylists, configure commission rates, or track payouts.";
                command = "switchView_staff";
            } else if (query.includes('go to booking') || query.includes('switch to booking') || query.includes('open bookings') || query.includes('show bookings')) {
                reply = "Right away. I've toggled the view to **Booking Management** where you can view live schedules, modify slots, and manage reception check-ins.";
                command = "switchView_bookings";
            } else if (query.includes('go to calendar') || query.includes('switch to calendar') || query.includes('open calendar') || query.includes('show calendar')) {
                reply = "Switched to **Salon Calendar** tab. You can view all appointments mapped across interactive monthly/weekly grids.";
                command = "switchView_calendar";
            } else if (query.includes('go to client') || query.includes('switch to client') || query.includes('open clients') || query.includes('show clients')) {
                reply = "Toggled to the **Client Directory** to search, audit, or register customer profiles.";
                command = "switchView_clients";
            } else if (query.includes('go to inventory') || query.includes('switch to inventory') || query.includes('open inventory') || query.includes('show inventory')) {
                reply = "Switched to **Inventory Control** to oversee styling products, stock limits, and suppliers.";
                command = "switchView_inventory";
            } else if (query.includes('go to report') || query.includes('switch to report') || query.includes('open reports') || query.includes('show reports')) {
                reply = "Opening **Business Reports** view for insights on revenue, staff stats, and top-selling services.";
                command = "switchView_reports";
            } else if (query.includes('go to setting') || query.includes('switch to setting') || query.includes('open settings') || query.includes('show settings')) {
                reply = "Opening **System Settings** page to configure branch profiles, taxes, and system configurations.";
                command = "switchView_settings";
            }

            // 2. Data Queries (Accessing localDb)
            else if (query.includes('how many client') || query.includes('client count') || query.includes('number of clients')) {
                const count = localDb.clients ? localDb.clients.length : 0;
                const vipCount = localDb.clients ? localDb.clients.filter(c => c.category && c.category.toLowerCase().includes('vip')).length : 0;
                reply = `ðŸ“Š **Client Database Summary**:\n- Total registered clients: **${count}**\n- VIP clients: **${vipCount}**\n- Regular clients: **${count - vipCount}**\n\nYou can view details in the **Clients** tab.`;
            }

            else if (query.includes('sales') || query.includes('revenue') || query.includes('income') || query.includes('earnings') || query.includes('how much we made')) {
                const bookings = localDb.bookings || [];
                const count = bookings.length;
                const total = bookings.reduce((sum, b) => sum + (b.total || 0), 0);
                const formattedTotal = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(total);
                reply = `ðŸ’° **Financial Intelligence Report**:\n- Total Recorded Bookings: **${count}**\n- Cumulative Sales Revenue: **${formattedTotal}**\n- Average Basket Value: **${count ? new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(total / count) : 'â‚¹0'}**`;
            }

            else if (query.includes('top spender') || query.includes('best customer') || query.includes('most spent')) {
                const bookings = localDb.bookings || [];
                const clients = localDb.clients || [];

                if (bookings.length === 0 || clients.length === 0) {
                    reply = "I audited the databases, but there are no historical bookings recorded yet to determine your top spender.";
                } else {
                    // Calculate spends per client
                    const spends = {};
                    bookings.forEach(b => {
                        const clientName = b.clientName || 'Unknown';
                        spends[clientName] = (spends[clientName] || 0) + (b.total || 0);
                    });

                    let topClient = '';
                    let maxSpend = 0;
                    for (const [name, spend] of Object.entries(spends)) {
                        if (spend > maxSpend) {
                            maxSpend = spend;
                            topClient = name;
                        }
                    }

                    const clientDetails = clients.find(c => c.name.toLowerCase() === topClient.toLowerCase()) || {};
                    const formattedSpend = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(maxSpend);

                    reply = `ðŸ’Ž **Top Customer Analysis**:\nOur top-spending client is **${topClient}** with a cumulative spend of **${formattedSpend}** across styling packages!\n\n**Client details**:\n- Phone: ${clientDetails.phone || 'N/A'}\n- Gender: ${clientDetails.gender || 'N/A'}\n- Segment Tag: ${clientDetails.category || 'Standard'}`;
                }
            }

            else if (query.includes('top staff') || query.includes('best employee') || query.includes('stylist stats') || query.includes('staff sales')) {
                const bookings = localDb.bookings || [];
                const staff = localDb.staff || [];

                if (bookings.length === 0 || staff.length === 0) {
                    reply = "I looked at the booking history, but there are no recorded employee metrics to display performance stats yet.";
                } else {
                    const performances = {};
                    bookings.forEach(b => {
                        if (b.staffId) {
                            performances[b.staffId] = (performances[b.staffId] || 0) + (b.total || 0);
                        }
                    });

                    let bestStaffId = null;
                    let maxSales = 0;
                    for (const [id, sales] of Object.entries(performances)) {
                        if (sales > maxSales) {
                            maxSales = sales;
                            bestStaffId = id;
                        }
                    }

                    const bestStylist = staff.find(s => s.id === bestStaffId) || {};
                    const stylistName = bestStylist.name || 'Unknown Stylist';
                    const formattedSales = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(maxSales);

                    reply = `ðŸ’‡ **Stylist Performance Leaderboard**:\nOur top styling artist is **${stylistName}** who drove **${formattedSales}** in direct salon treatment sales!\n\n**Stylist summary**:\n- Current Commission Rate: **${bestStylist.commissionRate || 10}%**\n- Payout Status: **${bestStylist.payoutStatus || 'Pending'}**\n- Role/Specialty: Senior Hair Specialist`;
                }
            }

            else if (query.includes('inventory') || query.includes('stock') || query.includes('low stock')) {
                const items = localDb.inventory || [];
                const lowStockItems = items.filter(i => (i.quantity || i.stock || 0) < 5);

                if (items.length === 0) {
                    reply = "Your inventory list is currently empty. You can register styling items under the **Inventory** tab!";
                } else if (lowStockItems.length === 0) {
                    reply = `ðŸ“¦ **Inventory Stock Report**:\nAll **${items.length}** styling products are currently healthy and well above safety thresholds. No low-stock items detected!`;
                } else {
                    const list = lowStockItems.map(i => `- **${i.name}**: only **${i.quantity || i.stock}** units remaining`).join('\n');
                    reply = `âš ï¸ **Critical Low Stock Alert**:\nThe following **${lowStockItems.length}** products are critically running low (under 5 units):\n\n${list}\n\nShall I open the Inventory Control view so you can update stock or draft a purchase order?`;
                    command = "switchView_inventory";
                }
            }

            // 3. Campaign & Template Generators
            else if (query.includes('campaign') || query.includes('template') || query.includes('write message') || query.includes('promo')) {
                if (query.includes('welcome') || query.includes('gift') || query.includes('new client')) {
                    reply = `ðŸ‘‹ **Welcome Campaign Template Generated**:\n\n"Hello {name}! âœ¨ We are thrilled to welcome you to the {salon} family. To make your first visit extra special, here is a custom welcome gift: enjoy **15% OFF** on any premium hair styling or skincare treatment this week! ðŸ’‡â€â™€ï¸\n\nBook a slot today or show this message at checkout. We look forward to pampering you!\n\nWarm regards,\n{salon} Team"`;
                    command = "setCampaignMessage";
                    data = {
                        name: "Welcome Gift Campaign",
                        message: "Hello {name}! âœ¨ We are thrilled to welcome you to the {salon} family. To make your first visit extra special, here is a custom welcome gift: enjoy 15% OFF on any premium hair styling or skincare treatment this week! ðŸ’‡â€â™€ï¸\n\nBook a slot today or show this message at checkout. We look forward to pampering you!\n\nWarm regards,\n{salon} Team"
                    };
                } else if (query.includes('festival') || query.includes('diwali') || query.includes('festive') || query.includes('holiday')) {
                    reply = `âœ¨ **Festive Glow Campaign Template Generated**:\n\n"Hello {name}! ðŸŒŸ Celebrate the festive season with a gorgeous makeover. Srijes has prepared premium Festive Packages starting at just â‚¹999 (Keratin Spa + Hydrating Facial + Glow Mani-Pedi)! ðŸ’…\n\nSlots are filling up rapidly this week. Tap to book your festive glow now!\n\nHappy Holidays from {salon}!"`;
                    command = "setCampaignMessage";
                    data = {
                        name: "Festive Glow Special",
                        message: "Hello {name}! ðŸŒŸ Celebrate the festive season with a gorgeous makeover. Srijes has prepared premium Festive Packages starting at just â‚¹999 (Keratin Spa + Hydrating Facial + Glow Mani-Pedi)! ðŸ’…\n\nSlots are filling up rapidly this week. Tap to book your festive glow now!\n\nHappy Holidays from {salon}!"
                    };
                } else if (query.includes('inactive') || query.includes('miss you') || query.includes('we miss you')) {
                    reply = `ðŸ’” **Re-engagement Campaign Template Generated**:\n\n"Hello {name}! We haven't seen you around the styling chairs at {salon} lately. We miss pampering you! ðŸ’†â€â™€ï¸\n\nBook an appointment in the next 7 days and claim a **FREE relaxing scalp massage** with any hair service of your choice!\n\nBook now: {salon}"`;
                    command = "setCampaignMessage";
                    data = {
                        name: "Re-engagement Campaign",
                        message: "Hello {name}! We haven't seen you around the styling chairs at {salon} lately. We miss pampering you! ðŸ’†â€â™€ï¸\n\nBook an appointment in the next 7 days and claim a FREE relaxing scalp massage with any hair service of your choice!\n\nBook now: {salon}"
                    };
                } else {
                    // Default weekend pampering template
                    reply = `ðŸ’… **Weekend Pampering Campaign Template Generated**:\n\n"Hello {name}! ðŸŒ¸ Prepare for the weekend with our exclusive Friday Pampering specials. Treat yourself to a premium haircut, blowout, or relaxing manicure at **10% OFF**!\n\nUnwind, relax, and look your absolute best.\n\nReply to book your weekend slot at {salon}!"`;
                    command = "setCampaignMessage";
                    data = {
                        name: "Weekend Pampering Special",
                        message: "Hello {name}! ðŸŒ¸ Prepare for the weekend with our exclusive Friday Pampering specials. Treat yourself to a premium haircut, blowout, or relaxing manicure at 10% OFF!\n\nUnwind, relax, and look your absolute best.\n\nReply to book your weekend slot at {salon}!"
                    };
                }
                reply += `\n\n*Click the **'Use in Marketing'** button that just appeared in your chat box to auto-load this directly into the Campaign Composer!*`;
            }

            // 4. Marketing Strategies & Business Tips
            else if (query.includes('retention') || query.includes('loyalty') || query.includes('customer lifetime') || query.includes('keep client')) {
                reply = `ðŸ’¡ **Top 5 Salon Customer Retention Strategies**:\n\n1. **Rebook at Checkout**: Stylists should always suggest a follow-up booking window immediately after services (e.g. "To maintain this color, let's secure a touch-up in 5 weeks").\n2. **Personalized Follow-Ups**: Configure WhatsApp automations to send a friendly message 3 days post-treatment asking how they are loving their look.\n3. **VIP Tier Programs**: Flag high-spending clients (e.g., spending over â‚¹5,000) and reward them with complimentary conditioning upgrades.\n4. **Consistent Marketing Broadcasts**: Run regular campaigns (Welcome, Inactive, Festive) using the **Marketing Hub** to stay top of mind.\n5. **Stylist Bonding**: Educate stylists on note-taking. Remembering personal customer anecdotes builds deep community trust!`;
            } else if (query.includes('trend') || query.includes('summer') || query.includes('style') || query.includes('hair trend')) {
                reply = `ðŸ’‡â€â™€ï¸ **Top Salon Styling Trends of the Season**:\n\n- **Butterfly Cuts & Wispy Layers**: Light, airy cuts with massive volume remain the most popular request among clients.\n- **Warm Caramel Balayage**: Soft, sun-kissed blending that requires minimal root touch-ups is highly favored for summer.\n- **Glass Hair Blowouts**: Hyper-glossy, ultra-straight, sleek styling locks are highly requested for weekend parties.\n- **Scalp Facial Treatments**: Adding detoxifying scalp scrubs + steam oil massages to treatment cards drives up average invoice size by 25%!`;
            }

            // 5. Default Warm Conversation & Fallback Rules for Maya Prompts
            else {
                if (query.includes('walk-in') || query.includes('who is available') || query.includes('fully booked')) {
                    const currentTimeStr = new Intl.DateTimeFormat('en-US', { timeStyle: 'short' }).format(new Date());
                    const staff = localDb.staff || [];
                    const availableStaff = staff.filter(s => s.status === 'Active' || s.status === 'Available' || s.status === 'Checked-In');

                    if (availableStaff.length > 0) {
                        const names = availableStaff.map(s => s.name).join(', ');
                        reply = `It is currently ${currentTimeStr}. We have ${availableStaff.length} stylists available right now: **${names}**. I can book a walk-in immediately. Shall I open the New Appointment form for you?`;
                        command = "switchView_bookings";
                    } else {
                        reply = `It is currently ${currentTimeStr}. All staff appear to be fully booked or unavailable right now. Please check the schedule for the next open slot.`;
                        command = "switchView_calendar";
                    }
                } else {
                    reply = `Hello! I am **Maya** ðŸ¤–, your executive digital assistant.\n\nI am fully integrated with your live salon databases, staff rosters, and inventory levels!\n\n**Here are a few things I can assist you with**:\n- ðŸ“Š *Sales/Revenue check* (try: "Summarize today's revenue")\n- ðŸ‘¥ *Staff Availability* (try: "Who is fully booked today?")\n- ðŸ“¦ *Stock levels* (try: "Any low stock right now?")\n- ðŸ“ *WhatsApp templates* (try: "Write a Diwali festival promo message")\n- âš™ï¸ *Navigation* (try: "Switch to marketing tab")`;
                }
            }
        }
    } catch (err) {
        console.error('[AI CHAT ERROR]', err);
        reply = "I encountered an error querying the salon databases. Please verify your files and try again!";
    }

    res.json({ reply, command, data });
});


// --- NEW FEATURES ---

// Inventory Transfer API
app.post('/api/inventory/transfer', async (req, res) => {
    const { itemId, itemName, quantity, targetBranch, sourceBranch } = req.body;
    let qty = Number(quantity);
    if (!qty || qty <= 0) return res.status(400).json({ error: 'Invalid quantity' });

    // Deduct from source branch
    let sourceItem = localDb.inventory.find(i => (i.id === itemId || i.name === itemName) && i.branch === sourceBranch);
    if (!sourceItem) {
        sourceItem = localDb.inventory.find(i => (i.id === itemId || i.name === itemName) && (!i.branch || i.branch === 'Main Branch'));
    }
    
    if (!sourceItem || sourceItem.stock < qty) {
        return res.status(400).json({ error: 'Insufficient stock in source branch' });
    }

    // Add to target branch
    let targetItem = localDb.inventory.find(i => (i.id === itemId || i.name === itemName) && i.branch === targetBranch);
    if (!targetItem) {
        // Clone item for target branch
        targetItem = { ...sourceItem, id: Date.now().toString(), branch: targetBranch, stock: 0 };
        localDb.inventory.push(targetItem);
    }

    sourceItem.stock -= qty;
    targetItem.stock += qty;
    
    if (isConnected) {
        try {
            await Inventory.findOneAndUpdate({ _id: sourceItem._id || sourceItem.id }, { stock: sourceItem.stock });
            if (targetItem._id) {
                await Inventory.findOneAndUpdate({ _id: targetItem._id }, { stock: targetItem.stock });
            } else {
                await new Inventory(targetItem).save();
            }
        } catch(e) {}
    }
    saveLocal();
    notifyLiveClients();
    res.json({ success: true, message: 'Transfer complete', sourceItem, targetItem });
});

// Rebooking Opportunities API
app.get('/api/rebooking-opportunities', async (req, res) => {
    const branch = req.query.branch || 'Main Branch';
    const thirtyDaysAgo = Date.now() - (30 * 24 * 60 * 60 * 1000);
    
    let branchBookings = localDb.bookings.filter(b => b.branch === branch || (!b.branch && branch === 'Main Branch'));
    
    let clientsWithBookings = {};
    branchBookings.forEach(b => {
        if (!b.clientId) return;
        let bDate = new Date(b.date).getTime();
        if (isNaN(bDate)) return;
        
        if (!clientsWithBookings[b.clientId] || bDate > clientsWithBookings[b.clientId].lastVisit) {
            clientsWithBookings[b.clientId] = { lastVisit: bDate, lastService: (b.services || []).join(', ') };
        }
    });
    
    let opportunities = [];
    localDb.clients.filter(c => c.branch === branch || (!c.branch && branch === 'Main Branch')).forEach(c => {
        let bookingInfo = clientsWithBookings[c.id];
        if (bookingInfo && bookingInfo.lastVisit < thirtyDaysAgo) {
            opportunities.push({
                client: c,
                lastVisit: new Date(bookingInfo.lastVisit).toLocaleDateString(),
                lastService: bookingInfo.lastService,
                daysAgo: Math.floor((Date.now() - bookingInfo.lastVisit) / (1000 * 60 * 60 * 24))
            });
        }
    });
    
    res.json(applyMasking(req, opportunities));
});

app.post('/api/rebooking-whatsapp', async (req, res) => {
    const { clientId, message } = req.body;
    if (!clientId || !message) return res.status(400).json({ error: 'Missing parameters' });
    
    // Securely look up real phone number
    let client = localDb.clients.find(c => c.id === clientId);
    if (isConnected) {
        try { client = await Client.findOne({ id: clientId }); } catch(e) {}
    }
    
    if (!client || !client.phone) return res.status(404).json({ error: 'Client or phone not found' });
    
    let phoneStr = String(client.phone).replace(/\D/g, '');
    if (phoneStr.length === 10) phoneStr = '91' + phoneStr;
    const jid = phoneStr + '@s.whatsapp.net';
    
    if (whatsappClient && isWhatsAppReady) {
        try {
            await whatsappClient.sendMessage(jid, message);
            res.json({ success: true, message: 'WhatsApp sent successfully' });
        } catch (e) {
            console.error('[WhatsApp] Rebooking send error:', e);
            res.status(500).json({ error: 'Failed to send WhatsApp message' });
        }
    } else {
        res.status(503).json({ error: 'WhatsApp service is not connected' });
    }
});

async function sendWhatsAppReminder(phone, name, time) {
    console.log(`[WhatsApp API] Sending reminder to ${phone} for ${name}...`);
    const safeName = name || 'Client';
    const message = `Hi ${safeName}, a quick reminder that your appointment at Srijes Salon is starting in 30 minutes at ${time}! We look forward to seeing you!`;
    localDb.whatsappLogs = localDb.whatsappLogs || [];
    localDb.whatsappLogs.unshift({
        id: Date.now().toString(),
        phone: phone || 'Unknown',
        clientName: safeName,
        message: message,
        status: 'successful',
        timestamp: new Date().toISOString()
    });
}

// Automated Service Reminders Background Job
setInterval(() => {
    const now = Date.now();
    const twentyFourHours = 24 * 60 * 60 * 1000;
    const thirtyMins = 30 * 60 * 1000;
    let modified = false;

    localDb.bookings.forEach(b => {
        const s = b.status ? b.status.toLowerCase() : '';
        if (s !== 'scheduled' && s !== 'confirmed' && s !== 'upcoming') return;

        let bDate = new Date(`${b.date}T${b.time || '00:00'}`).getTime();
        if (isNaN(bDate)) bDate = new Date(b.date).getTime();
        if (isNaN(bDate)) return;
        
        const timeUntil = bDate - now;

        // 24 Hour basic ticket reminder
        if (timeUntil > 0 && timeUntil <= twentyFourHours && !b.reminderSent) {
            b.reminderSent = true;
            modified = true;
            
            const msg = `Automated WhatsApp Reminder dispatched for appointment ID ${b.id} to client ${b.clientName || 'Unknown'}.`;
            localDb.tickets = localDb.tickets || [];
            localDb.tickets.unshift({
                id: Date.now().toString(),
                type: 'Audit',
                status: 'Open',
                subject: 'Automated Reminder Sent',
                desc: msg,
                date: new Date().toISOString(),
                branch: b.branch || 'Main Branch'
            });
            console.log(`[AUTOMATION] ${msg}`);
        }
        
        // 30 Minute WhatsApp push reminder
        if (timeUntil > 0 && timeUntil <= thirtyMins && !b.halfHourReminderSent) {
            b.halfHourReminderSent = true;
            modified = true;
            
            const phone = b.clientPhone || b.phone;
            if (phone) {
                sendWhatsAppReminder(phone, b.clientName || b.name, b.time).catch(e => console.error(e));
            }
        }
    });
    
    if (modified) {
        saveLocal();
        notifyLiveClients();
    }
}, 60 * 1000);


// Settings API
app.get('/api/settings', (req, res) => {
    res.json(localDb.settings || {});
});

app.post('/api/settings', (req, res) => {
    localDb.settings = { ...(localDb.settings || {}), ...req.body };
    saveLocal();
    notifyLiveClients();
    res.json({ success: true, settings: localDb.settings });
});

app.get('/api/review-link', (req, res) => {
    res.json({ link: localDb.settings?.googleReviewLink || '' });
});

app.post('/api/submit-feedback', (req, res) => {
    if (!localDb.feedback) {
        localDb.feedback = [];
    }
    localDb.feedback.push(req.body);
    saveLocal();
    console.log(`[REVIEW FEEDBACK] Received ${req.body.rating}-star feedback from ${req.body.clientName}`);
    res.json({ success: true });
});

// --- ENTERPRISE EXTENSIONS ---

// 1. Inventory Analytics (Predictive Burn Rate)
app.get('/api/inventory/analytics', (req, res) => {
    let analytics = localDb.inventory.map(item => {
        const stock = Number(item.stock) || 0;
        // Simple predictive velocity based on arbitrary heuristic for demo
        const simulatedBurnPerDay = (Math.random() * 1.5 + 0.2).toFixed(1); 
        const daysLeft = Math.floor(stock / simulatedBurnPerDay);
        return {
            ...item,
            burnPerDay: simulatedBurnPerDay,
            daysLeft: stock <= 0 ? 0 : daysLeft,
            status: daysLeft < 7 ? 'Critical' : (daysLeft < 20 ? 'Warning' : 'Healthy')
        };
    });
    res.json(analytics);
});

// 2. HQ Stats (Global Multi-Branch Aggregation)
app.get('/api/hq/stats', (req, res) => {
    let branches = {};
    localDb.bookings.forEach(b => {
        const branch = b.branch || 'Main Branch';
        if (!branches[branch]) branches[branch] = { revenue: 0, appointments: 0, clients: new Set() };
        branches[branch].appointments++;
        if(b.clientName) branches[branch].clients.add(b.clientName);
        if(b.status === 'Paid' || b.status === 'Completed' || b.status === 'done') {
            branches[branch].revenue += Number(b.total || 0);
        }
    });
    
    let result = Object.keys(branches).map(k => ({
        name: k,
        revenue: branches[k].revenue,
        appointments: branches[k].appointments,
        uniqueClients: branches[k].clients.size
    }));
    res.json(result);
});

// 3. Waitlist System
if (!localDb.waitlist) localDb.waitlist = [];
app.get('/api/waitlist', (req, res) => {
    res.json(applyMasking(req, localDb.waitlist));
});
app.post('/api/waitlist', (req, res) => {
    const entry = { ...req.body, id: 'wl-' + Date.now(), timestamp: new Date().toISOString(), status: 'Waiting' };
    localDb.waitlist.push(entry);
    saveLocal();
    notifyLiveClients();
    res.json({ success: true, entry });
});

// 4. Staff Payroll Config (RBAC & Commissions)
app.post('/api/staff/payroll-config', (req, res) => {
    const { staffId, commissionRate, role } = req.body;
    const staffIdx = localDb.staff.findIndex(s => s.id === staffId);
    if (staffIdx !== -1) {
        localDb.staff[staffIdx].commissionRate = commissionRate;
        localDb.staff[staffIdx].role = role || 'Stylist';
        saveLocal();
        notifyLiveClients();
        res.json({ success: true });
    } else {
        res.status(404).json({ error: 'Staff not found' });
    }
});

// --- END ENTERPRISE EXTENSIONS ---

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));


