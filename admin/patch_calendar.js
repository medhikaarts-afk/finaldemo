const fs = require('fs');

let html = fs.readFileSync('srijes-complete-module.html', 'utf8');

// 1. HTML Replacement
const oldHtmlBlock = `<div style="background: var(--bg-body); border-radius: var(--radius-md); padding: 16px; margin-bottom: 16px;">
                <div style="font-size: 11px; font-weight: 800; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 8px;">Date</div>
                <div id="view-opening-date" style="font-size: 16px; font-weight: 700; color: var(--text-main); margin-bottom: 16px;">--</div>
                
                <div style="font-size: 11px; font-weight: 800; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 8px;">Opening Amount</div>
                <div id="view-opening-amount" style="font-size: 24px; font-weight: 800; color: var(--primary);">₹0</div>
            </div>`;

const newHtmlBlock = `<div id="view-opening-single" style="background: var(--bg-body); border-radius: var(--radius-md); padding: 16px; margin-bottom: 16px;">
                <div style="font-size: 11px; font-weight: 800; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 8px;">Date</div>
                <div id="view-opening-date" style="font-size: 16px; font-weight: 700; color: var(--text-main); margin-bottom: 16px;">--</div>
                
                <div style="font-size: 11px; font-weight: 800; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 8px;">Opening Amount</div>
                <div id="view-opening-amount" style="font-size: 24px; font-weight: 800; color: var(--primary);">₹0</div>
            </div>

            <div id="view-opening-monthly" style="display: none; background: var(--bg-body); border-radius: var(--radius-md); padding: 16px; margin-bottom: 16px;">
                <div style="font-size: 11px; font-weight: 800; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 8px;">Total Monthly Revenue (Sum of Opening Amounts)</div>
                <div id="view-monthly-revenue" style="font-size: 24px; font-weight: 800; color: var(--primary); margin-bottom: 16px;">₹0</div>
                <div id="monthly-calendar-grid" style="display: grid; grid-template-columns: repeat(7, 1fr); gap: 4px; text-align: center;">
                    <!-- Calendar cells will be injected here -->
                </div>
            </div>`;

if (html.includes(oldHtmlBlock)) {
    html = html.replace(oldHtmlBlock, newHtmlBlock);
    console.log("Patched HTML block successfully.");
} else {
    console.log("Could not find old HTML block.");
}

// 2. Logic Replacement
const oldLogicBlock = `        async function updateRegisterView() {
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
        }`;

const newLogicBlock = `        async function updateRegisterView() {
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
            let allSettings = {};
            try {
                const res = await fetch(\`\${API_URL}/settings\`);
                if(res.ok) {
                    allSettings = await res.json();
                    if(allSettings[key] !== undefined && allSettings[key] !== null) amount = allSettings[key];
                }
            } catch(e) { console.error('Failed to fetch opening amount', e); }
            
            if (currentRegisterMode === 'monthly') {
                document.getElementById('view-opening-single').style.display = 'none';
                document.getElementById('view-opening-monthly').style.display = 'block';
                renderMonthlyCalendar(allSettings);
            } else {
                document.getElementById('view-opening-monthly').style.display = 'none';
                document.getElementById('view-opening-single').style.display = 'block';
                const formattedDate = getRegisterDateString(currentRegisterMode);
                document.getElementById('view-opening-date').innerText = formattedDate;
                document.getElementById('view-opening-amount').innerText = '₹' + amount;
            }
        }

        function renderMonthlyCalendar(settings) {
            const grid = document.getElementById('monthly-calendar-grid');
            if (!grid) return;
            grid.innerHTML = '';
            
            const days = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
            days.forEach(d => {
                const header = document.createElement('div');
                header.style.fontSize = '10px';
                header.style.fontWeight = '800';
                header.style.color = 'var(--text-muted)';
                header.style.paddingBottom = '4px';
                header.innerText = d;
                grid.appendChild(header);
            });

            const date = new Date();
            const year = date.getFullYear();
            const month = date.getMonth();
            const firstDay = new Date(year, month, 1).getDay();
            const daysInMonth = new Date(year, month + 1, 0).getDate();

            let totalRevenue = 0;

            for (let i = 0; i < firstDay; i++) {
                const empty = document.createElement('div');
                grid.appendChild(empty);
            }

            for (let day = 1; day <= daysInMonth; day++) {
                const cellDate = new Date(Date.UTC(year, month, day));
                const dStr = cellDate.toISOString().split('T')[0];
                const dayKey = 'openingAmount_' + dStr;
                const dayAmount = settings[dayKey] ? Number(settings[dayKey]) : 0;
                totalRevenue += dayAmount;

                const cell = document.createElement('div');
                cell.style.padding = '8px 2px';
                cell.style.background = 'var(--bg-card)';
                cell.style.borderRadius = 'var(--radius-sm)';
                cell.style.border = '1px solid var(--border-color)';
                cell.style.cursor = 'pointer';
                cell.style.display = 'flex';
                cell.style.flexDirection = 'column';
                cell.style.alignItems = 'center';
                cell.style.justifyContent = 'center';
                cell.style.minHeight = '45px';
                cell.style.transition = 'all 0.2s';
                cell.onmouseover = () => cell.style.borderColor = 'var(--primary)';
                cell.onmouseout = () => cell.style.borderColor = 'var(--border-color)';
                
                const todayStr = new Date().toISOString().split('T')[0];
                if (dStr === todayStr) {
                    cell.style.borderColor = 'var(--primary)';
                    cell.style.background = 'rgba(239, 68, 68, 0.05)';
                    cell.onmouseout = () => cell.style.borderColor = 'var(--primary)';
                }

                cell.innerHTML = \`
                    <span style="font-size: 10px; font-weight: 700; color: var(--text-muted);">\${day}</span>
                    <span style="font-size: 10px; font-weight: 800; color: \${dayAmount > 0 ? 'var(--primary)' : 'var(--text-muted)'}; margin-top: 2px;">
                        \${dayAmount > 0 ? '₹'+dayAmount : '-'}
                    </span>
                \`;

                cell.onclick = () => {
                    editCurrentRegister(dayKey, dStr);
                };
                
                grid.appendChild(cell);
            }
            
            document.getElementById('view-monthly-revenue').innerText = '₹' + totalRevenue;
        }`;

