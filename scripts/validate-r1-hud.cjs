// Browser-level layout smoke test. Screenshots are for human visual review.
const fs = require('node:fs')
const assert = require('node:assert/strict')
const { chromium } = require(process.env.PLAYWRIGHT_MODULE)
const output = 'artifacts/r1-hud-review'
fs.mkdirSync(output, { recursive: true })

async function startMatch(browser, viewport, players) {
    const page = await browser.newPage({ viewport })
    page.setDefaultTimeout(60000)
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto('http://127.0.0.1:4173/#/local')
    if (players >= 6) await page.getByRole('button', { name: /Dominion/ }).click()
    else if (players >= 3) await page.getByRole('button', { name: /Competition/ }).click()
    await page.getByRole('button', { name: players + ' players', exact: true }).click()
    await page.getByRole('button', { name: /Play$/ }).click()
    await page.locator('.r1-floating-hud').waitFor({ state: 'visible' })
    const to2D = page.getByRole('button', { name: 'Switch to 2D view' })
    const showMapControls = page.getByRole('button', { name: 'Show map controls' })
    if (await showMapControls.isVisible()) await showMapControls.click()
    if (await to2D.isVisible()) await to2D.click()
    const compact = viewport.width <= 800 || viewport.height <= 520
    assert.equal(await page.locator('.r1-player-badge').count(), compact ? 1 : players)
    const hideMap = page.getByRole('button', { name: 'Hide map controls' })
    if (await hideMap.isVisible()) await hideMap.click()
    return { page, errors }
}

// Hover is compact; a pinned inspector deliberately adds explicit action controls.
// Compare the shared factual body, not the two different presentations in full.
async function hexFacts(info) {
    return info.locator('.r1-inspection-body').evaluate((body) => {
        const read = (selector) =>
            [...body.querySelectorAll(selector)].map((el) => el.textContent.replace(/\s+/g, ' ').trim())
        return {
            heading: read('.r1-inspection-heading'),
            terrain: read('.r1-hex-terrain'),
            occupancy: body.querySelector('.r1-hex-number')?.getAttribute('aria-label'),
            riders: [...body.querySelectorAll('.r1-hex-occupant')].map((el) => ({
                label: el.getAttribute('aria-label'),
                energy: [...el.querySelectorAll('[role="meter"]')].map((meter) => [
                    meter.getAttribute('aria-valuenow'),
                    meter.getAttribute('aria-valuemax'),
                ]),
                status: [...el.querySelectorAll('.r1-hex-player-status')].map((status) => status.textContent.trim()),
            })),
            rules: read('.r1-sr-only'),
        }
    })
}

async function verifyUtilityRail(page) {
    const history = await page.getByRole('button', { name: 'History', exact: true }).boundingBox()
    const map = await page.locator('.sk-map-tool-host .surf-camera-toggle').boundingBox()
    const viewport = page.viewportSize()
    assert.ok(history && map, 'Both utility buttons must be visible')
    assert.ok(
        Math.abs(history.x - map.x) <= 1 && Math.abs(history.width - map.width) <= 1,
        'Utilities share one vertical column'
    )
    assert.ok(history.y + history.height + 4 <= map.y, 'History is above Map with a gap')
    assert.ok(Math.abs(viewport.width - map.x - map.width - 8) <= 1, 'Rail is pinned to the right edge')
    assert.ok(Math.abs(viewport.height - map.y - map.height - 12) <= 1, 'Rail is pinned to the bottom edge')
    assert.ok(
        history.width >= 44 && history.height >= 44 && map.width >= 44 && map.height >= 44,
        'Utility touch targets are at least 44px'
    )
    const controls = page.locator(
        '.r1-hud-dock, .sk-classic-controls > .sk-personal-dock, .sk-classic-hand, .sk-classic-controls > .sk-viewer-hand'
    )
    for (const box of await controls.evaluateAll((els) =>
        els
            .filter((el) => el.getClientRects().length)
            .map((el) => {
                const r = el.getBoundingClientRect()
                return { x: r.x, y: r.y, width: r.width, height: r.height }
            })
    )) {
        assert.ok(
            box.x + box.width + 4 <= history.x,
            'Central controls and hand must leave the utility rail unobstructed'
        )
    }
    return { history, map }
}

