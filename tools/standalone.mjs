import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename } from 'node:path'
import assert from 'node:assert/strict'

// Inline every asset so double-clicking the game works from file:// with the network disabled.
const read = (file) => readFileSync(file, 'utf8')
const data = (type, path) => 'data:' + type + ';base64,' + readFileSync(path).toString('base64')
const licenses = ['three', '@fontsource/barlow-condensed', '@fontsource-variable/manrope']
  .map((pkg) => pkg + '\n' + read('node_modules/' + pkg + '/LICENSE'))
  .join('\n\n')
const notice =
  'Opening · Character and scene adapted from the supplied Into the Spider-Verse references. Includes audio from the supplied film clip (44.12–56.04 s).\n\n' +
  'Sky · Evening Road 01 (Pure Sky) by Sergej Majboroda and Jarod Guest, Poly Haven, CC0\nhttps://polyhaven.com/a/evening_road_01_puresky\n\n' +
  licenses
writeFileSync('dist/NOTICES.txt', notice)
let html = read('dist/index.html')
const scriptTag = html.match(/<script [^>]*src="([^"]+)"[^>]*><\/script>/)
const cssTag = html.match(/<link rel="stylesheet" [^>]*href="([^"]+)"[^>]*>/)
const src = read('dist/' + scriptTag[1])
assert(src.includes('./sky.hdr'))
let script = src.replace('./sky.hdr', () => data('application/octet-stream', 'dist/sky.hdr'))
for (const file of readdirSync('dist/songs')) {
  const ref = './songs/' + file
  assert(script.includes(ref), 'Missing song reference: ' + ref)
  script = script.replace(ref, () => data('audio/mpeg', 'dist/songs/' + file))
}
script = script.replace(/<\/script/gi, '<\\/script')
const style = read('dist/' + cssTag[1]).replace(
  /url\(([^)]+\.(woff2?))\)/g,
  (_, url, ext) => 'url(' + data('font/' + ext, 'dist/assets/' + basename(url)) + ')',
)
html = html.replace(scriptTag[0], '').replace(cssTag[0], () => '<style>' + style + '</style>')
html = html.replace(/\.\/(mark|silk)\.svg/g, (_, name) => data('image/svg+xml', 'dist/' + name + '.svg'))
html = html.replace(
  '</body>',
  () => '<script type="module">' + script + '</script>\n<!--\n' + notice + '\n-->\n</body>',
)
writeFileSync('SILK.html', html)
console.log('SILK.html · ' + (Buffer.byteLength(html) / 1048576).toFixed(2) + ' MiB')
