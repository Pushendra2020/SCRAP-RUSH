// Check the selected software and assets, then generate a file-playable second entry point.
import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { strict as assert } from 'node:assert'
const read = (name) => readFileSync(name, 'utf8')
const registry = read('ASSET_MANIFEST.md')
const lock = JSON.parse(read('package-lock.json'))
for (const id of ['SR01', 'SR02', 'SR03', 'SR04', 'SR05', 'SR06', 'SR07', 'SR08'])
  assert.ok(registry.includes('| ' + id + ' |'), 'Missing asset record ' + id)
for (const [path, pkg] of Object.entries(lock.packages)) {
  if (!path || pkg.dev) continue
  const id = path.replace('node_modules/', '') + '@' + pkg.version
  assert.ok(registry.includes('| ' + id + ' |'), 'Missing dependency record ' + id)
}
for (const [file, hash] of Object.entries({
  'three.core.min.js': '79f2b4f58d3e99a9948a4d3b7f6d5c2daf705bdefe9fb82ebec715623966551c',
  'three.module.min.js': '06552c54e4071fbc7305117aafe6765d92c5d2a2a83507d4f05b9bf4f3d4d463',
})) {
  for (const dir of ['vendor/three', 'node_modules/three']) {
    const data = readFileSync(dir + '/' + file)
    assert.equal(createHash('sha256').update(data).digest('hex'), hash, 'Unexpected ' + file)
  }
}
const license = read('dist/licenses/three.txt')
assert.equal(license, read('vendor/three/LICENSE'))
const html = read('dist/index.html')
  .replace(
    /<script type="module" crossorigin src="([^"]+)"><\/script>/,
    (_, file) =>
      '<script type="module">' + read('dist/' + file).replaceAll('</script', '<\\/script') + '</script>',
  )
  .replace(
    /<link rel="stylesheet" crossorigin href="([^"]+)">/,
    (_, file) => '<style>' + read('dist/' + file) + '</style>',
  )
  .replace(
    './licenses/three.txt',
    () => 'data:text/plain;base64,' + Buffer.from(license).toString('base64'),
  )
  .replace('</body>', () => '<!--\n' + license + '\n-->\n</body>')
assert.ok(
  !html.includes('crossorigin') && html.includes('<script type="module">'),
  'Unexpected Vite output',
)
assert.equal(html.match(/<\/script>/gi)?.length, 1)
writeFileSync('dist/SCRAP-RUSH.html', html)
console.log(
  'Manifest, module hashes and license checked. Offline HTML: ' + Buffer.byteLength(html) + ' bytes.',
)
