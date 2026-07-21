const fs = require('fs');
let html = fs.readFileSync('medhika-complete-module.html', 'utf8');

// Patch 1: Add the VIP Clients button
const pillSearch = `<div class="tab-pill" onclick="setClientFilter('new')" id="pill-new"
                                    style="padding:6px 16px; font-size:12px; font-weight:700; cursor:pointer; border-radius:8px;">
                                    New Only</div>`;
const pillReplace = `<div class="tab-pill" onclick="setClientFilter('new')" id="pill-new"
                                    style="padding:6px 16px; font-size:12px; font-weight:700; cursor:pointer; border-radius:8px;">
                                    New Only</div>
                                <div class="tab-pill" onclick="setClientFilter('vip')" id="pill-vip"
                                    style="padding:6px 16px; font-size:12px; font-weight:700; cursor:pointer; border-radius:8px; display: flex; align-items: center; gap: 6px;">
                                    VIP <span style="font-size:10px;">👑</span></div>`;
if (html.includes(pillSearch)) {
    html = html.replace(pillSearch, pillReplace);
    console.log('Patched pills HTML');
} else {
    console.log('Failed to patch pills HTML - trying generic search');
    const genericPillSearch = `New Only</div>`;
    if (html.includes(genericPillSearch)) {
        html = html.replace(genericPillSearch, `New Only</div>\n                                <div class="tab-pill" onclick="setClientFilter('vip')" id="pill-vip" style="padding:6px 16px; font-size:12px; font-weight:700; cursor:pointer; border-radius:8px; display: flex; align-items: center; gap: 6px;">VIP <span style="font-size:10px;">👑</span></div>`);
        console.log('Patched pills HTML using generic search');
    }
}

// Patch 2: Add logic to renderClientsView
const filterLogicSearch = `// Update UI tabs and Title`;
const filterLogicReplace = `// Apply 'VIP' Filter
            if (currentClientFilter === 'vip') {
                filtered = filtered.filter(c => c.vip);
            }

            // Update UI tabs and Title`;
if (html.includes(filterLogicSearch)) {
    html = html.replace(filterLogicSearch, filterLogicReplace);
    console.log('Patched filter logic');
}

// Patch 3: Update title logic
const titleLogicSearch = `if (titleEl) titleEl.textContent = currentClientFilter === 'new' ? 'Recently Joined Clients' : 'Client Directory';`;
const titleLogicReplace = `if (titleEl) {
                if (currentClientFilter === 'new') titleEl.textContent = 'Recently Joined Clients';
                else if (currentClientFilter === 'vip') titleEl.textContent = 'VIP Clients 👑';
                else titleEl.textContent = 'Client Directory';
            }`;
if (html.includes(titleLogicSearch)) {
    html = html.replace(titleLogicSearch, titleLogicReplace);
    console.log('Patched title logic');
}

fs.writeFileSync('medhika-complete-module.html', html);
console.log('Done');