async function verifyStableViewport(page, name) {
    const map = page.locator('.surf-match-r1 .surf-map')
    const before = await map.boundingBox()
    assert.ok(before.width > 0 && before.height > 0)
    assert.ok(Math.abs(before.height - page.viewportSize().height) <= 2, 'Map must fill viewport')
    const utilityBefore = await verifyUtilityRail(page)
    await page.getByRole('button', { name: 'Hide cards', exact: true }).click()
    assert.deepEqual(await verifyUtilityRail(page), utilityBefore, 'Closing the hand must not move utilities')
    assert.deepEqual(await map.boundingBox(), before)
    assert.equal(await page.locator('.r1-hand').count(), 0)
    await page.getByRole('button', { name: 'Show cards', exact: true }).click()
    assert.deepEqual(await verifyUtilityRail(page), utilityBefore, 'Opening the hand must not move utilities')
    assert.deepEqual(await map.boundingBox(), before)
    const firstCard = page.locator('.r1-hand button').first()
    await page.locator('.r1-hand .r1-card-art').first().waitFor({ state: 'visible' })
    await page.waitForFunction(() =>
        [...document.querySelectorAll('.r1-hand .r1-card-art')].every(
            (img) => img.complete && img.naturalWidth === 304 && img.naturalHeight === 304
        )
    )
    assert.ok(
        await page
            .locator('.r1-hand button')
            .evaluateAll((buttons) => buttons.every((button) => !!button.dataset.cardTone)),
        'Each card must have a functional visual tone'
    )
    assert.ok(
        await page
            .locator('.r1-hand button')
            .evaluateAll((buttons) =>
                buttons.every((button) => Math.abs(button.offsetWidth / button.offsetHeight - 5 / 7) < 0.02)
            ),
        'Outer hand cards must be 5:7'
    )
    await firstCard.hover()
    const detail = page.locator('.r1-card-detail')
    await detail.waitFor({ state: 'visible' })
    assert.ok(await detail.locator('.r1-card-availability').count())
    assert.ok(await detail.locator('.r1-inspection-art').count())
    assert.ok(
        await detail.evaluate((el) => el.scrollHeight <= el.clientHeight + 1),
        'Card feedback must not need vertical scrolling'
    )
    const context = page.locator('.r1-dock-scroll')
    assert.equal(await context.evaluate((el) => getComputedStyle(el).overflowY), 'auto')
    assert.ok(
        await context.evaluate((el) => el.scrollHeight <= el.clientHeight + 1),
        'Normal inspection must fit naturally'
    )
    // Simulate reduced available height using the complete dock's flex layout.
    const overflow = await context.evaluate((el) => {
        const dock = el.parentElement
        const saved = dock.style.maxHeight
        const naturalHeight = el.clientHeight
        dock.style.maxHeight = Math.max(1, dock.clientHeight - Math.max(8, Math.floor(naturalHeight / 2))) + 'px'
        const constrained = el.scrollHeight > el.clientHeight
        el.scrollTop = el.scrollHeight
        const scrollable = el.scrollTop > 0
        dock.style.maxHeight = saved
        el.scrollTop = 0
        return { constrained, scrollable }
    })
    assert.ok(
        overflow.constrained && overflow.scrollable,
        'Context must scroll only when available space is insufficient'
    )
    assert.equal(await firstCard.getAttribute('aria-pressed'), 'false')
    assert.deepEqual(await map.boundingBox(), before)
    await page.screenshot({ path: output + '/' + name + '-card-feedback.png', timeout: 60000 })
    await page.mouse.move(1, 1)
    if (await page.locator('.surf-map-2d').count()) {
        // Dynamic boards omit cells outside their selected course. Inspect an
        // actual visible hazard rather than a fixed reference-board cell ID.
        const hazards = page.locator(
            '.surf-map-2d g:has(> .hex-status-badges [data-hazard-medallion]) > polygon[data-cell-id]'
        )
        const hex = (await hazards.count())
            ? hazards.first()
            : page.locator('.surf-map-2d polygon[data-cell-id]').first()
        // Dispatch exact SVG events rather than assume a pixel is unobscured.
        await hex.dispatchEvent('mouseover')
        const info = page.getByLabel('Hex information', { exact: true })
        await info.waitFor({ state: 'visible' })
        const inspected = await hexFacts(info)
        assert.ok(
            inspected.heading[0]?.startsWith('Hex ') &&
                inspected.terrain[0] &&
                inspected.occupancy &&
                inspected.rules.length === 1,
            'Actual visible hex must expose identity, terrain, occupancy and rule information'
        )
        assert.equal(await info.locator('.r1-hex-action').count(), 1, 'Hover shows compact action feedback')
        assert.deepEqual(await map.boundingBox(), before)
        await hex.dispatchEvent('mouseout')
        await info.waitFor({ state: 'detached' })
        await hex.dispatchEvent('click')
        await hex.dispatchEvent('mouseout')
        await info.waitFor({ state: 'visible' })
        assert.deepEqual(await hexFacts(info), inspected, 'Pinned and hovered hex facts must agree')
        assert.equal(
            await info.locator('.r1-hex-action').count(),
            0,
            'Pinned inspection replaces compact action feedback'
        )
        const actions = info.getByRole('group', { name: 'Available actions' })
        await actions.waitFor({ state: 'visible' })
        if (await actions.getByText('No available actions', { exact: true }).count()) {
            const reasons = await actions.locator('.r1-hex-inspector-reason').allTextContents()
            assert.ok(
                reasons.some((reason) => reason.trim() && inspected.rules[0].includes(reason.trim())),
                'Pinned unavailable reason must match shared action/risk feedback'
            )
        } else {
            assert.ok(
                await actions.getByRole('button').count(),
                'Pinned available actions must expose selectable options'
            )
        }
        assert.deepEqual(await map.boundingBox(), before)
        await page.screenshot({ path: output + '/' + name + '-hex-feedback.png', timeout: 60000 })
        await page.getByRole('button', { name: 'Close hex information' }).click()
        // The pinned inspector overlays the map. Closing it can legitimately
        // expose a hex under the real pointer and produce compact hover feedback.
        // Verify that the pinned action surface and selection are gone first,
        // then park the pointer on an actual non-map control before requiring
        // all transient feedback to disappear.
        await actions.waitFor({ state: 'detached' })
        await page.locator('.surf-map-2d [data-hex-selection="true"]').waitFor({ state: 'detached' })
        await page.getByRole('button', { name: 'History', exact: true }).hover()
        await info.waitFor({ state: 'detached' })
    }
    const personal = page.getByRole('group', { name: 'Player control dock' })
    assert.equal(await personal.count(), 1)
    assert.equal(await personal.locator('.r1-glass').count(), 0, 'No nested control glass')
    assert.equal(await personal.locator('.sk-personal-cards').count(), 0, 'Active hand count appears only in Cards')
    assert.equal(await personal.locator('.r1-hand-toggle').count(), 1)
    const bounds = await personal.boundingBox()
    assert.ok(
        bounds.width <= Math.min(620, page.viewportSize().width) + 1,
        'Dock must respect its responsive width cap'
    )
    assert.ok(
        await personal.evaluate(
            (el) => getComputedStyle(el).display === 'grid' || getComputedStyle(el).flexWrap === 'wrap'
        ),
        'Ordinary dock must fit its rows instead of forcing a wide bar'
    )
    assert.ok(
        await personal.evaluate((el) => {
            const progress = el.querySelector('.r1-turn-progress')
            const resource = el.querySelector('.sk-personal-resources')
            if (!progress || !resource || getComputedStyle(el).display !== 'grid') return true
            const outer = el.getBoundingClientRect()
            const actions = progress.getBoundingClientRect()
            const identity = resource.getBoundingClientRect()
            if (innerWidth > 570) {
                return actions.left >= identity.right - 1 && actions.right <= outer.right + 1
            }
            const widest = Math.max(
                ...[...el.children]
                    .filter((child) => getComputedStyle(child).position !== 'absolute')
                    .map((row) => row.getBoundingClientRect().width)
            )
            return (
                el.clientWidth <=
                widest +
                    parseFloat(getComputedStyle(el).paddingLeft) +
                    parseFloat(getComputedStyle(el).paddingRight) +
                    2
            )
        }),
        'Wide docks place actions beside identity; compact docks fit their widest row'
    )
    const resource = await personal.locator('.sk-personal-resources').boundingBox()
    assert.ok(resource.width < bounds.width, 'Identity row must not stretch to full panel width')
    assert.ok(bounds.x >= -1 && bounds.y >= -1)
    assert.ok(bounds.x + bounds.width <= page.viewportSize().width + 1)
    assert.ok(bounds.y + bounds.height <= page.viewportSize().height + 1)
    await page.screenshot({ path: output + '/' + name + '.png', timeout: 60000 })
    const move = page.getByRole('button', { name: /^Move to hex / }).first()
    await move.focus()
    assert.deepEqual(await map.boundingBox(), before)
    await move.press('Enter')
    assert.deepEqual(await map.boundingBox(), before)
}

