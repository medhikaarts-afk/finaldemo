const fs = require('fs');
let html = fs.readFileSync('medhika-complete-module.html', 'utf8');

// 1. Remove overflow:hidden from receipt-capture-area
html = html.replace("sans-serif; overflow:hidden; border: 1px solid #e2e8f0;", "sans-serif; border: 1px solid #e2e8f0;");

// 2. Fix sendReceiptViaWhatsApp
const oldSendCapture = `
                const canvas = await html2canvas(captureArea, { scale: 2, useCORS: true, backgroundColor: '#ffffff' });
                const dataUrl = canvas.toDataURL('image/png');`;

const newSendCapture = `
                // Temporarily disable scrolling constraints on the modal for accurate full-height capture
                const modalInner = captureArea.parentElement;
                const originalMaxHeight = modalInner.style.maxHeight;
                const originalOverflowY = modalInner.style.overflowY;
                modalInner.style.maxHeight = 'none';
                modalInner.style.overflowY = 'visible';
                
                // Allow a brief moment for the DOM to repaint at full height
                await new Promise(r => setTimeout(r, 50));

                const canvas = await html2canvas(captureArea, { 
                    scale: 2, 
                    useCORS: true, 
                    backgroundColor: '#ffffff',
                    windowWidth: captureArea.scrollWidth,
                    windowHeight: captureArea.scrollHeight
                });
                
                // Restore constraints
                modalInner.style.maxHeight = originalMaxHeight;
                modalInner.style.overflowY = originalOverflowY;

                const dataUrl = canvas.toDataURL('image/png');`;

html = html.replace(oldSendCapture, newSendCapture);

// 3. Fix downloadReceiptImage (since it uses the exact same block)
html = html.replace(oldSendCapture, newSendCapture);

fs.writeFileSync('medhika-complete-module.html', html, 'utf8');
console.log('Fixed html2canvas capture clipping issue.');
