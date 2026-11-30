const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { chromium } = require(process.env.PLAYWRIGHT_MODULE)
const base = process.env.STORYBOOK_URL || 'http://127.0.0.1:6006'
const output = path.join(__dirname, '../../artifacts/storybook')
fs.mkdirSync(output, { recursive: true })

async function main() {
    const response = await fetch(base + '/index.json')
    assert.ok(response.ok)
    const { entries } = await response.json()
    const stories = Object.values(entries).filter(entry => entry.type === 'story' && entry.title === 'Online/UX Preview')
    const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--no-sandbox'] })
    const sizes = [{ width: 320, height: 568 }, { width: 780, height: 320 }, { width: 1440, height: 900 }]
    const button = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' })
    const countButton = (page, n) => page.getByRole('group', { name: 'Number of players' }).getByRole('button', { name: n + ' players', exact: true })
    const presetStyle = button => button.evaluate(el => {
        const style = getComputedStyle(el)
        return [style.backgroundColor, style.borderTopColor, style.color]
    })
    async function disabled(page, name) {
        assert.ok(await button(page, name).isDisabled(), String(name) + ' must not execute a service action')
    }
    const checks = {
        'Google and Guest': async page => {
            await disabled(page, /Sign in with Google/)
            await button(page, /Continue as Guest/).click()
            await page.getByRole('heading', { name: 'Choose your nickname' }).waitFor()
            await page.getByLabel('Nickname').fill('Review surfer')
            assert.equal(await page.getByLabel('Nickname').inputValue(), 'Review surfer')
            await disabled(page, 'Play as Guest')
            await button(page, 'Back').click()
            await page.getByRole('heading', { name: 'Choose how to sign in' }).waitFor()
        },
        'Guest nickname': async page => {
            await page.getByLabel('Nickname').waitFor()
            assert.match(await page.getByRole('main').innerText(), /nickname cannot recover/i)
            await disabled(page, 'Play as Guest')
        },
        'Play Online': async page => {
            await disabled(page, /Quick Play.*Coming Soon/)
            await button(page, /Play with Friends/).click()
            await disabled(page, /Create private room/)
            await disabled(page, /Join private room/)
            await button(page, 'Back').click()
            await button(page, /Play vs Bots/).click()
            await disabled(page, 'Start private match')
            await button(page, 'Back').click()
            await button(page, /Resume Game/).click()
            await page.getByRole('heading', { name: 'Unfinished matches' }).waitFor()
        },
        'Play Online / no matches': async page => {
            await disabled(page, /Resume Game/)
            await disabled(page, /Quick Play/)
        },
        'Play with Friends': async page => {
            await disabled(page, /Create private room/)
            await disabled(page, /Join private room/)
            assert.ok(await page.getByLabel('Invitation').isDisabled())
            await button(page, 'Preview match setup').click()
            await page.getByRole('group', { name: 'Game Edition' }).waitFor()
            await button(page, 'Preview lobby').click()
            await page.getByRole('heading', { name: 'You are the host' }).waitFor()
        },
        'Friends match setup': async page => {
            await disabled(page, 'Your seat: Human')
            const allHuman = button(page, 'All Human')
            const vsAI = button(page, 'vs AI')
            assert.deepEqual(await presetStyle(vsAI), await presetStyle(allHuman), 'Preset actions must have the same idle style')
            assert.equal(await vsAI.getAttribute('aria-pressed'), null)
            await vsAI.click()
            await allHuman.click()
            await page.mouse.move(0, 0)
            assert.deepEqual(await presetStyle(vsAI), await presetStyle(allHuman), 'Preset actions must not retain selected styling')
            await button(page, /Competition/).click()
            await countButton(page, 4).click()
            await button(page, /Strategic Draft Experimental/).click()
            await page.getByRole('group', { name: 'Player 3', exact: true }).getByRole('button').click()
            await page.getByRole('dialog').getByRole('button', { name: 'Easy bot' }).click()
            await button(page, 'Preview lobby').click()
            await page.getByRole('heading', { name: 'You are the host' }).waitFor()
            assert.match(await page.getByRole('group', { name: 'Selected match setup' }).innerText(), /Dynamic Board · Competition.*4 players · Strategic Draft/s)
            assert.match(await page.getByRole('group', { name: 'Lobby participants' }).innerText(), /Easy bot/)
            await disabled(page, 'Start match')
            await button(page, 'Edit match setup').click()
            assert.equal(await button(page, /Strategic Draft Experimental/).getAttribute('aria-pressed'), 'true')
            assert.equal(await countButton(page, 4).getAttribute('aria-pressed'), 'true')
        },
        'Play vs Bots': async page => {
            await disabled(page, 'Your seat: Human')
            const vsAI = button(page, 'vs AI')
            assert.equal((await presetStyle(vsAI))[0], 'rgb(255, 253, 250)', 'A single preset action must remain neutral')
            await vsAI.click()
            await page.mouse.move(0, 0)
            assert.equal((await presetStyle(vsAI))[0], 'rgb(255, 253, 250)', 'Preset must not retain a filled background')
            await button(page, /Dominion/).click()
            await countButton(page, 7).click()
            assert.equal(await button(page, 'All Human').count(), 0)
            await page.getByRole('group', { name: 'Player 7', exact: true }).getByRole('button').click()
            assert.equal(await page.getByRole('dialog').getByRole('button', { name: 'Human', exact: true }).count(), 0)
            await page.getByRole('dialog').getByRole('button', { name: 'Hard bot' }).click()
            await button(page, /Fixed Board R1 reference/).click()
            assert.equal(await page.getByRole('group', { name: 'Starting positions' }).count(), 0)
            await button(page, /Classic Original rules/).click()
            assert.equal(await page.getByRole('group', { name: 'Starting positions' }).count(), 0)
            await button(page, /Dynamic Board Current playtest/).click()
            await button(page, /Strategic Draft Experimental/).click()
            await disabled(page, 'Start private match')
        },
        'Private lobby / host': async page => {
            await page.getByLabel('Bot difficulty').selectOption('medium')
            assert.match(await page.getByRole('group', { name: 'Lobby participants' }).innerText(), /Medium bot/)
            await disabled(page, 'Share invitation')
            await disabled(page, 'Add bot')
            await disabled(page, 'Remove bot')
            await disabled(page, 'Start match')
        },
        'Private lobby / member': async page => {
            await page.getByText('Waiting for the host to start.').waitFor()
            assert.match(await page.getByRole('group', { name: 'Selected match setup' }).innerText(), /Dynamic Board · Competition.*4 players · Random/s)
            assert.equal(await button(page, 'Edit match setup').count(), 0)
            assert.equal(await page.getByLabel('Bot difficulty').count(), 0)
            assert.equal(await button(page, 'Start match').count(), 0)
            assert.equal(await button(page, 'Add bot').count(), 0)
        },
        'Private lobby / host changed': async page => {
            await page.getByRole('heading', { name: 'Host changed' }).waitFor()
            assert.match(await page.getByRole('group', { name: 'Lobby participants' }).innerText(), /Kai\s+Human · Host/)
            assert.equal(await page.getByLabel('Bot difficulty').count(), 0)
        },
        'Resume Game / multiple matches': async page => {
            await disabled(page, /Dynamic Board · Competition/)
            await disabled(page, /Classic/)
        },
        'Resume Game / no matches': async page => {
            await page.getByText('No unfinished matches.', { exact: true }).waitFor()
            assert.equal(await page.getByRole('group', { name: 'Resume options' }).count(), 0)
        },
        'Resume Game / Guest': async page => {
            assert.match(await page.getByRole('main').innerText(), /original browser session/)
            await disabled(page, /Dynamic Board · Competition/)
        },
        'Reconnecting': async page => {
            await page.getByText('Reconnecting…', { exact: true }).waitFor()
            assert.match(await page.getByRole('main').innerText(), /view is stale/)
            await disabled(page, 'Play turn')
            await disabled(page, 'Retry connection')
        },
        'Reauthentication': async page => {
            await page.getByText('Sign in again', { exact: true }).waitFor()
            await disabled(page, 'Sign in with Google')
            await disabled(page, 'Play turn')
        },
        'Guest session unavailable': async page => {
            await page.getByText('Guest session unavailable', { exact: true }).waitFor()
            assert.match(await page.getByRole('main').innerText(), /cannot recover the seat by nickname/)
            assert.equal(await button(page, 'Retry connection').count(), 0)
            await disabled(page, 'Play turn')
        },
    }
    try {
        for (const [name, check] of Object.entries(checks)) {
            const story = stories.find(item => item.name === name)
            assert.ok(story, name + ' must be indexed')
            for (const viewport of sizes) {
                const page = await browser.newPage({ viewport })
                const errors = []
                const external = []
                page.on('pageerror', error => errors.push(error.message))
                page.on('request', request => {
                    const url = new URL(request.url())
                    if (['http:', 'https:'].includes(url.protocol) && url.origin !== new URL(base).origin) external.push(url.origin)
                })
                page.setDefaultTimeout(15000)
                try {
                    await page.goto(base + '/iframe.html?id=' + encodeURIComponent(story.id) + '&viewMode=story')
                    await page.getByText('Design review only', { exact: true }).waitFor()
                    await page.getByRole('img', { name: 'Surf King' }).evaluate(img => img.decode())
                    assert.ok(await page.getByRole('main').evaluate(el => el.scrollWidth <= el.clientWidth + 1), name + ' overflows the viewport')
                    await page.screenshot({ path: path.join(output, story.id + '-' + viewport.width + '.png') })
                    await check(page)
                    assert.deepEqual(errors, [], name + ' has uncaught errors')
                    assert.deepEqual(external, [], name + ' must not contact external services')
                } finally { await page.close() }
            }
        }
        console.log('Online UX: ' + Object.keys(checks).length * sizes.length + ' story/viewport checks verified.')
    } finally { await browser.close() }
}

main().catch(error => { console.error(error); process.exitCode = 1 })
