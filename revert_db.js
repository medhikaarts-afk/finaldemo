const fs = require('fs');
const path = require('path');

function replaceInFile(filePath) {
    let content = fs.readFileSync(filePath, 'utf8');
    const regex = /27017\/Srijes/g;
    if (regex.test(content)) {
        content = content.replace(regex, '27017/medhikaarts');
        fs.writeFileSync(filePath, content, 'utf8');
        console.log('Reverted DB name in:', filePath);
    }
}

function walk(dir) {
    const files = fs.readdirSync(dir);
    for (const file of files) {
        const fullPath = path.join(dir, file);
        if (fs.statSync(fullPath).isDirectory()) {
            if (file !== 'node_modules' && file !== '.git') {
                walk(fullPath);
            }
        } else if (file.endsWith('.js')) {
            replaceInFile(fullPath);
        }
    }
}

walk(__dirname);
