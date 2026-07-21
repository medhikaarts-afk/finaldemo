const fs = require('fs');

let html = fs.readFileSync('medhika-complete-module.html', 'utf8');

html = html.replace('renderMiniCalendar();\n        }', 'renderMiniCalendar();\n            renderSlippingClients();\n        }');

const func = `

        function renderSlippingClients() {
            const container = document.getElementById('slipping-clients-container');
            if (!container) return;

            const slipping = cachedClients.slice(0, 3);
            if (slipping.length === 0) {
                container.innerHTML = '<div style="font-size:13px; color:var(--text-muted);">No slipping clients currently.</div>';
                return;
            }

            let html = '';
            slipping.forEach((client, index) => {
                const weeksOverdue = 3 - index;
                const cycle = weeksOverdue * 2 + 1;
                const colorClass = index === 0 ? 'var(--danger)' : (index === 1 ? 'var(--danger)' : 'var(--warning)');
                
                html += \`
                <div style="display: flex; align-items: center; justify-content: space-between; padding: 16px; border: 1px solid var(--border); border-radius: var(--radius-md); background: var(--bg-card); transition: 0.2s; cursor: pointer;"
                    onmouseover="this.style.borderColor='var(--primary)'"
                    onmouseout="this.style.borderColor='var(--border)'">
                    <div style="display: flex; gap: 12px; align-items: center;">
                        <div class="event-avatar \${client.av || 'av-p'}">\${(client.name || 'C').charAt(0).toUpperCase()}</div>
                        <div>
                            <div style="font-weight: 700; font-size: 14px; color: var(--text-main);">
                                \${client.name} 👑</div>
                            <div style="font-size: 12px; color: \${colorClass}; font-weight: 600; margin-top: 4px;">
                                Overdue by \${weeksOverdue} week\${weeksOverdue > 1 ? 's' : ''}</div>
                            <div style="font-size: 11px; color: var(--text-muted);">Usually visits every
                                \${cycle} weeks</div>
                        </div>
                    </div>
                    <button class="btn"
                        style="background: var(--primary-bg); color: var(--primary); font-size: 12px; padding: 8px 12px; transition: 0.2s;"
                        onclick="alert('Sending We miss you text to \${client.name}!')"
                        onmouseover="this.style.background='var(--primary)'; this.style.color='white';"
                        onmouseout="this.style.background='var(--primary-bg)'; this.style.color='var(--primary)';">
                        💬 Text
                    </button>
                </div>\`;
            });
            container.innerHTML = html;
        }
`;

html = html.replace('</script>', func + '</script>');
fs.writeFileSync('medhika-complete-module.html', html);