async function verifyShortViewport(page, name) {
    const map = page.locator('.surf-match-r1 .surf-map')
    const dock = page.locator('.r1-hud-dock')
    const scroll = page.locator('.r1-dock-scroll')
    const action = page.getByRole('group', { name: 'Player control dock' })
    const before = await map.boundingBox()
    const viewport = page.viewportSize()
    const assertVisibleBounds = async (locator) => {
        const box = await locator.boundingBox()
        assert.ok(box && box.x >= -1 && box.y >= -1, 'Control must begin inside viewport')
        assert.ok(
            box.x + box.width <= viewport.width + 1 && box.y + box.height <= viewport.height + 1,
            'Control must end inside viewport'
        )
    }
    await assertVisibleBounds(dock)
    await assertVisibleBounds(action)
    await verifyUtilityRail(page)
    const firstCard = page.locator('.r1-hand button').first()
    // Inspect without depending on pointer coordinates in a constrained layout.
    await firstCard.dispatchEvent('mouseover')
    await page.locator('.r1-card-detail').waitFor({ state: 'visible' })
    await assertVisibleBounds(action)
    assert.ok(await scroll.evaluate((el) => getComputedStyle(el).overflowY === 'auto'))
    const accessible = await scroll.evaluate((el) => {
        const canScroll = el.scrollHeight > el.clientHeight
        el.scrollTop = el.scrollHeight
        return !canScroll || el.scrollTop > 0
    })
    assert.ok(accessible, 'Overflowing hand/context must remain reachable')
    await firstCard.scrollIntoViewIfNeeded()
    await assertVisibleBounds(firstCard)
    await assertVisibleBounds(action)
    await firstCard.dispatchEvent('mouseout')
    const move = page.getByRole('button', { name: /^Move to hex / }).first()
    await move.focus()
    await move.scrollIntoViewIfNeeded()
    await assertVisibleBounds(move)
    await assertVisibleBounds(action)
    assert.deepEqual(await map.boundingBox(), before)
    await page.screenshot({ path: output + '/' + name + '.png', timeout: 60000 })
    await move.press('Enter')
    assert.deepEqual(await map.boundingBox(), before)
}

