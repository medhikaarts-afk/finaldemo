const fs = require('fs');
let data = fs.readFileSync('medhika-complete-module.html', 'utf8');

// We need to patch sendReceiptWhatsApp's window.open logic
data = data.replace(/const waUrl = 'https:\/\/wa\.me\/' \+ cleanPhone;\s*window\.open\(waUrl, '_blank'\);/g, 
`const waUrl = 'https://wa.me/' + cleanPhone;
            const newWin = window.open(waUrl, '_blank');
            if (!newWin || newWin.closed || typeof newWin.closed === 'undefined') {
                setReceiptStatus('⚠️ Popup blocked! Please click "Send Bill" manually.', 'error');
                showToast('Popup blocked. Please click the button to open WhatsApp.', 'error');
                if (btn) { btn.disabled = false; btn.style.opacity = '1'; btn.innerHTML = 'Send Bill as Image'; }
                return;
            }`);

fs.writeFileSync('medhika-complete-module.html', data);
console.log('Patched window.open');
