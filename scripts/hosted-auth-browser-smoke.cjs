const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const path = require('node:path')
const { chromium } = require(process.env.PLAYWRIGHT_MODULE)

const root = path.resolve(__dirname, '../build')
const origin = 'https://surfking.com.br'

async function main() {
    const manifest = JSON.parse(await fs.readFile(path.join(root, 'asset-manifest.json'), 'utf8'))
    assert.ok(!Object.values(manifest.files).some(value => /hostedOrigin.*\.cjs(?:$|\?)/.test(value)),
        'Hosted origin validator must be JavaScript, not a static asset')
    const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--no-sandbox'] })
    try {
        const context = await browser.newContext({ locale: 'en-US', serviceWorkers: 'block' })
        // Serve the actual compiled app at its configured HTTPS origin without DNS,
        // external provider requests, real keys, accounts or production traffic.
        await context.route('**/*', async route => {
            const url = new URL(route.request().url())
            if (url.origin !== origin) return route.abort()
            const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname)))
            if (!file.startsWith(root + path.sep)) return route.abort()
            try { await route.fulfill({ path: file }) }
            catch { await route.fulfill({ status: 404, body: '' }) }
        })
        const page = await context.newPage()
        const errors = []
        page.on('pageerror', error => errors.push(error.message))
        await page.goto(origin + '/')
        await page.getByRole('button', { name: /Sign in with Google/i }).waitFor({ timeout: 30000 })
        await page.getByRole('button', { name: /Continue as Guest/i }).waitFor()
        assert.deepEqual(errors, [], 'Compiled hosted Auth must initialize without browser errors')
        console.log('Compiled custom-domain Auth initialized with the real SDK in Chromium.')
    } finally { await browser.close() }
}

main().catch(error => { console.error(error); process.exitCode = 1 })
