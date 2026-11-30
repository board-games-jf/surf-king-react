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
// Two pages in the SAME browser context/origin. This demonstrates stale
// sequential writes, not an atomic compare-and-swap between simultaneous tabs.
async function checkStorageBoundaries(browser) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    try {
        const first = await context.newPage()
        const second = await context.newPage()
        first.setDefaultTimeout(60000)
        second.setDefaultTimeout(60000)
        await first.goto(url)
        await first.getByRole('button', { name: /Play$/ }).click()
        await select2D(first)
        const original = await read(first)
        await second.goto(url)
        await second.locator('.surf-map-2d').waitFor({ state: 'visible' })
        assert.deepEqual(await read(second), original)
        await first.locator('button[aria-label^="Move to hex "]').first().dispatchEvent('click')
        await first.waitForFunction(({key, generation}) => JSON.parse(localStorage.getItem(key)).generation > generation,
            {key, generation: original.generation})
        const accepted = await read(first)
        // The second page still owns the older in-memory generation.
        await second.getByRole('button', { name: 'Show map controls' }).click()
        await second.getByRole('button', { name: 'Switch to 3D view' }).click()
        await second.getByRole('alert').filter({ hasText: 'saved match changed in another session' }).waitFor({state:'visible'})
        assert.deepEqual(await read(first), accepted)
        await second.reload()
        await second.locator('.surf-map-2d').waitFor({state:'visible'})
        assert.deepEqual(await read(second), accepted)
        await second.close()
        // Consume available origin quota using a separate test key, leaving the
        // actual saved match intact. Use a growing existing history to force a
        // real QuotaExceededError instead of mocking Storage.setItem.
        const quota = await first.evaluate(key => {
            const saved = localStorage.getItem(key)
            const filler = 'surf-king:quota-test-only'
            let used = 0
            try {
                // Repeatedly grow at each scale. A single increment per scale
                // would stop below 2 MiB without reaching Chromium's quota.
                const maximumProbe = 32 * 1024 * 1024
                for (let step = 1024 * 1024; step >= 1; step = Math.floor(step / 2)) {
                    while (used + step <= maximumProbe) {
                        try {
                            localStorage.setItem(filler, 'x'.repeat(used + step))
                            used += step
                        } catch (error) {
                            if (error.name !== 'QuotaExceededError') throw error
                            break
                        }
                    }
                }
                let rejected = false
                try { localStorage.setItem(key, saved + ' ') }
                catch (error) { rejected = error.name === 'QuotaExceededError'; if (!rejected) throw error }
                return { used, rejected, unchanged: localStorage.getItem(key) === saved }
            } finally { /* The filler stays until after the real UI write. */ }
        }, key)
        assert.ok(quota.used > 0 && quota.rejected && quota.unchanged, 'Origin quota must be exhausted without replacing the match')
        // Keep the first page in 2D; a legal move grows the history.
        const beforeMove = await read(first)
        await first.locator('button[aria-label^="Move to hex "]').first().dispatchEvent('click')
        await first.getByRole('alert').filter({ hasText: 'Local progress could not be saved' }).waitFor({state:'visible'})
        assert.deepEqual(await read(first), beforeMove, 'Quota error must keep the previous save')
        await first.evaluate(() => localStorage.removeItem('surf-king:quota-test-only'))
        await first.getByRole('button', { name: 'Show map controls' }).click()
        await first.getByRole('button', { name: 'Switch to 3D view' }).click()
        await first.getByRole('alert').filter({ hasText: 'Local progress could not be saved' }).waitFor({state:'detached'})
        const recovered = await read(first)
        assert.ok(head(recovered).state._stateID > head(beforeMove).state._stateID)
        console.log('Local storage boundaries verified: stale tab, quota failure and retry; filler code units:', quota.used)
    } finally { await context.close() }
}

async function main() {
    const browser = await chromium.launch({ channel: 'chrome', headless: true,
        args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] })
    try {
        for (const [ruleset, positions] of [['R1', 'random'], ['adaptive', 'random'], ['adaptive', 'draft'], ['legacy', 'random']]) {
            await checkReload(browser, ruleset, positions)
        }
        await checkStorageBoundaries(browser)
    } finally { await browser.close() }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
