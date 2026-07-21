const fs = require('fs');
let code = fs.readFileSync('Srijes_booking_module.html', 'utf8');

const startIdx = code.indexOf('async function sendWhatsApp(isAuto = false) {');
const endIdx = code.indexOf('async function fetchAIInsight() {');

if (startIdx !== -1 && endIdx !== -1) {
    const newSendWhatsApp = `async function sendWhatsApp(isAuto = false) {
      const client = state.client ? CLIENTS.find(c => c.id === state.client) : null;
      const name = client ? client.name : (state.clientQuery || 'Guest');
      let phone = client ? client.phone : (state.clientPhone || '');

      // If phone is missing and NOT auto, prompt for it
      if (!phone || phone.trim() === '') {
        if (isAuto) return; // Skip prompt on auto-trigger
        phone = prompt("Enter Client's WhatsApp number (10 digits):");
        if (!phone) return;
        state.clientPhone = phone;
      }

      let cleanPhone = String(phone).replace(/\\D/g, '');
      if (cleanPhone.startsWith('0')) cleanPhone = cleanPhone.substring(1);
      if (cleanPhone.length === 10) cleanPhone = '91' + cleanPhone;

      const svcs = state.selectedServices.map(id => {
        const s = SERVICES.find(x => String(x.id) === String(id));
        return s ? s.name : 'Service';
      }).join(', ');

      const dateStr = state.selectedDate ? fmtFull(state.selectedDate) : '';
      const timeStr = state.selectedTime ? format12h(state.selectedTime) : '';
      const bookingId = state.bookingId || genId();
      const titleStr = state.selectedGender === 'female' ? 'Miss' : 'Mr';
      
      try {
        // Fetch Welcome Image Settings
        const welcomeRes = await fetch(\`\${API_URL}/marketing/bill-ad\`);
        let welcomeData = {};
        if (welcomeRes.ok) {
           welcomeData = await welcomeRes.json();
        }
        
        let promoText = '';
        if (welcomeData.enabled) {
            promoText = \`\\n\\n🌟 *\${welcomeData.title || ''}*\\n\${welcomeData.description || ''}\`;
        }
        
        const rawMessage = \`*Srijes Booking*\\n--------------------------\\n*Hello \${titleStr}. \${name}*,\\n\\nYour booking for *\${svcs}* is confirmed!\\n\\n📅 *Date:* \${dateStr}\\n⏰ *Time:* \${timeStr}\\n🔖 *Booking ID:* \${bookingId}\\n\\n_Thank you for choosing Srijes!_\${promoText}\`;

        let mediaUrl = '';
        if (welcomeData.enabled && welcomeData.imageEnabled && welcomeData.imageUrl) {
           mediaUrl = welcomeData.imageUrl;
           if(mediaUrl.startsWith('./')) {
             mediaUrl = API_URL.replace('/api', '') + mediaUrl.substring(1);
           } else if (!mediaUrl.startsWith('http')) {
             mediaUrl = API_URL.replace('/api', '') + (mediaUrl.startsWith('/') ? mediaUrl : '/' + mediaUrl);
           }
        }

        const payload = {
          recipients: [cleanPhone],
          message: rawMessage,
          mediaUrl: mediaUrl || undefined
        };
        const response = await fetch(\`\${API_URL}/whatsapp/send-direct-bulk\`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        
        if (response.ok) {
           if (!isAuto) alert("WhatsApp Confirmation Sent!");
        } else {
           if (!isAuto) alert("Failed to send WhatsApp confirmation via server.");
        }
      } catch(err) {
        if (!isAuto) alert("Error sending WhatsApp: " + err.message);
      }
    }

    `;
    code = code.substring(0, startIdx) + newSendWhatsApp + code.substring(endIdx);
    fs.writeFileSync('Srijes_booking_module.html', code);
    console.log("Successfully updated sendWhatsApp in Srijes_booking_module.html");
} else {
    console.log("Could not find sendWhatsApp block.");
}
