const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const root = path.resolve(__dirname, '..')
const files = execFileSync('git', ['ls-files', '-z', 'src'], { cwd: root, encoding: 'utf8' }).split('\0')
const technical = /(?:["'`#])\/(?:obstacles|animations|catalog|surfers|art-review)(?:["'`/?#\s]|$)/
const allowed = /^(src\/pages\/(?:BoardCatalogPage|ObstacleGalleryPage)\/|src\/pages\/ArtReviewPage\/index\.js$)/
for (const file of files) {
    if (!/\.(?:js|jsx)$/.test(file) || /\.test\./.test(file) || allowed.test(file)) continue
    const source = fs.readFileSync(path.join(root, file), 'utf8')
    assert.ok(!technical.test(source), 'Unexpected technical application route reference: ' + file)
}
const routeSource = fs.readFileSync(path.join(root, 'src/Routes.js'), 'utf8')
assert.ok(!/BoardCatalogPage|ObstacleGalleryPage/.test(routeSource), 'Technical tools must not be application routes')
const creator = fs.readFileSync(path.join(root, 'src/pages/ArtReviewPage/index.js'), 'utf8')
assert.ok(creator.includes('{technicalReview && ready && <Link to="/catalog"'), 'Catalog link must be technical-review only')
console.log('Technical route boundary checked across tracked application sources.')
