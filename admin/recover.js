const fs = require('fs');

let file = fs.readFileSync('medhika-complete-module.html', 'utf8');

const replacementText = `
        // --- NEW STAFF MANAGEMENT JS ---
        function setStaffTab(tab) {
            const tabs = ['overview', 'attendance', 'performance', 'leaderboard', 'alerts', 'earnings'];
            tabs.forEach(t => {
                const content = document.getElementById(\`staff-content-\${t}\`);
                const btn = document.getElementById(\`staff-tab-\${t}\`);
                if (content) content.style.display = t === tab ? 'block' : 'none';
                if (btn) {
                    if (t === tab) {
                        btn.className = 'btn btn-primary';
                        btn.style.background = 'var(--primary)';
                        btn.style.color = 'white';
                    } else {
                        btn.className = 'btn';
                        btn.style.background = 'white';
                        btn.style.color = 'var(--text-main)';
                    }
                }
            });

            if (tab === 'attendance') { renderStaffAttendance(); renderLeaveRequestsTable(); }
            if (tab === 'performance') renderStaffPerformanceNew();
            if (tab === 'leaderboard') renderStaffLeaderboard();
            if (tab === 'alerts') renderStaffAlerts();
            if (tab === 'overview') calculateRetentionRate();
        }

        function renderStaffAttendance() {
            const tbody = document.getElementById('staff-attendance-body');
            if (!tbody) return;
            const today = new Date().toISOString().split('T')[0];
            let html = '';
            STAFF.forEach(s => {
                if (!s.attendance) s.attendance = [];
                let todayRecord = s.attendance.find(a => a.date === today);
                let status = todayRecord ? todayRecord.status : 'Absent';
                let inTime = todayRecord && todayRecord.checkIn ? todayRecord.checkIn : '-';
                let outTime = todayRecord && todayRecord.checkOut ? todayRecord.checkOut : '-';

                let statusColor = status === 'Present' ? 'var(--success)' : status === 'Checked-Out' ? 'var(--primary)' : 'var(--danger)';
                let statusBg = status === 'Present' ? 'var(--success-bg)' : status === 'Checked-Out' ? 'var(--primary-bg)' : 'var(--danger-bg)';

                html += \`<tr>
                    <td><div style="font-weight:700;">\${s.name}</div></td>
                    <td><span style="background:\${statusBg}; color:\${statusColor}; padding:4px 8px; border-radius:4px; font-size:12px; font-weight:700;">\${status}</span></td>
                    <td>\${inTime}</td>
                    <td>\${outTime}</td>
                    <td>
                        <button class="btn btn-sm" style="background:var(--success); color:white; font-size:11px; padding:4px 8px;" onclick="checkInStaff('\${s.id}')" \${status === 'Present' || status === 'Checked-Out' ? 'disabled' : ''}>Check-In</button>
                        <button class="btn btn-sm" style="background:var(--primary); color:white; font-size:11px; padding:4px 8px;" onclick="checkOutStaff('\${s.id}')" \${status !== 'Present' ? 'disabled' : ''}>Check-Out</button>
                    </td>
                </tr>\`;
            });
            tbody.innerHTML = html;
        }

        async function checkInStaff(id) {
            try {
                const res = await fetch(\`\${API_URL}/staff/\${id}/attendance\`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'check-in' })
                });
                const data = await res.json();
                if (data.success) {
                    let s = STAFF.find(x => x.id === id);
                    if (s) { s.attendance = data.attendance; }
                    renderStaffAttendance();
                    showToast('Check-In successful');
                }
            } catch (e) { console.error('Check-in error', e); }
        }

        async function checkOutStaff(id) {
            try {
                const res = await fetch(\`\${API_URL}/staff/\${id}/attendance\`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'check-out' })
                });
                const data = await res.json();
                if (data.success) {
                    let s = STAFF.find(x => x.id === id);
                    if (s) { s.attendance = data.attendance; }
                    renderStaffAttendance();
                    showToast('Check-Out successful');
                }
            } catch (e) { console.error('Check-out error', e); }
        }

        async function renderLeaveRequestsTable() {
            const tbody = document.getElementById('staff-leaves-body');
            if (!tbody) return;
            
            try {
                const res = await fetch(\`\${API_URL}/leave-requests\`);
                const requests = await res.json();
                
                requests.sort((a, b) => new Date(b.fromDate || b.createdAt) - new Date(a.fromDate || a.createdAt));
                
                if (requests.length === 0) {
                    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:20px; color:var(--text-muted);">No leave requests found.</td></tr>';
                    return;
                }
                
                tbody.innerHTML = requests.map(r => {
                    let statusColor = r.status === 'Approved' ? 'var(--success)' : r.status === 'Rejected' ? 'var(--danger)' : 'var(--warning)';
                    let statusBg = r.status === 'Approved' ? 'var(--success-bg)' : r.status === 'Rejected' ? 'var(--danger-bg)' : '#fff3cd';
                    let startStr = r.fromDate ? new Date(r.fromDate).toLocaleDateString() : (r.startDate ? new Date(r.startDate).toLocaleDateString() : '-');
                    let endStr = r.toDate ? new Date(r.toDate).toLocaleDateString() : (r.endDate ? new Date(r.endDate).toLocaleDateString() : '-');
                    let dates = startStr === endStr ? startStr : startStr + ' - ' + endStr;
                    return \`
                    <tr>
                        <td style="font-weight:700;">\${r.staffName || 'Staff'}</td>
                        <td>\${dates}</td>
                        <td>\${r.reason || '-'}</td>
                        <td><span style="background:\${statusBg}; color:\${statusColor}; padding:4px 8px; border-radius:4px; font-size:12px; font-weight:700;">\${r.status}</span></td>
                        <td>
                            \${r.status.toLowerCase() === 'pending' ? \`
                            <button class="btn btn-sm" style="background:var(--success); color:white; font-size:11px; padding:4px 8px;" onclick="approveLeave('\${r.staffId}', '\${r._id || r.id}')">Approve</button>
                            <button class="btn btn-sm" style="background:var(--danger); color:white; font-size:11px; padding:4px 8px;" onclick="rejectLeave('\${r.staffId}', '\${r._id || r.id}')">Reject</button>
                            \` : '-'}
                        </td>
                    </tr>\`;
                }).join('');
            } catch (e) {
                console.error("Error loading leave requests:", e);
                tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:20px; color:var(--text-muted);">Error loading leave requests.</td></tr>';
            }
        }`;

file = file.replace(/console\.error\("Error loading leave requests:", e\);\s*tbody\.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:20px; color:var\(--text-muted\);">Error loading leave requests\.<\/td><\/tr>';\s*\}/, replacementText);

fs.writeFileSync('medhika-complete-module.html', file, 'utf8');
console.log("Recover Done");