if (html.includes(oldLogicBlock)) {
    html = html.replace(oldLogicBlock, newLogicBlock);
    console.log("Patched updateRegisterView successfully.");
} else {
    console.log("Could not find updateRegisterView block.");
}

const oldSubmitBlock = `        async function submitOpeningAmount() {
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

const newSubmitBlock = `        async function submitOpeningAmount() {
            const input = document.getElementById('opening-amount-input').value;
            if (input && !isNaN(input) && Number(input) >= 0) {
                const key = window.editingSpecificDayKey ? window.editingSpecificDayKey : getRegisterKey(currentRegisterMode);
                window.editingSpecificDayKey = null;
                try {
                    await fetch(\`\${API_URL}/settings\`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ [key]: input })
                    });
                } catch(e) { console.error('Failed to save opening amount', e); }
                
                document.getElementById('opening-amount-modal').style.display = 'none';
                await updateRegisterView();
                document.getElementById('view-opening-amount-modal').style.display = 'flex';
            } else {
                alert("Please enter a valid amount.");
            }
        }`;

if (html.includes(oldSubmitBlock)) {
    html = html.replace(oldSubmitBlock, newSubmitBlock);
    console.log("Patched submitOpeningAmount successfully.");
} else {
    console.log("Could not find submitOpeningAmount block.");
}

const oldEditBlock = `        function editCurrentRegister() {
            document.getElementById('view-opening-amount-modal').style.display = 'none';
            
            const editDescMap = {
                'daily': 'Please enter the opening cash amount in the register for today.',
                'weekly': 'Please enter the opening cash amount in the register for this week.',
                'monthly': 'Please enter the opening cash amount in the register for this month.',
                'yearly': 'Please enter the opening cash amount in the register for this year.'
            };
            const descEl = document.getElementById('edit-opening-desc');
            if (descEl) descEl.innerText = editDescMap[currentRegisterMode];
            
            document.getElementById('opening-amount-modal').style.display = 'flex';
            document.getElementById('opening-amount-input').value = '';
            document.getElementById('opening-amount-input').focus();
        }`;

const newEditBlock = `        function editCurrentRegister(dayKey, dateStr) {
            document.getElementById('view-opening-amount-modal').style.display = 'none';
            
            const descEl = document.getElementById('edit-opening-desc');
            if (dayKey && dateStr) {
                window.editingSpecificDayKey = dayKey;
                if (descEl) descEl.innerText = \`Please enter the opening cash amount for \${dateStr}.\`;
            } else {
                window.editingSpecificDayKey = null;
                const editDescMap = {
                    'daily': 'Please enter the opening cash amount in the register for today.',
                    'weekly': 'Please enter the opening cash amount in the register for this week.',
                    'monthly': 'Please enter the opening cash amount in the register for this month.',
                    'yearly': 'Please enter the opening cash amount in the register for this year.'
                };
                if (descEl) descEl.innerText = editDescMap[currentRegisterMode];
            }
            
            document.getElementById('opening-amount-modal').style.display = 'flex';
            document.getElementById('opening-amount-input').value = '';
            document.getElementById('opening-amount-input').focus();
        }`;

if (html.includes(oldEditBlock)) {
    html = html.replace(oldEditBlock, newEditBlock);
    console.log("Patched editCurrentRegister successfully.");
} else {
    console.log("Could not find editCurrentRegister block.");
}

fs.writeFileSync('srijes-complete-module.html', html);
