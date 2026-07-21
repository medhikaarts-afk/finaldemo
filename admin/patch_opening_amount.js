const fs = require('fs');

let html = fs.readFileSync('srijes-complete-module.html', 'utf8');

const targetLogic = `        function updateRegisterView() {
            const select = document.getElementById('register-period-select');
            currentRegisterMode = select ? select.value : 'daily';
            
            const descMap = {
                'daily': 'Current opening cash amount for today.',
                'weekly': 'Current opening cash amount for this week.',
                'monthly': 'Current opening cash amount for this month.',
                'yearly': 'Current opening cash amount for this year.'
            };
            
            const descEl = document.getElementById('view-opening-desc');
            if (descEl) descEl.innerText = descMap[currentRegisterMode];
            
            const key = getRegisterKey(currentRegisterMode);
            const amount = localStorage.getItem(key) || '0';
            const formattedDate = getRegisterDateString(currentRegisterMode);
            
            document.getElementById('view-opening-date').innerText = formattedDate;
            document.getElementById('view-opening-amount').innerText = '₹' + amount;
        }

        function checkOpeningAmount() {
            const hasSetAmount = localStorage.getItem(getRegisterKey('daily'));
            if (!hasSetAmount) {
                currentRegisterMode = 'daily';
                const descEl = document.getElementById('edit-opening-desc');
                if (descEl) descEl.innerText = 'Please enter the opening cash amount in the register for today.';
                document.getElementById('opening-amount-modal').style.display = 'flex';
                document.getElementById('opening-amount-input').focus();
            }
        }

        function submitOpeningAmount() {
            const input = document.getElementById('opening-amount-input').value;
            if (input && !isNaN(input) && Number(input) >= 0) {
                const key = getRegisterKey(currentRegisterMode);
                localStorage.setItem(key, input);
                document.getElementById('opening-amount-modal').style.display = 'none';
                updateRegisterView();
            } else {
                alert("Please enter a valid amount.");
            }
        }`;

const replacementLogic = `        async function updateRegisterView() {
            const select = document.getElementById('register-period-select');
            currentRegisterMode = select ? select.value : 'daily';
            
            const descMap = {
                'daily': 'Current opening cash amount for today.',
                'weekly': 'Current opening cash amount for this week.',
                'monthly': 'Current opening cash amount for this month.',
                'yearly': 'Current opening cash amount for this year.'
            };
            
            const descEl = document.getElementById('view-opening-desc');
            if (descEl) descEl.innerText = descMap[currentRegisterMode];
            
            const key = getRegisterKey(currentRegisterMode);
            let amount = '0';
            try {
                const res = await fetch(\`\${API_URL}/settings\`);
                if(res.ok) {
                    const data = await res.json();
                    if(data[key] !== undefined && data[key] !== null) amount = data[key];
                }
            } catch(e) { console.error('Failed to fetch opening amount', e); }
            
            const formattedDate = getRegisterDateString(currentRegisterMode);
            
            document.getElementById('view-opening-date').innerText = formattedDate;
            document.getElementById('view-opening-amount').innerText = '₹' + amount;
        }

        async function checkOpeningAmount() {
            const key = getRegisterKey('daily');
            let hasSetAmount = false;
            try {
                const res = await fetch(\`\${API_URL}/settings\`);
                if(res.ok) {
                    const data = await res.json();
                    if(data[key] !== undefined && data[key] !== null) hasSetAmount = true;
                }
            } catch(e) {}
            
            if (!hasSetAmount) {
                currentRegisterMode = 'daily';
                const descEl = document.getElementById('edit-opening-desc');
                if (descEl) descEl.innerText = 'Please enter the opening cash amount in the register for today.';
                document.getElementById('opening-amount-modal').style.display = 'flex';
                document.getElementById('opening-amount-input').focus();
            }
        }

        async function submitOpeningAmount() {
            const input = document.getElementById('opening-amount-input').value;
            if (input && !isNaN(input) && Number(input) >= 0) {
                const key = getRegisterKey(currentRegisterMode);
                try {
                    await fetch(\`\${API_URL}/settings\`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ [key]: input })
                    });
                } catch(e) { console.error('Failed to save opening amount', e); }
                
                document.getElementById('opening-amount-modal').style.display = 'none';
                await updateRegisterView();
            } else {
                alert("Please enter a valid amount.");
            }
        }`;

if (html.includes(targetLogic)) {
    html = html.replace(targetLogic, replacementLogic);
    console.log("Successfully replaced the core functions.");
} else {
    console.log("Could not find the target logic block. Ensure whitespace is exactly matching.");
}

const targetRefresh = `        async function refreshData() {`;
if (html.includes(targetRefresh) && !html.includes("updateRegisterView();\\n            if (isSyncing)")) {
    html = html.replace(targetRefresh, targetRefresh + "\\n            updateRegisterView();");
    console.log("Successfully added updateRegisterView to refreshData.");
} else {
    console.log("Could not patch refreshData or already patched.");
}

fs.writeFileSync('srijes-complete-module.html', html);
