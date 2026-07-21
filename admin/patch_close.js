const fs = require('fs');

let html = fs.readFileSync('srijes-complete-module.html', 'utf8');

// 1. Add close function
const oldScriptStart = `    <script>
        // Opening amount and banner slider logic`;

const newScriptStart = `    <script>
        function closeOpeningAmountModal() {
            document.getElementById('opening-amount-modal').style.display = 'none';
            if (window.editingSpecificDayKey) {
                window.editingSpecificDayKey = null;
                document.getElementById('view-opening-amount-modal').style.display = 'flex';
            }
        }
        // Opening amount and banner slider logic`;

if (html.includes(oldScriptStart)) {
    html = html.replace(oldScriptStart, newScriptStart);
    console.log("Added closeOpeningAmountModal function.");
} else {
    console.log("Could not find script start.");
}

// 2. Add button to HTML
const oldModalDiv = `<div class="card" style="width: 400px; padding: 28px; display: flex; flex-direction: column; gap: 16px; animation: slideDown 0.3s ease; text-align: center;">
            <div style="font-size: 40px; margin-bottom: 8px;">💰</div>`;

const newModalDiv = `<div class="card" style="width: 400px; padding: 28px; display: flex; flex-direction: column; gap: 16px; animation: slideDown 0.3s ease; text-align: center; position: relative;">
            <button onclick="closeOpeningAmountModal()" style="position: absolute; top: 16px; right: 16px; background: none; border: none; font-size: 24px; cursor: pointer; color: var(--text-muted);">&times;</button>
            <div style="font-size: 40px; margin-bottom: 8px;">💰</div>`;

if (html.includes(oldModalDiv)) {
    html = html.replace(oldModalDiv, newModalDiv);
    console.log("Added close button to HTML.");
} else {
    console.log("Could not find modal HTML.");
}

fs.writeFileSync('srijes-complete-module.html', html);
