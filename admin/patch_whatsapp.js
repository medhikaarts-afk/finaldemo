const fs = require('fs');
let data = fs.readFileSync('medhika-complete-module.html', 'utf8');

data = data.replace(
`            const newWin = window.open(waUrl, '_blank');
            if (!newWin || newWin.closed || typeof newWin.closed === 'undefined') {
                setReceiptStatus('⚠️ Popup blocked! Please click "Send Bill" manually.', 'error');
                showToast('Popup blocked. Please click the button to open WhatsApp.', 'error');
                if (btn) { btn.disabled = false; btn.style.opacity = '1'; btn.innerHTML = 'Send Bill as Image'; }
                return;
            }`,
`            const newWin = window.open(waUrl, '_blank');
            if (!newWin || newWin.closed || typeof newWin.closed === 'undefined') {
                setReceiptStatus('⚠️ Popup blocked! Click the button again to open WhatsApp.', 'error');
                showToast('Popup blocked! Please click the button again.', 'error');
                if (btn) { 
                    btn.disabled = false; 
                    btn.style.opacity = '1'; 
                    btn.innerHTML = 'Open WhatsApp Web';
                    // Re-bind to a synchronous call so it bypasses popup blockers
                    btn.onclick = function() { window.open(waUrl, '_blank'); };
                }
                return;
            }`
);

fs.writeFileSync('medhika-complete-module.html', data);
console.log('Patched popup fallback');
