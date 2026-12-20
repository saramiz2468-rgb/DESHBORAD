const fs = require('fs'), esb = require('esbuild') /* npm i esbuild */, S = '/home/user/DESHBORAD/food-command/';
const js = esb.transformSync(fs.readFileSync(S + 'data.js', 'utf8') + '\n;\n' + fs.readFileSync(S + 'app.js', 'utf8'), { target: 'safari12', loader: 'js' }).code;
const css = esb.transformSync(fs.readFileSync(S + 'styles.css', 'utf8'), { loader: 'css', target: 'safari12' }).code;
let html = fs.readFileSync(S + 'index.html', 'utf8')
  .replace('<link rel="stylesheet" href="styles.css">', () => '<style>\n' + css + '</style>')
  .replace('<script src="data.js"></script>\n<script src="app.js"></script>', () => '<script>\n' + js.replace(/<\/script/gi, '<\\/script') + '</script>');
fs.mkdirSync(S + 'dist', { recursive: true }); fs.writeFileSync(S + 'dist/index.html', html);
console.log('ok', html.length, /src="(data|app)\.js"|styles\.css/.test(html) ? 'UNREPLACED' : 'inlined');