async function main() {
    const browser = await chromium.launch({
        channel: 'chrome',
        headless: true,
        args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
    })
    try {
        // Capture the approved 320px phone layout before longer checks so a
        // desktop regression cannot prevent small-phone visual review.
        {
            const small = await startMatch(browser, { width: 320, height: 568 }, 2)
            const smallPage = small.page
            const smallRail = await verifyUtilityRail(smallPage)
            await smallPage.getByRole('button', { name: 'Hide cards', exact: true }).click()
            assert.deepEqual(await verifyUtilityRail(smallPage), smallRail)
            await smallPage.getByRole('button', { name: 'Show cards', exact: true }).click()
            assert.deepEqual(await verifyUtilityRail(smallPage), smallRail)
            await smallPage.screenshot({ path: output + '/mobile-320-2d.png', timeout: 60000 })
            const personal = smallPage.getByRole('group', { name: 'Player control dock' })
            const box = await personal.boundingBox()
            assert.ok(box.x >= 0 && box.x + box.width <= 320, 'Small-phone dock must fit')
            const history = smallPage.getByRole('button', { name: 'History', exact: true })
            const camera = smallPage.getByRole('button', { name: 'Show map controls' })
            assert.equal(await history.locator('.sk-history-label').isVisible(), false)
            assert.ok((await history.boundingBox()).width >= 44 && (await camera.boundingBox()).width >= 44)
            await smallPage.getByRole('button', { name: 'Discard 0', exact: true }).click()
            assert.ok(await smallPage.getByLabel('Discarded cards', { exact: true }).isVisible())
            await smallPage.screenshot({ path: output + '/mobile-320-discard-empty.png', timeout: 60000 })
            await smallPage.getByRole('button', { name: 'Close discarded cards' }).click()
            // Play one legal initial card when available; use actual discarded
            // state, not a DOM mock or fabricated card, for the detail capture.
            const playable = smallPage.locator('.r1-hand button[aria-disabled="false"]').first()
            if (await playable.count()) {
                await playable.dispatchEvent('click')
                const detail = smallPage.getByLabel('Card information', { exact: true })
                const use = detail.getByRole('button', { name: 'Use card', exact: true })
                const target = detail.locator('.r1-target-hex, .r1-target-player').first()
                if (await use.isVisible()) await use.dispatchEvent('click')
                else if (await target.isVisible()) await target.dispatchEvent('click')
                const discard = smallPage.getByRole('button', { name: /^Discard [1-9]/ }).first()
                if (await discard.isVisible()) {
                    await discard.click()
                    const panel = smallPage.getByLabel('Discarded cards', { exact: true })
                    await panel
                        .getByRole('button', { name: /^Inspect discarded/ })
                        .first()
                        .click()
                    await panel.getByRole('status', { name: 'Discarded card detail' }).waitFor({ state: 'visible' })
                    await smallPage.screenshot({ path: output + '/mobile-320-discard-detail.png', timeout: 60000 })
                    await panel.getByRole('button', { name: 'Close discarded cards' }).click()
                }
            }
            await camera.click()
            await smallPage.getByRole('button', { name: 'Switch to 3D view' }).click()
            await smallPage.getByRole('button', { name: 'Hide map controls' }).click()
            await smallPage.locator('canvas[aria-label="Interactive Surf King 3D board"]').waitFor({ state: 'visible' })
            assert.deepEqual(
                await verifyUtilityRail(smallPage),
                smallRail,
                'Renderer switch must preserve utility positions'
            )
            await smallPage.screenshot({ path: output + '/mobile-320-3d.png', timeout: 60000 })
            assert.deepEqual(small.errors, [])
            await smallPage.close()
        }
        const rosterDesktop = await startMatch(browser, { width: 1440, height: 900 }, 5)
        const rosterOrder = rosterDesktop.page.getByLabel('Round play order')
        assert.equal(await rosterOrder.locator('.r1-player-badge').count(), 5)
        assert.ok(
            await rosterOrder.evaluate((el) => el.scrollHeight <= el.clientHeight + 1),
            'Five player cards must fit a tall desktop without scrolling'
        )
        await rosterDesktop.page.getByRole('button', { name: /Minimize players/ }).click()
        await rosterDesktop.page.getByRole('button', { name: /Restore players/ }).click()
        await rosterDesktop.page.setViewportSize({ width: 1200, height: 300 })
        assert.ok(
            await rosterOrder.evaluate((el) => el.scrollHeight > el.clientHeight),
            'Only the list should scroll on short screens'
        )
        assert.ok(
            await rosterOrder.evaluate((el) => el.getBoundingClientRect().bottom <= innerHeight),
            'Short roster must remain inside viewport'
        )
        await rosterDesktop.page.close()
        const desktop = await startMatch(browser, { width: 1440, height: 900 }, 2)
        await verifyStableViewport(desktop.page, 'desktop-2d')
        await desktop.page.getByRole('button', { name: 'Show map controls' }).click()
        await desktop.page.getByRole('button', { name: 'Switch to 3D view', exact: true }).click()
        await desktop.page.getByRole('button', { name: 'Hide map controls' }).click()
        const canvas = desktop.page.locator('canvas[aria-label="Interactive Surf King 3D board"]')
        await canvas.waitFor({ state: 'visible' })
        await canvas.evaluate((el) => {
            el.dataset.hudValidation = 'same-canvas'
        })
        const before = await canvas.boundingBox()
        await verifyStableViewport(desktop.page, 'desktop-3d')
        assert.deepEqual(await canvas.boundingBox(), before)
        assert.equal(await canvas.getAttribute('data-hud-validation'), 'same-canvas')
        assert.deepEqual(desktop.errors, [])
        await desktop.page.close()

        const mobile = await startMatch(browser, { width: 390, height: 844 }, 7)
        await verifyStableViewport(mobile.page, 'mobile-2d-seven-players')
        const order = mobile.page.getByLabel('Round play order')
        const restore = mobile.page.getByRole('button', { name: /^Restore players/ })
        assert.equal(await restore.getAttribute('aria-expanded'), 'false')
        assert.equal(await order.locator('.r1-player-badge').count(), 1, 'Collapsed roster retains current card')
        const compactHeight = await mobile.page
            .locator('.sk-player-hud-roster')
            .evaluate((el) => el.getBoundingClientRect().height)
        await restore.click()
        const minimize = mobile.page.getByRole('button', { name: /^Minimize players/ })
        assert.equal(await minimize.getAttribute('aria-expanded'), 'true')
        await order.waitFor({ state: 'visible' })
        assert.ok(
            (await mobile.page.locator('.sk-player-hud-roster').evaluate((el) => el.getBoundingClientRect().height)) >
                compactHeight,
            'Restoring must occupy more space than minimizing'
        )
        assert.ok(
            await order.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
            'Player roster must not overflow horizontally'
        )
        assert.equal(await order.evaluate((el) => getComputedStyle(el).flexDirection), 'column')
        assert.equal(await order.locator('.r1-player-badge').count(), 7)
        assert.ok(
            await order
                .locator('.r1-player-badge')
                .evaluateAll((cards) => new Set(cards.map((card) => card.getBoundingClientRect().top)).size > 1),
            'Seven players must occupy distinct vertical rows'
        )
        const mobileRoster = mobile.page.locator('.sk-player-hud-roster')
        const board = mobile.page.locator('.surf-match-r1 .surf-map')
        const boardBefore = await board.boundingBox()
        // Inject a representative transient label to test layout without relying on random card draws.
        const noOverlap = await mobileRoster.evaluate((el) => {
            const event = document.createElement('div')
            event.className = 'sk-terrain-feedback-2d'
            event.dataset.view = '3d'
            event.textContent = 'Storm · Hex 5'
            el.parentElement.querySelector('.sk-hud-feedback').append(event)
            const ok = event.getBoundingClientRect().top >= el.getBoundingClientRect().bottom
            event.remove()
            return ok
        })
        assert.ok(noOverlap, 'Transient feedback must follow the roster, never cover it')
        assert.deepEqual(await board.boundingBox(), boardBefore)
        await minimize.click()
        assert.equal(await order.locator('.r1-player-badge').count(), 1)
        assert.ok(
            Math.abs((await mobileRoster.evaluate((el) => el.getBoundingClientRect().height)) - compactHeight) <= 1
        )
        assert.deepEqual(await board.boundingBox(), boardBefore)
        await restore.click()
        await order.waitFor({ state: 'visible' })
        await mobile.page.getByRole('button', { name: 'Show map controls' }).click()
        await mobile.page.getByRole('button', { name: 'Switch to 3D view' }).click()
        await mobile.page.getByRole('button', { name: 'Hide map controls' }).click()
        assert.equal(await minimize.getAttribute('aria-expanded'), 'true', 'Renderer change must retain roster state')
        await minimize.click()
        assert.equal(await order.locator('.r1-player-badge').count(), 1)
        const cameraToggle = mobile.page.getByRole('button', { name: 'Show map controls' })
        await cameraToggle.waitFor({ state: 'visible' })
        const cameraGroup = mobile.page.getByRole('group', { name: 'Camera controls' })
        const cameraBoard = mobile.page.locator('.surf-scene')
        const cameraBounds = await cameraBoard.boundingBox()
        assert.equal(await cameraGroup.getByRole('button', { name: 'Zoom in' }).isVisible(), false)
        await cameraToggle.click()
        await cameraGroup.getByRole('button', { name: 'Numbers' }).click()
        const numbersPressed = await cameraGroup.getByRole('button', { name: 'Numbers' }).getAttribute('aria-pressed')
        await mobile.page.getByRole('button', { name: 'Hide map controls' }).click()
        assert.equal(await cameraGroup.getByRole('button', { name: 'Zoom in' }).isVisible(), false)
        assert.deepEqual(await cameraBoard.boundingBox(), cameraBounds)
        await cameraToggle.click()
        assert.equal(
            await cameraGroup.getByRole('button', { name: 'Numbers' }).getAttribute('aria-pressed'),
            numbersPressed
        )
        await mobile.page.getByRole('button', { name: 'Hide map controls' }).click()
        const utility = await verifyUtilityRail(mobile.page)
        const history = mobile.page.getByRole('button', { name: 'History', exact: true })
        const mapButton = mobile.page.getByRole('button', { name: 'Show map controls' })
        await history.click()
        assert.deepEqual(await verifyUtilityRail(mobile.page), utility, 'Opening History must not move utilities')
        await mapButton.click()
        assert.deepEqual(await verifyUtilityRail(mobile.page), utility, 'Opening Map must not move utilities')
        assert.equal(await mobile.page.getByText('Match history', { exact: true }).count(), 0)
        await history.click()
        assert.equal(await cameraGroup.getByRole('button', { name: 'Zoom in' }).isVisible(), false)
        await history.click()
        assert.deepEqual(mobile.errors, [])
        await mobile.page.close()
        for (const viewport of [
            { width: 780, height: 320 },
            { width: 320, height: 460 },
        ]) {
            const short = await startMatch(browser, viewport, 2)
            await verifyShortViewport(short.page, 'short-' + viewport.width + 'x' + viewport.height)
            assert.deepEqual(short.errors, [])
            await short.page.close()
        }
        console.log('Floating HUD: desktop/mobile map sizes, hand toggles, movement and 3D canvas identity verified.')
    } finally {
        await browser.close()
    }
}
main().catch((error) => {
    console.error(error)
    process.exitCode = 1
})
