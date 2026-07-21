const fs = require('fs');
let data = fs.readFileSync('medhika-complete-module.html', 'utf8');

// 1. Bill Button color
data = data.replace('font-size: 10px; background: var(--primary-bg); color: var(--primary); border: none;', 'font-size: 10px; background: var(--success-bg); color: var(--success); border: none;');

// 2. Auto-send WhatsApp
if (!data.includes('Added auto-send')) {
    data = data.replace(/<div id="receipt-send-status"[\s\S]*?<\/div>\s*<\/div>\s*`;/m, match => {
        return match + `
            const phoneInput = document.getElementById('receipt-phone-input');
            if (phoneInput && phoneInput.value.trim() !== '') {
                setTimeout(() => {
                    const sendBtn = document.getElementById('send-whatsapp-btn');
                    if (sendBtn) sendBtn.click();
                }, 500);
            } // Added auto-send`;
    });
}

fs.writeFileSync('medhika-complete-module.html', data);
console.log('Regex patch applied');
