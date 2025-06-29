const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const errors = [];
let files = 0;
function walk(directory) {
  for (const item of fs.readdirSync(directory, { withFileTypes: true })) {
    if (['node_modules', '.local', 'test-results', 'playwright-report'].includes(item.name))
      continue;
    const file = path.join(directory, item.name);
    if (item.isDirectory()) {
      walk(file);
      continue;
    }
    files++;
    const extension = path.extname(file);
    if (!['.js', '.json', '.html', '.css'].includes(extension)) continue;
    const source = fs.readFileSync(file, 'utf8');
    try {
      if (extension === '.js') new vm.Script(source, { filename: file });
      if (extension === '.json') JSON.parse(source);
    } catch (error) {
      errors.push(error.message);
    }
    if (extension !== '.html' && extension !== '.css') continue;
    const refs =
      extension === '.html'
        ? [...source.matchAll(/(?:src|href|action)="([^"]*)"/g)].map((m) => m[1])
        : [...source.matchAll(/url\(['"]?([^)'"\s]+)['"]?\)/g)].map((m) => m[1]);
    const scripts =
      extension === '.html'
        ? [...source.matchAll(/<script\b[^>]*src="([^"]+)"/g)].map((m) => m[1])
        : [];
    if (new Set(scripts).size !== scripts.length) errors.push(`Script duplicado: ${file}`);
    if (extension === '.html') {
      const ids = [...source.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
      if (new Set(ids).size !== ids.length) errors.push(`ID duplicado: ${file}`);
    }
    for (const ref of refs) {
      if (!ref || ref === '#') {
        errors.push(`Referência vazia: ${file}`);
        continue;
      }
      if (/^(https?:|data:|mailto:|tel:|#)/.test(ref)) continue;
      let target;
      const clean = decodeURIComponent(ref.split(/[?#]/)[0]);
      if (clean.startsWith('/vendor/leaflet/'))
        target = path.join(
          root,
          'node_modules/leaflet/dist',
          clean.slice('/vendor/leaflet/'.length),
        );
      else if (clean.startsWith('/vendor/leaflet-markercluster/'))
        target = path.join(
          root,
          'node_modules/leaflet.markercluster/dist',
          clean.slice('/vendor/leaflet-markercluster/'.length),
        );
      else if (clean.startsWith('/vendor/fontawesome/'))
        target = path.join(
          root,
          'node_modules/@fortawesome/fontawesome-free',
          clean.slice('/vendor/fontawesome/'.length),
        );
      else if (clean.startsWith('/vendor/fonts/')) {
        const [, , , font, ...parts] = clean.split('/');
        target = path.join(root, 'node_modules/@fontsource-variable', font, 'files', ...parts);
      } else
        target = clean.startsWith('/')
          ? path.join(root, 'public', clean)
          : path.resolve(path.dirname(file), clean);
      if (!fs.existsSync(target)) {
        errors.push(`Referência inexistente em ${path.relative(root, file)}: ${ref}`);
        continue;
      }
      // Detecta caminhos que falhariam em sistemas com distinção entre maiúsculas e minúsculas.
      if (!fs.readdirSync(path.dirname(target)).includes(path.basename(target)))
        errors.push(`Maiúsculas/minúsculas incorretas: ${ref}`);
    }
  }
}
walk(root);
if (errors.length) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
} else
  console.log(
    `${files} arquivos verificados: sintaxe, JSON, referências e scripts sem duplicações.`,
  );
