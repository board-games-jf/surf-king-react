const fs = require('node:fs')
const path = require('node:path')
const root = path.resolve(__dirname, '..')
const themePath = path.join(root, 'src/components/Board/CoastalTheme.css')
const legalPath = path.join(root, 'public/legal.css')
const start = '/* BEGIN GENERATED COASTAL TOKENS */'
const end = '/* END GENERATED COASTAL TOKENS */'

// Standalone documents cannot load the game bundle. Retain the same canonical
// CSS values in their existing allowlisted stylesheet, with a CI drift check.
function tokenBlock(theme) {
    const declarations = selector => {
        const rule = theme.slice(theme.indexOf(selector))
        if (!rule.startsWith(selector)) throw new Error('Missing theme rule: ' + selector)
        const tokens = rule.slice(rule.indexOf('{') + 1, rule.indexOf('}'))
            .match(/--sk-next-[\w-]+:[^;]+;/g)
        if (!tokens?.length) throw new Error('Missing coastal tokens')
        return tokens.map(token => '    ' + token).join('\n')
    }
    const light = declarations('.sk-next, .sk-next-match {')
    const dark = declarations('.sk-next[data-theme="dark"], .sk-next-match[data-theme="dark"] {')
    // Storybook can explicitly select a theme inside the embedded document.
    // Public documents have no override and continue following browser preference.
    return start + '\n:root {\n' + light + '\n}\n@media (prefers-color-scheme: dark) {\n  :root:not([data-review-theme]) {\n' + dark + '\n  }\n}\n:root[data-review-theme="dark"] {\n' + dark + '\n}\n' + end
}

function sync(theme, legal) {
    const first = legal.indexOf(start), last = legal.indexOf(end)
    if (first < 0 || last < first) throw new Error('Missing legal token block')
    return legal.slice(0, first) + tokenBlock(theme) + legal.slice(last + end.length)
}

if (require.main === module) {
    const legal = fs.readFileSync(legalPath, 'utf8')
    const next = sync(fs.readFileSync(themePath, 'utf8'), legal)
    if (process.argv.includes('--check')) {
        if (next !== legal) {
            console.error('Legal coastal tokens are stale. Run node scripts/sync-legal-theme.cjs.')
            process.exitCode = 1
        } else console.log('Legal coastal tokens match the canonical theme.')
    } else fs.writeFileSync(legalPath, next)
}
module.exports = { tokenBlock, sync }
