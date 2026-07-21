const fs = require('fs');
let html = fs.readFileSync('medhika-complete-module.html', 'utf8');

// Patch 1: checkoutInvoice to set VIP if grandTotal >= 10000 or LTV + grandTotal >= 10000
const checkoutSearch = `activeInvoiceClient.ltv = '₹' + (currentLtvVal + grandTotal).toLocaleString('en-IN');`;
const checkoutReplace = `activeInvoiceClient.ltv = '₹' + (currentLtvVal + grandTotal).toLocaleString('en-IN');
                        if (grandTotal >= 10000 || (currentLtvVal + grandTotal) >= 10000) {
                            activeInvoiceClient.vip = true;
                        }`;
if (html.includes(checkoutSearch)) {
    html = html.replace(checkoutSearch, checkoutReplace);
    console.log('Patched checkoutInvoice');
} else {
    console.log('Failed to find checkoutInvoice search string');
}

// Patch 2: renderClientsView to show VIP crown
const renderClientsRegex = /<div style="font-weight: 600; color: var\(--text-main\);">\s*\$\{c\.name\}\s*<\/div>/g;
html = html.replace(renderClientsRegex, (match) => {
    return match.replace('${c.name}', '${c.name} ${c.vip ? \'👑\' : \'\'}');
});

// Patch 3: in case it's in the table header or something:
const clientNameRegex = /\$\{c\.name\}/g;
let foundClientTable = html.indexOf('tbody.innerHTML = filtered.map(c => `<tr>');
if (foundClientTable > -1) {
    let start = foundClientTable;
    let end = html.indexOf('</tr>`;', start);
    if (end > -1) {
        let tableRow = html.substring(start, end);
        // Add VIP check to the name column
        let newTableRow = tableRow.replace('${c.name}', '${c.name} ${c.vip ? "👑" : ""}');
        html = html.substring(0, start) + newTableRow + html.substring(end);
        console.log('Patched client table row');
    }
}

fs.writeFileSync('medhika-complete-module.html', html);
console.log('Done');
