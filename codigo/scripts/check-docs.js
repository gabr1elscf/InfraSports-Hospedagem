const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../..');
const ignored = new Set(['.git', 'node_modules', '.local', 'test-results', 'playwright-report']);
const errors = [];
let count = 0;
function walk(directory) {
  for (const item of fs.readdirSync(directory, { withFileTypes: true })) {
    if (ignored.has(item.name)) continue;
    const file = path.join(directory, item.name);
    if (item.isDirectory()) walk(file);
    else if (item.name.endsWith('.md')) {
      count++;
      const source = fs.readFileSync(file, 'utf8').replace(/```[\s\S]*?```/g, '');
      for (const match of source.matchAll(/!?\[[^\]]*\]\((<[^>]+>|[^)]+)\)/g)) {
        const reference = match[1].replace(/^<|>$/g, '').trim();
        if (/^(https?:|mailto:|#)/i.test(reference)) continue;
        const target = path.resolve(path.dirname(file), decodeURIComponent(reference.split(/[?#]/)[0]));
        if (!fs.existsSync(target)) errors.push(`${path.relative(root, file)}: ${reference}`);
      }
    }
  }
}
walk(root);
if (errors.length) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
} else console.log(`${count} documentos: referências locais válidas.`);
