const fs = require('fs');
let html = fs.readFileSync('medhika-complete-module.html', 'utf8');

// 1. Change to async
html = html.replace('function showSimulatedReceipt(booking) {', 'async function showSimulatedReceipt(booking) {');

// 2. Insert fetch logic
const tryBlockStart = "            try {\n                let modal = document.getElementById('simulated-receipt-modal');";
const newTryBlockStart = `            try {
                // Fetch dynamic bill advertisement settings
                let adConfig = null;
                try {
                    const res = await fetch(\`\${API_URL}/marketing/bill-ad?t=\${Date.now()}\`);
                    if (res.ok) {
                        adConfig = await res.json();
                    }
                } catch(e) { console.error('Failed to fetch bill ad settings', e); }

                let modal = document.getElementById('simulated-receipt-modal');`;
html = html.replace(tryBlockStart, newTryBlockStart);

// 3. Replace the static advertisement block with dynamic template literal
const adStartMarker = '<!-- Advertisement Box -->';
const adEndMarker = '<!-- Footer -->';

const startIndex = html.indexOf(adStartMarker);
const endIndex = html.indexOf(adEndMarker);

if (startIndex !== -1 && endIndex !== -1) {
    const dynamicAdBlock = `<!-- Advertisement Box -->
                                \${(adConfig && adConfig.enabled !== false && adConfig.enabled !== undefined && String(adConfig.enabled) !== 'false') ? \`
                                <div style="border-radius:10px; overflow:hidden; background:linear-gradient(to right, #0f766e, #134e4a); color:#fff; position:relative; display:flex; margin-bottom:20px; box-shadow: 0 10px 20px rgba(15, 118, 110, 0.15);">
                                    <div style="padding: 20px 25px; flex: 1; z-index: 2;">
                                        <div style="font-size:10px; font-weight:800; letter-spacing:1.5px; color:#5eead4; margin-bottom:8px; text-transform:uppercase;">Exclusive Offer</div>
                                        <h3 style="margin:0 0 6px 0; font-size:20px; font-weight:800; color:#fff; line-height:1.2;">
                                            \${adConfig.title || 'Treat Your Hair to'}<br>
                                            <span style="color:#fde047;">\${adConfig.subtitle || 'ONION HAIR SPA'}</span>
                                        </h3>
                                        <p style="font-size:12px; color:#ccfbf1; margin:0 0 15px 0; font-weight:400; max-width:200px;">
                                            \${adConfig.description || 'Combat hair fall and strengthen your roots with our premium treatment.'}
                                        </p>
                                        <div style="display:flex; align-items:center; gap:12px;">
                                            <div style="background:#fde047; color:#064e3b; padding:6px 12px; border-radius:6px; font-size:14px; font-weight:800;">
                                                \${adConfig.discount || '10% OFF'}
                                            </div>
                                            <div style="font-size:11px; color:#ccfbf1; font-weight:500;">\${adConfig.discountLabel || 'Show this bill to claim'}</div>
                                        </div>
                                    </div>
                                    
                                    <div style="position:relative; width: 140px; display:flex; align-items:center; justify-content:center; background:#115e59; padding: 15px;">
                                        <!-- Product Image -->
                                        <img src="\${adConfig.imageUrl || './uploads/onion-spa-ad.png'}" style="max-width:110px; max-height:130px; object-fit:contain; filter: drop-shadow(0 10px 15px rgba(0,0,0,0.3)); z-index:2;">
                                    </div>

                                    <div style="width: 120px; background:#fff; padding:15px; display:flex; flex-direction:column; align-items:center; justify-content:center; border-left:1px dashed #cbd5e1;">
                                        <div style="font-size:9px; font-weight:800; color:#64748b; margin-bottom:8px; letter-spacing:0.5px; text-transform:uppercase; text-align:center;">Scan / Tap<br>To Book</div>
                                        <img src="./uploads/srijes-salon-poster.png" style="width:50px; height:50px; object-fit:cover; margin-bottom:8px; border-radius:6px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
                                        <div style="display:flex; align-items:center; justify-content:center; gap:4px; font-size:9px; font-weight:700; color:#25D366; margin-bottom:4px; background:#f0fdf4; padding:4px 8px; border-radius:12px;">
                                            <i class="fab fa-whatsapp" style="font-size:10px;"></i> Book Now
                                        </div>
                                        <div style="font-size:11px; font-weight:800; color:#334155;">+91 98765 43210</div>
                                    </div>
                                </div>
                                \` : ''}

                                `;
    
    html = html.substring(0, startIndex) + dynamicAdBlock + html.substring(endIndex);
    fs.writeFileSync('medhika-complete-module.html', html, 'utf8');
    console.log('Successfully injected dynamic advertisement logic.');
} else {
    console.log('Advertisement block not found');
}
