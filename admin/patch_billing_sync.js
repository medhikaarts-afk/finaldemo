const fs = require('fs');
let data = fs.readFileSync('medhika-complete-module.html', 'utf8');
const lines = data.split('\n');

// 1. Remove POS invoices from Bookings view
for (let i = 10600; i < 10650; i++) {
    if (lines[i] && lines[i].includes('let filteredBookings = cachedBookings;')) {
        lines[i] = lines[i].replace('let filteredBookings = cachedBookings;', 'let filteredBookings = cachedBookings.filter(b => !b.isPOSInvoice);');
        console.log('Patched renderBookingsView');
        break;
    }
}

// 2. Add POS invoices and Paid bookings to Appointment Billing view
for (let i = 6670; i < 6700; i++) {
    if (lines[i] && lines[i].includes(".filter(b => b.status === 'Completed' || b.status === 'Ongoing' || b.status === 'Upcoming')")) {
        lines[i] = lines[i].replace(".filter(b => b.status === 'Completed' || b.status === 'Ongoing' || b.status === 'Upcoming')", 
                                    ".filter(b => b.isPOSInvoice || b.status === 'Completed' || b.status === 'Ongoing' || b.status === 'Upcoming' || b.status === 'Paid')");
        
        // update the status mapping on the next lines
        for(let j=i; j<i+15; j++) {
            if(lines[j].includes("status: b.status === 'Completed' ? 'Pending Bill' : (b.status === 'Upcoming' ? 'Scheduled' : b.status),")) {
                lines[j] = lines[j].replace("status: b.status === 'Completed' ? 'Pending Bill' : (b.status === 'Upcoming' ? 'Scheduled' : b.status),", 
                                            "status: b.isPOSInvoice ? 'Billed' : (b.status === 'Completed' ? 'Pending Bill' : (b.status === 'Upcoming' ? 'Scheduled' : b.status)),");
                break;
            }
        }
        console.log('Patched createAppointmentBillingSession');
        break;
    }
}

fs.writeFileSync('medhika-complete-module.html', lines.join('\n'));
