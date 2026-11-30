// Actual browser reload characterization; no injected game state or rule moves.
const assert = require('node:assert/strict')
const { chromium } = require(process.env.PLAYWRIGHT_MODULE)
const key = 'surf-king:active-local-match'
const url = 'http://127.0.0.1:4173/#/local'
const read = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)), key)
const head = record => record.nodes.find(n => n.id === record.branches.find(b => b.id === record.activeBranch).head)
async function select2D(page) {
    const show = page.getByRole('button', { name: 'Show map controls' })
    if (await show.isVisible()) await show.click()
    const change = page.getByRole('button', { name: 'Switch to 2D view' })
    if (await change.isVisible()) await change.click()
    await page.locator('.surf-map-2d').waitFor({ state: 'visible' })
    const hide = page.getByRole('button', { name: 'Hide map controls' })
    if (await hide.isVisible()) await hide.click()
}
async function checkReload(browser, ruleset, positions) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    page.setDefaultTimeout(60000)
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    try {
        await page.goto(url)
        if (ruleset === 'R1') await page.getByRole('button', { name: /Fixed Board/ }).click()
        if (ruleset === 'legacy') await page.getByRole('button', { name: /Classic/ }).click()
        if (positions === 'draft') {
            await page.getByRole('button', { name: /Competition/ }).click()
            await page.getByRole('button', { name: '4 players', exact: true }).click()
            await page.getByRole('button', { name: /Strategic Draft/ }).click()
        }
        await page.getByRole('button', { name: /Play$/ }).click()
        await page.waitForFunction(key => Boolean(localStorage.getItem(key)), key)
        const initial = await read(page)
        if (positions === 'draft') {
            await page.getByRole('button', { name: /^Hex \d+$/ }).first().click()
        } else {
            await page.locator('.surf-match-r1, .surf-match-classic, .bgio-client .surf-map').first().waitFor({ state: 'visible' })
            await select2D(page)
            if (ruleset !== 'legacy') {
                // Use the real keyboard-accessible move control, not a game-state injection.
                await page.locator('button[aria-label^="Move to hex "]').first().dispatchEvent('click')
            }
        }
        const changed = positions === 'draft' || ruleset !== 'legacy'
        if (changed) await page.waitForFunction(({key, revision}) => {
            const record = JSON.parse(localStorage.getItem(key))
            const branch = record.branches.find(b => b.id === record.activeBranch)
            return record.nodes.find(n => n.id === branch.head).state._stateID > revision
        }, { key, revision: head(initial).state._stateID })
        let before = await read(page)
        assert.equal(before.match.ruleset, ruleset)
        assert.equal(before.match.positions, positions)
        if (positions === 'draft') assert.ok(head(before).state.G.draft, 'Must retain an unfinished draft')
        else assert.equal(before.viewMode, '2d')
        await page.reload()
        if (positions === 'draft') await page.getByRole('button', { name: /^Hex \d+$/ }).first().waitFor({ state: 'visible' })
        else await page.locator('.surf-map-2d').waitFor({ state: 'visible' })
        assert.deepEqual(await read(page), before, 'Reload must not generate a new match or mutate the live record')
        assert.equal(await page.getByRole('heading', { name: 'Start Match' }).count(), 0)
        if (positions !== 'draft') {
            await page.getByRole('button', { name: 'Show map controls' }).click()
            await page.getByRole('button', { name: 'Switch to 3D view' }).click()
            const canvas = page.locator('canvas[aria-label="Interactive Surf King 3D board"]')
            await canvas.waitFor({ state: 'visible' })
            await page.getByRole('button', { name: 'Hide map controls' }).click()
            const threeD = await read(page)
            assert.equal(threeD.viewMode, '3d')
            assert.deepEqual(head(threeD), head(before))
            await page.reload()
            await canvas.waitFor({ state: 'visible' })
            assert.deepEqual(await read(page), threeD)
            before = threeD
        }
        await page.getByRole('button', { name: 'History', exact: true }).click()
        await page.getByRole('button', { name: 'Leave room', exact: true }).waitFor({ state: 'visible' })
        page.once('dialog', dialog => dialog.dismiss())
        await page.getByRole('button', { name: 'Leave room', exact: true }).click()
        assert.deepEqual(await read(page), before)
        page.once('dialog', dialog => dialog.accept())
        await page.getByRole('button', { name: 'Leave room', exact: true }).click()
        await page.getByRole('heading', { name: 'Start Match' }).waitFor({ state: 'visible' })
        assert.equal(await read(page), null)
        assert.deepEqual(errors, [])
        console.log('Local resume verified:', ruleset, positions)
    } finally { await page.close() }
}
async function main() {
    const browser = await chromium.launch({ channel: 'chrome', headless: true,
        args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] })
    try {
        for (const [ruleset, positions] of [['R1', 'random'], ['adaptive', 'random'], ['adaptive', 'draft'], ['legacy', 'random']]) {
            await checkReload(browser, ruleset, positions)
        }
    } finally { await browser.close() }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
