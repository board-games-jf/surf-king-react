const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { chromium } = require(process.env.PLAYWRIGHT_MODULE)
const base = process.env.STORYBOOK_URL || 'http://127.0.0.1:6006'
const output = path.join(__dirname, '../../artifacts/storybook')
fs.mkdirSync(output, { recursive: true })

async function main() {
    const response = await fetch(base + '/index.json')
    assert.ok(response.ok, 'Storybook index must be served')
    const { entries } = await response.json()
    const stories = Object.values(entries).filter(entry => entry.type === 'story')
    const find = (title, name) => {
        const entry = stories.find(item => item.title === title && item.name === name)
        assert.ok(entry, title + ' / ' + name + ' must be indexed')
        return entry.id
    }
    const browser = await chromium.launch({ channel: 'chrome', headless: true,
        args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] })
    try {
        async function open(title, name, viewport, check) {
            const id = find(title, name)
            const page = await browser.newPage({ viewport })
            const errors = []
            page.on('pageerror', error => errors.push(error.message))
            page.setDefaultTimeout(60000)
            try {
                await page.goto(base + '/iframe.html?id=' + encodeURIComponent(id) + '&viewMode=story')
                await check(page)
                assert.deepEqual(errors, [], id + ' must render without uncaught errors')
                await page.screenshot({ path: path.join(output, id + '-' + viewport.width + '.png'), timeout: 60000 })
            } finally { await page.close() }
        }
        await open('Components/Cards', 'Interactive face', { width: 390, height: 844 }, async page => {
            const card = page.getByRole('button', { name: 'Island', exact: true })
            await card.click()
            assert.equal(await card.getAttribute('aria-pressed'), 'true')
            await card.click()
            assert.equal(await card.getAttribute('aria-pressed'), 'false')
            await card.locator('img').evaluate(img => img.decode())
        })
        for (const name of ['Dynamic / waiting', 'Fixed / waiting', 'Classic / waiting', 'Classic / opening phase']) {
            await open('Components/Card inspection', name, { width: 390, height: 844 }, async page => {
                if (name.endsWith('/ waiting')) {
                    await page.getByRole('button', { name: 'Show cards', exact: true }).click()
                }
                const inspect = page.getByRole('button', { name: /^Inspect / }).first()
                await inspect.focus()
                const detail = page.getByRole('status', { name: 'Card information' })
                await detail.waitFor()
                assert.ok((await detail.locator('p').innerText()).trim().length > 0)
                assert.notEqual(await detail.locator('p').innerText(), 'No effect description available for this card.')
                await inspect.click()
                await detail.waitFor()
                assert.equal(await inspect.getAttribute('aria-pressed'), 'true')
                if (name.endsWith('/ waiting')) assert.match(await detail.innerText(), /Read only/)
                await page.getByRole('button', { name: 'Close card information' }).click()
                await detail.waitFor({ state: 'detached' })
            })
        }
        await open('Components/Discard', 'Public cards', { width: 390, height: 844 }, async page => {
            await page.getByRole('button', { name: 'Inspect discarded Island' }).click()
            await page.getByRole('status', { name: 'Discarded card detail' }).waitFor()
            await page.getByRole('button', { name: 'Close discarded cards' }).click()
            assert.equal(await page.getByLabel('Discarded cards', { exact: true }).count(), 0)
        })
        await open('Components/Player HUD', 'Waiting viewer', { width: 320, height: 568 }, async page => {
            await page.getByRole('group', { name: /^Your resources:/ }).waitFor()
            assert.match(await page.getByRole('group', { name: /^Your resources:/ }).innerText(), /Waiting/)
        })
        for (const edition of ['Classic', 'Fixed', 'Dynamic Random', 'Dynamic Draft']) {
            for (const view of ['2D', '3D']) {
                const name = edition + ' / ' + view + (edition === 'Dynamic Draft' ? ' after setup' : '')
                await open('Gameplay/Match', name, { width: 390, height: 844 }, async page => {
                    if (edition === 'Dynamic Draft') {
                        const targets = page.getByRole('group', { name: 'Available starting hexes' })
                        await targets.waitFor()
                        // Four-player draft has three explicit choices; the last is assigned by the engine.
                        for (let i = 0; i < 3; i++) await targets.getByRole('button').first().click()
                        await targets.waitFor({ state: 'detached' })
                    }
                    await page.getByRole('group', { name: 'Player control dock' }).waitFor()
                    await page.locator(view === '2D' ? '.surf-map-2d' : 'canvas[aria-label="Interactive Surf King 3D board"]').waitFor()
                    await page.getByRole('button', { name: 'History', exact: true }).click()
                    await page.getByText('Match history', { exact: true }).waitFor()
                    await page.getByRole('button', { name: 'Show map controls' }).click()
                    assert.equal(await page.getByText('Match history', { exact: true }).count(), 0)
                    await page.getByRole('button', { name: 'Hide map controls' }).click()
                })
            }
        }
        console.log('Storybook component interactions and eight edition/view match stories verified.')
    } finally { await browser.close() }
}

main().catch(error => { console.error(error); process.exitCode = 1 })
