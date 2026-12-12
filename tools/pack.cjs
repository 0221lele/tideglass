// Produce a portable, dependency-free HTML file with the same interface.
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8');
const icon = Buffer.from(read('assets/mark.svg')).toString('base64');
const bundle = read('index.html')
  .replaceAll('assets/mark.svg', 'data:image/svg+xml;base64,'+icon)
  .replace('<link rel="stylesheet" href="src/style.css">', () => '<style>'+read('src/style.css')+'</style>')
  .replace(/<script src="(src\/[a-z]+\.js)"><\/script>/g, (_, file) => '<script>\n'+read(file)+'\n</script>');
const output = process.argv[2] || 'Tideglass.html';
fs.writeFileSync(output, bundle);
console.log('Packed '+output+' ('+Buffer.byteLength(bundle)+' bytes)');
