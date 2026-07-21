const fs = require('fs');

let html = fs.readFileSync('srijes-complete-module.html', 'utf8');

// 1. Add HTML for view-opening-yearly
const oldHtmlBlock = `            <div id="view-opening-monthly" style="display: none; background: var(--bg-body); border-radius: var(--radius-md); padding: 16px; margin-bottom: 16px;">
                <div style="font-size: 11px; font-weight: 800; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 8px;">Total Monthly Revenue (Sum of Opening Amounts)</div>
                <div id="view-monthly-revenue" style="font-size: 24px; font-weight: 800; color: var(--primary); margin-bottom: 16px;">₹0</div>
                <div id="monthly-calendar-grid" style="display: grid; grid-template-columns: repeat(7, 1fr); gap: 4px; text-align: center;">
                    <!-- Calendar cells will be injected here -->
                </div>
            </div>`;

const newHtmlBlock = oldHtmlBlock + `

            <div id="view-opening-yearly" style="display: none; background: var(--bg-body); border-radius: var(--radius-md); padding: 16px; margin-bottom: 16px;">
                <div style="font-size: 11px; font-weight: 800; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 8px;">Total Yearly Revenue (Sum of Monthly Amounts)</div>
                <div id="view-yearly-revenue" style="font-size: 24px; font-weight: 800; color: var(--primary); margin-bottom: 16px;">₹0</div>
                <div id="yearly-calendar-grid" style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; text-align: center;">
                    <!-- Yearly cells will be injected here -->
                </div>
            </div>`;

if (html.includes(oldHtmlBlock)) {
    html = html.replace(oldHtmlBlock, newHtmlBlock);
    console.log("Patched HTML block successfully.");
} else {
    console.log("Could not find old HTML block. Attempting flexible replacement.");
    html = html.replace(/<div id="monthly-calendar-grid"[\s\S]*?<\/div>\s*<\/div>/, match => match + `\n\n            <div id="view-opening-yearly" style="display: none; background: var(--bg-body); border-radius: var(--radius-md); padding: 16px; margin-bottom: 16px;">\n                <div style="font-size: 11px; font-weight: 800; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 8px;">Total Yearly Revenue (Sum of Monthly Amounts)</div>\n                <div id="view-yearly-revenue" style="font-size: 24px; font-weight: 800; color: var(--primary); margin-bottom: 16px;">₹0</div>\n                <div id="yearly-calendar-grid" style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; text-align: center;">\n                    <!-- Yearly cells will be injected here -->\n                </div>\n            </div>`);
}

// 2. Update updateRegisterView()
const oldLogicBlock = `            if (currentRegisterMode === 'monthly') {
                document.getElementById('view-opening-single').style.display = 'none';
                document.getElementById('view-opening-monthly').style.display = 'block';
                renderMonthlyCalendar(allSettings);
            } else {
                document.getElementById('view-opening-monthly').style.display = 'none';
                document.getElementById('view-opening-single').style.display = 'block';
                const formattedDate = getRegisterDateString(currentRegisterMode);
                document.getElementById('view-opening-date').innerText = formattedDate;
                document.getElementById('view-opening-amount').innerText = '₹' + amount;
            }`;

const newLogicBlock = `            document.getElementById('view-opening-single').style.display = 'none';
            document.getElementById('view-opening-monthly').style.display = 'none';
            if (document.getElementById('view-opening-yearly')) document.getElementById('view-opening-yearly').style.display = 'none';

            if (currentRegisterMode === 'monthly') {
                document.getElementById('view-opening-monthly').style.display = 'block';
                renderMonthlyCalendar(allSettings);
            } else if (currentRegisterMode === 'yearly' && document.getElementById('view-opening-yearly')) {
                document.getElementById('view-opening-yearly').style.display = 'block';
                renderYearlyCalendar(allSettings);
            } else {
                document.getElementById('view-opening-single').style.display = 'block';
                const formattedDate = getRegisterDateString(currentRegisterMode);
                document.getElementById('view-opening-date').innerText = formattedDate;
                document.getElementById('view-opening-amount').innerText = '₹' + amount;
            }`;

if (html.includes(oldLogicBlock)) {
    html = html.replace(oldLogicBlock, newLogicBlock);
    console.log("Patched updateRegisterView successfully.");
} else {
    console.log("Could not find oldLogicBlock.");
    html = html.replace(/if \(currentRegisterMode === 'monthly'\) \{[\s\S]*?document\.getElementById\('view-opening-amount'\)\.innerText = '₹' \+ amount;\s*\}/, newLogicBlock);
}

// 3. Add renderYearlyCalendar
const renderYearlyCalendarFn = `

        function renderYearlyCalendar(settings) {
            const grid = document.getElementById('yearly-calendar-grid');
            if (!grid) return;
            grid.innerHTML = '';
            
            const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
            const year = new Date().getFullYear();
            let yearlyRevenue = 0;

            months.forEach((monthName, monthIndex) => {
                let monthlyRevenue = 0;
                const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
                
                // Sum all days for this month
                for (let day = 1; day <= daysInMonth; day++) {
                    const cellDate = new Date(Date.UTC(year, monthIndex, day));
                    const dStr = cellDate.toISOString().split('T')[0];
                    const dayKey = 'openingAmount_' + dStr;
                    if (settings[dayKey]) {
                        monthlyRevenue += Number(settings[dayKey]);
                    }
                }
                
                yearlyRevenue += monthlyRevenue;

                const cell = document.createElement('div');
                cell.style.padding = '12px 4px';
                cell.style.background = 'var(--bg-card)';
                cell.style.borderRadius = 'var(--radius-sm)';
                cell.style.border = '1px solid var(--border-color)';
                cell.style.display = 'flex';
                cell.style.flexDirection = 'column';
                cell.style.alignItems = 'center';
                cell.style.justifyContent = 'center';
                cell.style.transition = 'all 0.2s';
                
                const currentMonthIndex = new Date().getMonth();
                if (monthIndex === currentMonthIndex) {
                    cell.style.borderColor = 'var(--primary)';
                    cell.style.background = 'rgba(16, 185, 129, 0.05)';
                }

                cell.innerHTML = \`
                    <span style="font-size: 12px; font-weight: 700; color: var(--text-muted);">\${monthName}</span>
                    <span style="font-size: 14px; font-weight: 800; color: \${monthlyRevenue > 0 ? 'var(--primary)' : 'var(--text-muted)'}; margin-top: 4px;">
                        \${monthlyRevenue > 0 ? '₹'+monthlyRevenue : '-'}
                    </span>
                \`;

                grid.appendChild(cell);
            });
            
            document.getElementById('view-yearly-revenue').innerText = '₹' + yearlyRevenue;
        }`;

if (!html.includes('function renderYearlyCalendar')) {
    html = html.replace('function renderMonthlyCalendar(settings) {', renderYearlyCalendarFn + '\n\n        function renderMonthlyCalendar(settings) {');
    console.log("Injected renderYearlyCalendar successfully.");
}

fs.writeFileSync('srijes-complete-module.html', html);
