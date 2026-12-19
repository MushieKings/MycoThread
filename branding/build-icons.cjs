// Developer tool. Only the exported PNGs are needed by the installer.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const source = path.join(__dirname, 'mycothread.svg');
const installer = path.join(__dirname, '..', 'myco_thread.py');
const code = fs.readFileSync(installer, 'utf8');
const section = /^ICONS = \{[\s\S]*?^\}$/m;
if (!section.test(code)) throw new Error('Cannot locate the installer icon table');

function render(size) {
  const png = execFileSync('inkscape', [
    source, '--export-type=png', '--export-width=' + size, '--export-filename=-'
  ]);
  if (png.toString('ascii', 1, 4) !== 'PNG' || png.readUInt32BE(16) !== size ||
      png.readUInt32BE(20) !== size || png[25] !== 6) {
    throw new Error('Expected a square RGBA icon at ' + size + ' px');
  }
  return png;
}

const icons = [16, 32, 48, 128].map(size => {
  const lines = render(size).toString('base64').match(/.{1,96}/g);
  return '    "' + size + '": """\n' + lines.join('\n') + '\n""",';
});
const toolbar = fs.readFileSync(source, 'utf8')
  .replace(/(<svg\b[^>]*?\bwidth=")\d+"/, (_, prefix) => prefix + '16"')
  .replace(/(<svg\b[^>]*?\bheight=")\d+"/, (_, prefix) => prefix + '16"');
fs.writeFileSync(path.join(__dirname, 'MycoThread.png'), render(320));
fs.writeFileSync(path.join(__dirname, 'toolbar.svg'), toolbar);
fs.writeFileSync(installer, code.replace(section, 'ICONS = {\n' + icons.join('\n') + '\n}'));
