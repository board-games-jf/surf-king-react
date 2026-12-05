const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { chromium } = require(process.env.PLAYWRIGHT_MODULE)
const base = process.env.STORYBOOK_URL || 'http://127.0.0.1:6006'
const output = path.join(__dirname, '../../artifacts/storybook')
fs.mkdirSync(output, { recursive: true })

async function assertUniformCards(cards, count) {
    assert.equal(await cards.count(), count)
    const sizes = await cards.evaluateAll(nodes => nodes.map(el => ({
        width: el.offsetWidth, height: el.offsetHeight, ratio: getComputedStyle(el).aspectRatio,
    })))
    assert.ok(sizes.every(s => s.width > 0 && s.height > 0 && s.ratio === '5 / 7' &&
        Math.abs(s.width / s.height - 5 / 7) < .02 &&
        s.width === sizes[0].width && s.height === sizes[0].height), JSON.stringify(sizes))
}

// Check real computed foreground/background pairs, not just theme attributes.
async function assertThemeText(locator, expectedSurface) {
    await locator.waitFor()
    const result = await locator.evaluate(el => {
        const style = getComputedStyle(el)
        const rgb = value => value.match(/[\d.]+/g).map(Number)
        const lum = value => rgb(value).slice(0, 3).map(v => {
            v /= 255
            return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4
        }).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0)
        let background = style.backgroundColor
        for (let parent = el.parentElement; rgb(background)[3] === 0 && parent; parent = parent.parentElement) {
            if (parent.classList.contains('sk-surfboard-core')) {
                // The deck now has material gradients in both themes. Use
                // the darkest ivory stop for the inventory text contrast.
                background = el.closest('.sk-surfboard-inventory') ? 'rgb(219, 169, 104)' : 'rgb(7, 86, 98)'
                break
            }
            background = getComputedStyle(parent).backgroundColor
        }
        const a = lum(style.color), b = lum(background)
        return { text: el.textContent.trim(), foreground: style.color, background, ratio: (Math.max(a,b)+.05)/(Math.min(a,b)+.05) }
    })
    if (expectedSurface) assert.equal(result.background, expectedSurface, JSON.stringify(result))
    assert.ok(result.ratio >= 4.5, 'Text contrast: ' + JSON.stringify(result))
}

// Rules navigation shares a foreground with both semantic surfaces.
async function assertRulesNavigationContrast(reference, theme) {
    const buttons = reference.locator('.sk-rules-navigation button')
    assert.equal(await buttons.count(), 2)
    const foreground = theme === 'dark' ? 'rgb(242, 250, 249)' : 'rgb(18, 57, 74)'
    for (const button of await buttons.all()) {
        const selected = await button.getAttribute('aria-pressed') === 'true'
        const surface = theme === 'dark'
            ? (selected ? 'rgb(32, 91, 101)' : 'rgb(25, 63, 80)')
            : (selected ? 'rgb(216, 243, 237)' : 'rgb(237, 246, 245)')
        await assertThemeText(button, surface)
        assert.equal(await button.evaluate(el => getComputedStyle(el).color), foreground)
    }
}

async function assertCenteredHand(page, dock, selector) {
    const deck = await dock.locator('.sk-surfboard-deck-slot').boundingBox()
    const hand = page.locator(selector)
    await hand.waitFor()
    const cards = await hand.locator('.r1-card-view').evaluateAll(nodes => nodes.map(node => {
        const box = node.getBoundingClientRect()
        return { left: box.left, right: box.right }
    }))
    assert.ok(deck && cards.length > 0)
    const left = Math.min(...cards.map(card => card.left))
    const right = Math.max(...cards.map(card => card.right))
    const dockWidth = await dock.evaluate(el => el.getBoundingClientRect().width)
    if (right - left <= dockWidth) {
        assert.ok(Math.abs((left + right) / 2 - (deck.x + deck.width / 2)) <= 6,
            'Open card faces are centered on the board, not the inventory button')
    }
}

function deckScale(viewport) {
    return viewport.width >= 1680 && viewport.height >= 850 ? 1.5 :
        viewport.width >= 1200 && viewport.height >= 650 ? 1.25 : 1
}

async function assertMovementWood(indicator) {
    assert.ok(await indicator.evaluate(async el => {
        const style = getComputedStyle(el)
        const match = style.backgroundImage.match(/^url\(["']?(.*?)["']?\)$/)
        if (!match || !(match[1].includes('surfboard-wood-material') || match[1].startsWith('data:image/webp;base64,'))) return false
        const image = new Image()
        image.src = match[1]
        await image.decode()
        return image.naturalWidth === 300 && image.naturalHeight === 57 &&
            style.backgroundSize === 'cover' && style.backgroundRepeat === 'no-repeat'
    }), 'Movement uses the actual approved wood material without tiling or stretching')
}

async function assertSurfboardCore(dock) {
    const core = dock.locator('.sk-surfboard-core')
    const deck = core.locator('.sk-surfboard-deck-slot')
    await deck.waitFor()
    const outline = await deck.boundingBox()
    assert.ok(outline)
    assert.equal(await core.locator('.sk-personal-resources, .sk-surfboard-turn-context').count(), 0)
    assert.equal(await deck.getAttribute('aria-hidden'), 'true')
    assert.equal(await core.locator('.sk-surfboard-outline').count(), 1)
    assert.equal(await core.locator('.sk-surfboard-rail').count(), 1)
    // The colored endcaps must be cropped from the same rail path, not
    // independent rounded rectangles or scaled approximations.
    const capGeometry = await core.evaluate(el => {
        const rail = el.querySelector('.sk-surfboard-rail')
        const caps = [...el.querySelectorAll('.sk-surfboard-tail-cap, .sk-surfboard-nose-cap')]
        return {
            sameRail: caps.every(cap => cap.querySelector('path').getAttribute('d') === rail.getAttribute('d') &&
                cap.hasAttribute('clip-path') && Number(cap.dataset.bandEnd) > Number(cap.dataset.bandStart)),
            count: caps.length,
            expected: Number(!!el.querySelector('.sk-surfboard-inventory')) + Number(!!el.querySelector('.sk-surfboard-finish')),
            transparent: [...el.querySelectorAll('.sk-surfboard-inventory button, .sk-surfboard-finish button')]
                .every(button => getComputedStyle(button).backgroundColor === 'rgba(0, 0, 0, 0)'),
        }
    })
    assert.equal(capGeometry.sameRail, true)
    assert.equal(capGeometry.count, capGeometry.expected)
    assert.equal(capGeometry.transparent, true)
    const originalTail = await core.evaluate(el => {
        const cap = el.querySelector('.sk-surfboard-tail-cap')
        if (!cap) return !el.querySelector('.sk-surfboard-tail-art, .sk-surfboard-tail-stationary')
        const face = cap.querySelector('.sk-surfboard-panel-keycap')
        return !!face && !!cap.querySelector('.sk-surfboard-panel-socket') &&
            face.querySelectorAll('path').length >= 3 &&
            !el.querySelector('.sk-surfboard-tail-art, .sk-surfboard-tail-stationary, .sk-surfboard-tail-extension, .sk-surfboard-idle-tip')
    })
    assert.equal(originalTail, true, 'Cards uses the restored original ivory rail keycap')
    const middleCaps = await core.evaluate(el => {
        const rail = el.querySelector('.sk-surfboard-rail')
        return [...el.querySelectorAll('.sk-surfboard-command-cap')].map(cap => {
            const button = el.querySelector(cap.dataset.command.startsWith('recovery-') ? `button[data-recovery-source="${cap.dataset.command.slice(9)}"]` : cap.dataset.command === 'attack' ? 'button.r1-drop-shortcut' : 'button.r1-reopen-dice')
            return !!button && cap.querySelector('path').getAttribute('d') === rail.getAttribute('d') &&
                cap.hasAttribute('clip-path') &&
                Number(cap.dataset.bandEnd) - Number(cap.dataset.bandStart) >= button.getBoundingClientRect().width - 1 &&
                getComputedStyle(button).backgroundColor === 'rgba(0, 0, 0, 0)' &&
                getComputedStyle(button).borderTopWidth === '0px' &&
                getComputedStyle(button).borderRadius === '0px' &&
                (cap.dataset.command !== 'attack' || (
                    el.querySelector('image.sk-surfboard-attack-fill')?.getAttribute('href')?.includes('attack-command') &&
                    el.querySelector('image.sk-surfboard-attack-fill')?.getAttribute('preserveAspectRatio') === 'xMidYMid meet' &&
                    el.querySelector('.sk-surfboard-attack-face .sk-surfboard-attack-bevel')?.getAttribute('stroke')?.includes('attack-bevel') &&
                    getComputedStyle(button.querySelector('.sk-attack-command-art')).objectPosition === '56% 40%' &&
                    getComputedStyle(button.querySelector('.sk-attack-command-art')).opacity === '0'
                ))
        })
    })
    assert.ok(middleCaps.every(Boolean), 'Integrated commands use the full-height rail, not independent backgrounds')
    const inventory = core.locator('.sk-surfboard-inventory')
    const button = inventory.locator('button.r1-hand-toggle')
    if (await button.count()) {
        assert.equal(await button.count(), 1)
        assert.match(await button.locator('.r1-hand-count').innerText(), /^\d+$/)
        assert.equal(await button.locator(':scope > svg, .r1-hand-toggle-chevron').count(), 0)
        const box = await button.boundingBox()
        assert.ok(box && box.width >= 44 && box.height >= 44)
        if (!(await core.locator('.sk-surfboard-actions').isVisible()) && !(await core.locator('.sk-surfboard-finish').count())) {
            const scale = await core.evaluate(el => Number(getComputedStyle(el).getPropertyValue('--sk-deck-scale')) || 1)
            assert.ok(outline.width <= 251 * scale, 'Idle deck is compact at its responsive density')
            assert.ok(Math.abs(box.x + box.width / 2 - outline.x - outline.width / 2) <= 3,
                'Compact inventory is centered')
        }
    }
    // Test the actual SVG silhouette, not merely the rectangular viewport.
    // Every visible command and inventory control must fit the painted outline.
    const containment = await core.evaluate(el => {
        const path = el.querySelector('.sk-surfboard-outline')
        const inverse = path.getScreenCTM().inverse()
        const board = el.querySelector('.sk-surfboard-deck-slot').getBoundingClientRect()
        const selectors = '.sk-surfboard-inventory button, .sk-surfboard-inventory .sk-personal-cards, .sk-surfboard-actions button, .sk-surfboard-actions .r1-turn-guidance > span, .sk-surfboard-actions .sk-personal-dock-guidance, .sk-surfboard-finish button'
        return [...el.querySelectorAll(selectors)].filter(node => node.getClientRects().length).flatMap(node => {
            const rect = node.getBoundingClientRect()
            const inset = 2
            const corners = [[rect.left+inset,rect.top+inset], [rect.right-inset,rect.top+inset], [rect.left+inset,rect.bottom-inset], [rect.right-inset,rect.bottom-inset]]
            return corners.every(([x,y]) => path.isPointInFill(new DOMPoint(x,y).matrixTransform(inverse))) ? [] :
                [{ element: node.className, text: node.textContent.trim(), rect: [rect.x,rect.y,rect.width,rect.height] }]
        })
    })
    assert.deepEqual(containment, [], 'Deck content crosses its real silhouette')
    assert.equal(await core.locator('.sk-surfboard-stringer').count(), 1)
    const counts = core.locator('.r1-hand-count:visible, .sk-personal-cards:visible')
    for (const count of await counts.all()) await assertThemeText(count)
    const rim = await core.locator('.sk-surfboard-rim-depth').evaluate(el => {
        const box = el.getBBox()
        const matrix = el.transform.baseVal.consolidate().matrix
        const top = new DOMPoint(box.x, box.y).matrixTransform(matrix)
        const bottom = new DOMPoint(box.x + box.width, box.y + box.height).matrixTransform(matrix)
        const view = el.ownerSVGElement.viewBox.baseVal
        return { top: top.y, bottom: bottom.y, height: view.height }
    })
    assert.ok(rim.top >= 0 && rim.bottom <= rim.height, 'Depth stays inside the deck viewBox')
    return outline
}

async function main() {
    const response = await fetch(base + '/index.json')
    assert.ok(response.ok, 'Storybook index must be served')
    const { entries } = await response.json()
    const stories = Object.values(entries).filter(entry => entry.type === 'story')
    // Keep independently reviewable components in one place, without breaking
    // bookmarked story IDs or retaining duplicate current/Patterns entries.
    const expectedComponents = [
        'Actions/Button', 'Actions/Icon button', 'Actions/Close button', 'Forms & Selection/Text field',
        'Forms & Selection/Selection control', 'Forms & Selection/Participant controller', 'Forms & Selection/Language picker',
        'Feedback/Status badge', 'Feedback/Notice', 'Surfaces & Overlays/Panel', 'Players/Energy', 'Players/Player HUD',
        'Cards/Faces', 'Cards/Inspection', 'Match/Status', 'Match/Utilities', 'Match/Surfboard HUD', 'Match/Hex inspection',
    ].map(name => 'Components/' + name)
    const actualComponents = [...new Set(stories.map(entry => entry.title).filter(title => title.startsWith('Components/')))]
    assert.deepEqual(actualComponents.sort(), expectedComponents.sort())
    for (const title of expectedComponents) {
        assert.ok(Object.values(entries).some(entry => entry.type === 'docs' && entry.title === title), title + ' must expose individual Autodocs')
    }
    assert.ok(stories.every(entry => !entry.title.startsWith('Patterns/')))
    assert.ok(!stories.some(entry => entry.title === 'Journeys/Online entry' && entry.name === 'New player'), 'Public Home owns the new-player entry')
    assert.ok(!stories.some(entry => entry.title === 'Components/Cards/Faces' && ['Selected face', 'Blocked face', 'New card', 'New and blocked', 'Energy placement comparison'].includes(entry.name)), 'Current card states use the interactive face and comparison; historical designs stay in Legacy')
    assert.equal(entries['components-cards--interactive']?.title, 'Components/Cards/Faces')
    assert.equal(entries['components-participant-controller--participant-controller']?.title, 'Components/Forms & Selection/Participant controller')
    for (const [id, title] of [
        ['current-turn-dock--round-one', 'Components/Match/Surfboard HUD'],
        ['current-card-inspection--waiting', 'Components/Cards/Inspection'],
        ['current-hex-inspection--free-movement', 'Components/Match/Hex inspection'],
    ]) assert.equal(entries[id]?.title, title, 'Preserve stable story ID ' + id)
    const find = (title, name) => {
        const entry = stories.find(item => item.title === title && item.name === name)
        assert.ok(entry, title + ' / ' + name + ' must be indexed')
        return entry.id
    }
    const browser = await chromium.launch({ channel: 'chrome', headless: true,
        args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] })
    try {
        async function open(title, name, viewport, check, { edition = 'dynamic', theme = 'light', view = '3d', deviceScaleFactor = 1, hasTouch = false } = {}) {
            const id = find(title, name)
            const page = await browser.newPage({ viewport, deviceScaleFactor, hasTouch, isMobile: hasTouch })
            const errors = []
            page.on('pageerror', error => errors.push(error.message))
            page.setDefaultTimeout(60000)
            try {
                console.log('Checking ' + id + ' at ' + viewport.width + 'x' + viewport.height)
                await page.goto(base + '/iframe.html?id=' + encodeURIComponent(id) + '&viewMode=story&globals=surfKingTheme:' + theme + ';surfKingMode:' + edition + ';surfKingView:' + view)
                if (title === 'Components/Match/Surfboard HUD') {
                    if (name === 'Commands / state gallery (R1)') {
                        await page.locator('.sk-command-state-gallery').waitFor()
                    } else {
                        await page.locator('.sk-isolated-surfboard-preview').waitFor()
                        await page.getByRole('group', { name: 'Player control dock' }).waitFor()
                    }
                    assert.equal(await page.locator('.sk-player-hud, .r1-player-badge, .r1-card-piles, .sk-classic-public-controls, .surf-map, .surf-scene, .r1-movement-access').count(), 0, 'Isolated Surfboard HUD never mounts unrelated match chrome')
                }
                if ((['Foundations/Visual direction', 'Components/Cards/Faces', 'Components/Players/Energy', 'Legacy/Design comparisons/Card energy placement'].includes(title) || /^Components\/(Actions|Forms & Selection|Feedback|Surfaces & Overlays)\//.test(title))) {
                    const canvas = page.locator('[data-review-canvas]')
                    await canvas.waitFor()
                    assert.equal(await canvas.getAttribute('data-theme'), theme, 'Review canvas shares the global theme')
                    assert.equal(await canvas.locator('.sk-next-top, .sk-next-theme, .sk-next-brand').count(), 0, 'Isolated review excludes the player-screen header')
                }
                await check(page)
                assert.deepEqual(errors, [], id + ' must render without uncaught errors')
                await page.screenshot({ path: path.join(output, id + '-' + edition + '-' + view + '-' + theme + '-' + viewport.width + 'x' + viewport.height + '.png'), timeout: 60000 })
            } catch (error) {
                console.error('Failed story: ' + id + ' at ' + viewport.width + 'x' + viewport.height)
                await page.screenshot({ path: path.join(output, id + '-' + viewport.width + 'x' + viewport.height + '-failure.png'), timeout: 10000 }).catch(() => {})
                throw error
            } finally { await page.close() }
        }
        // Verify actual review media before the known independent card-inspection failure.
        for (const [theme, viewport] of [
            ['light', {width:1440,height:900}],
            ['dark', {width:390,height:844}],
            ['light', {width:780,height:320}],
        ]) {
            await open('Screens/Home', 'Illustrated scenery (review)', viewport, async page => {
                await page.emulateMedia({ reducedMotion: 'no-preference' })
                const scene = theme === 'dark' ? 'dusk' : 'day'
                const poster = page.locator('.sk-beach-illustrated-poster')
                const video = page.locator('.sk-beach-illustrated-video')
                await poster.waitFor({timeout:15000})
                assert.match(await poster.getAttribute('src'), new RegExp('beach-' + scene + '\\.webp
        // Run before unrelated match chrome checks so regressions are reported independently.
        for (const [edition, theme, viewport] of [
            ['dynamic', 'light', {width:1440,height:900}],
            ['dynamic', 'dark', {width:320,height:568}],
            ['fixed', 'dark', {width:1440,height:900}],
            ['fixed', 'light', {width:780,height:320}],
        ]) {
            await open('Components/Match/Surfboard HUD', 'Full hand', viewport, async page => {
                const hand = page.locator('.r1-hand')
                const cards = hand.locator('button.r1-card-view')
                await hand.waitFor()
                const count = await cards.count()
                assert.equal(count,5)
                const card = hand.getByRole('button', {name:/^Stone/})
                assert.equal(await card.getAttribute('aria-disabled'),'false')
                await card.click()
                const detail = page.getByLabel('Card information')
                await detail.waitFor()
                assert.equal(await detail.getAttribute('data-selected'),'true')
                assert.equal(await card.getAttribute('aria-pressed'),'true')
                assert.equal(await cards.count(),count)
                assert.ok(await card.isVisible())
                await page.getByRole('button',{name:'Hide cards',exact:true}).waitFor()
                await detail.getByRole('button',{name:'Deselect card'}).click()
                await detail.waitFor({state:'detached'})
                assert.equal(await cards.count(),count)
                assert.equal(await card.getAttribute('aria-pressed'),'false')
            }, {edition,theme})
        }
        // Run shared dismiss interactions independently of gameplay smoke failures.
        for (const [theme,hasTouch,viewport] of [
            ['light',false,{width:1440,height:900}],
            ['dark',false,{width:1440,height:900}],
            ['light',true,{width:320,height:568}],
            ['dark',true,{width:780,height:320}],
        ]) {
            await open('Components/Actions/Close button','Interactive',viewport,async page => {
                const close = page.getByRole('button',{name:'Close example',exact:true})
                await close.scrollIntoViewIfNeeded()
                const svg = close.locator('svg')
                const geometry = await close.boundingBox()
                assert.equal(geometry.width,44)
                assert.equal(geometry.height,44)
                assert.equal(await svg.evaluate(el=>el.getBoundingClientRect().width),18)
                assert.equal(await close.evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)')
                assert.equal(await page.getByRole('button',{name:'Disabled close example'}).isDisabled(),true)
                const x=geometry.x+22, y=geometry.y+22
                const pressed = () => page.waitForFunction(()=>getComputedStyle(document.querySelector('[data-close-review] .r1-close-button')).boxShadow !== 'none')
                if (hasTouch) {
                    const session = await page.context().newCDPSession(page)
                    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
                    await page.waitForFunction(()=>document.querySelector('[data-close-review] .r1-close-button').hasAttribute('data-touch-pressed'))
                    await pressed()
                    await close.screenshot({path:path.join(output,'close-pressed-touch-'+theme+'.png')})
                    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
                    await page.getByText('Dismissals: 1',{exact:true}).waitFor()
                    await page.waitForFunction(()=>getComputedStyle(document.querySelector('[data-close-review] .r1-close-button')).backgroundColor==='rgba(0, 0, 0, 0)')
                    assert.equal(await close.getAttribute('data-touch-pressed'),null)
                    const next = await close.boundingBox()
                    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:next.x+22,y:next.y+22}]})
                    await page.waitForFunction(()=>document.querySelector('[data-close-review] .r1-close-button').hasAttribute('data-touch-pressed'))
                    await session.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]})
                    await page.waitForFunction(()=>!document.querySelector('[data-close-review] .r1-close-button').hasAttribute('data-touch-pressed'))
                    assert.equal(await page.getByText('Dismissals: 1',{exact:true}).count(),1,'Cancelled touch must not activate dismiss')
                    await session.detach()
                } else {
                    await close.hover()
                    await page.waitForFunction(()=>getComputedStyle(document.querySelector('[data-close-review] .r1-close-button')).backgroundColor!=='rgba(0, 0, 0, 0)')
                    await close.screenshot({path:path.join(output,'close-hover-'+theme+'.png')})
                    await page.mouse.down()
                    await pressed()
                    await close.screenshot({path:path.join(output,'close-pressed-'+theme+'.png')})
                    await page.mouse.up()
                    await page.getByText('Dismissals: 1',{exact:true}).waitFor()
                    await page.mouse.move(0,0)
                    await close.focus()
                    await page.keyboard.press('Tab')
                    await page.keyboard.press('Shift+Tab')
                    assert.equal(await close.evaluate(el=>el.matches(':focus-visible')),true)
                    await page.keyboard.press('Space')
                    await page.getByText('Dismissals: 2',{exact:true}).waitFor()
                }
                assert.equal((await close.boundingBox()).width,44,'Interaction never shrinks the hit area')
            },{theme,hasTouch})
        }
        for (const viewport of [{ width: 320, height: 568 }, { width: 1440, height: 900 }]) {
            await open('Legacy/Foundations', 'Brand And Type', viewport, async page => {
                await page.getByRole('heading', { name: 'Brand and typography baseline' }).waitFor()
                await page.getByRole('img', { name: 'Surf King' }).evaluate(img => img.decode())
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
            })
            await open('Legacy/Foundations', 'Existing Palette', viewport, async page => {
                await page.getByRole('heading', { name: 'Existing visual foundations' }).waitFor()
                assert.equal(await page.locator('.sk-review-swatch').count(), 16)
                assert.equal(await page.locator('.sk-review-swatch > span').first().evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(255, 245, 230)')
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
            })
            await open('Legacy/Foundations', 'Action Baseline', viewport, async page => {
                await page.getByRole('button', { name: 'Online', exact: true }).click()
                await page.getByText('Last action: Online', { exact: true }).waitFor()
                await page.getByRole('button', { name: '3', exact: true }).click()
                assert.equal(await page.getByRole('button', { name: 'Select' }).getAttribute('aria-pressed'), 'true')
                assert.equal(await page.getByRole('button', { name: 'Unavailable' }).isDisabled(), true)
                await page.getByRole('button', { name: 'Close', exact: true }).click()
                await page.getByText('Last action: Close', { exact: true }).waitFor()
            })
            await open('Legacy/Local entry', 'Home', viewport, async page => {
                await page.getByRole('heading', { name: 'Surf King' }).waitFor()
                await page.getByRole('link', { name: 'Online', exact: true }).click()
                await page.getByText('Story navigation only: /online', { exact: true }).waitFor()
            })
            for (const [name, ruleset, positions] of [
                ['Dynamic Setup', 'adaptive', 'random'], ['Fixed Setup', 'R1', 'random'],
                ['Classic Setup', 'legacy', 'random'], ['Draft Setup', 'adaptive', 'draft'],
            ]) {
                await open('Legacy/Local entry', name, viewport, async page => {
                    await page.getByRole('group', { name: 'Game Edition' }).waitFor()
                    await page.getByRole('button', { name: /Play$/ }).click()
                    await page.getByRole('heading', { name: 'Selected match configuration' }).waitFor()
                    const setup = JSON.parse(await page.locator('output').innerText())
                    assert.equal(setup.ruleset, ruleset)
                    assert.equal(setup.positions, positions)
                    await page.getByRole('button', { name: 'Reset setup' }).click()
                    await page.getByRole('group', { name: 'Game Edition' }).waitFor()
                })
            }
        }
        for (const viewport of [{ width: 320, height: 568 }, { width: 1440, height: 900 }]) {
            await open('Foundations/Visual direction', 'Visual direction', viewport, async page => {
                await page.getByRole('heading', { name: 'Surf King — Visual direction' }).waitFor()
                const brand = page.locator('.sk-next-brand-reference').getByRole('img', { name: 'Surf King', exact: true })
                await brand.evaluate(img => img.decode())
                assert.match(await brand.getAttribute('src'), /cardback[^/]*\.webp(?:\?.*)?$/)
                assert.equal(await page.locator('.sk-next-seat').count(), 7)
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
            })
            await open('Components/Actions/Button', 'Variants', viewport, async page => {
                await page.getByRole('button', { name: 'Play match' }).click()
                await page.getByText('Primary selected', { exact: true }).waitFor()
                assert.equal(await page.getByRole('button', { name: 'Coming soon' }).isDisabled(), true)
                assert.equal(await page.locator('.r1-card-view').count(), 0, 'Cards have one dedicated review location')
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
            })
            await open('Components/Actions/Icon button', 'Variants', viewport, async page => {
                assert.equal(await page.getByRole('button', {name:'Light'}).getAttribute('aria-pressed'),'true')
                assert.equal(await page.getByRole('button', {name:'Disabled example'}).isDisabled(),true)
                await page.getByRole('button', {name:'Dark',exact:true}).click()
                await page.waitForFunction(()=>document.querySelector('[data-review-canvas]').dataset.theme === 'dark')
                assert.equal(await page.getByRole('button', {name:'Dark',exact:true}).getAttribute('aria-pressed'),'true')
            })
            await open('Components/Forms & Selection/Selection control', 'Interactive', viewport, async page => {
                await page.getByRole('button', { name: 'Bots', exact: true }).click()
                assert.equal(await page.getByRole('button', { name: 'Bots', exact: true }).getAttribute('aria-pressed'), 'true')
                await page.getByText('Selected: Bots', { exact: true }).waitFor()
            })
            await open('Components/Forms & Selection/Text field', 'Interactive', viewport, async page => {
                await page.getByRole('textbox', { name: 'Nickname' }).fill('Test surfer')
                await page.getByText('Nickname: Test surfer', { exact: true }).waitFor()
            })
            await open('Components/Forms & Selection/Language picker', 'Interactive', viewport, async page => {
                const picker = page.getByRole('combobox',{name:'Language'})
                assert.equal(await picker.locator('option').count(),5)
                const width = (await picker.boundingBox()).width
                for (const locale of ['pt-PT','pt-BR','fr','es','en']) {
                    await picker.selectOption(locale)
                    assert.equal(await picker.inputValue(),locale)
                    assert.equal((await picker.boundingBox()).width,width)
                }
            })
            await open('Components/Feedback/Status badge', 'Variants', viewport, async page => {
                assert.equal(await page.locator('.sk-next-chip').count(),3)
                assert.equal(await page.locator('.sk-next-chip--alert').count(),1)
            })
            await open('Components/Feedback/Notice', 'Example', viewport, async page => {
                assert.equal(await page.getByRole('status').textContent(),'Your connection was interrupted. Game actions remain unavailable.')
            })
            await open('Components/Surfaces & Overlays/Panel', 'Example', viewport, async page => {
                await page.locator('.sk-next-panel').getByRole('heading',{name:'Panel'}).waitFor()
            })
            await open('Screens/Home', 'Public home', viewport, async page => {
                const logo = page.locator('.sk-next-brand-art').getByRole('img', { name: 'Surf King', exact: true })
                await logo.evaluate(img => img.decode())
                const originalSrc = await logo.getAttribute('src')
                const footer = page.locator('.sk-next-footer')
                assert.equal(await footer.evaluate(el => getComputedStyle(el).backgroundColor), 'rgba(0, 0, 0, 0)')
                assert.equal(await footer.getByRole('link', { name: 'Privacy Policy' }).getAttribute('href'), '/privacy/index.html')
                assert.equal(await footer.getByRole('link', { name: 'Terms of Service' }).getAttribute('href'), '/terms/index.html')
                assert.equal(await footer.getByRole('link').count(), 2)
                assert.ok(!(await page.locator('.sk-next').innerText()).match(/Storybook only|Design candidate|Preview only/))
                assert.match(originalSrc, /cardback[^/]*\.webp(?:\?.*)?$/)
                assert.equal(await page.getByRole('img', { name: 'Surf King', exact: true }).count(), 1)
                const sceneCards = page.locator('.sk-next-brand-card')
                assert.equal(await sceneCards.count(), 2)
                for (const art of await sceneCards.all()) await art.evaluate(img => img.decode())
                assert.match(await sceneCards.first().getAttribute('src'), /bigwave[^/]*\.webp(?:\?.*)?$/)
                assert.match(await sceneCards.last().getAttribute('src'), /hangloose[^/]*\.webp(?:\?.*)?$/)
                await page.emulateMedia({ reducedMotion: 'no-preference' })
                const shore = page.locator('.sk-beach-tide--shore')
                const birds = page.locator('.sk-beach-flight')
                assert.equal(await birds.count(), 4)
                const glide = birds.first().locator('.sk-beach-glide')
                const wing = birds.first().locator('.sk-beach-wing--left')
                assert.equal(await birds.first().locator('.sk-beach-wing').count(), 2)
                assert.equal(await glide.evaluate(el => getComputedStyle(el).animationName), 'sk-beach-glide')
                assert.equal(await wing.evaluate(el => getComputedStyle(el).animationName), 'sk-beach-wing-left')
                await page.waitForFunction(() => [...document.querySelectorAll('.sk-beach-flight')].every(el => el.dataset.routeReady === 'true'))
                assert.ok(await birds.evaluateAll(nodes => nodes.every(el => parseFloat(getComputedStyle(el).animationDuration) >= 120 && getComputedStyle(el).offsetPath.startsWith('path(') && el.style.getPropertyValue('--flight-path').includes(' C '))))
                assert.equal(await page.locator('.sk-beach-flight[data-returning="true"]').count(), 2)
                assert.equal(await page.locator('.sk-beach-grain').count(), 1)
                assert.equal(await shore.evaluate(el => getComputedStyle(el).animationName), 'sk-beach-tide')
                assert.equal(await birds.first().evaluate(el => getComputedStyle(el).animationName), 'sk-beach-flight')
                assert.notEqual(await birds.nth(0).getAttribute('data-direction'), await birds.nth(1).getAttribute('data-direction'))
                const scenery = page.getByRole('button', { name: 'Pause scenery' })
                assert.equal(await scenery.getAttribute('data-scenery-control'), 'pause')
                assert.equal(await scenery.locator('svg').count(), 1)
                assert.equal(await scenery.innerText(), '')
                await scenery.click()
                assert.equal(await shore.evaluate(el => getComputedStyle(el).animationPlayState), 'paused')
                assert.equal(await birds.first().evaluate(el => getComputedStyle(el).animationPlayState), 'paused')
                assert.equal(await glide.evaluate(el => getComputedStyle(el).animationPlayState), 'paused')
                assert.equal(await wing.evaluate(el => getComputedStyle(el).animationPlayState), 'paused')
                const resumeScenery = page.getByRole('button', { name: 'Resume scenery' })
                assert.equal(await resumeScenery.getAttribute('data-scenery-control'), 'play')
                await resumeScenery.click()
                assert.equal(await shore.evaluate(el => getComputedStyle(el).animationPlayState), 'running')
                await page.emulateMedia({ reducedMotion: 'reduce' })
                assert.equal(await shore.evaluate(el => getComputedStyle(el).animationName), 'none')
                assert.equal(await birds.first().evaluate(el => getComputedStyle(el).animationName), 'none')
                assert.equal(await birds.first().evaluate(el => getComputedStyle(el).offsetPath), 'none')
                assert.equal(await glide.evaluate(el => getComputedStyle(el).animationName), 'none')
                assert.equal(await wing.evaluate(el => getComputedStyle(el).animationName), 'none')
                assert.equal(await page.locator('.sk-next-hero-art').count(), 0)
                assert.equal(await page.locator('.sk-next-brand-art').locator('span').count(), 0)
                assert.ok(await page.locator('.sk-next-brand-art').evaluate(el => el.getBoundingClientRect().height <= 48))
                const primary = page.getByRole('button', { name: 'Continue as Guest', exact: true })
                assert.equal(await primary.evaluate(el => getComputedStyle(el).backgroundImage), 'none')
                assert.equal(await primary.evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(0, 119, 141)')
                assert.equal(await page.getByRole('button', { name: 'Play local' }).count(), 0)
                assert.equal(await page.getByRole('button', { name: 'Play online', exact: true }).count(), 0)
                assert.equal(await page.locator('.sk-next').getAttribute('data-theme'), 'light')
                await page.getByRole('button', { name: /Dark/ }).click()
                await page.locator('.sk-next[data-theme="dark"]').waitFor()
                assert.equal(await logo.getAttribute('src'), originalSrc)
                assert.equal(await primary.evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(117, 223, 212)')
                await page.getByRole('button', { name: 'Sign in with Google' }).click()
                await page.getByRole('heading', { name: 'Welcome, Alex' }).waitFor()
                await page.getByText('Google account', { exact: true }).waitFor()
                await page.getByRole('button', { name: 'Play', exact: true }).waitFor()
                assert.equal(await page.getByRole('button', { name: 'Save profile' }).count(), 0)
                assert.equal(await page.getByRole('button', { name: /Quick Play/ }).isDisabled(), true)
                assert.equal(await page.locator('.sk-next').getAttribute('data-theme'), 'dark')
                await page.getByRole('button', { name: 'Edit profile' }).click()
                await page.getByRole('textbox', { name: 'Nickname' }).fill('Wave Rider')
                await page.getByRole('button', { name: 'Save profile' }).click()
                await page.getByRole('heading', { name: 'Welcome, Wave Rider' }).waitFor()
                await page.getByRole('button', { name: 'Sign out', exact: true }).click()
                await page.getByRole('button', { name: 'Sign in with Google' }).waitFor()
                await page.getByRole('button', { name: /Light/ }).click()
                await page.locator('.sk-next[data-theme="light"]').waitFor()
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
            })
        }
        await open('Screens/Home', 'Development home', { width: 390, height: 844 }, async page => {
            await page.getByRole('button', { name: 'Play local' }).click()
            await page.getByRole('heading', { name: 'Play local', exact: true }).waitFor()
            await page.getByRole('button', { name: 'Back home', exact: true }).click()
            await page.getByRole('button', { name: 'Sign in with Google' }).waitFor()
            await page.getByRole('button', { name: 'Play local' }).waitFor()
        })
        await open('Screens/Home', 'Public home', { width: 390, height: 844 }, async page => {
            await page.getByRole('button', { name: 'Continue as Guest' }).click()
            assert.equal(await page.getByRole('button', { name: 'Play as Guest' }).isDisabled(), true)
            await page.getByRole('textbox', { name: 'Nickname' }).fill('  Wave Rider  ')
            await page.getByRole('button', { name: 'Play as Guest' }).click()
            await page.getByRole('heading', { name: 'Welcome, Wave Rider' }).waitFor()
            assert.equal(await page.getByRole('button', { name: 'Save profile' }).count(), 0)
            await page.getByRole('button', { name: 'Play', exact: true }).click()
            await page.getByRole('heading', { name: 'New game' }).waitFor()
            await page.getByRole('button', { name: 'Cancel', exact: true }).click()
            await page.getByRole('button', { name: 'Sign out', exact: true }).click()
            await page.getByRole('button', { name: 'Confirm sign out' }).click()
            await page.getByRole('button', { name: 'Sign in with Google' }).waitFor()
            assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
        })
        await open('Journeys/Online entry', 'Returning player', { width: 390, height: 844 }, async page => {
            await page.getByRole('heading', { name: 'Welcome, Alex' }).waitFor()
            assert.equal(await page.getByRole('button', { name: 'Sign in with Google' }).count(), 0)
            await page.getByRole('button', { name: 'Resume Game' }).click()
            assert.equal(await page.getByRole('button', { name: 'Resume Game' }).getAttribute('aria-pressed'), 'true')
        })
        for (const viewport of [{ width: 320, height: 460 }, { width: 390, height: 844 }, { width: 780, height: 320 }, { width: 1440, height: 900 }]) {
            await open('Screens/Home', 'Public home', viewport, async page => {
                const language = page.locator('.sk-next-language select')
                const shell = page.locator('.sk-next')
                const assertFits = async () => {
                    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'horizontal page overflow')
                    assert.deepEqual(await page.locator('.sk-next-top, .sk-next-hero-copy, .sk-next-auth-inline, .sk-next-auth-inline button, .sk-next-legal').evaluateAll(nodes => nodes.filter(el => el.scrollWidth > el.clientWidth + 2).map(el => el.className)), [], 'clipped localized controls')
                }
                // Home renders only after asynchronous locale initialization.
                await language.waitFor({ state: 'visible' })
                await page.getByRole('button', { name: 'Sign in with Google', exact: true }).waitFor()
                assert.equal(await language.locator('option').count(), 5)
                assert.equal(await page.locator('.sk-next-language-flag').count(), 1)
                assert.equal(await page.locator('.sk-next-language-chevron').count(), 1)
                const pickerWidth = await page.locator('.sk-next-language').evaluate(el => el.getBoundingClientRect().width)
                const compactHeader = viewport.width <= 900 || viewport.height <= 480
                for (const label of await shell.locator('.sk-next-theme .sk-next-header-label').all()) assert.equal(await label.isVisible(), !compactHeader)
                const sceneryControl = shell.locator('[data-scenery-control]')
                assert.equal(await sceneryControl.innerText(), '')
                assert.ok(await sceneryControl.evaluate(el => el.getBoundingClientRect().width >= 44 && el.getBoundingClientRect().height >= 44))
                for (const theme of ['light', 'dark']) {
                    await shell.locator('.sk-next-theme button').nth(theme === 'light' ? 0 : 1).click()
                    await page.locator('.sk-next[data-theme="' + theme + '"]').waitFor()
                    for (const [locale, google, guest] of [
                        ['pt-PT', 'Iniciar sessão com Google', 'Continuar como convidado'],
                        ['pt-BR', 'Entrar com Google', 'Continuar como convidado'],
                        ['fr', 'Se connecter avec Google', 'Continuer en tant qu’invité'],
                        ['es', 'Iniciar sesión con Google', 'Continuar como invitado'],
                        ['en', 'Sign in with Google', 'Continue as Guest'],
                    ]) {
                        await language.selectOption(locale)
                        await page.waitForFunction(locale => document.querySelector('.sk-next')?.lang === locale, locale)
                        await page.getByRole('button', { name: google, exact: true }).waitFor()
                        await page.getByRole('button', { name: guest, exact: true }).waitFor()
                        assert.equal(await shell.getAttribute('lang'), locale)
                        assert.equal(await shell.getAttribute('data-theme'), theme)
                        assert.equal(await page.locator('.sk-next-language').evaluate(el => el.getBoundingClientRect().width), pickerWidth)
                        await assertFits()
                        assert.ok(await sceneryControl.getAttribute('aria-label'))
                        assert.ok(await shell.locator('.sk-next-theme button').first().getAttribute('aria-label'))
                    }
                }
                await page.getByRole('button', { name: 'Continue as Guest' }).click()
                await page.getByRole('textbox', { name: 'Nickname' }).fill('Wave Rider')
                await language.selectOption('fr')
                await page.waitForFunction(() => document.querySelector('.sk-next')?.lang === 'fr')
                assert.equal(await page.getByRole('textbox', { name: 'Pseudo' }).inputValue(), 'Wave Rider')
                await assertFits()
                await page.getByRole('button', { name: 'Jouer en tant qu’invité' }).click()
                await page.getByRole('heading', { name: 'Bienvenue, Wave Rider' }).waitFor()
                await page.getByRole('button', { name: 'Jouer', exact: true }).waitFor()
                await assertFits()
                await language.selectOption('en')
                await page.getByRole('heading', { name: 'Welcome, Wave Rider' }).waitFor()
            })
        }
        await open('Screens/Online/Match setup', 'Configure participants', { width: 390, height: 844 }, async page => {
            await page.getByRole('button', { name: 'Play', exact: true }).click()
            const picker = page.locator('.sk-next-match-setup .sk-setup-bots')
            assert.equal(await picker.getByRole('button', { name: 'Your seat: Human' }).isDisabled(), true)
            assert.equal(await picker.locator('[data-controller="hard"]').count(), 3)
            const first = picker.locator('.sk-controller-carousel').first()
            const choose = async (control, level) => {
                assert.equal(await control.locator('.sk-controller-option').count(), 4)
                await control.locator('[data-option="' + level + '"]').click()
                assert.equal(await control.getAttribute('data-controller'), level)
            }
            await choose(first, 'easy')
            assert.equal(await first.getAttribute('data-controller'), 'easy')
            await picker.getByRole('button', { name: 'All humans' }).click()
            assert.equal(await picker.locator('[data-controller="human"]').count(), 3)
            await choose(first, 'easy')
            await picker.getByRole('button', { name: 'All bots' }).click()
            assert.equal(await picker.locator('[data-controller="easy"]').count(), 1)
            assert.equal(await picker.locator('[data-controller="hard"]').count(), 2)
            await page.getByRole('button', { name: '7', exact: true }).click()
            assert.equal(await picker.locator('.sk-controller-carousel').count(), 6)
            await page.getByRole('button', { name: 'Start game', exact: true }).click()
            assert.equal(await page.locator('.sk-next-auth-inline').getAttribute('data-game-action'), 'createSolo')
            await picker.getByRole('button', { name: 'All humans' }).click()
            await page.getByRole('button', { name: 'Create private room', exact: true }).click()
            await page.getByRole('heading', { name: 'Private room' }).waitFor()
            assert.equal(await page.locator('.sk-next-auth-inline').getAttribute('data-game-action'), 'create')
            assert.equal(await page.getByRole('button', { name: 'Start game', exact: true }).isDisabled(), true)
        })
        await open('Screens/Online/Private room', 'Waiting', { width: 390, height: 844 }, async page => {
            const lobby = page.getByRole('region', { name: 'Private room' })
            await lobby.getByRole('heading', { name: 'Private room' }).waitFor()
            assert.equal(await lobby.getByRole('button', { name: 'Start game', exact: true }).isDisabled(), true)
            assert.equal(await lobby.getByRole('combobox').count(), 0)
            assert.equal(await lobby.locator('.sk-controller-carousel').count(), 3)
            const invitation = lobby.getByRole('textbox', { name: 'Private invitation' })
            const before = await invitation.inputValue()
            await lobby.getByRole('button', { name: 'Replace invite' }).click()
            assert.notEqual(await invitation.inputValue(), before)
            await lobby.getByRole('button', { name: 'Ready', exact: true }).click()
            assert.equal(await lobby.getByRole('button', { name: 'Start game', exact: true }).isDisabled(), true)
            const controller = lobby.getByRole('group', { name: 'Change controller: Player 2' })
            assert.equal(await controller.locator('.sk-controller-option').count(), 4)
            await controller.getByRole('button', { name: 'Bot · Hard', exact: true }).click()
            assert.equal(await controller.getAttribute('data-controller'), 'hard')
            assert.equal(await lobby.getByRole('button', { name: 'Ready', exact: true }).getAttribute('aria-pressed'), 'false')
            await lobby.getByRole('button', { name: 'Ready', exact: true }).click()
            assert.equal(await lobby.getByRole('button', { name: 'Start game', exact: true }).isDisabled(), false)
            await controller.getByRole('button', { name: 'Bot · Hard', exact: true }).click()
            assert.equal(await lobby.getByRole('button', { name: 'Start game', exact: true }).isDisabled(), false)
            await page.locator('.sk-next-language select').selectOption('fr')
            await page.getByRole('heading', { name: 'Salon privé' }).waitFor()
            assert.equal(await page.getByRole('button', { name: 'Lancer la partie' }).isDisabled(), false)
            assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
            await page.getByRole('button', { name: 'Lancer la partie' }).click()
            assert.equal(await page.locator('.sk-next-auth-inline').getAttribute('data-game-action'), 'startMatch')
            await page.getByRole('button', { name: 'Quitter le salon' }).click()
            await page.getByRole('button', { name: 'Jouer', exact: true }).waitFor()
        })
        // Global mode chooses capacity; density changes only presentation.
        for (const [edition, cap, theme] of [['classic', 4, 'light'], ['fixed', 5, 'dark'], ['dynamic', 5, 'light']]) {
            for (const [name, viewport, visible] of [
                ['States and changes', { width: 1440, height: 900 }, true],
                ['Compact', { width: 390, height: 844 }, false],
                ['Responsive', { width: 320, height: 568 }, false],
                ['Responsive', { width: 1440, height: 900 }, true],
            ]) {
                await open('Components/Players/Energy', name, viewport, async page => {
                    const meters = page.getByRole('meter')
                    await meters.first().waitFor()
                    assert.equal(await meters.count(), cap + 4)
                    assert.ok(await meters.evaluateAll(nodes => nodes.every(node =>
                        node.querySelectorAll('[data-filled]').length === Number(node.getAttribute('aria-valuemax')) &&
                        node.querySelectorAll('[data-filled="true"]').length === Number(node.getAttribute('aria-valuenow')))))
                    assert.equal(await meters.first().getAttribute('aria-valuemax'), String(cap))
                    assert.equal(await meters.first().locator('.sk-energy-segments').isVisible(), visible)
                    assert.equal(await page.locator('.sk-energy-meter [data-lost="true"]').count(), 2)
                    assert.equal(await page.locator('.sk-energy-meter [data-gained="true"]').count(), 2)
                    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
                    await assertThemeText(meters.first().locator('.sk-energy-value'))
                }, { edition, theme })
            }
        }
        // Isolated shared HUD: real seeded state, independent viewer identity,
        // round progress, responsive disclosure and both coastal surfaces.
        // Verify Match Status independently before the portrait roster checks.
        for (const [theme, edition, viewport] of [
            ['light', 'dynamic', {width:390,height:844}],
            ['dark', 'dynamic', {width:390,height:844}],
            ['light', 'fixed', {width:1440,height:900}],
            ['dark', 'fixed', {width:780,height:320}],
            ['light', 'classic', {width:320,height:568}],
            ['dark', 'classic', {width:1440,height:900}],
        ]) {
            await open('Components/Match/Status', 'Round and players', viewport, async page => {
                const shell = page.locator('.sk-next-match')
                const round = shell.getByRole('progressbar', {name:'Completed turns this round'})
                assert.equal(await round.getAttribute('aria-valuemax'),'4')
                assert.equal(await round.locator('[data-status]').count(),4)
                assert.ok(await shell.locator('.sk-roster-players-icon').isVisible())
                assert.equal(await shell.locator('.r1-player-badge, .sk-roster-utilities').count(),0)
                const status = shell.locator('.sk-match-status')
                const toggle = status.locator('.sk-roster-toggle')
                const textColor = theme === 'dark' ? 'rgb(242, 250, 249)' : 'rgb(18, 57, 74)'
                const mutedColor = theme === 'dark' ? 'rgb(184, 210, 216)' : 'rgb(72, 101, 113)'
                const surface = theme === 'dark' ? 'rgb(17, 51, 69)' : 'rgb(237, 246, 245)'
                for (const tile of [status.locator('.r1-hud-brand'), toggle]) {
                    assert.equal(await tile.evaluate(el => getComputedStyle(el).backgroundColor), surface)
                    const gradient = await tile.evaluate(el => getComputedStyle(el).backgroundImage)
                    assert.ok(gradient.startsWith('linear-gradient('), 'Match Status tiles retain their shared themed surface, not generic glass')
                    assert.ok(gradient.includes(surface), 'Gradient ends at the expected theme surface')
                    assert.equal(await tile.evaluate(el => getComputedStyle(el).color), textColor)
                    assert.equal(await tile.evaluate(el => getComputedStyle(el).borderTopColor), theme === 'dark' ? 'rgb(52, 89, 106)' : 'rgb(214, 229, 229)')
                }
                for (const label of [status.locator('.r1-round-heading > span:not(.r1-brand-wave)'), toggle.locator('strong > span:first-child')]) {
                    assert.equal(await label.evaluate(el => getComputedStyle(el).color), mutedColor)
                    await assertThemeText(label, surface)
                }
                const roundValue = status.locator('.r1-round-heading > strong')
                const playerValue = toggle.locator('.sk-roster-count')
                for (const value of [roundValue, playerValue]) {
                    assert.equal(await value.evaluate(el => getComputedStyle(el).color), textColor, 'Actual numeric foreground must follow the theme, not the former cream palette')
                    await assertThemeText(value, surface)
                }
                const valueStyle = el => {
                    const {color, fontSize, fontWeight, textShadow} = getComputedStyle(el)
                    return {color, fontSize, fontWeight, textShadow}
                }
                assert.deepEqual(await roundValue.evaluate(valueStyle), await playerValue.evaluate(valueStyle), 'Round and Players share the same numeric visual hierarchy')
                assert.equal(await toggle.locator('.sk-roster-players-icon').evaluate(el => getComputedStyle(el).color), theme === 'dark' ? 'rgb(117, 223, 212)' : 'rgb(0, 119, 141)')
                const segments = await round.locator('[data-status]').evaluateAll(nodes => nodes.map(el => {
                    const style = getComputedStyle(el)
                    const probe = document.createElement('span')
                    probe.style.color = el.style.getPropertyValue('--sk-round-player-color')
                    el.appendChild(probe)
                    const seatColor = getComputedStyle(probe).color
                    probe.remove()
                    return {state:el.dataset.status, color:style.backgroundColor, seatColor}
                }))
                for (const segment of segments) assert.equal(segment.color, segment.state === 'next' ? mutedColor : segment.seatColor)
                const expanded = await toggle.getAttribute('aria-expanded')
                await status.screenshot({path: path.join(output, 'match-status-' + theme + '-' + edition + '-' + viewport.width + '.png')})
                await toggle.click()
                assert.notEqual(await toggle.getAttribute('aria-expanded'),expanded)
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
            }, {theme,edition})
        }
        for (const [name, viewport, count, waiting, theme, edition] of [
            ['Active viewer', { width: 1440, height: 900 }, 4, false, 'light', 'dynamic'],
            ['Waiting viewer', { width: 320, height: 568 }, 4, true, 'dark', 'dynamic'],
            ['Active viewer', { width: 768, height: 1024 }, 4, false, 'dark', 'fixed'],
            ['Waiting viewer', { width: 780, height: 320 }, 4, true, 'light', 'fixed'],
            ['Active viewer', { width: 1440, height: 900 }, 4, false, 'light', 'classic'],
            ['Waiting viewer', { width: 390, height: 844 }, 4, true, 'dark', 'classic'],
            ['Seven players / compact roster', { width: 320, height: 568 }, 7, false, 'light', 'dynamic'],
        ]) {
            await open('Components/Players/Player HUD', name, viewport, async page => {
                const shell = page.locator('.sk-next-match')
                const resources = shell.locator('.r1-player-badge[data-viewer="true"]')
                await resources.waitFor()
                assert.equal(await shell.getAttribute('data-theme'), theme)
                assert.equal(await shell.locator('.sk-match-status, .sk-roster-utilities').count(), 0)
                await page.waitForFunction(count => document.querySelectorAll('.sk-next-match .r1-player-badge').length === count, count)
                const active = shell.locator('.r1-player-badge[aria-current="step"]')
                assert.equal(await active.count(), 1)
                const playerId = label => label.match(/Player (\d+)/)[1]
                const viewerId = playerId(await resources.getAttribute('aria-label'))
                const activeId = playerId(await active.getAttribute('aria-label'))
                assert.equal(viewerId === activeId, !waiting)
                assert.match(await resources.locator('.r1-sidebar-player-copy strong').innerText(), /You/i)
                assert.equal(await shell.locator('.sk-personal-dock, .sk-surfboard-core, .surf-map, .surf-scene').count(), 0, 'Player HUD review excludes operational dock and board')
                assert.equal(await active.evaluate(el => getComputedStyle(el, '::before').borderTopColor), theme === 'dark' ? 'rgb(117, 223, 212)' : 'rgb(20, 126, 124)')
                assert.equal(await active.evaluate(el => getComputedStyle(el).outlineStyle), 'none', 'No duplicate active outline before keyboard focus')
                assert.equal(await active.evaluate(el => getComputedStyle(el).boxShadow), 'none', 'Only the strip paints the active surface')
                for (const badge of await shell.locator('.r1-player-badge').all()) {
                    assert.ok(await badge.locator('.sk-player-portrait').isVisible())
                    assert.ok(await badge.locator('.sk-player-number').isVisible())
                    assert.match(await badge.locator('.sk-player-number').innerText(), /^\d+$/)
                    assert.equal(await badge.locator('.r1-sidebar-turn-label').isVisible(), false)
                    assert.equal(await badge.locator('.r1-sidebar-turn-position').isVisible(), false)
                    assert.equal(await badge.locator('.sk-energy-segments').isVisible(), false)
                    assert.equal(await badge.locator('.sk-energy-cap').isVisible(), false)
                    assert.match(await badge.locator('.sk-energy-value').innerText(), /^\d+$/)
                    assert.equal(await badge.locator('.r1-sidebar-player-rank').isVisible(), (await badge.getAttribute('data-order-status')) === 'played')
                    assert.ok(await badge.locator('.r1-sidebar-hand-count').isVisible())
                    const geometry = await badge.boundingBox()
                    assert.ok(geometry.height >= 44 && geometry.height <= 76, 'Compact badge height: ' + geometry.height)
                    const endGap = await badge.evaluate(el => {
                        const right = el.getBoundingClientRect().right
                        const values = ['.sk-energy-value', '.r1-sidebar-hand-count'].map(s => el.querySelector(s).getBoundingClientRect().right)
                        return right - Math.max(...values)
                    })
                    assert.ok(endGap >= 6 && endGap <= 18, 'Resource strip ends after content: ' + endGap)
                    assert.ok(await badge.locator('.sk-energy-value').evaluate(el => {
                        const b = el.closest('button').getBoundingClientRect(), a = el.getBoundingClientRect()
                        return a.right <= b.right + 1
                    }))
                    assert.equal(await badge.locator('.sk-energy-value').evaluate(el => getComputedStyle(el).color), theme === 'dark' ? 'rgb(242, 250, 249)' : 'rgb(18, 57, 74)')
                }
                for (const avatar of await shell.locator('.r1-player-badge .r1-player-avatar').all())
                    assert.ok(await avatar.locator('.sk-player-number').isVisible())
                assert.ok(await resources.locator('.r1-player-avatar').evaluate(el => el.getBoundingClientRect().width >= 20))
                assert.ok(await active.evaluate(el => parseFloat(getComputedStyle(el, '::before').borderInlineStartWidth) >= 2))
                const colors = await shell.locator('.r1-player-badge').evaluateAll(nodes =>
                    nodes.map(el => el.style.getPropertyValue('--r1-player-color')))
                assert.equal(new Set(colors).size, count)
                await shell.locator('.sk-player-hud-roster').screenshot({path: path.join(output, 'player-medallions-' + theme + '-' + edition + '-' + viewport.width + '.png')})
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
            }, { edition, theme })
        }
        for (const [theme, edition, viewport] of [
            ['light','dynamic',{width:390,height:844}],
            ['dark','fixed',{width:320,height:568}],
            ['light','classic',{width:1440,height:900}],
            ['dark','dynamic',{width:1440,height:900}],
            ['light','fixed',{width:780,height:320}],
            ['dark','classic',{width:390,height:844}],
        ]) {
            await open('Components/Match/Utilities', 'Interactive controls', viewport, async page => {
                const shell = page.locator('.sk-next-match')
                assert.equal(await shell.locator('.r1-player-badge, .sk-match-status').count(),0)
                const utility = shell.getByRole('group',{name:'Match utilities'})
                assert.equal(await utility.getByRole('button').count(),2)
                await utility.getByRole('button',{name:'Rules',exact:true}).click()
                const rules = shell.getByRole('region',{name:'Rules',exact:true})
                await rules.waitFor()
                await assertRulesNavigationContrast(rules, theme)
                const dialog = shell.getByRole('dialog',{name:'Rules',exact:true})
                assert.ok(await dialog.evaluate(el=>el.matches(':modal')))
                const bounds = await dialog.boundingBox()
                assert.ok(Math.abs(bounds.x+bounds.width/2-viewport.width/2)<3)
                assert.ok(Math.abs(bounds.y+bounds.height/2-viewport.height/2)<3)
                assert.ok(bounds.width<=viewport.width-16 && bounds.height<=viewport.height-16)
                const fullLink=rules.getByRole('link',{name:'Open full rules in a new tab'})
                assert.equal(await fullLink.getAttribute('target'),'_blank')
                assert.match(await fullLink.getAttribute('href'),/current-rules-page--full-page/)
                await rules.screenshot({path:path.join(output,'rules-guide-'+theme+'-'+edition+'-'+viewport.width+'.png')})
                assert.ok((await rules.textContent()).includes('Maximum energy: ' + (edition === 'classic' ? 4 : 5)))
                assert.ok((await rules.innerText()).includes(edition === 'classic' ? 'Classic' : edition === 'fixed' ? 'Fixed Board' : 'Dynamic Board'))
                assert.equal(await rules.locator('.sk-rule-steps > li').count(),3)
                assert.equal(await rules.locator('.sk-rule-steps > li:last-child .sk-rule-step-icon path').getAttribute('d'),'m5 5 7 7-7 7m8-14 7 7-7 7')
                const recoveryCards = rules.locator('.sk-rule-recovery .sk-card-compact[data-card-tone="recovery"]')
                assert.equal(await recoveryCards.count(),edition === 'classic' ? 0 : 2)
                if (edition !== 'classic') {
                    assert.equal(await recoveryCards.first().getAttribute('data-card-art'),'recovery')
                    assert.equal(await recoveryCards.last().getAttribute('aria-label'),'Lifeguard float')
                    assert.ok(await recoveryCards.locator('img').evaluateAll(images=>images.every(img=>img.complete && img.naturalWidth>0)))
                }
                assert.ok(await rules.getByText('Reach the beach to win.',{exact:true}).isVisible())
                assert.ok(await rules.locator('.sk-rule-hud-key .r1-effect-chip').count() === 3)
                if (edition !== 'classic') {
                    const dice = rules.locator('.sk-rule-dice-example .r1-die')
                    assert.equal(await dice.count(),4)
                    assert.deepEqual(await dice.evaluateAll(nodes => nodes.map(el => el.querySelectorAll('[data-visible="true"]').length)),[6,4,2,3])
                    assert.equal(await rules.locator('[data-dice-pair]').count(),2)
                    assert.ok(await rules.getByText('Result: both lose 1 energy.',{exact:true}).isVisible())
                }
                assert.equal(await rules.locator('.sk-visual-details[open]').count(),0)
                await rules.locator('.sk-visual-details summary').first().click()
                assert.equal(await rules.locator('.sk-visual-details[open]').count(),1)
                await rules.getByRole('button',{name:'Card library'}).click()
                await assertRulesNavigationContrast(rules, theme)
                const cards = rules.locator('.sk-rules-card-grid button.r1-card-view')
                assert.equal(await cards.count(),edition === 'classic' ? 18 : edition === 'dynamic' ? 15 : 14)
                const scroll = rules.locator('.sk-rules-scroll')
                assert.equal(await scroll.evaluate(el => getComputedStyle(el).overflowY), 'auto')
                if (viewport.height <= 568) assert.ok(await scroll.evaluate(el => el.scrollHeight > el.clientHeight))
                await cards.last().scrollIntoViewIfNeeded()
                assert.ok(await cards.last().evaluate(el => {
                    const card = el.getBoundingClientRect()
                    const panel = el.closest('.sk-rules-scroll').getBoundingClientRect()
                    return card.bottom > panel.top && card.top < panel.bottom
                }), 'Last library card is reachable inside the rules modal')
                await scroll.evaluate(el => {el.scrollTop = 0})
                const checkLibraryFaces = async locator => {
                    const invalid = await locator.evaluateAll(nodes => nodes.flatMap(card => {
                        const style = getComputedStyle(card)
                        const title = card.querySelector('strong')
                        const box = title.getBoundingClientRect()
                        const cardBox = card.getBoundingClientRect()
                        const family = card.querySelector('.sk-card-family')
                        const range = document.createRange()
                        range.selectNodeContents(title)
                        const lines = [...range.getClientRects()]
                        const words = [...title.textContent.matchAll(/\S+/g)]
                        const text = title.firstChild
                        const intact = words.every(word => {
                            range.setStart(text,word.index)
                            range.setEnd(text,word.index+word[0].length)
                            return range.getClientRects().length === 1
                        })
                        const fits = lines.length <= 2 && lines.every(line =>
                            line.left >= box.left + box.width*.10-1 &&
                            line.right <= box.right-box.width*.10+1 &&
                            line.top >= box.top+box.height*.10-1 &&
                            line.bottom <= box.bottom-box.height*.10+1)
                        const valid = cardBox.width >= 87 && Math.abs(cardBox.width/cardBox.height-5/7)<.04 &&
                            family && family.dataset.family===card.dataset.cardTone &&
                            style.backgroundColor===getComputedStyle(family).backgroundColor &&
                            style.backgroundImage.includes('linear-gradient') &&
                            style.borderTopColor==='rgb(255, 243, 220)' &&
                            getComputedStyle(title).backgroundImage.includes('data:image/svg+xml') &&
                            intact && fits
                        return valid ? [] : [{name:title.textContent,width:cardBox.width,background:style.backgroundColor,lines:lines.length,intact,fits}]
                    }))
                    assert.deepEqual(invalid, [], 'Rules uses the original card face and an intact title inside its ivory ribbon')
                }
                await checkLibraryFaces(cards)
                await rules.getByRole('button',{name:'Island',exact:true}).click()
                const island = rules.getByRole('region',{name:'Island',exact:true})
                await island.waitFor()
                assert.ok(await island.getByText('Max. '+(edition==='classic'?4:5),{exact:true}).isVisible())
                await rules.getByRole('button',{name:'Tsunami',exact:true}).click()
                const detail = rules.getByRole('region',{name:'Tsunami'})
                await detail.waitFor()
                await checkLibraryFaces(cards)
                await checkLibraryFaces(detail.locator('.r1-card-view'))
                const facts = detail.locator('[data-card-effects="Tsunami"] .r1-effect-chip')
                assert.ok(await facts.count() >= 2)
                assert.equal(await detail.locator('.sk-visual-details[open]').count(),0)
                await detail.locator('.sk-visual-details summary').click()
                assert.equal(await detail.locator('.sk-visual-details[open]').count(),1)
                await detail.locator('.sk-visual-details summary').click()
                assert.ok((await detail.innerText()).includes('Copies in the deck: ' + (edition === 'classic' ? 4 : edition === 'fixed' ? 3 : 2)))
                assert.ok(await cards.first().evaluate(el => {const b=el.getBoundingClientRect();return Math.abs(b.width/b.height-5/7)<.04}))
                await rules.screenshot({path:path.join(output,'rules-cards-'+theme+'-'+edition+'.png')})
                const close = shell.getByRole('button',{name:'Close match utility'})
                assert.ok(await close.evaluate(el => el.classList.contains('r1-close-button')))
                assert.equal(await close.locator('svg').count(),1)
                await page.mouse.move(0,0)
                const closeStyle = await close.evaluate(el => {
                    const css = getComputedStyle(el), box = el.getBoundingClientRect()
                    return {background:css.backgroundColor, border:css.borderTopWidth, width:box.width,height:box.height}
                })
                assert.equal(closeStyle.background,'rgba(0, 0, 0, 0)')
                assert.equal(closeStyle.border,'0px')
                assert.ok(closeStyle.width >= 44 && closeStyle.height >= 44)
                await close.click()
                assert.ok(await utility.getByRole('button',{name:'Rules',exact:true}).evaluate(el => el === document.activeElement))
                await utility.getByRole('button',{name:'Settings',exact:true}).click()
                const settings = shell.getByRole('region',{name:'Settings',exact:true})
                assert.equal(await settings.getByRole('button',{name:'2D',exact:true}).count(),0)
                const next = theme === 'light' ? 'Dark' : 'Light'
                await settings.getByRole('button',{name:next,exact:true}).click()
                await page.waitForFunction(value => document.querySelector('.sk-next-match').dataset.theme === value,next.toLowerCase())
                await settings.getByRole('combobox',{name:'Language'}).selectOption('pt-PT')
                await shell.getByRole('region',{name:'Definições',exact:true}).waitFor()
                await shell.getByRole('combobox',{name:'Idioma'}).selectOption('en')
                await settings.waitFor()
                await settings.screenshot({path:path.join(output,'match-settings-'+theme+'-'+edition+'.png')})
                await settings.getByRole('button',{name:next,exact:true}).focus()
                await page.keyboard.press('Escape')
                assert.equal(await settings.count(),0)
            }, {theme,edition})
        }
        for (const [theme,edition,viewport] of [
            ['light','classic',{width:320,height:568}],
            ['dark','dynamic',{width:1440,height:900}],
            ['light','fixed',{width:780,height:320}],
            ['dark','classic',{width:390,height:844}],
            ['light','dynamic',{width:390,height:844}],
            ['dark','fixed',{width:320,height:568}],
        ]) {
            await open('Screens/Rules','Full page',viewport,async page => {
                const reference = page.locator('.sk-rules-page')
                await reference.getByRole('heading',{name:'Rules',level:1}).waitFor()
                await assertRulesNavigationContrast(reference, theme)
                assert.ok(await reference.getByText('Reach the beach to win.',{exact:true}).isVisible())
                await reference.getByRole('button',{name:'Card library'}).click()
                await assertRulesNavigationContrast(reference, theme)
                const cards = reference.locator('.sk-rules-card-grid button.r1-card-view')
                assert.equal(await cards.count(),edition==='classic'?18:edition==='dynamic'?15:14)
                const root = reference.locator('..')
                assert.equal(await root.evaluate(el => getComputedStyle(el).overflowY), 'visible')
                const scrollRange = await page.evaluate(() => document.scrollingElement.scrollHeight - innerHeight)
                if (viewport.height <= 568) assert.ok(scrollRange > 0, 'Short reference viewport must scroll')
                if (scrollRange > 0) {
                    await page.mouse.move(Math.floor(viewport.width/2), Math.floor(viewport.height/2))
                    await page.mouse.wheel(0, Math.min(300, scrollRange))
                    await page.waitForFunction(() => document.scrollingElement.scrollTop > 0)
                }
                await cards.last().scrollIntoViewIfNeeded()
                assert.ok(await cards.last().evaluate(el => {
                    const rect = el.getBoundingClientRect()
                    return rect.bottom > 0 && rect.top < innerHeight
                }), 'Last library card is reachable in the reference tab')
                await page.evaluate(() => window.scrollTo(0, 0))
                assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
                await reference.screenshot({path:path.join(output,'rules-page-'+theme+'-'+edition+'-'+viewport.width+'.png')})
            },{theme,edition})
        }
        for (const [theme, edition, view] of [['light', 'dynamic', '3d'], ['dark', 'fixed', '2d'], ['dark', 'classic', '3d']]) {
            await open('Components/Players/Player HUD', 'Roster / mixed states', {width: 1440, height: 900}, async page => {
                const roster = page.locator('.sk-player-hud-roster')
                await roster.locator('.r1-player-badge[data-turn-status="upNext"]').waitFor()
                for (const status of ['played', 'now', 'upNext', 'next']) {
                    assert.equal(await roster.locator('[data-turn-status="' + status + '"]').count(), 1)
                }
                const fallen = roster.locator('[data-player-condition="fallen"]')
                assert.equal(await fallen.count(), 1)
                assert.match(await fallen.getAttribute('aria-label'), /0 of \d+ energy/)
                assert.equal(await roster.locator('.sk-bot-identity').count(), 3)
                assert.equal(await page.locator('.sk-surfboard-core').count(), 0)
                assert.ok(await fallen.locator('.r1-player-compact-state').isVisible())
                assert.ok(await fallen.locator('.r1-player-compact-state svg').isVisible())
                assert.match(await fallen.locator('.sk-player-portrait').evaluate(el => getComputedStyle(el).filter), /grayscale/)
                const marker = await fallen.locator('.r1-player-compact-state').boundingBox()
                const portrait = await fallen.locator('.r1-player-avatar').boundingBox()
                assert.ok(marker.x >= portrait.x - 3 && marker.x + marker.width <= portrait.x + portrait.width + 3, 'Condition belongs to the avatar')
                assert.ok(await roster.locator('[data-order-status="played"] .r1-sidebar-player-rank').isVisible())
                assert.equal(await roster.locator('[data-order-status="now"] .r1-sidebar-player-rank').isVisible(), false)
                if (edition !== 'classic') {
                    const protectedPlayer = roster.locator('[data-player-condition="protected"]')
                    assert.match(await protectedPlayer.getAttribute('aria-label'), /Protected, Drop In shield/)
                    assert.ok(await protectedPlayer.locator('.r1-player-compact-state').isVisible())
                }
                assert.equal(await fallen.locator('.sk-roster-condition-label').isVisible(), false)
                const active = roster.locator('[data-current="true"]')
                await active.hover()
                await active.focus()
                assert.ok(await active.evaluate(el => getComputedStyle(el).outlineStyle !== 'none'))
                assert.equal(await active.getAttribute('aria-current'), 'step')
            }, {theme, edition, view})
        }
        await open('Components/Players/Player HUD', 'Roster / attack target (R1)', {width: 1440, height: 900}, async page => {
            const target = page.locator('.r1-player-badge[data-attack-target="true"]')
            await target.waitFor()
            assert.equal(await target.count(), 1)
            assert.ok(await target.locator('.r1-player-avatar .sk-roster-target-marker').isVisible())
            assert.equal(await target.evaluate(el => getComputedStyle(el, '::before').borderTopColor), 'rgb(255, 183, 164)')
            assert.equal(await page.locator('.sk-surfboard-core').count(), 0)
        }, {theme: 'dark', edition: 'dynamic'})
        await open('Components/Forms & Selection/Participant controller', 'Responsive chooser', { width: 1440, height: 900 }, async page => {
            const wrapper = page.locator('.sk-controller-review-width')
            const control = wrapper.locator('.sk-controller-carousel')
            for (const [width, density, columns] of [[500,'full',4],[324,'compact',4],[204,'compact',4],[180,'compact',2],[100,'compact',2],[500,'full',4]]) {
                await wrapper.evaluate((el, width) => { el.style.width = width + 'px' }, width)
                await page.waitForFunction(({ density, columns }) => {
                    const el = document.querySelector('.sk-controller-review-width .sk-controller-carousel')
                    return el?.dataset.density === density && el?.dataset.columns === String(columns)
                }, { density, columns })
                assert.equal(await control.locator('.sk-controller-option').count(), 4)
                assert.equal(await control.locator('.sk-controller-step').count(), 0)
                assert.equal(await control.getAttribute('data-controller'), 'hard')
                assert.equal(await control.locator('[aria-pressed="true"]').count(), 1)
                for (const [label, level] of [['Medium bot','medium'],['Easy bot','easy'],['Human','human'],['Hard bot','hard']]) {
                    const option = control.getByRole('button', { name: label, exact: true })
                    await option.click()
                    assert.equal(await control.getAttribute('data-controller'), level)
                    await option.click()
                    assert.equal(await control.getAttribute('data-controller'), level)
                    assert.ok(await option.evaluate(el => el.getBoundingClientRect().width >= 44 && el.getBoundingClientRect().height >= 44))
                }
                assert.ok(await control.evaluate(el => el.scrollWidth <= el.clientWidth + 2))
            }
        })
        for (const [width, height] of [[320,460],[390,844],[780,320],[768,1024],[1440,900]]) {
            await open('Screens/Online/Match setup', 'Configure participants', { width, height }, async page => {
                await page.getByRole('button', { name: 'Play', exact: true }).click()
                await page.getByRole('button', { name: '7', exact: true }).click()
                const seats = page.locator('.sk-setup-controller-grid[data-variant="carousel"] > div')
                assert.equal(await seats.count(), 7)
                const firstRow = await seats.evaluateAll(nodes => nodes.filter(el => Math.abs(el.getBoundingClientRect().top - nodes[0].getBoundingClientRect().top) < 2).length)
                if (width <= 390) assert.equal(firstRow, 1)
                if (width >= 1440) assert.ok(firstRow > 1)
                const controls = page.locator('.sk-next-match-setup .sk-controller-carousel')
                assert.equal(await controls.count(), 6)
                for (const locale of ['en','pt-PT','pt-BR','fr','es']) {
                    await page.locator('.sk-next-language select').selectOption(locale)
                    await page.waitForFunction(locale => document.querySelector('.sk-next')?.lang === locale, locale)
                    for (const theme of ['light','dark']) {
                        await page.locator('.sk-next-theme button').nth(theme === 'light' ? 0 : 1).click()
                        await page.locator('.sk-next[data-theme="' + theme + '"]').waitFor()
                        assert.equal(await controls.locator('.sk-controller-option').count(), 24)
                        assert.equal(await controls.locator('[aria-pressed="true"]').count(), 6)
                        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
                        assert.ok(await controls.locator('.sk-controller-option').evaluateAll(nodes => nodes.every(el => el.clientWidth >= 42 && el.clientHeight >= 42 && el.scrollWidth <= el.clientWidth + 2)))
                    }
                }
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
            })
        }
        await open('Components/Cards/Faces', 'Interactive face', { width: 390, height: 844 }, async page => {
            const card = page.getByRole('button', { name: 'Island', exact: true })
            await card.click()
            assert.equal(await card.getAttribute('aria-pressed'), 'true')
            await card.click()
            assert.equal(await card.getAttribute('aria-pressed'), 'false')
            await card.locator('img').evaluate(img => img.decode())
            assert.equal(await card.evaluate(el => getComputedStyle(el).aspectRatio), '5 / 7')
            const dimensions = await card.evaluate(el => ({ width: el.offsetWidth, height: el.offsetHeight }))
            assert.ok(Math.abs(dimensions.width / dimensions.height - 5 / 7) < .02)
        })
        // Capture the real DOM at native 48 CSS pixels, with high-DPI output.
        for (const theme of ['light', 'dark']) {
            await open('Legacy/Design comparisons/Card energy placement', 'Energy placement comparison', { width: 390, height: 844 }, async page => {
                const review = page.locator('[data-card-visual-review]')
                await review.waitFor()
                await review.locator('img').evaluateAll(nodes => Promise.all(nodes.map(img => img.decode())))
                await page.evaluate(() => document.fonts.ready)
                for (const placement of ['top', 'bottom']) {
                    const row = review.locator('[data-review-placement="' + placement + '"]')
                    const cards = row.locator('[data-card-variant="compact"]')
                    assert.equal(await cards.count(), 4)
                    assert.deepEqual(await row.locator('.sk-recovery-energy').allInnerTexts(), ['+1', '+3'])
                    assert.ok(await cards.evaluateAll(nodes => nodes.every(card => {
                        if (card.offsetWidth !== 48 || card.offsetHeight !== 48) return false
                        const effect = card.querySelector('.sk-recovery-energy')
                        if (!effect) return true
                        const art = card.querySelector('.sk-recovery-art').getBoundingClientRect()
                        const band = effect.parentElement.getBoundingClientRect()
                        const frame = card.getBoundingClientRect()
                        const icon = card.querySelector('.sk-card-family').getBoundingClientRect()
                        return card.dataset.energyPlacement === card.closest('[data-review-placement]').dataset.reviewPlacement &&
                            band.left >= frame.left && band.right <= frame.right &&
                            band.top >= frame.top && band.bottom <= frame.bottom &&
                            icon.left >= frame.left && icon.right <= frame.right &&
                            (card.dataset.energyPlacement === 'top' ? band.bottom <= art.top : band.top >= art.bottom)
                    })), 'Both energy placements fit the real command without covering the artwork')
                }
                await review.screenshot({path: path.join(output, 'cards-energy-comparison-' + theme + '-48px@3x.png'), animations: 'disabled', scale: 'device'})
            }, {theme, deviceScaleFactor: 3})
        }
        await open('Components/Cards/Faces', 'Compact action cards', { width: 320, height: 568 }, async page => {
            const choices = page.locator('[data-compact-recovery] [data-card-variant="compact"]')
            await choices.first().waitFor()
            assert.equal(await choices.count(), 2)
            assert.deepEqual(await choices.locator('.sk-recovery-energy').allInnerTexts(), ['+1', '+3'])
            assert.equal(await page.locator('[data-compact-catalog] [data-card-variant="compact"]').count(), 16)
            assert.ok(await choices.evaluateAll(nodes => nodes.every(node => node.offsetWidth === 48 && node.offsetHeight === 48)))
            const compactFaces = page.locator('[data-compact-catalog] [data-card-variant="compact"]')
            assert.equal(new Set(await compactFaces.evaluateAll(nodes => nodes.map(node => getComputedStyle(node).backgroundColor))).size, 6)
            for (const theme of ['Light', 'Dark']) {
                await page.getByRole('button', { name: theme, exact: true }).click()
                for (const group of [choices, compactFaces]) {
                    assert.ok(await group.evaluateAll(nodes => nodes.every(node => {
                        const outer = node.getBoundingClientRect()
                        const art = node.querySelector('.sk-recovery-art').getBoundingClientRect()
                        const image = node.querySelector('img').getBoundingClientRect()
                        const footer = node.querySelector('.sk-compact-card-footer')?.getBoundingClientRect()
                        const effect = node.querySelector('.sk-recovery-energy')?.getBoundingClientRect()
                        const family = node.querySelector('.sk-card-family')
                        const style = getComputedStyle(node)
                        const aligned = Math.abs(art.left - image.left) < 1 && Math.abs(art.width - image.width) < 1 &&
                            Math.abs(art.height - image.height) < 1 && art.width >= outer.width - 6
                        return aligned && family?.dataset.family === node.dataset.cardTone &&
                            style.backgroundColor === getComputedStyle(family).backgroundColor &&
                            (effect ? node.dataset.energyPlacement === 'bottom' && !!footer &&
                            Math.abs(footer.width - art.width) < 1 &&
                            Math.abs(footer.left - art.left) < 1 && footer.top >= art.bottom &&
                            footer.top - art.bottom <= 2 && effect.top >= footer.top &&
                            effect.bottom <= footer.bottom && effect.right <= footer.right + 1
                            : !footer && art.height >= outer.height - 6)
                    })), 'Compact art, family color and lower contextual footer remain aligned')
                }
            }
        })
        await open('Components/Cards/Faces', 'Card backs', { width: 390, height: 844 }, async page => {
            const backs = page.locator('[data-card-side="back"]')
            await backs.first().waitFor()
            assert.equal(await backs.count(), 2)
            for (const theme of ['Light', 'Dark']) {
                await page.getByRole('button', { name: theme, exact: true }).click()
                for (const back of await backs.all()) {
                    assert.equal(await back.locator('.sk-card-family, .sk-recovery-energy, strong').count(), 0)
                    assert.equal(await back.getAttribute('aria-label'), 'Card back')
                    assert.ok(await back.locator('img').evaluate(async img => {
                        await img.decode()
                        const style = getComputedStyle(img)
                        const inner = img.getBoundingClientRect()
                        const frame = img.parentElement.getBoundingClientRect()
                        return img.naturalWidth === 750 && img.naturalHeight === 1050 &&
                            style.objectFit === 'cover' && inner.width >= frame.width - 10 &&
                            inner.height >= frame.height - 10 && img.src.includes('cardback-full')
                    }))
                    const box = await back.boundingBox()
                    const compact = await back.getAttribute('data-card-variant') === 'compact'
                    assert.ok(compact ? box.width === 48 && box.height === 48 : Math.abs(box.width / box.height - 5 / 7) < .02)
                }
            }
        })
        for (const viewport of [{ width: 320, height: 568 }, { width: 1440, height: 900 }]) {
            await open('Components/Cards/Faces', 'Recovery artwork', viewport, async page => {
                const variants = page.locator('[data-recovery-variants] img, [data-recovery-compact-variants] img')
                await variants.first().waitFor()
                assert.equal(await variants.count(), 4)
                for (const theme of ['Light', 'Dark']) {
                    await page.getByRole('button', { name: theme, exact: true }).click()
                    const art = await variants.evaluateAll(async nodes => {
                        await Promise.all(nodes.map(img => img.decode()))
                        return nodes.map(img => ({ src: img.src, width: img.naturalWidth, height: img.naturalHeight,
                            position: getComputedStyle(img).objectPosition }))
                    })
                    assert.equal(new Set(art.map(img => img.src)).size, 1)
                    assert.ok(art.every(img => img.width === 720 && img.height === 710))
                    assert.equal(art[3].position, '50% 0%')
                    assert.equal(await page.locator('[data-recovery-variants] .sk-recovery-energy').count(), 0)
                    assert.equal(await page.locator('[data-recovery-compact-variants] .sk-recovery-energy').innerText(), '+1')
                    await assertUniformCards(page.locator('[data-recovery-variants] .r1-card-view'), 1)
                }
            })
        }
        for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 780, height: 320 }, { width: 768, height: 1024 }, { width: 1440, height: 900 }]) {
            await open('Components/Cards/Faces', 'All R1 artwork', viewport, async page => {
                const cards = page.locator('[data-card-category] .r1-card-view')
                await cards.first().waitFor()
                for (const theme of ['Light', 'Dark']) {
                    await page.getByRole('button', { name: theme, exact: true }).click()
                    await page.locator('.sk-next[data-theme="' + theme.toLowerCase() + '"]').waitFor()
                    await assertUniformCards(cards, 15)
                    const groups = await page.locator('[data-card-category]').evaluateAll(nodes => nodes.map(el => ({
                        tone: el.dataset.cardCategory, cards: [...el.children].map(card => card.dataset.cardTone),
                    })))
                    assert.equal(groups.length, 6)
                    assert.deepEqual(groups.map(g => g.cards.length), [3, 4, 2, 3, 1, 2])
                    assert.ok(groups.every(g => g.cards.every(tone => tone === g.tone)))
                    const coconut = cards.filter({hasText:'Coconut'})
                    assert.equal(await coconut.count(), 1)
                    assert.equal(await coconut.getAttribute('data-card-tone'), 'recovery')
                    const faces = await cards.evaluateAll(nodes => nodes.map(card => ({
                        family: card.querySelector('.sk-card-family')?.dataset.family,
                        tone: card.dataset.cardTone,
                        icon: card.querySelector('.sk-card-family svg')?.innerHTML,
                        visible: getComputedStyle(card.querySelector('.sk-card-family')).display !== 'none',
                        color: getComputedStyle(card).getPropertyValue('--r1-card-accent').trim(),
                        text: card.textContent.trim(),
                        title: card.querySelector('strong').textContent.trim(),
                    })))
                    assert.ok(faces.every(face => face.family === face.tone && face.visible && face.icon && face.text === face.title))
                    assert.equal(new Set(faces.map(face => face.icon)).size, 6)
                    assert.equal(new Set(faces.map(face => face.color)).size, 6)
                    const overflowingTitles = await cards.evaluateAll(nodes => nodes.flatMap(card => {
                        const title = card.querySelector('strong')
                        const box = title.getBoundingClientRect()
                        const range = document.createRange()
                        range.selectNodeContents(title)
                        const lines = [...range.getClientRects()]
                        // The central ivory portion of the wave ribbon is wider
                        // and taller than its decorative curled ends.
                        return lines.every(line =>
                            line.left >= box.left + box.width * .10 - 1 &&
                            line.right <= box.right - box.width * .10 + 1 &&
                            line.top >= box.top + box.height * .10 - 1 &&
                            line.bottom <= box.bottom - box.height * .10 + 1
                        ) ? [] : [title.textContent]
                    }))
                    assert.deepEqual(overflowingTitles, [], 'Every title fits inside the ivory ribbon, including wrapped names')
                    assert.ok(await cards.evaluateAll(nodes => nodes.every(el => el.tagName === 'DIV' && !el.hasAttribute('aria-disabled'))))
                    await cards.locator('img').evaluateAll(imgs => Promise.all(imgs.map(img => img.decode())))
                    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
                }
            })
            await open('Components/Cards/Faces', 'State comparison', viewport, async page => {
                const cards = page.locator('.sk-next-cards .r1-card-view')
                await cards.first().waitFor()
                await assertUniformCards(cards, 6)
                assert.equal(await page.locator('.r1-new-card-badge').count(), 2)
                assert.equal(await page.locator('.r1-card-unavailable-icon').count(), 2)
                const combined = page.locator('.r1-card-view[data-new-card="true"][aria-disabled="true"]')
                assert.equal(await combined.count(), 1)
                await combined.press('Enter')
                await page.getByRole('status').filter({ hasText: 'Inspected (unavailable): Island' }).waitFor()
                assert.equal(await combined.count(), 0)
                assert.equal(await page.getByRole('status').filter({ hasText: 'Inspected (unavailable): Island' }).count(), 1)
                assert.equal(await page.locator('.r1-card-view[aria-pressed="true"]').count(), 1)
                assert.equal(await page.locator('.r1-card-unavailable-icon').count(), 2)
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
            })
        }
        for (const name of ['Dynamic / waiting', 'Fixed / waiting', 'Classic / waiting', 'Classic / opening phase']) {
            await open('Legacy/Gameplay/Card inspection', name, { width: 390, height: 844 }, async page => {
                if (name.endsWith('/ waiting')) {
                    await page.getByRole('button', { name: 'Show cards', exact: true }).click()
                }
                const inspect = page.getByRole('button', { name: /^Inspect / }).first()
                await inspect.focus()
                const detail = page.getByRole('status', { name: 'Card information' })
                await detail.waitFor()
                if (await detail.locator('.sk-visual-details summary').count()) {
                    assert.ok(await detail.locator('[data-card-effects] .r1-effect-chip').count() > 0)
                    await detail.locator('.sk-visual-details summary').click()
                }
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
        await open('Legacy/Gameplay/Discard', 'Public cards', { width: 390, height: 844 }, async page => {
            await page.getByRole('button', { name: 'Inspect discarded Island' }).click()
            await page.getByRole('status', { name: 'Discarded card detail' }).waitFor()
            await page.getByRole('button', { name: 'Close discarded cards' }).click()
            assert.equal(await page.getByLabel('Discarded cards', { exact: true }).count(), 0)
        })
        await open('Legacy/Gameplay/Player HUD', 'Waiting viewer', { width: 320, height: 568 }, async page => {
            await page.getByRole('group', { name: /^Your resources:/ }).waitFor()
            assert.match(await page.getByRole('group', { name: /^Your resources:/ }).innerText(), /Waiting/)
        })
        for (const name of ['Round one', 'Fixed round one']) {
            for (const viewport of [
                { width: 320, height: 568 }, { width: 390, height: 844 },
                { width: 320, height: 460 }, { width: 780, height: 320 },
                { width: 768, height: 1024 }, { width: 1440, height: 900 },
            ]) {
                await open('Legacy/Gameplay/Turn Dock', name, viewport, async page => {
                    const dock = page.getByRole('group', { name: 'Player control dock' })
                    const resources = dock.getByRole('group', { name: /3 of 5 energy, 2 cards/ })
                    await resources.waitFor()
                    const cards = dock.getByRole('button', { name: 'Hide cards', exact: true })
                    const drop = dock.getByRole('button', { name: 'Drop In', exact: true })
                    await cards.waitFor()
                    assert.equal(await cards.getAttribute('aria-expanded'), 'true')
                    assert.equal(await drop.isDisabled(), true)
                    await dock.locator('.r1-drop-unavailable').waitFor()
                    assert.equal(await dock.locator('.r1-drop-unavailable').innerText(), 'Attacks unlock in round 2.')
                    await dock.locator('.r1-select-hex').waitFor()
                    await cards.click()
                    const show = dock.getByRole('button', { name: 'Show cards', exact: true })
                    assert.equal(await show.getAttribute('aria-expanded'), 'false')
                    await page.locator('.r1-hand').waitFor({ state: 'detached' })
                    await show.click()
                    await page.locator('.r1-hand').waitFor()
                    assert.equal(await cards.getAttribute('aria-expanded'), 'true')
                    const box = await dock.boundingBox()
                    assert.ok(box && box.x >= -1 && box.x + box.width <= viewport.width + 1, 'Dock must fit the viewport')
                    await dock.screenshot({ path: path.join(output, 'turn-dock-' + name.replaceAll(' ', '-') + '-' + viewport.width + 'x' + viewport.height + '.png') })
                })
            }
        }
        for (const name of ['Post movement / Dynamic', 'Post movement / Fixed']) {
            for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 720 }, { width: 1440, height: 900 }]) {
                await open('Legacy/Gameplay/Turn Dock', name, viewport, async page => {
                    const result = page.getByLabel('Drop In dice results')
                    await result.waitFor()
                    assert.equal(await result.locator('[data-role="attacker"] .r1-dice-role').innerText(), 'Attacker')
                    assert.equal(await result.locator('[data-role="defender"] .r1-dice-role').innerText(), 'Defender')
                    await page.getByRole('button', { name: 'Close dice result' }).click()
                    const dock = page.getByRole('group', { name: 'Player control dock' })
                    const row = dock.locator('.r1-turn-summary')
                    await row.getByRole('button', { name: 'End turn' }).waitFor()
                    await row.getByRole('button', { name: 'Reopen dice result' }).waitFor()
                    const boxes = await row.locator(':scope > button, :scope > .r1-turn-card > button').evaluateAll(buttons =>
                        buttons.filter(b => b.getClientRects().length).map(b => {
                            const r = b.getBoundingClientRect()
                            return { left: r.left, right: r.right, top: r.top, bottom: r.bottom }
                        }))
                    assert.equal(boxes.length, 4)
                    assert.ok(boxes.every(b => b.left >= -1 && b.right <= viewport.width + 1 &&
                        b.top >= -1 && b.bottom <= viewport.height + 1), 'Actions must remain inside viewport')
                    if (viewport.width >= 1280)
                        assert.ok(Math.max(...boxes.map(b => b.top)) - Math.min(...boxes.map(b => b.top)) < 2,
                            'Cards, Drop In, dice and End turn must share a desktop row')
                })
            }
        }
        await open('Legacy/Gameplay/Turn Dock', 'Waiting viewer', { width: 390, height: 844 }, async page => {
            const dock = page.getByRole('group', { name: 'Player control dock' })
            await dock.getByRole('group', { name: /3 of 5 energy, 2 cards/ }).waitFor()
            assert.match(await dock.innerText(), /Waiting/)
            assert.equal(await dock.getByRole('button', { name: 'Drop In', exact: true }).count(), 0)
            await dock.getByRole('button', { name: 'Show cards', exact: true }).click()
            await page.getByRole('group', { name: /Player \d+ hand/ }).waitFor()
        })
        for (const [name, edition, theme, waiting] of [
            ['Waiting for turn', 'dynamic', 'light', true],
            ['Waiting for turn', 'fixed', 'dark', true],
            ['Waiting for turn', 'classic', 'light', true],
            ['Opening phase (Classic)', 'classic', 'dark', false],
        ]) {
            await open('Components/Cards/Inspection', name, { width: 390, height: 844 }, async page => {
                if (waiting) {
                    await page.getByRole('button', { name: 'Show cards', exact: true }).click()
                }
                const inspect = page.getByRole('button', { name: /^Inspect / }).first()
                await inspect.focus()
                const detail = page.getByRole('status', { name: 'Card information' })
                await detail.waitFor()
                assert.equal(await page.locator('.sk-next-match').getAttribute('data-theme'), theme)
                assert.equal(await detail.evaluate(el => getComputedStyle(el).backgroundColor),
                    theme === 'dark' ? 'rgb(17, 51, 69)' : 'rgb(255, 255, 255)')
                if (await detail.locator('.sk-visual-details summary').count()) {
                    assert.ok(await detail.locator('[data-card-effects] .r1-effect-chip').count() > 0)
                    await detail.locator('.sk-visual-details summary').click()
                }
                assert.ok((await detail.locator('p').innerText()).trim().length > 0)
                assert.notEqual(await detail.locator('p').innerText(), 'No effect description available for this card.')
                await inspect.click()
                await detail.waitFor()
                assert.equal(await inspect.getAttribute('aria-pressed'), 'true')
                await assertThemeText(detail.locator('p'), theme === 'dark' ? 'rgb(17, 51, 69)' : 'rgb(255, 255, 255)')
                if (waiting) {
                    assert.match(await detail.innerText(), /Read only/)
                    const raised = theme === 'dark' ? 'rgb(25, 63, 80)' : 'rgb(237, 246, 245)'
                    await assertThemeText(detail.locator('small'), raised)
                    await assertThemeText(page.locator('.sk-viewer-hand > small'), raised)
                    assert.equal(await page.locator('.r1-player-badge[data-viewer="true"] .sk-energy-value').evaluate(el => getComputedStyle(el).color), theme === 'dark' ? 'rgb(242, 250, 249)' : 'rgb(18, 57, 74)')
                    assert.match(await page.locator('.sk-surfboard-outline').evaluate(el => getComputedStyle(el).fill), /url\(.*-rim/ )
                }
                await page.getByRole('button', { name: 'Close card information' }).click()
                await detail.waitFor({ state: 'detached' })
            }, { edition, theme })
        }
        for (const edition of ['dynamic', 'fixed']) {
            for (const viewport of [
                { width: 320, height: 460 }, { width: 780, height: 320 },
                { width: 1024, height: 500 }, { width: 1440, height: 900 }, { width: 1920, height: 1080 },
            ]) {
                await open('Components/Match/Surfboard HUD', 'Opening turn', viewport, async page => {
                    const dock = page.getByRole('group', { name: 'Player control dock' })
                    await dock.waitFor()
                    await assertSurfboardCore(dock)
                    const cards = dock.getByRole('button', { name: 'Hide cards', exact: true })
                    await cards.waitFor()
                    assert.equal(await cards.getAttribute('aria-expanded'), 'true')
                    assert.equal(await dock.getByRole('button', { name: 'Drop In', exact: true }).count(), 0)
                    assert.equal(await dock.locator('.r1-drop-unavailable').count(), 0)
                    const guidance = dock.locator('.r1-select-hex')
                    await guidance.waitFor()
                    await assertThemeText(guidance)
                    assert.equal(await guidance.locator('svg.r1-feedback-icon').count(), 1)
                    assert.equal(await guidance.locator('[data-icon="hex"]').count(), 1)
                    assert.equal(await guidance.locator('[data-icon="hex-range"]').count(), 0)
                    assert.equal(await guidance.locator('svg').evaluate(el => getComputedStyle(el).color), 'rgb(8, 113, 125)')
                    await assertMovementWood(guidance)
                    const hintBox = await guidance.boundingBox()
                    assert.equal(await guidance.evaluate(el => getComputedStyle(el).backgroundColor),
                        'rgb(255, 240, 204)', 'Guidance masks the decorative stringer')
                    const inventoryBox = await cards.boundingBox()
                    const deckBox = await dock.locator('.sk-surfboard-deck-slot').boundingBox()
                    const wing = dock.locator('.sk-surfboard-actions')
                    assert.ok(hintBox && inventoryBox && deckBox)
                    assert.ok(inventoryBox.x + inventoryBox.width <= hintBox.x + 2, 'Inventory is the tail, guidance follows')
                    assert.ok(hintBox.y >= deckBox.y && hintBox.y + hintBox.height <= deckBox.y + deckBox.height)
                    assert.ok(deckBox.width < 440 * deckScale(viewport), 'Opening deck uses content width even on desktop')
                    assert.ok(inventoryBox.height >= 48 * deckScale(viewport), 'Inventory follows responsive control density')
                    assert.ok(deckBox.height >= 72 * deckScale(viewport), 'Deck grows with its actual contents')
                    assert.equal(await dock.locator('.sk-surfboard-finish').count(), 0)
                    assert.equal(await wing.evaluate(el => getComputedStyle(el).backgroundColor), 'rgba(0, 0, 0, 0)')
                    await cards.click()
                    const show = dock.getByRole('button', { name: 'Show cards', exact: true })
                    assert.equal(await show.getAttribute('aria-expanded'), 'false')
                    await page.locator('.r1-hand').waitFor({ state: 'detached' })
                    await show.click()
                    await page.locator('.r1-hand').waitFor()
                    if (viewport.width >= 1200) await assertCenteredHand(page, dock, '.r1-hand')
                    assert.equal(await cards.getAttribute('aria-expanded'), 'true')
                    const box = await dock.boundingBox()
                    assert.ok(box && box.x >= -1 && box.x + box.width <= viewport.width + 1, 'Dock must fit the viewport')
                    await dock.screenshot({ path: path.join(output, 'current-turn-dock-' + edition + '-' + viewport.width + 'x' + viewport.height + '.png') })
                }, { edition, theme: edition === 'fixed' ? 'dark' : 'light' })
            }
        }
        for (const edition of ['dynamic', 'fixed']) {
            for (const [theme, viewport] of [
                ['light', { width: 390, height: 844 }], ['dark', { width: 390, height: 844 }],
                ['light', { width: 1440, height: 900 }], ['dark', { width: 1440, height: 900 }],
            ]) {
                await open('Components/Match/Surfboard HUD', 'Attack / before first roll (R1)', viewport, async page => {
                    const dock = page.getByRole('group', { name: 'Player control dock' })
                    await dock.getByRole('button', { name: 'Drop In', exact: true }).waitFor()
                    assert.equal(await dock.getByRole('button', { name: 'Dice result', exact: true }).count(), 0)
                    await dock.locator('.r1-select-hex').waitFor()
                    const tail = dock.locator('.sk-surfboard-tail-cap')
                    const attack = dock.locator('.sk-surfboard-command-cap[data-command="attack"]')
                    // Narrow layouts may legitimately fall back to individual controls.
                    if (viewport.width >= 600) await attack.waitFor({ state: 'attached' })
                    if (await attack.count()) {
                        assert.equal(await tail.getAttribute('data-band-end'), await attack.getAttribute('data-band-start'),
                            'Cards and Attack must share a seam when no Dice result exists')
                    }
                    assert.equal(await dock.locator('.sk-surfboard-command-cap[data-command="dice"]').count(), 0)
                    await dock.locator('.sk-surfboard-core').screenshot({ path: path.join(output, 'attack-before-dice-' + edition + '-' + theme + '-' + viewport.width + '.png'), animations: 'disabled' })
                }, { edition, theme })
                await open('Components/Match/Surfboard HUD', 'Post-movement decision (R1)', viewport, async page => {
                    const result = page.getByLabel('Drop In dice results')
                    await result.waitFor()
                    assert.equal(await result.locator('[data-role="attacker"] .r1-dice-role').innerText(), 'Attacker')
                    assert.equal(await result.locator('[data-role="defender"] .r1-dice-role').innerText(), 'Defender')
                    const dock = page.getByRole('group', { name: 'Player control dock' })
                    const before = await assertSurfboardCore(dock)
                    for (const meter of await result.locator('.sk-energy-meter').all()) {
                        const value = meter.locator('.sk-energy-value')
                        await assertThemeText(value)
                        assert.equal(await meter.evaluate(el => getComputedStyle(el).backgroundColor), 'rgba(0, 0, 0, 0)')
                        assert.equal(await value.evaluate(el => getComputedStyle(el).borderTopWidth), '0px')
                        assert.equal(await meter.locator('.sk-energy-segments').evaluate(el => getComputedStyle(el).borderTopWidth), '0px')
                    }
                    assert.ok(await dock.locator('.sk-surfboard-tray').isVisible())
                    assert.ok(await dock.locator('.sk-surfboard-tray').locator('[aria-label="Drop In dice results"]').count())
                    const dice = dock.getByRole('button', { name: 'Dice result', exact: true })
                    await dice.waitFor()
                    assert.equal(await dice.getAttribute('aria-expanded'), 'true')
                    assert.equal(await page.locator('.r1-hand').count(), 0)
                    await dice.click()
                    assert.equal(await result.isVisible(), true, 'An already open result stays open')
                    const trayBox = await dock.locator('.sk-surfboard-tray').boundingBox()
                    assert.ok(trayBox && Math.abs(trayBox.x + trayBox.width / 2 - before.x - before.width / 2) <= 3)
                    await dock.getByRole('button', { name: 'Show cards', exact: true }).click()
                    await page.locator('.r1-hand').waitFor()
                    await result.waitFor({ state: 'detached' })
                    await dice.click()
                    await result.waitFor()
                    await page.locator('.r1-hand').waitFor({ state: 'detached' })
                    await page.getByRole('button', { name: 'Close dice result' }).click()
                    await dock.locator('.sk-surfboard-tray').waitFor({ state: 'hidden' })
                    const after = await assertSurfboardCore(dock)
                    assert.ok(Math.abs(before.width - after.width) <= 2 && Math.abs(before.x - after.x) <= 2,
                        'Closing the dice tray preserves the deck width and horizontal anchor')
                    const row = dock.locator('.r1-turn-summary')
                    await dock.locator('.sk-surfboard-finish').getByRole('button', { name: 'End turn' }).waitFor()
                    await row.getByRole('button', { name: 'Dice result' }).waitFor()
                    const die = row.locator('.sk-surfboard-die img')
                    await die.evaluate(img => img.decode())
                    assert.ok(await die.evaluate(img => img.naturalWidth === 80 && img.naturalHeight === 85))
                    assert.ok(await dock.locator('.sk-surfboard-rim-depth').count())
                    assert.ok(await dock.locator('.sk-surfboard-panel-lip').count())
                    const boxes = await row.locator(':scope > button').evaluateAll(buttons =>
                        buttons.filter(b => b.getClientRects().length).map(b => {
                            const r = b.getBoundingClientRect()
                            return { left: r.left, right: r.right, top: r.top, bottom: r.bottom }
                        }))
                    assert.ok(boxes.length === 1 || boxes.length === 2)
                    const geometry = await row.locator(':scope > button').evaluateAll(nodes => nodes.map(node => {
                        const style = getComputedStyle(node)
                        return [node.offsetWidth, node.offsetHeight, style.borderRadius,
                            node.closest('.sk-surfboard-core').dataset.integratedCommands === 'true',
                            node.classList.contains('r1-drop-shortcut') ? 'attack' : 'dice']
                    }))
                    assert.ok(geometry.every(g => Math.abs(g[0] - (viewport.width >= 600 ? (g[4] === 'attack' ? 94 : 70) : 48) * deckScale(viewport)) <= .5 &&
                        g[1] === 48 * deckScale(viewport) &&
                        parseFloat(g[2]) === (g[3] ? 0 : 10 * deckScale(viewport))), JSON.stringify(geometry))
                    const drop = row.getByRole('button', { name: 'Drop In', exact: true })
                    if (await drop.count()) {
                        assert.equal(await drop.isEnabled(), true)
                        const art = drop.locator('img.sk-attack-command-art')
                        await art.evaluate(img => img.decode())
                        assert.ok(await art.evaluate(img => img.naturalWidth === 180 && img.naturalHeight === 120))
                        await dock.getByRole('button', { name: 'Show cards', exact: true }).click()
                        const hand = page.locator('.r1-hand')
                        await hand.waitFor()
                        const beforeAttack = await dock.locator('.sk-surfboard-deck-slot').boundingBox()
                        const face = dock.locator('.sk-surfboard-attack-face')
                        const integrated = await face.count() > 0
                        const diceFill = dock.locator('.sk-surfboard-command-cap[data-command="dice"] .sk-surfboard-command-fill')
                        const idleDiceFill = integrated ? await diceFill.evaluate(el => getComputedStyle(el).fill) : null
                        const idleFilter = integrated ? await face.evaluate(el => getComputedStyle(el).filter) : null
                        const slots = () => dock.locator('.sk-surfboard-core button').evaluateAll(nodes => nodes.map(node => node.className))
                        const previousSlots = await slots()
                        await dock.locator('.sk-surfboard-core').screenshot({path: path.join(output, 'attack-art-idle-' + edition + '-' + theme + '-' + viewport.width + 'x' + viewport.height + '.png'), animations: 'disabled'})
                        await drop.focus()
                        if (integrated) {
                            assert.equal(await drop.evaluate(el => getComputedStyle(el).outlineStyle), 'none')
                            assert.ok(await face.locator('.sk-surfboard-attack-bevel').evaluate(el => getComputedStyle(el).stroke !== 'none'))
                        }
                        await drop.click()
                        await page.getByText('Choose an opponent', {exact: true}).waitFor()
                        await hand.waitFor({state: 'detached'})
                        assert.equal(await result.count(), 0)
                        assert.deepEqual(await slots(), previousSlots)
                        assert.equal(await dock.getByRole('button', { name: 'Show cards', exact: true }).getAttribute('aria-expanded'), 'false')
                        assert.equal(await drop.getAttribute('aria-pressed'), 'true')
                        if (integrated) {
                            await page.waitForFunction(previous => getComputedStyle(document.querySelector('.sk-surfboard-attack-face')).filter !== previous, idleFilter)
                            assert.ok(await face.locator('.sk-surfboard-attack-bevel').count())
                        }
                        assert.equal(await dice.isDisabled(), true)
                        assert.equal(await dock.getByRole('button', { name: 'End turn' }).isDisabled(), true)
                        if (integrated) {
                            assert.equal(await diceFill.evaluate(el => getComputedStyle(el).fill), idleDiceFill, 'Disabled dice retains turquoise material')
                            assert.equal(await drop.evaluate(el => getComputedStyle(el).outlineStyle), 'none')
                            const aligned = await die.evaluate(el => {
                                const a = el.getBoundingClientRect(), b = el.closest('button').getBoundingClientRect()
                                return a.left + a.width / 2 > b.left + b.width / 2 && a.right <= b.right + 1
                            })
                            assert.ok(aligned, 'Dice is optically shifted right within its control')
                        }
                        const during = await dock.locator('.sk-surfboard-deck-slot').boundingBox()
                        assert.ok(Math.abs(beforeAttack.width - during.width) <= 2 && Math.abs(beforeAttack.height - during.height) <= 2, 'Attack selection preserves board dimensions')
                        await assertSurfboardCore(dock)
                        await dock.screenshot({path: path.join(output, 'attack-art-selected-' + edition + '-' + theme + '-' + viewport.width + 'x' + viewport.height + '.png'), animations: 'disabled'})
                        await page.getByRole('button', { name: 'Close attack selection' }).click()
                        assert.equal(await hand.count(), 0)
                        assert.equal(await drop.getAttribute('aria-pressed'), 'false')
                        assert.equal(await dice.isEnabled(), true)
                        assert.deepEqual(await slots(), previousSlots)
                        await dice.click()
                        await result.waitFor()
                        await drop.click()
                        await page.getByText('Choose an opponent', {exact: true}).waitFor()
                        await result.waitFor({state: 'detached'})
                        assert.equal(await hand.count(), 0)
                        assert.deepEqual(await slots(), previousSlots)
                        await page.getByRole('button', { name: 'Close attack selection' }).click()
                        assert.equal(await result.count(), 0)
                        assert.equal(await dice.isEnabled(), true)
                    }
                    if (viewport.width >= 1200) {
                        await dock.locator('.sk-surfboard-command-cap[data-command="dice"]').waitFor({ state: 'attached' })
                        assert.equal(await dock.locator('.sk-surfboard-command-cap[data-command="attack"]').count(), await drop.count())
                        if (await drop.count()) {
                            const diceBox = await dice.boundingBox(), attackBox = await drop.boundingBox()
                            assert.ok(diceBox.x < attackBox.x && attackBox.width > diceBox.width, 'Dice precedes the wider illustrated Attack band')
                        }
                        const commandHeight = await dice.evaluate(el => el.offsetHeight)
                        assert.equal(commandHeight, await dock.locator('.sk-surfboard-finish button').evaluate(el => el.offsetHeight))
                    }
                    await dock.screenshot({path: path.join(output, 'surfboard-integrated-commands-' + edition + '-' + theme + '-' + viewport.width + 'x' + viewport.height + '.png'), animations: 'disabled'})
                    assert.ok(boxes.every(b => b.left >= -1 && b.right <= viewport.width + 1 &&
                        b.top >= -1 && b.bottom <= viewport.height + 1), 'Actions must remain inside viewport')
                    if (viewport.width >= 1200 && viewport.height >= 651) {
                        const hand = await dock.locator('.sk-surfboard-inventory button.r1-hand-toggle').boundingBox()
                        const endTurn = await dock.locator('.sk-surfboard-finish').getByRole('button', { name: 'End turn' }).boundingBox()
                        assert.ok(hand && endTurn && hand.x + hand.width <= endTurn.x + 2 &&
                            endTurn.y >= after.y && endTurn.y + endTurn.height <= after.y + after.height,
                            'Inventory stays left and end turn stays at the nose')
                        assert.ok(Math.abs(hand.y + hand.height / 2 - endTurn.y - endTurn.height / 2) <= 3,
                            'Cards and the action row share the horizontal axis')
                        const finish = dock.locator('.sk-surfboard-finish').getByRole('button', { name: 'End turn' })
                        assert.equal(await finish.innerText(), '')
                        assert.equal(await finish.evaluate(el => getComputedStyle(el).boxShadow), 'none')
                        assert.ok(await finish.locator('svg').evaluate(el => {
                            const a = el.getBoundingClientRect(), b = el.closest('button').getBoundingClientRect()
                            return a.x + a.width / 2 > b.x + b.width / 2 && a.right <= b.right + 1
                        }))
                        await finish.focus()
                        assert.equal(await finish.evaluate(el => getComputedStyle(el).outlineStyle), 'none')
                    }
                }, { edition, theme })
            }
        }
        for (const theme of ['light', 'dark']) {
            for (const [name, selected] of [['Commands / interactive states (R1)', false], ['Commands / attack selected (R1)', true]]) {
                await open('Components/Match/Surfboard HUD', name, { width: 1440, height: 900 }, async page => {
                    const dock = page.getByRole('group', { name: 'Player control dock' })
                    const attack = dock.getByRole('button', { name: 'Drop In', exact: true })
                    const dice = dock.getByRole('button', { name: 'Dice result', exact: true })
                    const finish = dock.getByRole('button', { name: 'End turn' })
                    await attack.waitFor()
                    assert.equal(await attack.getAttribute('aria-pressed'), String(selected))
                    assert.equal(await dice.isDisabled(), selected)
                    assert.equal(await finish.isDisabled(), selected)
                    for (const kind of ['dice', 'nose', 'attack', 'tail']) {
                        const filter = await dock.locator('[data-command="' + kind + '"]').evaluate(el => getComputedStyle(el).filter)
                        assert.equal(filter.includes('grayscale(1)'), selected && ['dice', 'nose'].includes(kind), 'Gray only unavailable commands: ' + kind)
                    }
                    assert.equal(await dock.locator('.sk-surfboard-die-pips ellipse').count(), 3)
                    await assertSurfboardCore(dock)
                    const cap = dock.locator('.sk-surfboard-attack-cap')
                    const socket = dock.locator('.sk-surfboard-attack-socket')
                    const deck = dock.locator('.sk-surfboard-core')
                    await cap.waitFor()
                    assert.equal(await socket.count(), 1)
                    const offset = () => cap.evaluate(el => new DOMMatrix(getComputedStyle(el).transform).m42)
                    await page.waitForFunction(wanted => {
                        const el = document.querySelector('.sk-surfboard-attack-cap')
                        return el && Math.abs(new DOMMatrix(getComputedStyle(el).transform).m42 - wanted) < .1
                    }, selected ? 5 * deckScale({ width: 1440, height: 900 }) : 0)
                    assert.ok(selected ? await offset() > 2 : Math.abs(await offset()) < .1)
                    const bounds = await deck.boundingBox()
                    for (const kind of ['tail', 'dice', 'nose']) {
                        const panel = deck.locator('[data-command="' + kind + '"] .sk-surfboard-panel-keycap')
                        assert.equal(await panel.count(), 1, 'Shared tactile surface: ' + kind)
                    }
                    if (!selected) {
                        const inventory = dock.getByRole('button', { name: 'Show cards', exact: true })
                        const waitForPanel = (kind, pressed) => page.waitForFunction(({ kind, pressed }) => {
                            const panel = document.querySelector('[data-command="' + kind + '"] .sk-surfboard-panel-keycap')
                            return panel && (pressed ? new DOMMatrix(getComputedStyle(panel).transform).m42 > 1 : Math.abs(new DOMMatrix(getComputedStyle(panel).transform).m42) < .1)
                        }, { kind, pressed })
                        // Real disclosure controls, no duplicate visual fixture.
                        await inventory.click()
                        await waitForPanel('tail', true)
                        await deck.screenshot({path: path.join(output, 'inventory-raised-open-' + theme + '.png'), animations: 'disabled'})
                        await dock.getByRole('button', { name: 'Hide cards', exact: true }).click()
                        await waitForPanel('tail', false)
                        await dice.click()
                        await waitForPanel('dice', true)
                        await deck.screenshot({path: path.join(output, 'dice-raised-open-' + theme + '.png'), animations: 'disabled'})
                        await page.getByRole('button', { name: 'Close dice result', exact: true }).click()
                        await waitForPanel('dice', false)
                        await finish.hover()
                        await page.mouse.down()
                        await waitForPanel('nose', true)
                        await page.waitForFunction(() => Number(getComputedStyle(document.querySelector('[data-command="nose"] .sk-surfboard-command-recess')).opacity) === 1)
                        assert.equal(await deck.locator('[data-command="tail"] .sk-surfboard-command-recess').evaluate(el => Number(getComputedStyle(el).opacity)), 0, 'Pressing finish does not depress inventory')
                        await deck.screenshot({path: path.join(output, 'finish-pressed-' + theme + '.png'), animations: 'disabled'})
                        // Move off before release; do not invoke the finish action.
                        await page.mouse.move(0, 0)
                        await page.mouse.up()
                        await waitForPanel('nose', false)
                        await cap.locator('.sk-surfboard-attack-bevel').evaluate(el => {
                            if (parseFloat(getComputedStyle(el).strokeWidth) < 4) throw Error('Raised cap requires a visible bevel')
                        })
                        await deck.screenshot({path: path.join(output, 'attack-raised-' + theme + '.png'), animations: 'disabled'})
                        await attack.hover()
                        await page.waitForFunction(() => getComputedStyle(document.querySelector('.sk-surfboard-attack-face')).filter.includes('1.09'))
                        await deck.screenshot({path: path.join(output, 'attack-hover-' + theme + '.png'), animations: 'disabled'})
                        await attack.focus()
                        assert.equal(await attack.evaluate(el => getComputedStyle(el).outlineStyle), 'none')
                        await page.mouse.down()
                        await page.waitForFunction(() => new DOMMatrix(getComputedStyle(document.querySelector('.sk-surfboard-attack-cap')).transform).m42 > 2)
                        await deck.screenshot({path: path.join(output, 'attack-pressed-' + theme + '.png'), animations: 'disabled'})
                        await page.mouse.up()
                        await page.getByText('Choose an opponent', { exact: true }).waitFor()
                        assert.equal(await dice.isDisabled(), true)
                        await page.waitForFunction(() => new DOMMatrix(getComputedStyle(document.querySelector('.sk-surfboard-attack-cap')).transform).m42 > 2)
                        const after = await deck.boundingBox()
                        assert.ok(Math.abs(after.width - bounds.width) <= 2 && Math.abs(after.height - bounds.height) <= 2, 'Keycap depression never changes deck layout')
                    }
                    await deck.screenshot({path: path.join(output, 'attack-selected-' + theme + '-' + selected + '.png'), animations: 'disabled'})
                }, { theme, edition: 'dynamic' })
            }
        }
        for (const [theme, edition, viewport] of [
            ['light', 'dynamic', {width: 1440, height: 900}],
            ['dark', 'fixed', {width: 1440, height: 900}],
        ]) {
            await open('Components/Match/Surfboard HUD', 'Commands / state gallery (R1)', viewport, async page => {
                const gallery = page.locator('.sk-command-state-gallery')
                const rows = gallery.locator('.sk-command-state-row')
                assert.deepEqual(await rows.evaluateAll(nodes => nodes.map(n => n.dataset.galleryState)), ['normal', 'hover', 'pressed', 'disabled', 'focus'])
                for (const state of ['normal', 'hover', 'pressed', 'disabled', 'focus']) {
                    const row = gallery.locator('[data-gallery-state="' + state + '"]')
                    const primary = row.locator('fieldset').first()
                    const recovery = row.locator('fieldset').last()
                    await primary.locator('.sk-surfboard-attack-fill').waitFor()
                    const geometry = await primary.locator('.sk-surfboard-core').boundingBox()
                    assert.ok(geometry && geometry.x >= -1 && geometry.x + geometry.width <= viewport.width + 1)
                    const controls = primary.locator('button.r1-hand-toggle, button.r1-drop-shortcut, button.r1-reopen-dice, .sk-surfboard-finish > button')
                    assert.equal(await controls.count(), 4)
                    assert.equal(await recovery.locator('.r1-recovery-actions > button').count(), 2)
                    assert.ok(await row.locator('fieldset').evaluateAll(nodes => nodes.every(n => n.inert && n.disabled === (n.dataset.commandReviewState === 'disabled'))))
                    assert.ok(await controls.evaluateAll((nodes, disabled) => nodes.every(n => n.matches(':disabled') === disabled), state === 'disabled'))
                    const displacement = await primary.locator('.sk-surfboard-attack-cap').evaluate(el => new DOMMatrix(getComputedStyle(el).transform).m42)
                    assert.ok(state === 'pressed' ? displacement > 2 : Math.abs(displacement) < .1)
                    const panels = await primary.locator('.sk-surfboard-panel-keycap').evaluateAll(nodes => nodes.map(el => new DOMMatrix(getComputedStyle(el).transform).m42))
                    assert.ok(panels.length === 3 && panels.every(v => state === 'pressed' ? v >= 5 : Math.abs(v) < .1))
                    const cavities = await primary.locator('.sk-surfboard-command-recess').evaluateAll(nodes => nodes.map(el => Number(getComputedStyle(el).opacity)))
                    assert.equal(cavities.length, 4)
                    assert.ok(cavities.every(v => v === (state === 'pressed' ? 1 : 0)), 'Only the depressed faces show the stationary cavity')
                    await recovery.locator('.sk-surfboard-recovery-fill').first().waitFor({state: 'attached'})
                    const recoveryFaces = await recovery.locator('.sk-surfboard-command-cap[data-command^="recovery-"] .sk-surfboard-command-recess').evaluateAll(nodes => nodes.map(el => Number(getComputedStyle(el).opacity)))
                    assert.equal(recoveryFaces.length, 2)
                    assert.ok(recoveryFaces.every(v => v === (state === 'pressed' ? 1 : 0)), 'Recovery keeps visible cavity shading')
                    assert.ok(await recovery.locator('.sk-surfboard-command-cap[data-command^="recovery-"] .sk-surfboard-panel-keycap').evaluateAll(nodes => nodes.every(node =>
                        new DOMMatrix(getComputedStyle(node).transform).m42 === 0 &&
                        !node.firstElementChild.hasAttribute('transform') &&
                        node.querySelectorAll('.sk-surfboard-panel-lip').length === 1)),
                    'Recovery has no inset horizontal lip or translating artwork')
                    assert.ok(await recovery.locator('.r1-recovery-actions > button').evaluateAll(nodes => nodes.every(node => {
                        const bounds = node.getBoundingClientRect()
                        const footer = node.querySelector('.sk-compact-card-footer')
                        const children = [footer, ...footer.querySelectorAll('svg')]
                        return children.every(child => {
                            const box = child.getBoundingClientRect()
                            return box.width > 0 && box.height > 0 && box.top >= bounds.top &&
                                box.bottom <= bounds.bottom && box.left >= bounds.left && box.right <= bounds.right
                        }) && getComputedStyle(footer).translate === 'none'
                    })), 'Energy stays inside both recovery buttons in every review state')
                    assert.ok(state !== 'pressed' || displacement >= 5, 'Attack cap has visible travel')
                    if (state === 'hover') assert.ok((await primary.locator('.sk-surfboard-attack-face').evaluate(el => getComputedStyle(el).filter)).includes('1.09'))
                    if (state === 'focus') assert.equal(await primary.locator('.sk-surfboard-attack-focus').evaluate(el => getComputedStyle(el).stroke), 'rgb(255, 243, 204)')
                    const bandFilters = await primary.locator('.sk-surfboard-tail-cap, .sk-surfboard-command-cap, .sk-surfboard-nose-cap').evaluateAll(nodes => nodes.map(el => getComputedStyle(el).filter))
                    assert.equal(bandFilters.length, 4)
                    assert.ok(bandFilters.every(filter => filter.includes('grayscale(1)') === (state === 'disabled')), 'Only disabled command bands become neutral gray')
                    const recoveryFilters = await recovery.locator('.r1-recovery-actions > button').evaluateAll(nodes => nodes.map(el => getComputedStyle(el).filter))
                    assert.ok(recoveryFilters.every(filter => filter.includes('grayscale(1)') === (state === 'disabled')), 'Recovery follows the same disabled treatment')
                    if (state === 'disabled') assert.match(await primary.locator('.sk-surfboard-attack-face').evaluate(el => getComputedStyle(el).filter), /grayscale\(1\)/)
                    assert.equal(await primary.locator('.sk-surfboard-finish > button').evaluate(el => getComputedStyle(el).color), state === 'disabled' ? 'rgb(104, 113, 110)' : 'rgb(21, 92, 64)')
                }
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
                await page.screenshot({path: path.join(output, 'command-state-gallery-' + theme + '.png'), fullPage: true})
            }, {theme, edition})
        }
        for (const [theme, edition] of [['light', 'dynamic'], ['dark', 'fixed']]) {
            for (const [name, label] of [['Current / first step (R1)', 'Choose first hex · 1/2'], ['Current / second step (R1)', 'Choose final hex · 2/2']]) {
                await open('Components/Match/Surfboard HUD', name, { width: 390, height: 844 }, async page => {
                    const hint = page.locator('.r1-select-hex')
                    await hint.waitFor()
                    assert.equal(await hint.innerText(), label)
                    assert.equal(await hint.getAttribute('data-required'), 'true')
                    assert.equal(await hint.evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(255, 218, 145)')
                    await assertMovementWood(hint)
                    assert.equal(await hint.evaluate(el => getComputedStyle(el).borderTopColor), 'rgb(181, 122, 50)')
                    await assertThemeText(hint)
                    assert.equal(await hint.locator('svg').evaluate(el => getComputedStyle(el).color), 'rgb(133, 80, 22)')
                }, { theme, edition })
            }
        }
        await open('Components/Match/Surfboard HUD', 'Waiting viewer', { width: 390, height: 844 }, async page => {
            const dock = page.getByRole('group', { name: 'Player control dock' })
            await dock.waitFor()
            assert.equal(await dock.locator('.sk-surfboard-core').getAttribute('data-compact'), 'true')
            assert.equal(await dock.getByRole('button', { name: 'Drop In', exact: true }).count(), 0)
            await dock.getByRole('button', { name: 'Show cards', exact: true }).click()
            await page.getByRole('group', { name: /Player \d+ hand/ }).waitFor()
        }, { theme: 'dark' })
        // Review the same personal resource composition across modes, themes
        // and viewport classes. Hand disclosure must not alter viewer identity.
        for (const [edition, theme, viewport] of [
            ['dynamic', 'light', { width: 1440, height: 900 }],
            ['fixed', 'dark', { width: 320, height: 460 }],
            ['classic', 'light', { width: 390, height: 844 }],
            ['dynamic', 'dark', { width: 780, height: 320 }],
        ]) {
            await open('Components/Match/Surfboard HUD', 'Waiting viewer', viewport, async page => {
                const dock = page.getByRole('group', { name: 'Player control dock' })
                await dock.waitFor()
                assert.equal(await dock.locator('.sk-surfboard-core').getAttribute('data-compact'), 'true')
                assert.equal(await dock.locator('.sk-surfboard-actions').count(), 0)
                const card = dock.getByRole('button', { name: 'Show cards', exact: true })
                const art = card.locator('.sk-hand-inventory-art')
                await art.waitFor()
                await art.evaluate(img => img.decode())
                assert.ok(await art.evaluate(img => img.complete && img.naturalWidth > 0 && img.getAttribute('src').includes('cardback')))
                const cardBounds = await card.boundingBox()
                assert.ok(cardBounds && cardBounds.height >= 44)
                await assertSurfboardCore(dock)
                const core = dock.locator('.sk-surfboard-core')
                const rail = core.locator('.sk-surfboard-rail')
                const railBefore = await rail.getAttribute('d')
                await core.screenshot({path: path.join(output, 'inventory-restored-idle-' + edition + '-' + theme + '-' + viewport.width + '.png'), animations: 'disabled'})
                await card.click()
                await page.waitForFunction(() => new DOMMatrix(getComputedStyle(document.querySelector('.sk-surfboard-tail-cap .sk-surfboard-panel-keycap')).transform).m42 > 1)
                assert.equal(await rail.getAttribute('d'), railBefore, 'Inventory disclosure does not change the rail')
                await core.screenshot({path: path.join(output, 'inventory-restored-open-' + edition + '-' + theme + '-' + viewport.width + '.png'), animations: 'disabled'})
                const hand = page.getByRole('group', { name: /Player \d+ hand/ })
                await hand.waitFor()
                const identity = await hand.getAttribute('aria-label')
                assert.ok(identity)
                await dock.getByRole('button', { name: 'Hide cards', exact: true }).click()
                await hand.waitFor({ state: 'detached' })
                await card.click()
                await hand.waitFor()
                assert.equal(await hand.getAttribute('aria-label'), identity)
                await dock.getByRole('button', { name: 'Hide cards', exact: true }).click()
                await hand.waitFor({ state: 'detached' })
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
            }, { edition, theme })
        }
        for (const [name, edition, theme, viewport] of [
            ['Waiting / hand open', 'dynamic', 'light', { width: 1440, height: 900 }],
            ['Waiting / card detail', 'classic', 'dark', { width: 390, height: 844 }],
            ['Active / hand collapsed (R1)', 'fixed', 'dark', { width: 1440, height: 900 }],
        ]) {
            await open('Components/Match/Surfboard HUD', name, viewport, async page => {
                const dock = page.getByRole('group', { name: 'Player control dock' })
                if (name.startsWith('Waiting')) {
                    const toggle = dock.getByRole('button', { name: 'Hide cards', exact: true })
                    await toggle.waitFor()
                    assert.equal(await toggle.getAttribute('title'), null, 'Open waiting inventory has no native overlay')
                    await page.getByRole('group', { name: /Player \d+ hand/ }).waitFor()
                    if (name.includes('detail')) await page.getByRole('status', { name: 'Card information' }).waitFor()
                    const notice = page.locator('.sk-viewer-hand > small')
                    await notice.waitFor()
                    const noticeBox = await notice.boundingBox()
                    const cardsBox = await page.locator('.sk-viewer-hand-cards').boundingBox()
                    assert.ok(noticeBox && cardsBox && noticeBox.y + noticeBox.height <= cardsBox.y + 1,
                        'Waiting notice belongs above the cards, not between cards and inventory')
                    assert.ok(noticeBox.x >= 0 && noticeBox.x + noticeBox.width <= viewport.width + 1)
                    if (viewport.width >= 1200) await assertCenteredHand(page, dock, '.sk-viewer-hand-cards')
                    await page.screenshot({path: path.join(output, 'waiting-hand-visual-' + edition + '-' + theme + '-' + viewport.width + '.png'), animations: 'disabled'})
                } else {
                    await dock.getByRole('button', { name: 'Show cards', exact: true }).waitFor()
                    await page.locator('.r1-hand').waitFor({ state: 'detached' })
                }
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
            }, { edition, theme })
        }
        for (const [edition, theme, name] of [
            ['dynamic', 'light', 'Empty hand'], ['fixed', 'dark', 'Empty hand'],
            ['dynamic', 'dark', 'Waiting / empty hand'], ['classic', 'light', 'Waiting / empty hand'],
        ]) {
            await open('Components/Match/Surfboard HUD', name, { width: 1440, height: 900 }, async page => {
                const dock = page.getByRole('group', { name: 'Player control dock' })
                const toggle = dock.getByRole('button', { name: 'Show cards', exact: true })
                await toggle.waitFor()
                assert.equal(await toggle.isDisabled(), true)
                assert.equal(await toggle.getAttribute('aria-expanded'), 'false')
                assert.equal(await toggle.locator('.r1-hand-count').innerText(), '0')
                assert.equal(await page.locator('.r1-hand, .sk-viewer-hand').count(), 0)
                await assertSurfboardCore(dock)
            }, { edition, theme })
        }
        // A five-card fan must not scroll merely because its outer cards rotate.
        for (const edition of ['dynamic', 'fixed']) {
            for (const viewport of [{ width: 320, height: 844 }, { width: 1440, height: 900 }, { width: 1920, height: 1080 }]) {
                await open('Components/Match/Surfboard HUD', 'Full hand', viewport, async page => {
                    const dock = page.getByRole('group', { name: 'Player control dock' })
                    const hand = page.locator('.r1-hand')
                    await hand.waitFor()
                    await hand.locator('img').evaluateAll(nodes => Promise.all(nodes.map(img => img.decode())))
                    assert.equal(await hand.locator('.r1-card-view').count(), 5)
                    const geometry = await hand.evaluate(el => ({
                        client: el.clientWidth, scroll: el.scrollWidth,
                        cards: [...el.querySelectorAll('.r1-card-view')].map(card => {
                            const r = card.getBoundingClientRect(), row = el.getBoundingClientRect()
                            return { width: card.offsetWidth, height: card.offsetHeight,
                                visible: r.left >= row.left - 1 && r.right <= row.right + 1 &&
                                    r.top >= row.top - 1 && r.bottom <= row.bottom + 1 }
                        }),
                    }))
                    assert.ok(geometry.cards.every(card => Math.abs(card.width / card.height - 5 / 7) < .02))
                    if (viewport.width >= 1440) {
                        assert.ok(geometry.scroll <= geometry.client + 1, JSON.stringify(geometry))
                        assert.ok(geometry.cards.every(card => card.visible && card.width === 112 * deckScale(viewport)), JSON.stringify(geometry))
                        await assertCenteredHand(page, dock, '.r1-hand')
                    } else {
                        assert.ok(geometry.scroll > geometry.client, 'Narrow hand keeps genuine horizontal scrolling')
                        await hand.evaluate(el => { el.scrollLeft = el.scrollWidth })
                        assert.ok(await hand.evaluate(el => el.scrollLeft > 0 &&
                            el.lastElementChild.getBoundingClientRect().right <= el.getBoundingClientRect().right + 1))
                    }
                    await hand.screenshot({path: path.join(output, 'surfboard-full-hand-' + edition + '-' + viewport.width + 'x' + viewport.height + '.png'), animations: 'disabled'})
                }, { edition, theme: edition === 'fixed' ? 'dark' : 'light' })
            }
        }
        for (const [edition, theme, viewport] of [
            ['dynamic', 'light', { width: 1440, height: 900 }],
            ['fixed', 'dark', { width: 320, height: 460 }],
            ['fixed', 'dark', { width: 1920, height: 1080 }],
        ]) {
            await open('Components/Match/Surfboard HUD', 'Recovery (R1)', viewport, async page => {
                const dock = page.getByRole('group', { name: 'Player control dock' })
                const recovery = dock.getByRole('group', { name: 'Recovery options' })
                await recovery.getByRole('button', { name: 'Recover free (1 energy)' }).waitFor()
                assert.equal(await recovery.getByRole('button', { name: 'Recover free (1 energy)' }).isEnabled(), true)
                const lifeguard = recovery.getByRole('button', { name: 'Use Lifeguard float (3 energy)' })
                await lifeguard.waitFor()
                const art = lifeguard.locator('img.r1-card-thumbnail')
                await art.waitFor()
                assert.ok(await art.evaluate(img => img.complete && img.naturalWidth > 0 && img.src.includes('lifeguardfloat')))
                const chip = lifeguard.locator('.sk-recovery-energy')
                assert.equal(await chip.innerText(), '')
                assert.equal(await chip.locator('svg').count(), 3)
                await assertThemeText(chip)
                const free = recovery.getByRole('button', { name: 'Recover free (1 energy)' })
                assert.equal(await free.getAttribute('data-recovery-source'), 'free')
                assert.equal(await lifeguard.getAttribute('data-recovery-source'), 'card')
                assert.equal(await free.getAttribute('data-card-variant'), 'compact')
                assert.equal(await lifeguard.getAttribute('data-card-variant'), 'compact')
                assert.ok(await free.locator('img').evaluate(img => img.complete && img.naturalWidth > 0 && img.src.includes('recovery')))
                assert.equal(await free.locator('.sk-recovery-energy').innerText(), '')
                assert.equal(await free.locator('.sk-recovery-energy svg').count(), 1)
                const integrated = await dock.locator('.sk-surfboard-core').getAttribute('data-integrated-commands') === 'true'
                if (viewport.width >= 1200) assert.ok(integrated)
                if (integrated) {
                    const caps = dock.locator('.sk-surfboard-command-cap[data-command^="recovery-"]')
                    assert.equal(await caps.count(), 2)
                    assert.equal(await dock.locator('.sk-surfboard-recovery-tip').count(), 1)
                    for (const option of [free, lifeguard]) {
                        const source = await option.getAttribute('data-recovery-source')
                        const face = dock.locator(`.sk-surfboard-command-cap[data-command="recovery-${source}"] image.sk-surfboard-recovery-fill`)
                        assert.equal(await face.getAttribute('href'), await option.locator('img').getAttribute('src'))
                        assert.equal(await option.evaluate(el => getComputedStyle(el).backgroundColor), 'rgba(0, 0, 0, 0)')
                    }
                }
                for (const option of [free, lifeguard]) {
                    const illustration = option.locator('.sk-recovery-art')
                    const footer = option.locator('.sk-compact-card-footer')
                    assert.equal(await option.getAttribute('data-energy-placement'), 'bottom')
                    assert.equal(await option.locator('.sk-compact-card-header').count(), 0)
                    const effect = option.locator('.sk-recovery-energy')
                    await assertThemeText(effect)
                    const bounds = await option.boundingBox()
                    const imageBox = await illustration.boundingBox()
                    const footerBox = await footer.boundingBox()
                    const effectBox = await effect.boundingBox()
                    const symbolBox = await option.locator('.sk-card-family').boundingBox()
                    for (const box of [imageBox, footerBox, effectBox, symbolBox]) {
                        assert.ok(box && bounds && box.x >= bounds.x && box.y >= bounds.y &&
                            box.x + box.width <= bounds.x + bounds.width && box.y + box.height <= bounds.y + bounds.height,
                            'Recovery artwork, family and contextual effect fit the command')
                    }
                    assert.ok(imageBox.y + imageBox.height <= footerBox.y, 'Energy footer stays below the artwork')
                    assert.ok(symbolBox.y + symbolBox.height <= footerBox.y, 'Family symbol does not overlap energy')
                    assert.ok(imageBox.width >= bounds.width - 6 * deckScale(viewport) - 1 && footerBox.width < imageBox.width &&
                        footerBox.width <= bounds.width * .77 && Math.abs(footerBox.x + footerBox.width / 2 - bounds.x - bounds.width / 2) <= 1,
                        'Energy capsule is narrower and individually centered')
                    const bolts = await effect.locator('svg').evaluateAll(nodes => nodes.map(node => {
                        const {left, right, width} = node.getBoundingClientRect()
                        return {left, right, width}
                    }))
                    assert.ok(bolts.every((bolt, i) => bolt.width > 0 && bolt.left >= footerBox.x && bolt.right <= footerBox.x + footerBox.width && (!i || bolt.left > bolts[i-1].right)), 'Energy bolts are separated and contained')
                    assert.ok(Math.abs((imageBox.y + footerBox.y + footerBox.height) / 2 - (bounds.y + bounds.height / 2)) <= 2,
                        'The complete recovery stack is vertically centered')
                }
                // Exercise native pointer states as well as the forced review gallery.
                // Release outside the button so no recovery action is dispatched.
                for (const option of [free, lifeguard]) {
                    const snapshot = () => option.evaluate(node => {
                        const frame = node.getBoundingClientRect()
                        const footer = node.querySelector('.sk-compact-card-footer')
                        return [node, footer, ...footer.querySelectorAll('svg')].map(child => {
                            const box = child.getBoundingClientRect()
                            return [box.x - frame.x, box.y - frame.y, box.width, box.height]
                        })
                    })
                    const initial = await snapshot()
                    await option.hover()
                    assert.deepEqual(await snapshot(), initial, 'Recovery hover does not move energy')
                    await page.mouse.down()
                    try {
                        assert.ok(await option.evaluate(node => node.matches(':active')))
                        const source = await option.getAttribute('data-recovery-source')
                        if (integrated) {
                            const recess = dock.locator(`.sk-surfboard-command-cap[data-command="recovery-${source}"] .sk-surfboard-command-recess`)
                            await page.waitForFunction(source => Number(getComputedStyle(document.querySelector(`.sk-surfboard-command-cap[data-command="recovery-${source}"] .sk-surfboard-command-recess`)).opacity) === 1, source)
                            assert.equal(await recess.evaluate(el => getComputedStyle(el).opacity), '1')
                        } else {
                            await page.waitForFunction(source => Number(getComputedStyle(document.querySelector(`button[data-recovery-source="${source}"]`), '::after').opacity) === 1, source)
                        }
                        assert.deepEqual(await snapshot(), initial, 'Press leaves all recovery energy geometry unchanged')
                        await dock.screenshot({path: path.join(output, 'recovery-pressed-' + source + '-' + edition + '-' + theme + '-' + viewport.width + '.png')})
                    } finally {
                        await page.mouse.move(0, 0)
                        await page.mouse.up()
                    }
                    assert.deepEqual(await snapshot(), initial, 'Release restores the same geometry')
                }
                const freeFooter = await free.locator('.sk-compact-card-footer').boundingBox()
                const cardFooter = await lifeguard.locator('.sk-compact-card-footer').boundingBox()
                assert.ok(Math.abs(freeFooter.width - cardFooter.width) <= 1, 'Recovery capsules share width')
                assert.ok(freeFooter.x + freeFooter.width <= cardFooter.x || cardFooter.x + cardFooter.width <= freeFooter.x || freeFooter.y + freeFooter.height <= cardFooter.y || cardFooter.y + cardFooter.height <= freeFooter.y, 'Recovery capsules never overlap')
                const geometry = await recovery.locator(':scope > button').evaluateAll(nodes => nodes.map(node => {
                    const style = getComputedStyle(node)
                    return [node.offsetWidth, node.offsetHeight, style.borderRadius]
                }))
                assert.ok(geometry.every(g => g[0] === 48 * deckScale(viewport) && g[1] === 48 * deckScale(viewport) && parseFloat(g[2]) === (integrated ? 0 : 10 * deckScale(viewport))), JSON.stringify(geometry))
                assert.equal(await dock.locator('.sk-surfboard-finish').count(), 0)
                await assertSurfboardCore(dock)
                assert.ok(await dock.locator('.sk-surfboard-actions').getByRole('group', { name: 'Recovery options' }).count())
                assert.equal(await dock.locator('.sk-surfboard-tray').getByRole('group', { name: 'Recovery options' }).count(), 0)
                if (viewport.width >= 1200) {
                    const deck = await dock.locator('.sk-surfboard-deck-slot').boundingBox()
                    const action = await recovery.boundingBox()
                    assert.ok(action && deck && action.y >= deck.y && action.y + action.height <= deck.y + deck.height)
                }
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
                await recovery.locator('img').evaluateAll(nodes => Promise.all(nodes.map(img => img.decode())))
                await dock.screenshot({ path: path.join(output, 'cards-recovery-live-dock-' + edition + '-' + theme + '-' + viewport.width + 'x' + viewport.height + '.png'), animations: 'disabled' })
            }, { edition, theme, deviceScaleFactor: 3 })
        }
        for (const [name, viewport, theme, options, choice, confirm, edition] of [
            ['Free movement', { width: 1440, height: 900 }, 'light', 1, /Move.*Free/, 'Confirm move', 'dynamic'],
            ['Hazardous movement', { width: 320, height: 568 }, 'dark', 1, /Move.*energy/, 'Confirm move', 'dynamic'],
            ['Move or Drop In (R1)', { width: 1440, height: 900 }, 'light', 2, /Drop In.*Player/, 'Choose dice', 'fixed'],
            ['Full hex (R1)', { width: 390, height: 844 }, 'dark', 2, /Drop In.*Player/, 'Choose dice', 'fixed'],
            ['Protected opponent (R1)', { width: 768, height: 1024 }, 'light', 1, /Move/, 'Confirm move', 'dynamic'],
            ['Free movement', { width: 780, height: 320 }, 'dark', 1, /Move/, 'Confirm move', 'classic'],
            ['Blocking Stone (Classic)', { width: 320, height: 460 }, 'light', 0, null, null, 'classic'],
            ['Fixed dice (Classic)', { width: 1440, height: 900 }, 'dark', 1, /Drop In.*Player/, 'Confirm Drop In', 'classic'],
        ]) {
            await open('Components/Match/Hex inspection', name, viewport, async page => {
                const panel = page.locator('.r1-hex-inspector')
                await panel.waitFor()
                const review = page.locator('.sk-hex-review')
                const actions = panel.getByRole('group', { name: 'Available actions' })
                assert.equal(await actions.locator('.r1-hex-option').count(), options)
                assert.equal(await panel.evaluate(el => getComputedStyle(el).backgroundColor),
                    theme === 'dark' ? 'rgb(17, 51, 69)' : 'rgb(255, 255, 255)')
                const bounds = await panel.boundingBox()
                assert.ok(bounds && bounds.x >= 0 && bounds.y >= 0 &&
                    bounds.x + bounds.width <= viewport.width + 1 && bounds.y + bounds.height <= viewport.height + 1)
                assert.ok(await panel.evaluate(el => el.scrollWidth <= el.clientWidth + 2))
                assert.equal(await panel.locator('.r1-hex-confirm').count(), 0)
                if (name.includes('Protected')) assert.match(await panel.innerText(), /Amulet/)
                if (name.includes('Blocking Stone')) assert.match(await panel.innerText(), /Blocks movement/)
                if (name.includes('Fixed dice')) assert.match(await panel.innerText(), /Fixed dice/)
                if (choice) {
                    const option = actions.getByRole('button', { name: choice }).first()
                    await option.click()
                    assert.equal(await option.getAttribute('aria-pressed'), 'true')
                    assert.equal(await review.getAttribute('data-confirmed-option'), '')
                    await panel.getByRole('button', { name: confirm, exact: true }).click()
                    assert.match(await review.getAttribute('data-confirmed-option'), /^(move|drop-\d+)$/)
                }
                await panel.getByRole('button', { name: 'Close hex information' }).click()
                await panel.waitFor({ state: 'detached' })
                assert.equal(await review.getAttribute('data-review-closed'), 'true')
            }, { edition, theme })
        }
        await open('Assets & Studio/3D library', 'Obstacles', { width: 1440, height: 900 }, async page => {
            await page.getByLabel('Interactive 3D obstacle model').waitFor()
            await page.getByRole('button', { name: 'Cyclone', exact: true }).click()
            assert.equal(await page.getByRole('button', { name: 'Cyclone', exact: true }).getAttribute('aria-pressed'), 'true')
        })
        await open('Assets & Studio/3D library', 'Surfers, boards, poses and hands', { width: 1440, height: 900 }, async page => {
            await page.getByLabel('Rotating imported GLB asset review').waitFor()
            const save = page.getByRole('button', { name: 'Guardar visual', exact: true })
            await page.waitForFunction(() => [...document.querySelectorAll('button')].some(el => el.textContent.trim() === 'Guardar visual' && !el.disabled))
            const before = await page.evaluate(() => [localStorage.getItem('surf-king-surfer-preview-v1'), localStorage.getItem('surf-king-local-surfer-profiles-v1')])
            await save.click()
            assert.deepEqual(await page.evaluate(() => [localStorage.getItem('surf-king-surfer-preview-v1'), localStorage.getItem('surf-king-local-surfer-profiles-v1')]), before)
        })
        await open('Assets & Studio/3D library', 'Board catalog', { width: 1440, height: 900 }, async page => {
            await page.getByRole('region', { name: 'Interactive 3D board catalog' }).waitFor()
            await page.locator('canvas[aria-label="Interactive Surf King 3D board"]').waitFor()
        })
        await open('Assets & Studio/3D library', 'Animation studio and effects', { width: 1440, height: 900 }, async page => {
            await page.getByRole('complementary', { name: 'Animation library' }).waitFor()
            await page.locator('canvas[aria-label="Interactive Surf King 3D board"]').waitFor()
        })
        for (const edition of ['Classic', 'Fixed', 'Dynamic Random', 'Dynamic Draft']) {
            for (const view of ['2D', '3D']) {
                const name = edition + ' / ' + view + (edition === 'Dynamic Draft' ? ' after setup' : '')
                await open('Legacy/Gameplay/Match', name, { width: 390, height: 844 }, async page => {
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
        // Current gameplay shares the exact same local engine and fixtures.
        // Sample both themes, all editions/renderers and four viewport classes.
        const currentCases = [
            ['Playable match', { width: 1440, height: 900 }, '3D', 'light', 'dynamic'],
            ['Playable match', { width: 320, height: 568 }, '2D', 'light', 'dynamic'],
            ['Playable match', { width: 780, height: 320 }, '3D', 'dark', 'fixed'],
            ['Playable match', { width: 768, height: 1024 }, '2D', 'light', 'fixed'],
            ['Playable match', { width: 1440, height: 900 }, '3D', 'light', 'classic'],
            ['Playable match', { width: 390, height: 844 }, '2D', 'dark', 'classic'],
            ['Playable match', { width: 390, height: 844 }, '3D', 'dark', 'draft'],
            ['Playable match', { width: 1440, height: 900 }, '2D', 'light', 'draft'],
            ['Seven players / compact roster', { width: 320, height: 568 }, '2D', 'light', 'dynamic'],
        ]
        for (const [name, viewport, view, theme, edition] of currentCases) {
            await open('Gameplay/Match', name, viewport, async page => {
                const shell = page.locator('.sk-next-match')
                assert.equal(await shell.getAttribute('data-theme'), theme)
                if (edition === 'draft') {
                    const targets = page.getByRole('group', { name: 'Available starting hexes' })
                    await targets.waitFor()
                    for (let i = 0; i < 3; i++) await targets.getByRole('button').first().click()
                    await targets.waitFor({ state: 'detached' })
                }
                const board = shell.locator('.surf-match')
                const dock = page.getByRole('group', { name: 'Player control dock' })
                await dock.waitFor()
                await board.locator(view === '2D' ? '.surf-map-2d' : 'canvas[aria-label="Interactive Surf King 3D board"]').waitFor()
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
                const before = await board.boundingBox()
                assert.ok(before.width >= viewport.width - 2 && before.height >= viewport.height - 2)
                const history = page.getByRole('button', { name: 'History', exact: true })
                const mapToggle = shell.locator('.sk-map-tool-host .surf-camera-toggle')
                const railStyle = el => {
                    const css = getComputedStyle(el), box = el.getBoundingClientRect()
                    return { width: box.width, height: box.height, radius: css.borderTopLeftRadius, color: css.color, background: css.backgroundColor, border: css.borderTopColor }
                }
                const closed = await history.evaluate(railStyle)
                assert.ok(closed.width >= 44 && closed.width === closed.height)
                assert.equal(closed.radius, '50%')
                assert.deepEqual(await mapToggle.evaluate(railStyle), closed, 'Both map buttons share the same circular style')
                assert.equal(closed.background, theme === 'dark' ? 'rgb(25, 63, 80)' : 'rgb(237, 246, 245)')
                assert.equal(closed.color, theme === 'dark' ? 'rgb(242, 250, 249)' : 'rgb(18, 57, 74)')
                await history.click()
                await page.getByText('Match history', { exact: true }).waitFor()
                assert.equal(await history.getAttribute('aria-expanded'), 'true')
                assert.equal(await history.evaluate(el => getComputedStyle(el).backgroundColor), theme === 'dark' ? 'rgb(32, 91, 101)' : 'rgb(216, 243, 237)')
                await mapToggle.click()
                assert.equal(await page.getByText('Match history', { exact: true }).count(), 0)
                assert.equal(await history.getAttribute('aria-expanded'), 'false')
                assert.equal(await mapToggle.getAttribute('aria-expanded'), 'true')
                assert.equal(await mapToggle.evaluate(el => getComputedStyle(el).backgroundColor), theme === 'dark' ? 'rgb(32, 91, 101)' : 'rgb(216, 243, 237)')
                await mapToggle.click()
                assert.equal(await mapToggle.getAttribute('aria-expanded'), 'false')
                await page.mouse.move(0, 0)
                await shell.locator('.r1-history').screenshot({path: path.join(output, 'map-rail-' + theme + '-' + edition + '-' + view + '-' + viewport.width + '.png')})
                const after = await board.boundingBox()
                assert.deepEqual(after, before, 'utilities cannot resize the match')
                if (edition !== 'classic') {
                    const hand = board.locator('.r1-hand')
                    if (await hand.count()) {
                        const cards = hand.locator('button.r1-card-view')
                        const first = hand.locator('button.r1-card-view[aria-disabled="false"]').first()
                        if (await first.count()) {
                            const count = await cards.count()
                            await first.click()
                            const detail = board.getByLabel('Card information')
                            await detail.waitFor()
                            assert.equal(await detail.getAttribute('data-selected'),'true')
                            assert.equal(await cards.count(),count)
                            assert.ok(await hand.locator('button[aria-pressed="true"]').isVisible())
                            await detail.getByRole('button',{name:'Deselect card'}).click()
                            await detail.waitFor({state:'detached'})
                            assert.equal(await cards.count(),count)
                        }
                    }
                }
                await history.click()
                const historyPanel = shell.locator('.r1-history-panel')
                await historyPanel.waitFor()
                assert.equal(await historyPanel.evaluate(el => getComputedStyle(el).backgroundColor),
                    theme === 'dark' ? 'rgb(17, 51, 69)' : 'rgb(255, 255, 255)')
                await history.click()
                // In the actual 2D match, inspect a highlighted destination.
                // Opening/closing the inspector must not dispatch a move.
                if (view === '2D' && edition !== 'classic') {
                    const target = board.locator('.surf-map-2d g:has(> [data-target-highlight="move"]) > polygon[data-cell-id]').first()
                    if (await target.count()) {
                        await target.dispatchEvent('click')
                        const inspector = board.locator('.r1-hex-inspector')
                        await inspector.waitFor()
                        assert.equal(await inspector.locator('.r1-hex-confirm').count(), 0)
                        await assertThemeText(inspector.locator('.r1-hex-inspector-options > strong'))
                        await inspector.getByRole('button', { name: 'Close hex information' }).click()
                        await inspector.waitFor({ state: 'detached' })
                    }
                }
            }, { edition, theme, view: view.toLowerCase() })
        }
        // Exercise the actual manager toolbar, not just iframe URL globals.
        const manager = await browser.newPage({ viewport: { width: 1440, height: 900 } })
        manager.setDefaultTimeout(60000)
        try {
            const first = find('Components/Cards/Inspection', 'Waiting for turn')
            const second = find('Components/Players/Player HUD', 'Waiting viewer')
            await manager.goto(base + '/?path=/story/' + encodeURIComponent(first) + '&globals=surfKingTheme:light;surfKingMode:dynamic')
            const frame = manager.frameLocator('#storybook-preview-iframe')
            await frame.locator('.sk-next-match[data-theme="light"]').waitFor()
            await frame.getByRole('button', { name: 'Show cards', exact: true }).click()
            const card = frame.getByRole('button', { name: /^Inspect / }).first()
            await card.click()
            const selected = await card.getAttribute('aria-label')
            const detail = frame.getByRole('status', { name: 'Card information' })
            await detail.waitFor()
            const toolbar = manager.getByRole('button', { name: 'Theme', exact: true })
                .or(manager.getByText('Theme', { exact: true })).first()
            await toolbar.click()
            await manager.getByText('Dark', { exact: true }).click()
            await frame.locator('.sk-next-match[data-theme="dark"]').waitFor()
            assert.equal(await card.getAttribute('aria-label'), selected)
            assert.equal(await card.getAttribute('aria-pressed'), 'true')
            await detail.waitFor()
            const modes = manager.getByRole('button', { name: /Game mode|Dynamic Random/ }).first()
            await modes.click()
            await manager.getByText('Fixed', { exact: true }).click()
            await frame.locator('.sk-next-match[data-theme="dark"] .surf-match-r1').waitFor()
            // The component group can be collapsed in a fresh manager session.
            const nextStory = manager.locator('[data-item-id="' + second + '"], a[href*="' + second + '"]').first()
            if (!(await nextStory.isVisible())) {
                const group = manager.getByText('Player HUD', { exact: true }).first()
                if (!(await group.isVisible())) await manager.getByText('Components', { exact: true }).first().click()
                await group.click()
            }
            await nextStory.click()
            await frame.locator('.r1-player-badge[data-viewer="true"]').waitFor()
            await frame.locator('.sk-next-match[data-theme="dark"]').waitFor()
            await toolbar.click()
            await manager.getByText('Light', { exact: true }).click()
            await frame.locator('.sk-next-match[data-theme="light"]').waitFor()
            await manager.screenshot({ path: path.join(output, 'global-theme-toolbar.png') })
        } catch (error) {
            await manager.screenshot({ path: path.join(output, 'global-theme-toolbar-failure.png') }).catch(() => {})
            throw error
        } finally { await manager.close() }
        console.log('Current and Legacy edition/view match stories exercised.')

    } finally { await browser.close() }
}

main().catch(error => { console.error(error); process.exitCode = 1 })
))
                await poster.evaluate(img => img.decode())
                assert.match(await video.getAttribute('src'), new RegExp('beach-' + scene + '\\.mp4
        // Run before unrelated match chrome checks so regressions are reported independently.
        for (const [edition, theme, viewport] of [
            ['dynamic', 'light', {width:1440,height:900}],
            ['dynamic', 'dark', {width:320,height:568}],
            ['fixed', 'dark', {width:1440,height:900}],
            ['fixed', 'light', {width:780,height:320}],
        ]) {
            await open('Components/Match/Surfboard HUD', 'Full hand', viewport, async page => {
                const hand = page.locator('.r1-hand')
                const cards = hand.locator('button.r1-card-view')
                await hand.waitFor()
                const count = await cards.count()
                assert.equal(count,5)
                const card = hand.getByRole('button', {name:/^Stone/})
                assert.equal(await card.getAttribute('aria-disabled'),'false')
                await card.click()
                const detail = page.getByLabel('Card information')
                await detail.waitFor()
                assert.equal(await detail.getAttribute('data-selected'),'true')
                assert.equal(await card.getAttribute('aria-pressed'),'true')
                assert.equal(await cards.count(),count)
                assert.ok(await card.isVisible())
                await page.getByRole('button',{name:'Hide cards',exact:true}).waitFor()
                await detail.getByRole('button',{name:'Deselect card'}).click()
                await detail.waitFor({state:'detached'})
                assert.equal(await cards.count(),count)
                assert.equal(await card.getAttribute('aria-pressed'),'false')
            }, {edition,theme})
        }
        // Run shared dismiss interactions independently of gameplay smoke failures.
        for (const [theme,hasTouch,viewport] of [
            ['light',false,{width:1440,height:900}],
            ['dark',false,{width:1440,height:900}],
            ['light',true,{width:320,height:568}],
            ['dark',true,{width:780,height:320}],
        ]) {
            await open('Components/Actions/Close button','Interactive',viewport,async page => {
                const close = page.getByRole('button',{name:'Close example',exact:true})
                await close.scrollIntoViewIfNeeded()
                const svg = close.locator('svg')
                const geometry = await close.boundingBox()
                assert.equal(geometry.width,44)
                assert.equal(geometry.height,44)
                assert.equal(await svg.evaluate(el=>el.getBoundingClientRect().width),18)
                assert.equal(await close.evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)')
                assert.equal(await page.getByRole('button',{name:'Disabled close example'}).isDisabled(),true)
                const x=geometry.x+22, y=geometry.y+22
                const pressed = () => page.waitForFunction(()=>getComputedStyle(document.querySelector('[data-close-review] .r1-close-button')).boxShadow !== 'none')
                if (hasTouch) {
                    const session = await page.context().newCDPSession(page)
                    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
                    await page.waitForFunction(()=>document.querySelector('[data-close-review] .r1-close-button').hasAttribute('data-touch-pressed'))
                    await pressed()
                    await close.screenshot({path:path.join(output,'close-pressed-touch-'+theme+'.png')})
                    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
                    await page.getByText('Dismissals: 1',{exact:true}).waitFor()
                    await page.waitForFunction(()=>getComputedStyle(document.querySelector('[data-close-review] .r1-close-button')).backgroundColor==='rgba(0, 0, 0, 0)')
                    assert.equal(await close.getAttribute('data-touch-pressed'),null)
                    const next = await close.boundingBox()
                    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:next.x+22,y:next.y+22}]})
                    await page.waitForFunction(()=>document.querySelector('[data-close-review] .r1-close-button').hasAttribute('data-touch-pressed'))
                    await session.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]})
                    await page.waitForFunction(()=>!document.querySelector('[data-close-review] .r1-close-button').hasAttribute('data-touch-pressed'))
                    assert.equal(await page.getByText('Dismissals: 1',{exact:true}).count(),1,'Cancelled touch must not activate dismiss')
                    await session.detach()
                } else {
                    await close.hover()
                    await page.waitForFunction(()=>getComputedStyle(document.querySelector('[data-close-review] .r1-close-button')).backgroundColor!=='rgba(0, 0, 0, 0)')
                    await close.screenshot({path:path.join(output,'close-hover-'+theme+'.png')})
                    await page.mouse.down()
                    await pressed()
                    await close.screenshot({path:path.join(output,'close-pressed-'+theme+'.png')})
                    await page.mouse.up()
                    await page.getByText('Dismissals: 1',{exact:true}).waitFor()
                    await page.mouse.move(0,0)
                    await close.focus()
                    await page.keyboard.press('Tab')
                    await page.keyboard.press('Shift+Tab')
                    assert.equal(await close.evaluate(el=>el.matches(':focus-visible')),true)
                    await page.keyboard.press('Space')
                    await page.getByText('Dismissals: 2',{exact:true}).waitFor()
                }
                assert.equal((await close.boundingBox()).width,44,'Interaction never shrinks the hit area')
            },{theme,hasTouch})
        }
        for (const viewport of [{ width: 320, height: 568 }, { width: 1440, height: 900 }]) {
            await open('Legacy/Foundations', 'Brand And Type', viewport, async page => {
                await page.getByRole('heading', { name: 'Brand and typography baseline' }).waitFor()
                await page.getByRole('img', { name: 'Surf King' }).evaluate(img => img.decode())
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
            })
            await open('Legacy/Foundations', 'Existing Palette', viewport, async page => {
                await page.getByRole('heading', { name: 'Existing visual foundations' }).waitFor()
                assert.equal(await page.locator('.sk-review-swatch').count(), 16)
                assert.equal(await page.locator('.sk-review-swatch > span').first().evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(255, 245, 230)')
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
            })
            await open('Legacy/Foundations', 'Action Baseline', viewport, async page => {
                await page.getByRole('button', { name: 'Online', exact: true }).click()
                await page.getByText('Last action: Online', { exact: true }).waitFor()
                await page.getByRole('button', { name: '3', exact: true }).click()
                assert.equal(await page.getByRole('button', { name: 'Select' }).getAttribute('aria-pressed'), 'true')
                assert.equal(await page.getByRole('button', { name: 'Unavailable' }).isDisabled(), true)
                await page.getByRole('button', { name: 'Close', exact: true }).click()
                await page.getByText('Last action: Close', { exact: true }).waitFor()
            })
            await open('Legacy/Local entry', 'Home', viewport, async page => {
                await page.getByRole('heading', { name: 'Surf King' }).waitFor()
                await page.getByRole('link', { name: 'Online', exact: true }).click()
                await page.getByText('Story navigation only: /online', { exact: true }).waitFor()
            })
            for (const [name, ruleset, positions] of [
                ['Dynamic Setup', 'adaptive', 'random'], ['Fixed Setup', 'R1', 'random'],
                ['Classic Setup', 'legacy', 'random'], ['Draft Setup', 'adaptive', 'draft'],
            ]) {
                await open('Legacy/Local entry', name, viewport, async page => {
                    await page.getByRole('group', { name: 'Game Edition' }).waitFor()
                    await page.getByRole('button', { name: /Play$/ }).click()
                    await page.getByRole('heading', { name: 'Selected match configuration' }).waitFor()
                    const setup = JSON.parse(await page.locator('output').innerText())
                    assert.equal(setup.ruleset, ruleset)
                    assert.equal(setup.positions, positions)
                    await page.getByRole('button', { name: 'Reset setup' }).click()
                    await page.getByRole('group', { name: 'Game Edition' }).waitFor()
                })
            }
        }
        for (const viewport of [{ width: 320, height: 568 }, { width: 1440, height: 900 }]) {
            await open('Foundations/Visual direction', 'Visual direction', viewport, async page => {
                await page.getByRole('heading', { name: 'Surf King — Visual direction' }).waitFor()
                const brand = page.locator('.sk-next-brand-reference').getByRole('img', { name: 'Surf King', exact: true })
                await brand.evaluate(img => img.decode())
                assert.match(await brand.getAttribute('src'), /cardback[^/]*\.webp(?:\?.*)?$/)
                assert.equal(await page.locator('.sk-next-seat').count(), 7)
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
            })
            await open('Components/Actions/Button', 'Variants', viewport, async page => {
                await page.getByRole('button', { name: 'Play match' }).click()
                await page.getByText('Primary selected', { exact: true }).waitFor()
                assert.equal(await page.getByRole('button', { name: 'Coming soon' }).isDisabled(), true)
                assert.equal(await page.locator('.r1-card-view').count(), 0, 'Cards have one dedicated review location')
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
            })
            await open('Components/Actions/Icon button', 'Variants', viewport, async page => {
                assert.equal(await page.getByRole('button', {name:'Light'}).getAttribute('aria-pressed'),'true')
                assert.equal(await page.getByRole('button', {name:'Disabled example'}).isDisabled(),true)
                await page.getByRole('button', {name:'Dark',exact:true}).click()
                await page.waitForFunction(()=>document.querySelector('[data-review-canvas]').dataset.theme === 'dark')
                assert.equal(await page.getByRole('button', {name:'Dark',exact:true}).getAttribute('aria-pressed'),'true')
            })
            await open('Components/Forms & Selection/Selection control', 'Interactive', viewport, async page => {
                await page.getByRole('button', { name: 'Bots', exact: true }).click()
                assert.equal(await page.getByRole('button', { name: 'Bots', exact: true }).getAttribute('aria-pressed'), 'true')
                await page.getByText('Selected: Bots', { exact: true }).waitFor()
            })
            await open('Components/Forms & Selection/Text field', 'Interactive', viewport, async page => {
                await page.getByRole('textbox', { name: 'Nickname' }).fill('Test surfer')
                await page.getByText('Nickname: Test surfer', { exact: true }).waitFor()
            })
            await open('Components/Forms & Selection/Language picker', 'Interactive', viewport, async page => {
                const picker = page.getByRole('combobox',{name:'Language'})
                assert.equal(await picker.locator('option').count(),5)
                const width = (await picker.boundingBox()).width
                for (const locale of ['pt-PT','pt-BR','fr','es','en']) {
                    await picker.selectOption(locale)
                    assert.equal(await picker.inputValue(),locale)
                    assert.equal((await picker.boundingBox()).width,width)
                }
            })
            await open('Components/Feedback/Status badge', 'Variants', viewport, async page => {
                assert.equal(await page.locator('.sk-next-chip').count(),3)
                assert.equal(await page.locator('.sk-next-chip--alert').count(),1)
            })
            await open('Components/Feedback/Notice', 'Example', viewport, async page => {
                assert.equal(await page.getByRole('status').textContent(),'Your connection was interrupted. Game actions remain unavailable.')
            })
            await open('Components/Surfaces & Overlays/Panel', 'Example', viewport, async page => {
                await page.locator('.sk-next-panel').getByRole('heading',{name:'Panel'}).waitFor()
            })
            await open('Screens/Home', 'Public home', viewport, async page => {
                const logo = page.locator('.sk-next-brand-art').getByRole('img', { name: 'Surf King', exact: true })
                await logo.evaluate(img => img.decode())
                const originalSrc = await logo.getAttribute('src')
                const footer = page.locator('.sk-next-footer')
                assert.equal(await footer.evaluate(el => getComputedStyle(el).backgroundColor), 'rgba(0, 0, 0, 0)')
                assert.equal(await footer.getByRole('link', { name: 'Privacy Policy' }).getAttribute('href'), '/privacy/index.html')
                assert.equal(await footer.getByRole('link', { name: 'Terms of Service' }).getAttribute('href'), '/terms/index.html')
                assert.equal(await footer.getByRole('link').count(), 2)
                assert.ok(!(await page.locator('.sk-next').innerText()).match(/Storybook only|Design candidate|Preview only/))
                assert.match(originalSrc, /cardback[^/]*\.webp(?:\?.*)?$/)
                assert.equal(await page.getByRole('img', { name: 'Surf King', exact: true }).count(), 1)
                const sceneCards = page.locator('.sk-next-brand-card')
                assert.equal(await sceneCards.count(), 2)
                for (const art of await sceneCards.all()) await art.evaluate(img => img.decode())
                assert.match(await sceneCards.first().getAttribute('src'), /bigwave[^/]*\.webp(?:\?.*)?$/)
                assert.match(await sceneCards.last().getAttribute('src'), /hangloose[^/]*\.webp(?:\?.*)?$/)
                await page.emulateMedia({ reducedMotion: 'no-preference' })
                const shore = page.locator('.sk-beach-tide--shore')
                const birds = page.locator('.sk-beach-flight')
                assert.equal(await birds.count(), 4)
                const glide = birds.first().locator('.sk-beach-glide')
                const wing = birds.first().locator('.sk-beach-wing--left')
                assert.equal(await birds.first().locator('.sk-beach-wing').count(), 2)
                assert.equal(await glide.evaluate(el => getComputedStyle(el).animationName), 'sk-beach-glide')
                assert.equal(await wing.evaluate(el => getComputedStyle(el).animationName), 'sk-beach-wing-left')
                await page.waitForFunction(() => [...document.querySelectorAll('.sk-beach-flight')].every(el => el.dataset.routeReady === 'true'))
                assert.ok(await birds.evaluateAll(nodes => nodes.every(el => parseFloat(getComputedStyle(el).animationDuration) >= 120 && getComputedStyle(el).offsetPath.startsWith('path(') && el.style.getPropertyValue('--flight-path').includes(' C '))))
                assert.equal(await page.locator('.sk-beach-flight[data-returning="true"]').count(), 2)
                assert.equal(await page.locator('.sk-beach-grain').count(), 1)
                assert.equal(await shore.evaluate(el => getComputedStyle(el).animationName), 'sk-beach-tide')
                assert.equal(await birds.first().evaluate(el => getComputedStyle(el).animationName), 'sk-beach-flight')
                assert.notEqual(await birds.nth(0).getAttribute('data-direction'), await birds.nth(1).getAttribute('data-direction'))
                const scenery = page.getByRole('button', { name: 'Pause scenery' })
                assert.equal(await scenery.getAttribute('data-scenery-control'), 'pause')
                assert.equal(await scenery.locator('svg').count(), 1)
                assert.equal(await scenery.innerText(), '')
                await scenery.click()
                assert.equal(await shore.evaluate(el => getComputedStyle(el).animationPlayState), 'paused')
                assert.equal(await birds.first().evaluate(el => getComputedStyle(el).animationPlayState), 'paused')
                assert.equal(await glide.evaluate(el => getComputedStyle(el).animationPlayState), 'paused')
                assert.equal(await wing.evaluate(el => getComputedStyle(el).animationPlayState), 'paused')
                const resumeScenery = page.getByRole('button', { name: 'Resume scenery' })
                assert.equal(await resumeScenery.getAttribute('data-scenery-control'), 'play')
                await resumeScenery.click()
                assert.equal(await shore.evaluate(el => getComputedStyle(el).animationPlayState), 'running')
                await page.emulateMedia({ reducedMotion: 'reduce' })
                assert.equal(await shore.evaluate(el => getComputedStyle(el).animationName), 'none')
                assert.equal(await birds.first().evaluate(el => getComputedStyle(el).animationName), 'none')
                assert.equal(await birds.first().evaluate(el => getComputedStyle(el).offsetPath), 'none')
                assert.equal(await glide.evaluate(el => getComputedStyle(el).animationName), 'none')
                assert.equal(await wing.evaluate(el => getComputedStyle(el).animationName), 'none')
                assert.equal(await page.locator('.sk-next-hero-art').count(), 0)
                assert.equal(await page.locator('.sk-next-brand-art').locator('span').count(), 0)
                assert.ok(await page.locator('.sk-next-brand-art').evaluate(el => el.getBoundingClientRect().height <= 48))
                const primary = page.getByRole('button', { name: 'Continue as Guest', exact: true })
                assert.equal(await primary.evaluate(el => getComputedStyle(el).backgroundImage), 'none')
                assert.equal(await primary.evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(0, 119, 141)')
                assert.equal(await page.getByRole('button', { name: 'Play local' }).count(), 0)
                assert.equal(await page.getByRole('button', { name: 'Play online', exact: true }).count(), 0)
                assert.equal(await page.locator('.sk-next').getAttribute('data-theme'), 'light')
                await page.getByRole('button', { name: /Dark/ }).click()
                await page.locator('.sk-next[data-theme="dark"]').waitFor()
                assert.equal(await logo.getAttribute('src'), originalSrc)
                assert.equal(await primary.evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(117, 223, 212)')
                await page.getByRole('button', { name: 'Sign in with Google' }).click()
                await page.getByRole('heading', { name: 'Welcome, Alex' }).waitFor()
                await page.getByText('Google account', { exact: true }).waitFor()
                await page.getByRole('button', { name: 'Play', exact: true }).waitFor()
                assert.equal(await page.getByRole('button', { name: 'Save profile' }).count(), 0)
                assert.equal(await page.getByRole('button', { name: /Quick Play/ }).isDisabled(), true)
                assert.equal(await page.locator('.sk-next').getAttribute('data-theme'), 'dark')
                await page.getByRole('button', { name: 'Edit profile' }).click()
                await page.getByRole('textbox', { name: 'Nickname' }).fill('Wave Rider')
                await page.getByRole('button', { name: 'Save profile' }).click()
                await page.getByRole('heading', { name: 'Welcome, Wave Rider' }).waitFor()
                await page.getByRole('button', { name: 'Sign out', exact: true }).click()
                await page.getByRole('button', { name: 'Sign in with Google' }).waitFor()
                await page.getByRole('button', { name: /Light/ }).click()
                await page.locator('.sk-next[data-theme="light"]').waitFor()
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
            })
        }
        await open('Screens/Home', 'Development home', { width: 390, height: 844 }, async page => {
            await page.getByRole('button', { name: 'Play local' }).click()
            await page.getByRole('heading', { name: 'Play local', exact: true }).waitFor()
            await page.getByRole('button', { name: 'Back home', exact: true }).click()
            await page.getByRole('button', { name: 'Sign in with Google' }).waitFor()
            await page.getByRole('button', { name: 'Play local' }).waitFor()
        })
        await open('Screens/Home', 'Public home', { width: 390, height: 844 }, async page => {
            await page.getByRole('button', { name: 'Continue as Guest' }).click()
            assert.equal(await page.getByRole('button', { name: 'Play as Guest' }).isDisabled(), true)
            await page.getByRole('textbox', { name: 'Nickname' }).fill('  Wave Rider  ')
            await page.getByRole('button', { name: 'Play as Guest' }).click()
            await page.getByRole('heading', { name: 'Welcome, Wave Rider' }).waitFor()
            assert.equal(await page.getByRole('button', { name: 'Save profile' }).count(), 0)
            await page.getByRole('button', { name: 'Play', exact: true }).click()
            await page.getByRole('heading', { name: 'New game' }).waitFor()
            await page.getByRole('button', { name: 'Cancel', exact: true }).click()
            await page.getByRole('button', { name: 'Sign out', exact: true }).click()
            await page.getByRole('button', { name: 'Confirm sign out' }).click()
            await page.getByRole('button', { name: 'Sign in with Google' }).waitFor()
            assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
        })
        await open('Journeys/Online entry', 'Returning player', { width: 390, height: 844 }, async page => {
            await page.getByRole('heading', { name: 'Welcome, Alex' }).waitFor()
            assert.equal(await page.getByRole('button', { name: 'Sign in with Google' }).count(), 0)
            await page.getByRole('button', { name: 'Resume Game' }).click()
            assert.equal(await page.getByRole('button', { name: 'Resume Game' }).getAttribute('aria-pressed'), 'true')
        })
        for (const viewport of [{ width: 320, height: 460 }, { width: 390, height: 844 }, { width: 780, height: 320 }, { width: 1440, height: 900 }]) {
            await open('Screens/Home', 'Public home', viewport, async page => {
                const language = page.locator('.sk-next-language select')
                const shell = page.locator('.sk-next')
                const assertFits = async () => {
                    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'horizontal page overflow')
                    assert.deepEqual(await page.locator('.sk-next-top, .sk-next-hero-copy, .sk-next-auth-inline, .sk-next-auth-inline button, .sk-next-legal').evaluateAll(nodes => nodes.filter(el => el.scrollWidth > el.clientWidth + 2).map(el => el.className)), [], 'clipped localized controls')
                }
                // Home renders only after asynchronous locale initialization.
                await language.waitFor({ state: 'visible' })
                await page.getByRole('button', { name: 'Sign in with Google', exact: true }).waitFor()
                assert.equal(await language.locator('option').count(), 5)
                assert.equal(await page.locator('.sk-next-language-flag').count(), 1)
                assert.equal(await page.locator('.sk-next-language-chevron').count(), 1)
                const pickerWidth = await page.locator('.sk-next-language').evaluate(el => el.getBoundingClientRect().width)
                const compactHeader = viewport.width <= 900 || viewport.height <= 480
                for (const label of await shell.locator('.sk-next-theme .sk-next-header-label').all()) assert.equal(await label.isVisible(), !compactHeader)
                const sceneryControl = shell.locator('[data-scenery-control]')
                assert.equal(await sceneryControl.innerText(), '')
                assert.ok(await sceneryControl.evaluate(el => el.getBoundingClientRect().width >= 44 && el.getBoundingClientRect().height >= 44))
                for (const theme of ['light', 'dark']) {
                    await shell.locator('.sk-next-theme button').nth(theme === 'light' ? 0 : 1).click()
                    await page.locator('.sk-next[data-theme="' + theme + '"]').waitFor()
                    for (const [locale, google, guest] of [
                        ['pt-PT', 'Iniciar sessão com Google', 'Continuar como convidado'],
                        ['pt-BR', 'Entrar com Google', 'Continuar como convidado'],
                        ['fr', 'Se connecter avec Google', 'Continuer en tant qu’invité'],
                        ['es', 'Iniciar sesión con Google', 'Continuar como invitado'],
                        ['en', 'Sign in with Google', 'Continue as Guest'],
                    ]) {
                        await language.selectOption(locale)
                        await page.waitForFunction(locale => document.querySelector('.sk-next')?.lang === locale, locale)
                        await page.getByRole('button', { name: google, exact: true }).waitFor()
                        await page.getByRole('button', { name: guest, exact: true }).waitFor()
                        assert.equal(await shell.getAttribute('lang'), locale)
                        assert.equal(await shell.getAttribute('data-theme'), theme)
                        assert.equal(await page.locator('.sk-next-language').evaluate(el => el.getBoundingClientRect().width), pickerWidth)
                        await assertFits()
                        assert.ok(await sceneryControl.getAttribute('aria-label'))
                        assert.ok(await shell.locator('.sk-next-theme button').first().getAttribute('aria-label'))
                    }
                }
                await page.getByRole('button', { name: 'Continue as Guest' }).click()
                await page.getByRole('textbox', { name: 'Nickname' }).fill('Wave Rider')
                await language.selectOption('fr')
                await page.waitForFunction(() => document.querySelector('.sk-next')?.lang === 'fr')
                assert.equal(await page.getByRole('textbox', { name: 'Pseudo' }).inputValue(), 'Wave Rider')
                await assertFits()
                await page.getByRole('button', { name: 'Jouer en tant qu’invité' }).click()
                await page.getByRole('heading', { name: 'Bienvenue, Wave Rider' }).waitFor()
                await page.getByRole('button', { name: 'Jouer', exact: true }).waitFor()
                await assertFits()
                await language.selectOption('en')
                await page.getByRole('heading', { name: 'Welcome, Wave Rider' }).waitFor()
            })
        }
        await open('Screens/Online/Match setup', 'Configure participants', { width: 390, height: 844 }, async page => {
            await page.getByRole('button', { name: 'Play', exact: true }).click()
            const picker = page.locator('.sk-next-match-setup .sk-setup-bots')
            assert.equal(await picker.getByRole('button', { name: 'Your seat: Human' }).isDisabled(), true)
            assert.equal(await picker.locator('[data-controller="hard"]').count(), 3)
            const first = picker.locator('.sk-controller-carousel').first()
            const choose = async (control, level) => {
                assert.equal(await control.locator('.sk-controller-option').count(), 4)
                await control.locator('[data-option="' + level + '"]').click()
                assert.equal(await control.getAttribute('data-controller'), level)
            }
            await choose(first, 'easy')
            assert.equal(await first.getAttribute('data-controller'), 'easy')
            await picker.getByRole('button', { name: 'All humans' }).click()
            assert.equal(await picker.locator('[data-controller="human"]').count(), 3)
            await choose(first, 'easy')
            await picker.getByRole('button', { name: 'All bots' }).click()
            assert.equal(await picker.locator('[data-controller="easy"]').count(), 1)
            assert.equal(await picker.locator('[data-controller="hard"]').count(), 2)
            await page.getByRole('button', { name: '7', exact: true }).click()
            assert.equal(await picker.locator('.sk-controller-carousel').count(), 6)
            await page.getByRole('button', { name: 'Start game', exact: true }).click()
            assert.equal(await page.locator('.sk-next-auth-inline').getAttribute('data-game-action'), 'createSolo')
            await picker.getByRole('button', { name: 'All humans' }).click()
            await page.getByRole('button', { name: 'Create private room', exact: true }).click()
            await page.getByRole('heading', { name: 'Private room' }).waitFor()
            assert.equal(await page.locator('.sk-next-auth-inline').getAttribute('data-game-action'), 'create')
            assert.equal(await page.getByRole('button', { name: 'Start game', exact: true }).isDisabled(), true)
        })
        await open('Screens/Online/Private room', 'Waiting', { width: 390, height: 844 }, async page => {
            const lobby = page.getByRole('region', { name: 'Private room' })
            await lobby.getByRole('heading', { name: 'Private room' }).waitFor()
            assert.equal(await lobby.getByRole('button', { name: 'Start game', exact: true }).isDisabled(), true)
            assert.equal(await lobby.getByRole('combobox').count(), 0)
            assert.equal(await lobby.locator('.sk-controller-carousel').count(), 3)
            const invitation = lobby.getByRole('textbox', { name: 'Private invitation' })
            const before = await invitation.inputValue()
            await lobby.getByRole('button', { name: 'Replace invite' }).click()
            assert.notEqual(await invitation.inputValue(), before)
            await lobby.getByRole('button', { name: 'Ready', exact: true }).click()
            assert.equal(await lobby.getByRole('button', { name: 'Start game', exact: true }).isDisabled(), true)
            const controller = lobby.getByRole('group', { name: 'Change controller: Player 2' })
            assert.equal(await controller.locator('.sk-controller-option').count(), 4)
            await controller.getByRole('button', { name: 'Bot · Hard', exact: true }).click()
            assert.equal(await controller.getAttribute('data-controller'), 'hard')
            assert.equal(await lobby.getByRole('button', { name: 'Ready', exact: true }).getAttribute('aria-pressed'), 'false')
            await lobby.getByRole('button', { name: 'Ready', exact: true }).click()
            assert.equal(await lobby.getByRole('button', { name: 'Start game', exact: true }).isDisabled(), false)
            await controller.getByRole('button', { name: 'Bot · Hard', exact: true }).click()
            assert.equal(await lobby.getByRole('button', { name: 'Start game', exact: true }).isDisabled(), false)
            await page.locator('.sk-next-language select').selectOption('fr')
            await page.getByRole('heading', { name: 'Salon privé' }).waitFor()
            assert.equal(await page.getByRole('button', { name: 'Lancer la partie' }).isDisabled(), false)
            assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
            await page.getByRole('button', { name: 'Lancer la partie' }).click()
            assert.equal(await page.locator('.sk-next-auth-inline').getAttribute('data-game-action'), 'startMatch')
            await page.getByRole('button', { name: 'Quitter le salon' }).click()
            await page.getByRole('button', { name: 'Jouer', exact: true }).waitFor()
        })
        // Global mode chooses capacity; density changes only presentation.
        for (const [edition, cap, theme] of [['classic', 4, 'light'], ['fixed', 5, 'dark'], ['dynamic', 5, 'light']]) {
            for (const [name, viewport, visible] of [
                ['States and changes', { width: 1440, height: 900 }, true],
                ['Compact', { width: 390, height: 844 }, false],
                ['Responsive', { width: 320, height: 568 }, false],
                ['Responsive', { width: 1440, height: 900 }, true],
            ]) {
                await open('Components/Players/Energy', name, viewport, async page => {
                    const meters = page.getByRole('meter')
                    await meters.first().waitFor()
                    assert.equal(await meters.count(), cap + 4)
                    assert.ok(await meters.evaluateAll(nodes => nodes.every(node =>
                        node.querySelectorAll('[data-filled]').length === Number(node.getAttribute('aria-valuemax')) &&
                        node.querySelectorAll('[data-filled="true"]').length === Number(node.getAttribute('aria-valuenow')))))
                    assert.equal(await meters.first().getAttribute('aria-valuemax'), String(cap))
                    assert.equal(await meters.first().locator('.sk-energy-segments').isVisible(), visible)
                    assert.equal(await page.locator('.sk-energy-meter [data-lost="true"]').count(), 2)
                    assert.equal(await page.locator('.sk-energy-meter [data-gained="true"]').count(), 2)
                    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
                    await assertThemeText(meters.first().locator('.sk-energy-value'))
                }, { edition, theme })
            }
        }
        // Isolated shared HUD: real seeded state, independent viewer identity,
        // round progress, responsive disclosure and both coastal surfaces.
        // Verify Match Status independently before the portrait roster checks.
        for (const [theme, edition, viewport] of [
            ['light', 'dynamic', {width:390,height:844}],
            ['dark', 'dynamic', {width:390,height:844}],
            ['light', 'fixed', {width:1440,height:900}],
            ['dark', 'fixed', {width:780,height:320}],
            ['light', 'classic', {width:320,height:568}],
            ['dark', 'classic', {width:1440,height:900}],
        ]) {
            await open('Components/Match/Status', 'Round and players', viewport, async page => {
                const shell = page.locator('.sk-next-match')
                const round = shell.getByRole('progressbar', {name:'Completed turns this round'})
                assert.equal(await round.getAttribute('aria-valuemax'),'4')
                assert.equal(await round.locator('[data-status]').count(),4)
                assert.ok(await shell.locator('.sk-roster-players-icon').isVisible())
                assert.equal(await shell.locator('.r1-player-badge, .sk-roster-utilities').count(),0)
                const status = shell.locator('.sk-match-status')
                const toggle = status.locator('.sk-roster-toggle')
                const textColor = theme === 'dark' ? 'rgb(242, 250, 249)' : 'rgb(18, 57, 74)'
                const mutedColor = theme === 'dark' ? 'rgb(184, 210, 216)' : 'rgb(72, 101, 113)'
                const surface = theme === 'dark' ? 'rgb(17, 51, 69)' : 'rgb(237, 246, 245)'
                for (const tile of [status.locator('.r1-hud-brand'), toggle]) {
                    assert.equal(await tile.evaluate(el => getComputedStyle(el).backgroundColor), surface)
                    const gradient = await tile.evaluate(el => getComputedStyle(el).backgroundImage)
                    assert.ok(gradient.startsWith('linear-gradient('), 'Match Status tiles retain their shared themed surface, not generic glass')
                    assert.ok(gradient.includes(surface), 'Gradient ends at the expected theme surface')
                    assert.equal(await tile.evaluate(el => getComputedStyle(el).color), textColor)
                    assert.equal(await tile.evaluate(el => getComputedStyle(el).borderTopColor), theme === 'dark' ? 'rgb(52, 89, 106)' : 'rgb(214, 229, 229)')
                }
                for (const label of [status.locator('.r1-round-heading > span:not(.r1-brand-wave)'), toggle.locator('strong > span:first-child')]) {
                    assert.equal(await label.evaluate(el => getComputedStyle(el).color), mutedColor)
                    await assertThemeText(label, surface)
                }
                const roundValue = status.locator('.r1-round-heading > strong')
                const playerValue = toggle.locator('.sk-roster-count')
                for (const value of [roundValue, playerValue]) {
                    assert.equal(await value.evaluate(el => getComputedStyle(el).color), textColor, 'Actual numeric foreground must follow the theme, not the former cream palette')
                    await assertThemeText(value, surface)
                }
                const valueStyle = el => {
                    const {color, fontSize, fontWeight, textShadow} = getComputedStyle(el)
                    return {color, fontSize, fontWeight, textShadow}
                }
                assert.deepEqual(await roundValue.evaluate(valueStyle), await playerValue.evaluate(valueStyle), 'Round and Players share the same numeric visual hierarchy')
                assert.equal(await toggle.locator('.sk-roster-players-icon').evaluate(el => getComputedStyle(el).color), theme === 'dark' ? 'rgb(117, 223, 212)' : 'rgb(0, 119, 141)')
                const segments = await round.locator('[data-status]').evaluateAll(nodes => nodes.map(el => {
                    const style = getComputedStyle(el)
                    const probe = document.createElement('span')
                    probe.style.color = el.style.getPropertyValue('--sk-round-player-color')
                    el.appendChild(probe)
                    const seatColor = getComputedStyle(probe).color
                    probe.remove()
                    return {state:el.dataset.status, color:style.backgroundColor, seatColor}
                }))
                for (const segment of segments) assert.equal(segment.color, segment.state === 'next' ? mutedColor : segment.seatColor)
                const expanded = await toggle.getAttribute('aria-expanded')
                await status.screenshot({path: path.join(output, 'match-status-' + theme + '-' + edition + '-' + viewport.width + '.png')})
                await toggle.click()
                assert.notEqual(await toggle.getAttribute('aria-expanded'),expanded)
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
            }, {theme,edition})
        }
        for (const [name, viewport, count, waiting, theme, edition] of [
            ['Active viewer', { width: 1440, height: 900 }, 4, false, 'light', 'dynamic'],
            ['Waiting viewer', { width: 320, height: 568 }, 4, true, 'dark', 'dynamic'],
            ['Active viewer', { width: 768, height: 1024 }, 4, false, 'dark', 'fixed'],
            ['Waiting viewer', { width: 780, height: 320 }, 4, true, 'light', 'fixed'],
            ['Active viewer', { width: 1440, height: 900 }, 4, false, 'light', 'classic'],
            ['Waiting viewer', { width: 390, height: 844 }, 4, true, 'dark', 'classic'],
            ['Seven players / compact roster', { width: 320, height: 568 }, 7, false, 'light', 'dynamic'],
        ]) {
            await open('Components/Players/Player HUD', name, viewport, async page => {
                const shell = page.locator('.sk-next-match')
                const resources = shell.locator('.r1-player-badge[data-viewer="true"]')
                await resources.waitFor()
                assert.equal(await shell.getAttribute('data-theme'), theme)
                assert.equal(await shell.locator('.sk-match-status, .sk-roster-utilities').count(), 0)
                await page.waitForFunction(count => document.querySelectorAll('.sk-next-match .r1-player-badge').length === count, count)
                const active = shell.locator('.r1-player-badge[aria-current="step"]')
                assert.equal(await active.count(), 1)
                const playerId = label => label.match(/Player (\d+)/)[1]
                const viewerId = playerId(await resources.getAttribute('aria-label'))
                const activeId = playerId(await active.getAttribute('aria-label'))
                assert.equal(viewerId === activeId, !waiting)
                assert.match(await resources.locator('.r1-sidebar-player-copy strong').innerText(), /You/i)
                assert.equal(await shell.locator('.sk-personal-dock, .sk-surfboard-core, .surf-map, .surf-scene').count(), 0, 'Player HUD review excludes operational dock and board')
                assert.equal(await active.evaluate(el => getComputedStyle(el, '::before').borderTopColor), theme === 'dark' ? 'rgb(117, 223, 212)' : 'rgb(20, 126, 124)')
                assert.equal(await active.evaluate(el => getComputedStyle(el).outlineStyle), 'none', 'No duplicate active outline before keyboard focus')
                assert.equal(await active.evaluate(el => getComputedStyle(el).boxShadow), 'none', 'Only the strip paints the active surface')
                for (const badge of await shell.locator('.r1-player-badge').all()) {
                    assert.ok(await badge.locator('.sk-player-portrait').isVisible())
                    assert.ok(await badge.locator('.sk-player-number').isVisible())
                    assert.match(await badge.locator('.sk-player-number').innerText(), /^\d+$/)
                    assert.equal(await badge.locator('.r1-sidebar-turn-label').isVisible(), false)
                    assert.equal(await badge.locator('.r1-sidebar-turn-position').isVisible(), false)
                    assert.equal(await badge.locator('.sk-energy-segments').isVisible(), false)
                    assert.equal(await badge.locator('.sk-energy-cap').isVisible(), false)
                    assert.match(await badge.locator('.sk-energy-value').innerText(), /^\d+$/)
                    assert.equal(await badge.locator('.r1-sidebar-player-rank').isVisible(), (await badge.getAttribute('data-order-status')) === 'played')
                    assert.ok(await badge.locator('.r1-sidebar-hand-count').isVisible())
                    const geometry = await badge.boundingBox()
                    assert.ok(geometry.height >= 44 && geometry.height <= 76, 'Compact badge height: ' + geometry.height)
                    const endGap = await badge.evaluate(el => {
                        const right = el.getBoundingClientRect().right
                        const values = ['.sk-energy-value', '.r1-sidebar-hand-count'].map(s => el.querySelector(s).getBoundingClientRect().right)
                        return right - Math.max(...values)
                    })
                    assert.ok(endGap >= 6 && endGap <= 18, 'Resource strip ends after content: ' + endGap)
                    assert.ok(await badge.locator('.sk-energy-value').evaluate(el => {
                        const b = el.closest('button').getBoundingClientRect(), a = el.getBoundingClientRect()
                        return a.right <= b.right + 1
                    }))
                    assert.equal(await badge.locator('.sk-energy-value').evaluate(el => getComputedStyle(el).color), theme === 'dark' ? 'rgb(242, 250, 249)' : 'rgb(18, 57, 74)')
                }
                for (const avatar of await shell.locator('.r1-player-badge .r1-player-avatar').all())
                    assert.ok(await avatar.locator('.sk-player-number').isVisible())
                assert.ok(await resources.locator('.r1-player-avatar').evaluate(el => el.getBoundingClientRect().width >= 20))
                assert.ok(await active.evaluate(el => parseFloat(getComputedStyle(el, '::before').borderInlineStartWidth) >= 2))
                const colors = await shell.locator('.r1-player-badge').evaluateAll(nodes =>
                    nodes.map(el => el.style.getPropertyValue('--r1-player-color')))
                assert.equal(new Set(colors).size, count)
                await shell.locator('.sk-player-hud-roster').screenshot({path: path.join(output, 'player-medallions-' + theme + '-' + edition + '-' + viewport.width + '.png')})
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
            }, { edition, theme })
        }
        for (const [theme, edition, viewport] of [
            ['light','dynamic',{width:390,height:844}],
            ['dark','fixed',{width:320,height:568}],
            ['light','classic',{width:1440,height:900}],
            ['dark','dynamic',{width:1440,height:900}],
            ['light','fixed',{width:780,height:320}],
            ['dark','classic',{width:390,height:844}],
        ]) {
            await open('Components/Match/Utilities', 'Interactive controls', viewport, async page => {
                const shell = page.locator('.sk-next-match')
                assert.equal(await shell.locator('.r1-player-badge, .sk-match-status').count(),0)
                const utility = shell.getByRole('group',{name:'Match utilities'})
                assert.equal(await utility.getByRole('button').count(),2)
                await utility.getByRole('button',{name:'Rules',exact:true}).click()
                const rules = shell.getByRole('region',{name:'Rules',exact:true})
                await rules.waitFor()
                await assertRulesNavigationContrast(rules, theme)
                const dialog = shell.getByRole('dialog',{name:'Rules',exact:true})
                assert.ok(await dialog.evaluate(el=>el.matches(':modal')))
                const bounds = await dialog.boundingBox()
                assert.ok(Math.abs(bounds.x+bounds.width/2-viewport.width/2)<3)
                assert.ok(Math.abs(bounds.y+bounds.height/2-viewport.height/2)<3)
                assert.ok(bounds.width<=viewport.width-16 && bounds.height<=viewport.height-16)
                const fullLink=rules.getByRole('link',{name:'Open full rules in a new tab'})
                assert.equal(await fullLink.getAttribute('target'),'_blank')
                assert.match(await fullLink.getAttribute('href'),/current-rules-page--full-page/)
                await rules.screenshot({path:path.join(output,'rules-guide-'+theme+'-'+edition+'-'+viewport.width+'.png')})
                assert.ok((await rules.textContent()).includes('Maximum energy: ' + (edition === 'classic' ? 4 : 5)))
                assert.ok((await rules.innerText()).includes(edition === 'classic' ? 'Classic' : edition === 'fixed' ? 'Fixed Board' : 'Dynamic Board'))
                assert.equal(await rules.locator('.sk-rule-steps > li').count(),3)
                assert.equal(await rules.locator('.sk-rule-steps > li:last-child .sk-rule-step-icon path').getAttribute('d'),'m5 5 7 7-7 7m8-14 7 7-7 7')
                const recoveryCards = rules.locator('.sk-rule-recovery .sk-card-compact[data-card-tone="recovery"]')
                assert.equal(await recoveryCards.count(),edition === 'classic' ? 0 : 2)
                if (edition !== 'classic') {
                    assert.equal(await recoveryCards.first().getAttribute('data-card-art'),'recovery')
                    assert.equal(await recoveryCards.last().getAttribute('aria-label'),'Lifeguard float')
                    assert.ok(await recoveryCards.locator('img').evaluateAll(images=>images.every(img=>img.complete && img.naturalWidth>0)))
                }
                assert.ok(await rules.getByText('Reach the beach to win.',{exact:true}).isVisible())
                assert.ok(await rules.locator('.sk-rule-hud-key .r1-effect-chip').count() === 3)
                if (edition !== 'classic') {
                    const dice = rules.locator('.sk-rule-dice-example .r1-die')
                    assert.equal(await dice.count(),4)
                    assert.deepEqual(await dice.evaluateAll(nodes => nodes.map(el => el.querySelectorAll('[data-visible="true"]').length)),[6,4,2,3])
                    assert.equal(await rules.locator('[data-dice-pair]').count(),2)
                    assert.ok(await rules.getByText('Result: both lose 1 energy.',{exact:true}).isVisible())
                }
                assert.equal(await rules.locator('.sk-visual-details[open]').count(),0)
                await rules.locator('.sk-visual-details summary').first().click()
                assert.equal(await rules.locator('.sk-visual-details[open]').count(),1)
                await rules.getByRole('button',{name:'Card library'}).click()
                await assertRulesNavigationContrast(rules, theme)
                const cards = rules.locator('.sk-rules-card-grid button.r1-card-view')
                assert.equal(await cards.count(),edition === 'classic' ? 18 : edition === 'dynamic' ? 15 : 14)
                const scroll = rules.locator('.sk-rules-scroll')
                assert.equal(await scroll.evaluate(el => getComputedStyle(el).overflowY), 'auto')
                if (viewport.height <= 568) assert.ok(await scroll.evaluate(el => el.scrollHeight > el.clientHeight))
                await cards.last().scrollIntoViewIfNeeded()
                assert.ok(await cards.last().evaluate(el => {
                    const card = el.getBoundingClientRect()
                    const panel = el.closest('.sk-rules-scroll').getBoundingClientRect()
                    return card.bottom > panel.top && card.top < panel.bottom
                }), 'Last library card is reachable inside the rules modal')
                await scroll.evaluate(el => {el.scrollTop = 0})
                const checkLibraryFaces = async locator => {
                    const invalid = await locator.evaluateAll(nodes => nodes.flatMap(card => {
                        const style = getComputedStyle(card)
                        const title = card.querySelector('strong')
                        const box = title.getBoundingClientRect()
                        const cardBox = card.getBoundingClientRect()
                        const family = card.querySelector('.sk-card-family')
                        const range = document.createRange()
                        range.selectNodeContents(title)
                        const lines = [...range.getClientRects()]
                        const words = [...title.textContent.matchAll(/\S+/g)]
                        const text = title.firstChild
                        const intact = words.every(word => {
                            range.setStart(text,word.index)
                            range.setEnd(text,word.index+word[0].length)
                            return range.getClientRects().length === 1
                        })
                        const fits = lines.length <= 2 && lines.every(line =>
                            line.left >= box.left + box.width*.10-1 &&
                            line.right <= box.right-box.width*.10+1 &&
                            line.top >= box.top+box.height*.10-1 &&
                            line.bottom <= box.bottom-box.height*.10+1)
                        const valid = cardBox.width >= 87 && Math.abs(cardBox.width/cardBox.height-5/7)<.04 &&
                            family && family.dataset.family===card.dataset.cardTone &&
                            style.backgroundColor===getComputedStyle(family).backgroundColor &&
                            style.backgroundImage.includes('linear-gradient') &&
                            style.borderTopColor==='rgb(255, 243, 220)' &&
                            getComputedStyle(title).backgroundImage.includes('data:image/svg+xml') &&
                            intact && fits
                        return valid ? [] : [{name:title.textContent,width:cardBox.width,background:style.backgroundColor,lines:lines.length,intact,fits}]
                    }))
                    assert.deepEqual(invalid, [], 'Rules uses the original card face and an intact title inside its ivory ribbon')
                }
                await checkLibraryFaces(cards)
                await rules.getByRole('button',{name:'Island',exact:true}).click()
                const island = rules.getByRole('region',{name:'Island',exact:true})
                await island.waitFor()
                assert.ok(await island.getByText('Max. '+(edition==='classic'?4:5),{exact:true}).isVisible())
                await rules.getByRole('button',{name:'Tsunami',exact:true}).click()
                const detail = rules.getByRole('region',{name:'Tsunami'})
                await detail.waitFor()
                await checkLibraryFaces(cards)
                await checkLibraryFaces(detail.locator('.r1-card-view'))
                const facts = detail.locator('[data-card-effects="Tsunami"] .r1-effect-chip')
                assert.ok(await facts.count() >= 2)
                assert.equal(await detail.locator('.sk-visual-details[open]').count(),0)
                await detail.locator('.sk-visual-details summary').click()
                assert.equal(await detail.locator('.sk-visual-details[open]').count(),1)
                await detail.locator('.sk-visual-details summary').click()
                assert.ok((await detail.innerText()).includes('Copies in the deck: ' + (edition === 'classic' ? 4 : edition === 'fixed' ? 3 : 2)))
                assert.ok(await cards.first().evaluate(el => {const b=el.getBoundingClientRect();return Math.abs(b.width/b.height-5/7)<.04}))
                await rules.screenshot({path:path.join(output,'rules-cards-'+theme+'-'+edition+'.png')})
                const close = shell.getByRole('button',{name:'Close match utility'})
                assert.ok(await close.evaluate(el => el.classList.contains('r1-close-button')))
                assert.equal(await close.locator('svg').count(),1)
                await page.mouse.move(0,0)
                const closeStyle = await close.evaluate(el => {
                    const css = getComputedStyle(el), box = el.getBoundingClientRect()
                    return {background:css.backgroundColor, border:css.borderTopWidth, width:box.width,height:box.height}
                })
                assert.equal(closeStyle.background,'rgba(0, 0, 0, 0)')
                assert.equal(closeStyle.border,'0px')
                assert.ok(closeStyle.width >= 44 && closeStyle.height >= 44)
                await close.click()
                assert.ok(await utility.getByRole('button',{name:'Rules',exact:true}).evaluate(el => el === document.activeElement))
                await utility.getByRole('button',{name:'Settings',exact:true}).click()
                const settings = shell.getByRole('region',{name:'Settings',exact:true})
                assert.equal(await settings.getByRole('button',{name:'2D',exact:true}).count(),0)
                const next = theme === 'light' ? 'Dark' : 'Light'
                await settings.getByRole('button',{name:next,exact:true}).click()
                await page.waitForFunction(value => document.querySelector('.sk-next-match').dataset.theme === value,next.toLowerCase())
                await settings.getByRole('combobox',{name:'Language'}).selectOption('pt-PT')
                await shell.getByRole('region',{name:'Definições',exact:true}).waitFor()
                await shell.getByRole('combobox',{name:'Idioma'}).selectOption('en')
                await settings.waitFor()
                await settings.screenshot({path:path.join(output,'match-settings-'+theme+'-'+edition+'.png')})
                await settings.getByRole('button',{name:next,exact:true}).focus()
                await page.keyboard.press('Escape')
                assert.equal(await settings.count(),0)
            }, {theme,edition})
        }
        for (const [theme,edition,viewport] of [
            ['light','classic',{width:320,height:568}],
            ['dark','dynamic',{width:1440,height:900}],
            ['light','fixed',{width:780,height:320}],
            ['dark','classic',{width:390,height:844}],
            ['light','dynamic',{width:390,height:844}],
            ['dark','fixed',{width:320,height:568}],
        ]) {
            await open('Screens/Rules','Full page',viewport,async page => {
                const reference = page.locator('.sk-rules-page')
                await reference.getByRole('heading',{name:'Rules',level:1}).waitFor()
                await assertRulesNavigationContrast(reference, theme)
                assert.ok(await reference.getByText('Reach the beach to win.',{exact:true}).isVisible())
                await reference.getByRole('button',{name:'Card library'}).click()
                await assertRulesNavigationContrast(reference, theme)
                const cards = reference.locator('.sk-rules-card-grid button.r1-card-view')
                assert.equal(await cards.count(),edition==='classic'?18:edition==='dynamic'?15:14)
                const root = reference.locator('..')
                assert.equal(await root.evaluate(el => getComputedStyle(el).overflowY), 'visible')
                const scrollRange = await page.evaluate(() => document.scrollingElement.scrollHeight - innerHeight)
                if (viewport.height <= 568) assert.ok(scrollRange > 0, 'Short reference viewport must scroll')
                if (scrollRange > 0) {
                    await page.mouse.move(Math.floor(viewport.width/2), Math.floor(viewport.height/2))
                    await page.mouse.wheel(0, Math.min(300, scrollRange))
                    await page.waitForFunction(() => document.scrollingElement.scrollTop > 0)
                }
                await cards.last().scrollIntoViewIfNeeded()
                assert.ok(await cards.last().evaluate(el => {
                    const rect = el.getBoundingClientRect()
                    return rect.bottom > 0 && rect.top < innerHeight
                }), 'Last library card is reachable in the reference tab')
                await page.evaluate(() => window.scrollTo(0, 0))
                assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
                await reference.screenshot({path:path.join(output,'rules-page-'+theme+'-'+edition+'-'+viewport.width+'.png')})
            },{theme,edition})
        }
        for (const [theme, edition, view] of [['light', 'dynamic', '3d'], ['dark', 'fixed', '2d'], ['dark', 'classic', '3d']]) {
            await open('Components/Players/Player HUD', 'Roster / mixed states', {width: 1440, height: 900}, async page => {
                const roster = page.locator('.sk-player-hud-roster')
                await roster.locator('.r1-player-badge[data-turn-status="upNext"]').waitFor()
                for (const status of ['played', 'now', 'upNext', 'next']) {
                    assert.equal(await roster.locator('[data-turn-status="' + status + '"]').count(), 1)
                }
                const fallen = roster.locator('[data-player-condition="fallen"]')
                assert.equal(await fallen.count(), 1)
                assert.match(await fallen.getAttribute('aria-label'), /0 of \d+ energy/)
                assert.equal(await roster.locator('.sk-bot-identity').count(), 3)
                assert.equal(await page.locator('.sk-surfboard-core').count(), 0)
                assert.ok(await fallen.locator('.r1-player-compact-state').isVisible())
                assert.ok(await fallen.locator('.r1-player-compact-state svg').isVisible())
                assert.match(await fallen.locator('.sk-player-portrait').evaluate(el => getComputedStyle(el).filter), /grayscale/)
                const marker = await fallen.locator('.r1-player-compact-state').boundingBox()
                const portrait = await fallen.locator('.r1-player-avatar').boundingBox()
                assert.ok(marker.x >= portrait.x - 3 && marker.x + marker.width <= portrait.x + portrait.width + 3, 'Condition belongs to the avatar')
                assert.ok(await roster.locator('[data-order-status="played"] .r1-sidebar-player-rank').isVisible())
                assert.equal(await roster.locator('[data-order-status="now"] .r1-sidebar-player-rank').isVisible(), false)
                if (edition !== 'classic') {
                    const protectedPlayer = roster.locator('[data-player-condition="protected"]')
                    assert.match(await protectedPlayer.getAttribute('aria-label'), /Protected, Drop In shield/)
                    assert.ok(await protectedPlayer.locator('.r1-player-compact-state').isVisible())
                }
                assert.equal(await fallen.locator('.sk-roster-condition-label').isVisible(), false)
                const active = roster.locator('[data-current="true"]')
                await active.hover()
                await active.focus()
                assert.ok(await active.evaluate(el => getComputedStyle(el).outlineStyle !== 'none'))
                assert.equal(await active.getAttribute('aria-current'), 'step')
            }, {theme, edition, view})
        }
        await open('Components/Players/Player HUD', 'Roster / attack target (R1)', {width: 1440, height: 900}, async page => {
            const target = page.locator('.r1-player-badge[data-attack-target="true"]')
            await target.waitFor()
            assert.equal(await target.count(), 1)
            assert.ok(await target.locator('.r1-player-avatar .sk-roster-target-marker').isVisible())
            assert.equal(await target.evaluate(el => getComputedStyle(el, '::before').borderTopColor), 'rgb(255, 183, 164)')
            assert.equal(await page.locator('.sk-surfboard-core').count(), 0)
        }, {theme: 'dark', edition: 'dynamic'})
        await open('Components/Forms & Selection/Participant controller', 'Responsive chooser', { width: 1440, height: 900 }, async page => {
            const wrapper = page.locator('.sk-controller-review-width')
            const control = wrapper.locator('.sk-controller-carousel')
            for (const [width, density, columns] of [[500,'full',4],[324,'compact',4],[204,'compact',4],[180,'compact',2],[100,'compact',2],[500,'full',4]]) {
                await wrapper.evaluate((el, width) => { el.style.width = width + 'px' }, width)
                await page.waitForFunction(({ density, columns }) => {
                    const el = document.querySelector('.sk-controller-review-width .sk-controller-carousel')
                    return el?.dataset.density === density && el?.dataset.columns === String(columns)
                }, { density, columns })
                assert.equal(await control.locator('.sk-controller-option').count(), 4)
                assert.equal(await control.locator('.sk-controller-step').count(), 0)
                assert.equal(await control.getAttribute('data-controller'), 'hard')
                assert.equal(await control.locator('[aria-pressed="true"]').count(), 1)
                for (const [label, level] of [['Medium bot','medium'],['Easy bot','easy'],['Human','human'],['Hard bot','hard']]) {
                    const option = control.getByRole('button', { name: label, exact: true })
                    await option.click()
                    assert.equal(await control.getAttribute('data-controller'), level)
                    await option.click()
                    assert.equal(await control.getAttribute('data-controller'), level)
                    assert.ok(await option.evaluate(el => el.getBoundingClientRect().width >= 44 && el.getBoundingClientRect().height >= 44))
                }
                assert.ok(await control.evaluate(el => el.scrollWidth <= el.clientWidth + 2))
            }
        })
        for (const [width, height] of [[320,460],[390,844],[780,320],[768,1024],[1440,900]]) {
            await open('Screens/Online/Match setup', 'Configure participants', { width, height }, async page => {
                await page.getByRole('button', { name: 'Play', exact: true }).click()
                await page.getByRole('button', { name: '7', exact: true }).click()
                const seats = page.locator('.sk-setup-controller-grid[data-variant="carousel"] > div')
                assert.equal(await seats.count(), 7)
                const firstRow = await seats.evaluateAll(nodes => nodes.filter(el => Math.abs(el.getBoundingClientRect().top - nodes[0].getBoundingClientRect().top) < 2).length)
                if (width <= 390) assert.equal(firstRow, 1)
                if (width >= 1440) assert.ok(firstRow > 1)
                const controls = page.locator('.sk-next-match-setup .sk-controller-carousel')
                assert.equal(await controls.count(), 6)
                for (const locale of ['en','pt-PT','pt-BR','fr','es']) {
                    await page.locator('.sk-next-language select').selectOption(locale)
                    await page.waitForFunction(locale => document.querySelector('.sk-next')?.lang === locale, locale)
                    for (const theme of ['light','dark']) {
                        await page.locator('.sk-next-theme button').nth(theme === 'light' ? 0 : 1).click()
                        await page.locator('.sk-next[data-theme="' + theme + '"]').waitFor()
                        assert.equal(await controls.locator('.sk-controller-option').count(), 24)
                        assert.equal(await controls.locator('[aria-pressed="true"]').count(), 6)
                        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
                        assert.ok(await controls.locator('.sk-controller-option').evaluateAll(nodes => nodes.every(el => el.clientWidth >= 42 && el.clientHeight >= 42 && el.scrollWidth <= el.clientWidth + 2)))
                    }
                }
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
            })
        }
        await open('Components/Cards/Faces', 'Interactive face', { width: 390, height: 844 }, async page => {
            const card = page.getByRole('button', { name: 'Island', exact: true })
            await card.click()
            assert.equal(await card.getAttribute('aria-pressed'), 'true')
            await card.click()
            assert.equal(await card.getAttribute('aria-pressed'), 'false')
            await card.locator('img').evaluate(img => img.decode())
            assert.equal(await card.evaluate(el => getComputedStyle(el).aspectRatio), '5 / 7')
            const dimensions = await card.evaluate(el => ({ width: el.offsetWidth, height: el.offsetHeight }))
            assert.ok(Math.abs(dimensions.width / dimensions.height - 5 / 7) < .02)
        })
        // Capture the real DOM at native 48 CSS pixels, with high-DPI output.
        for (const theme of ['light', 'dark']) {
            await open('Legacy/Design comparisons/Card energy placement', 'Energy placement comparison', { width: 390, height: 844 }, async page => {
                const review = page.locator('[data-card-visual-review]')
                await review.waitFor()
                await review.locator('img').evaluateAll(nodes => Promise.all(nodes.map(img => img.decode())))
                await page.evaluate(() => document.fonts.ready)
                for (const placement of ['top', 'bottom']) {
                    const row = review.locator('[data-review-placement="' + placement + '"]')
                    const cards = row.locator('[data-card-variant="compact"]')
                    assert.equal(await cards.count(), 4)
                    assert.deepEqual(await row.locator('.sk-recovery-energy').allInnerTexts(), ['+1', '+3'])
                    assert.ok(await cards.evaluateAll(nodes => nodes.every(card => {
                        if (card.offsetWidth !== 48 || card.offsetHeight !== 48) return false
                        const effect = card.querySelector('.sk-recovery-energy')
                        if (!effect) return true
                        const art = card.querySelector('.sk-recovery-art').getBoundingClientRect()
                        const band = effect.parentElement.getBoundingClientRect()
                        const frame = card.getBoundingClientRect()
                        const icon = card.querySelector('.sk-card-family').getBoundingClientRect()
                        return card.dataset.energyPlacement === card.closest('[data-review-placement]').dataset.reviewPlacement &&
                            band.left >= frame.left && band.right <= frame.right &&
                            band.top >= frame.top && band.bottom <= frame.bottom &&
                            icon.left >= frame.left && icon.right <= frame.right &&
                            (card.dataset.energyPlacement === 'top' ? band.bottom <= art.top : band.top >= art.bottom)
                    })), 'Both energy placements fit the real command without covering the artwork')
                }
                await review.screenshot({path: path.join(output, 'cards-energy-comparison-' + theme + '-48px@3x.png'), animations: 'disabled', scale: 'device'})
            }, {theme, deviceScaleFactor: 3})
        }
        await open('Components/Cards/Faces', 'Compact action cards', { width: 320, height: 568 }, async page => {
            const choices = page.locator('[data-compact-recovery] [data-card-variant="compact"]')
            await choices.first().waitFor()
            assert.equal(await choices.count(), 2)
            assert.deepEqual(await choices.locator('.sk-recovery-energy').allInnerTexts(), ['+1', '+3'])
            assert.equal(await page.locator('[data-compact-catalog] [data-card-variant="compact"]').count(), 16)
            assert.ok(await choices.evaluateAll(nodes => nodes.every(node => node.offsetWidth === 48 && node.offsetHeight === 48)))
            const compactFaces = page.locator('[data-compact-catalog] [data-card-variant="compact"]')
            assert.equal(new Set(await compactFaces.evaluateAll(nodes => nodes.map(node => getComputedStyle(node).backgroundColor))).size, 6)
            for (const theme of ['Light', 'Dark']) {
                await page.getByRole('button', { name: theme, exact: true }).click()
                for (const group of [choices, compactFaces]) {
                    assert.ok(await group.evaluateAll(nodes => nodes.every(node => {
                        const outer = node.getBoundingClientRect()
                        const art = node.querySelector('.sk-recovery-art').getBoundingClientRect()
                        const image = node.querySelector('img').getBoundingClientRect()
                        const footer = node.querySelector('.sk-compact-card-footer')?.getBoundingClientRect()
                        const effect = node.querySelector('.sk-recovery-energy')?.getBoundingClientRect()
                        const family = node.querySelector('.sk-card-family')
                        const style = getComputedStyle(node)
                        const aligned = Math.abs(art.left - image.left) < 1 && Math.abs(art.width - image.width) < 1 &&
                            Math.abs(art.height - image.height) < 1 && art.width >= outer.width - 6
                        return aligned && family?.dataset.family === node.dataset.cardTone &&
                            style.backgroundColor === getComputedStyle(family).backgroundColor &&
                            (effect ? node.dataset.energyPlacement === 'bottom' && !!footer &&
                            Math.abs(footer.width - art.width) < 1 &&
                            Math.abs(footer.left - art.left) < 1 && footer.top >= art.bottom &&
                            footer.top - art.bottom <= 2 && effect.top >= footer.top &&
                            effect.bottom <= footer.bottom && effect.right <= footer.right + 1
                            : !footer && art.height >= outer.height - 6)
                    })), 'Compact art, family color and lower contextual footer remain aligned')
                }
            }
        })
        await open('Components/Cards/Faces', 'Card backs', { width: 390, height: 844 }, async page => {
            const backs = page.locator('[data-card-side="back"]')
            await backs.first().waitFor()
            assert.equal(await backs.count(), 2)
            for (const theme of ['Light', 'Dark']) {
                await page.getByRole('button', { name: theme, exact: true }).click()
                for (const back of await backs.all()) {
                    assert.equal(await back.locator('.sk-card-family, .sk-recovery-energy, strong').count(), 0)
                    assert.equal(await back.getAttribute('aria-label'), 'Card back')
                    assert.ok(await back.locator('img').evaluate(async img => {
                        await img.decode()
                        const style = getComputedStyle(img)
                        const inner = img.getBoundingClientRect()
                        const frame = img.parentElement.getBoundingClientRect()
                        return img.naturalWidth === 750 && img.naturalHeight === 1050 &&
                            style.objectFit === 'cover' && inner.width >= frame.width - 10 &&
                            inner.height >= frame.height - 10 && img.src.includes('cardback-full')
                    }))
                    const box = await back.boundingBox()
                    const compact = await back.getAttribute('data-card-variant') === 'compact'
                    assert.ok(compact ? box.width === 48 && box.height === 48 : Math.abs(box.width / box.height - 5 / 7) < .02)
                }
            }
        })
        for (const viewport of [{ width: 320, height: 568 }, { width: 1440, height: 900 }]) {
            await open('Components/Cards/Faces', 'Recovery artwork', viewport, async page => {
                const variants = page.locator('[data-recovery-variants] img, [data-recovery-compact-variants] img')
                await variants.first().waitFor()
                assert.equal(await variants.count(), 4)
                for (const theme of ['Light', 'Dark']) {
                    await page.getByRole('button', { name: theme, exact: true }).click()
                    const art = await variants.evaluateAll(async nodes => {
                        await Promise.all(nodes.map(img => img.decode()))
                        return nodes.map(img => ({ src: img.src, width: img.naturalWidth, height: img.naturalHeight,
                            position: getComputedStyle(img).objectPosition }))
                    })
                    assert.equal(new Set(art.map(img => img.src)).size, 1)
                    assert.ok(art.every(img => img.width === 720 && img.height === 710))
                    assert.equal(art[3].position, '50% 0%')
                    assert.equal(await page.locator('[data-recovery-variants] .sk-recovery-energy').count(), 0)
                    assert.equal(await page.locator('[data-recovery-compact-variants] .sk-recovery-energy').innerText(), '+1')
                    await assertUniformCards(page.locator('[data-recovery-variants] .r1-card-view'), 1)
                }
            })
        }
        for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 780, height: 320 }, { width: 768, height: 1024 }, { width: 1440, height: 900 }]) {
            await open('Components/Cards/Faces', 'All R1 artwork', viewport, async page => {
                const cards = page.locator('[data-card-category] .r1-card-view')
                await cards.first().waitFor()
                for (const theme of ['Light', 'Dark']) {
                    await page.getByRole('button', { name: theme, exact: true }).click()
                    await page.locator('.sk-next[data-theme="' + theme.toLowerCase() + '"]').waitFor()
                    await assertUniformCards(cards, 15)
                    const groups = await page.locator('[data-card-category]').evaluateAll(nodes => nodes.map(el => ({
                        tone: el.dataset.cardCategory, cards: [...el.children].map(card => card.dataset.cardTone),
                    })))
                    assert.equal(groups.length, 6)
                    assert.deepEqual(groups.map(g => g.cards.length), [3, 4, 2, 3, 1, 2])
                    assert.ok(groups.every(g => g.cards.every(tone => tone === g.tone)))
                    const coconut = cards.filter({hasText:'Coconut'})
                    assert.equal(await coconut.count(), 1)
                    assert.equal(await coconut.getAttribute('data-card-tone'), 'recovery')
                    const faces = await cards.evaluateAll(nodes => nodes.map(card => ({
                        family: card.querySelector('.sk-card-family')?.dataset.family,
                        tone: card.dataset.cardTone,
                        icon: card.querySelector('.sk-card-family svg')?.innerHTML,
                        visible: getComputedStyle(card.querySelector('.sk-card-family')).display !== 'none',
                        color: getComputedStyle(card).getPropertyValue('--r1-card-accent').trim(),
                        text: card.textContent.trim(),
                        title: card.querySelector('strong').textContent.trim(),
                    })))
                    assert.ok(faces.every(face => face.family === face.tone && face.visible && face.icon && face.text === face.title))
                    assert.equal(new Set(faces.map(face => face.icon)).size, 6)
                    assert.equal(new Set(faces.map(face => face.color)).size, 6)
                    const overflowingTitles = await cards.evaluateAll(nodes => nodes.flatMap(card => {
                        const title = card.querySelector('strong')
                        const box = title.getBoundingClientRect()
                        const range = document.createRange()
                        range.selectNodeContents(title)
                        const lines = [...range.getClientRects()]
                        // The central ivory portion of the wave ribbon is wider
                        // and taller than its decorative curled ends.
                        return lines.every(line =>
                            line.left >= box.left + box.width * .10 - 1 &&
                            line.right <= box.right - box.width * .10 + 1 &&
                            line.top >= box.top + box.height * .10 - 1 &&
                            line.bottom <= box.bottom - box.height * .10 + 1
                        ) ? [] : [title.textContent]
                    }))
                    assert.deepEqual(overflowingTitles, [], 'Every title fits inside the ivory ribbon, including wrapped names')
                    assert.ok(await cards.evaluateAll(nodes => nodes.every(el => el.tagName === 'DIV' && !el.hasAttribute('aria-disabled'))))
                    await cards.locator('img').evaluateAll(imgs => Promise.all(imgs.map(img => img.decode())))
                    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
                }
            })
            await open('Components/Cards/Faces', 'State comparison', viewport, async page => {
                const cards = page.locator('.sk-next-cards .r1-card-view')
                await cards.first().waitFor()
                await assertUniformCards(cards, 6)
                assert.equal(await page.locator('.r1-new-card-badge').count(), 2)
                assert.equal(await page.locator('.r1-card-unavailable-icon').count(), 2)
                const combined = page.locator('.r1-card-view[data-new-card="true"][aria-disabled="true"]')
                assert.equal(await combined.count(), 1)
                await combined.press('Enter')
                await page.getByRole('status').filter({ hasText: 'Inspected (unavailable): Island' }).waitFor()
                assert.equal(await combined.count(), 0)
                assert.equal(await page.getByRole('status').filter({ hasText: 'Inspected (unavailable): Island' }).count(), 1)
                assert.equal(await page.locator('.r1-card-view[aria-pressed="true"]').count(), 1)
                assert.equal(await page.locator('.r1-card-unavailable-icon').count(), 2)
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
            })
        }
        for (const name of ['Dynamic / waiting', 'Fixed / waiting', 'Classic / waiting', 'Classic / opening phase']) {
            await open('Legacy/Gameplay/Card inspection', name, { width: 390, height: 844 }, async page => {
                if (name.endsWith('/ waiting')) {
                    await page.getByRole('button', { name: 'Show cards', exact: true }).click()
                }
                const inspect = page.getByRole('button', { name: /^Inspect / }).first()
                await inspect.focus()
                const detail = page.getByRole('status', { name: 'Card information' })
                await detail.waitFor()
                if (await detail.locator('.sk-visual-details summary').count()) {
                    assert.ok(await detail.locator('[data-card-effects] .r1-effect-chip').count() > 0)
                    await detail.locator('.sk-visual-details summary').click()
                }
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
        await open('Legacy/Gameplay/Discard', 'Public cards', { width: 390, height: 844 }, async page => {
            await page.getByRole('button', { name: 'Inspect discarded Island' }).click()
            await page.getByRole('status', { name: 'Discarded card detail' }).waitFor()
            await page.getByRole('button', { name: 'Close discarded cards' }).click()
            assert.equal(await page.getByLabel('Discarded cards', { exact: true }).count(), 0)
        })
        await open('Legacy/Gameplay/Player HUD', 'Waiting viewer', { width: 320, height: 568 }, async page => {
            await page.getByRole('group', { name: /^Your resources:/ }).waitFor()
            assert.match(await page.getByRole('group', { name: /^Your resources:/ }).innerText(), /Waiting/)
        })
        for (const name of ['Round one', 'Fixed round one']) {
            for (const viewport of [
                { width: 320, height: 568 }, { width: 390, height: 844 },
                { width: 320, height: 460 }, { width: 780, height: 320 },
                { width: 768, height: 1024 }, { width: 1440, height: 900 },
            ]) {
                await open('Legacy/Gameplay/Turn Dock', name, viewport, async page => {
                    const dock = page.getByRole('group', { name: 'Player control dock' })
                    const resources = dock.getByRole('group', { name: /3 of 5 energy, 2 cards/ })
                    await resources.waitFor()
                    const cards = dock.getByRole('button', { name: 'Hide cards', exact: true })
                    const drop = dock.getByRole('button', { name: 'Drop In', exact: true })
                    await cards.waitFor()
                    assert.equal(await cards.getAttribute('aria-expanded'), 'true')
                    assert.equal(await drop.isDisabled(), true)
                    await dock.locator('.r1-drop-unavailable').waitFor()
                    assert.equal(await dock.locator('.r1-drop-unavailable').innerText(), 'Attacks unlock in round 2.')
                    await dock.locator('.r1-select-hex').waitFor()
                    await cards.click()
                    const show = dock.getByRole('button', { name: 'Show cards', exact: true })
                    assert.equal(await show.getAttribute('aria-expanded'), 'false')
                    await page.locator('.r1-hand').waitFor({ state: 'detached' })
                    await show.click()
                    await page.locator('.r1-hand').waitFor()
                    assert.equal(await cards.getAttribute('aria-expanded'), 'true')
                    const box = await dock.boundingBox()
                    assert.ok(box && box.x >= -1 && box.x + box.width <= viewport.width + 1, 'Dock must fit the viewport')
                    await dock.screenshot({ path: path.join(output, 'turn-dock-' + name.replaceAll(' ', '-') + '-' + viewport.width + 'x' + viewport.height + '.png') })
                })
            }
        }
        for (const name of ['Post movement / Dynamic', 'Post movement / Fixed']) {
            for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 720 }, { width: 1440, height: 900 }]) {
                await open('Legacy/Gameplay/Turn Dock', name, viewport, async page => {
                    const result = page.getByLabel('Drop In dice results')
                    await result.waitFor()
                    assert.equal(await result.locator('[data-role="attacker"] .r1-dice-role').innerText(), 'Attacker')
                    assert.equal(await result.locator('[data-role="defender"] .r1-dice-role').innerText(), 'Defender')
                    await page.getByRole('button', { name: 'Close dice result' }).click()
                    const dock = page.getByRole('group', { name: 'Player control dock' })
                    const row = dock.locator('.r1-turn-summary')
                    await row.getByRole('button', { name: 'End turn' }).waitFor()
                    await row.getByRole('button', { name: 'Reopen dice result' }).waitFor()
                    const boxes = await row.locator(':scope > button, :scope > .r1-turn-card > button').evaluateAll(buttons =>
                        buttons.filter(b => b.getClientRects().length).map(b => {
                            const r = b.getBoundingClientRect()
                            return { left: r.left, right: r.right, top: r.top, bottom: r.bottom }
                        }))
                    assert.equal(boxes.length, 4)
                    assert.ok(boxes.every(b => b.left >= -1 && b.right <= viewport.width + 1 &&
                        b.top >= -1 && b.bottom <= viewport.height + 1), 'Actions must remain inside viewport')
                    if (viewport.width >= 1280)
                        assert.ok(Math.max(...boxes.map(b => b.top)) - Math.min(...boxes.map(b => b.top)) < 2,
                            'Cards, Drop In, dice and End turn must share a desktop row')
                })
            }
        }
        await open('Legacy/Gameplay/Turn Dock', 'Waiting viewer', { width: 390, height: 844 }, async page => {
            const dock = page.getByRole('group', { name: 'Player control dock' })
            await dock.getByRole('group', { name: /3 of 5 energy, 2 cards/ }).waitFor()
            assert.match(await dock.innerText(), /Waiting/)
            assert.equal(await dock.getByRole('button', { name: 'Drop In', exact: true }).count(), 0)
            await dock.getByRole('button', { name: 'Show cards', exact: true }).click()
            await page.getByRole('group', { name: /Player \d+ hand/ }).waitFor()
        })
        for (const [name, edition, theme, waiting] of [
            ['Waiting for turn', 'dynamic', 'light', true],
            ['Waiting for turn', 'fixed', 'dark', true],
            ['Waiting for turn', 'classic', 'light', true],
            ['Opening phase (Classic)', 'classic', 'dark', false],
        ]) {
            await open('Components/Cards/Inspection', name, { width: 390, height: 844 }, async page => {
                if (waiting) {
                    await page.getByRole('button', { name: 'Show cards', exact: true }).click()
                }
                const inspect = page.getByRole('button', { name: /^Inspect / }).first()
                await inspect.focus()
                const detail = page.getByRole('status', { name: 'Card information' })
                await detail.waitFor()
                assert.equal(await page.locator('.sk-next-match').getAttribute('data-theme'), theme)
                assert.equal(await detail.evaluate(el => getComputedStyle(el).backgroundColor),
                    theme === 'dark' ? 'rgb(17, 51, 69)' : 'rgb(255, 255, 255)')
                if (await detail.locator('.sk-visual-details summary').count()) {
                    assert.ok(await detail.locator('[data-card-effects] .r1-effect-chip').count() > 0)
                    await detail.locator('.sk-visual-details summary').click()
                }
                assert.ok((await detail.locator('p').innerText()).trim().length > 0)
                assert.notEqual(await detail.locator('p').innerText(), 'No effect description available for this card.')
                await inspect.click()
                await detail.waitFor()
                assert.equal(await inspect.getAttribute('aria-pressed'), 'true')
                await assertThemeText(detail.locator('p'), theme === 'dark' ? 'rgb(17, 51, 69)' : 'rgb(255, 255, 255)')
                if (waiting) {
                    assert.match(await detail.innerText(), /Read only/)
                    const raised = theme === 'dark' ? 'rgb(25, 63, 80)' : 'rgb(237, 246, 245)'
                    await assertThemeText(detail.locator('small'), raised)
                    await assertThemeText(page.locator('.sk-viewer-hand > small'), raised)
                    assert.equal(await page.locator('.r1-player-badge[data-viewer="true"] .sk-energy-value').evaluate(el => getComputedStyle(el).color), theme === 'dark' ? 'rgb(242, 250, 249)' : 'rgb(18, 57, 74)')
                    assert.match(await page.locator('.sk-surfboard-outline').evaluate(el => getComputedStyle(el).fill), /url\(.*-rim/ )
                }
                await page.getByRole('button', { name: 'Close card information' }).click()
                await detail.waitFor({ state: 'detached' })
            }, { edition, theme })
        }
        for (const edition of ['dynamic', 'fixed']) {
            for (const viewport of [
                { width: 320, height: 460 }, { width: 780, height: 320 },
                { width: 1024, height: 500 }, { width: 1440, height: 900 }, { width: 1920, height: 1080 },
            ]) {
                await open('Components/Match/Surfboard HUD', 'Opening turn', viewport, async page => {
                    const dock = page.getByRole('group', { name: 'Player control dock' })
                    await dock.waitFor()
                    await assertSurfboardCore(dock)
                    const cards = dock.getByRole('button', { name: 'Hide cards', exact: true })
                    await cards.waitFor()
                    assert.equal(await cards.getAttribute('aria-expanded'), 'true')
                    assert.equal(await dock.getByRole('button', { name: 'Drop In', exact: true }).count(), 0)
                    assert.equal(await dock.locator('.r1-drop-unavailable').count(), 0)
                    const guidance = dock.locator('.r1-select-hex')
                    await guidance.waitFor()
                    await assertThemeText(guidance)
                    assert.equal(await guidance.locator('svg.r1-feedback-icon').count(), 1)
                    assert.equal(await guidance.locator('[data-icon="hex"]').count(), 1)
                    assert.equal(await guidance.locator('[data-icon="hex-range"]').count(), 0)
                    assert.equal(await guidance.locator('svg').evaluate(el => getComputedStyle(el).color), 'rgb(8, 113, 125)')
                    await assertMovementWood(guidance)
                    const hintBox = await guidance.boundingBox()
                    assert.equal(await guidance.evaluate(el => getComputedStyle(el).backgroundColor),
                        'rgb(255, 240, 204)', 'Guidance masks the decorative stringer')
                    const inventoryBox = await cards.boundingBox()
                    const deckBox = await dock.locator('.sk-surfboard-deck-slot').boundingBox()
                    const wing = dock.locator('.sk-surfboard-actions')
                    assert.ok(hintBox && inventoryBox && deckBox)
                    assert.ok(inventoryBox.x + inventoryBox.width <= hintBox.x + 2, 'Inventory is the tail, guidance follows')
                    assert.ok(hintBox.y >= deckBox.y && hintBox.y + hintBox.height <= deckBox.y + deckBox.height)
                    assert.ok(deckBox.width < 440 * deckScale(viewport), 'Opening deck uses content width even on desktop')
                    assert.ok(inventoryBox.height >= 48 * deckScale(viewport), 'Inventory follows responsive control density')
                    assert.ok(deckBox.height >= 72 * deckScale(viewport), 'Deck grows with its actual contents')
                    assert.equal(await dock.locator('.sk-surfboard-finish').count(), 0)
                    assert.equal(await wing.evaluate(el => getComputedStyle(el).backgroundColor), 'rgba(0, 0, 0, 0)')
                    await cards.click()
                    const show = dock.getByRole('button', { name: 'Show cards', exact: true })
                    assert.equal(await show.getAttribute('aria-expanded'), 'false')
                    await page.locator('.r1-hand').waitFor({ state: 'detached' })
                    await show.click()
                    await page.locator('.r1-hand').waitFor()
                    if (viewport.width >= 1200) await assertCenteredHand(page, dock, '.r1-hand')
                    assert.equal(await cards.getAttribute('aria-expanded'), 'true')
                    const box = await dock.boundingBox()
                    assert.ok(box && box.x >= -1 && box.x + box.width <= viewport.width + 1, 'Dock must fit the viewport')
                    await dock.screenshot({ path: path.join(output, 'current-turn-dock-' + edition + '-' + viewport.width + 'x' + viewport.height + '.png') })
                }, { edition, theme: edition === 'fixed' ? 'dark' : 'light' })
            }
        }
        for (const edition of ['dynamic', 'fixed']) {
            for (const [theme, viewport] of [
                ['light', { width: 390, height: 844 }], ['dark', { width: 390, height: 844 }],
                ['light', { width: 1440, height: 900 }], ['dark', { width: 1440, height: 900 }],
            ]) {
                await open('Components/Match/Surfboard HUD', 'Attack / before first roll (R1)', viewport, async page => {
                    const dock = page.getByRole('group', { name: 'Player control dock' })
                    await dock.getByRole('button', { name: 'Drop In', exact: true }).waitFor()
                    assert.equal(await dock.getByRole('button', { name: 'Dice result', exact: true }).count(), 0)
                    await dock.locator('.r1-select-hex').waitFor()
                    const tail = dock.locator('.sk-surfboard-tail-cap')
                    const attack = dock.locator('.sk-surfboard-command-cap[data-command="attack"]')
                    // Narrow layouts may legitimately fall back to individual controls.
                    if (viewport.width >= 600) await attack.waitFor({ state: 'attached' })
                    if (await attack.count()) {
                        assert.equal(await tail.getAttribute('data-band-end'), await attack.getAttribute('data-band-start'),
                            'Cards and Attack must share a seam when no Dice result exists')
                    }
                    assert.equal(await dock.locator('.sk-surfboard-command-cap[data-command="dice"]').count(), 0)
                    await dock.locator('.sk-surfboard-core').screenshot({ path: path.join(output, 'attack-before-dice-' + edition + '-' + theme + '-' + viewport.width + '.png'), animations: 'disabled' })
                }, { edition, theme })
                await open('Components/Match/Surfboard HUD', 'Post-movement decision (R1)', viewport, async page => {
                    const result = page.getByLabel('Drop In dice results')
                    await result.waitFor()
                    assert.equal(await result.locator('[data-role="attacker"] .r1-dice-role').innerText(), 'Attacker')
                    assert.equal(await result.locator('[data-role="defender"] .r1-dice-role').innerText(), 'Defender')
                    const dock = page.getByRole('group', { name: 'Player control dock' })
                    const before = await assertSurfboardCore(dock)
                    for (const meter of await result.locator('.sk-energy-meter').all()) {
                        const value = meter.locator('.sk-energy-value')
                        await assertThemeText(value)
                        assert.equal(await meter.evaluate(el => getComputedStyle(el).backgroundColor), 'rgba(0, 0, 0, 0)')
                        assert.equal(await value.evaluate(el => getComputedStyle(el).borderTopWidth), '0px')
                        assert.equal(await meter.locator('.sk-energy-segments').evaluate(el => getComputedStyle(el).borderTopWidth), '0px')
                    }
                    assert.ok(await dock.locator('.sk-surfboard-tray').isVisible())
                    assert.ok(await dock.locator('.sk-surfboard-tray').locator('[aria-label="Drop In dice results"]').count())
                    const dice = dock.getByRole('button', { name: 'Dice result', exact: true })
                    await dice.waitFor()
                    assert.equal(await dice.getAttribute('aria-expanded'), 'true')
                    assert.equal(await page.locator('.r1-hand').count(), 0)
                    await dice.click()
                    assert.equal(await result.isVisible(), true, 'An already open result stays open')
                    const trayBox = await dock.locator('.sk-surfboard-tray').boundingBox()
                    assert.ok(trayBox && Math.abs(trayBox.x + trayBox.width / 2 - before.x - before.width / 2) <= 3)
                    await dock.getByRole('button', { name: 'Show cards', exact: true }).click()
                    await page.locator('.r1-hand').waitFor()
                    await result.waitFor({ state: 'detached' })
                    await dice.click()
                    await result.waitFor()
                    await page.locator('.r1-hand').waitFor({ state: 'detached' })
                    await page.getByRole('button', { name: 'Close dice result' }).click()
                    await dock.locator('.sk-surfboard-tray').waitFor({ state: 'hidden' })
                    const after = await assertSurfboardCore(dock)
                    assert.ok(Math.abs(before.width - after.width) <= 2 && Math.abs(before.x - after.x) <= 2,
                        'Closing the dice tray preserves the deck width and horizontal anchor')
                    const row = dock.locator('.r1-turn-summary')
                    await dock.locator('.sk-surfboard-finish').getByRole('button', { name: 'End turn' }).waitFor()
                    await row.getByRole('button', { name: 'Dice result' }).waitFor()
                    const die = row.locator('.sk-surfboard-die img')
                    await die.evaluate(img => img.decode())
                    assert.ok(await die.evaluate(img => img.naturalWidth === 80 && img.naturalHeight === 85))
                    assert.ok(await dock.locator('.sk-surfboard-rim-depth').count())
                    assert.ok(await dock.locator('.sk-surfboard-panel-lip').count())
                    const boxes = await row.locator(':scope > button').evaluateAll(buttons =>
                        buttons.filter(b => b.getClientRects().length).map(b => {
                            const r = b.getBoundingClientRect()
                            return { left: r.left, right: r.right, top: r.top, bottom: r.bottom }
                        }))
                    assert.ok(boxes.length === 1 || boxes.length === 2)
                    const geometry = await row.locator(':scope > button').evaluateAll(nodes => nodes.map(node => {
                        const style = getComputedStyle(node)
                        return [node.offsetWidth, node.offsetHeight, style.borderRadius,
                            node.closest('.sk-surfboard-core').dataset.integratedCommands === 'true',
                            node.classList.contains('r1-drop-shortcut') ? 'attack' : 'dice']
                    }))
                    assert.ok(geometry.every(g => Math.abs(g[0] - (viewport.width >= 600 ? (g[4] === 'attack' ? 94 : 70) : 48) * deckScale(viewport)) <= .5 &&
                        g[1] === 48 * deckScale(viewport) &&
                        parseFloat(g[2]) === (g[3] ? 0 : 10 * deckScale(viewport))), JSON.stringify(geometry))
                    const drop = row.getByRole('button', { name: 'Drop In', exact: true })
                    if (await drop.count()) {
                        assert.equal(await drop.isEnabled(), true)
                        const art = drop.locator('img.sk-attack-command-art')
                        await art.evaluate(img => img.decode())
                        assert.ok(await art.evaluate(img => img.naturalWidth === 180 && img.naturalHeight === 120))
                        await dock.getByRole('button', { name: 'Show cards', exact: true }).click()
                        const hand = page.locator('.r1-hand')
                        await hand.waitFor()
                        const beforeAttack = await dock.locator('.sk-surfboard-deck-slot').boundingBox()
                        const face = dock.locator('.sk-surfboard-attack-face')
                        const integrated = await face.count() > 0
                        const diceFill = dock.locator('.sk-surfboard-command-cap[data-command="dice"] .sk-surfboard-command-fill')
                        const idleDiceFill = integrated ? await diceFill.evaluate(el => getComputedStyle(el).fill) : null
                        const idleFilter = integrated ? await face.evaluate(el => getComputedStyle(el).filter) : null
                        const slots = () => dock.locator('.sk-surfboard-core button').evaluateAll(nodes => nodes.map(node => node.className))
                        const previousSlots = await slots()
                        await dock.locator('.sk-surfboard-core').screenshot({path: path.join(output, 'attack-art-idle-' + edition + '-' + theme + '-' + viewport.width + 'x' + viewport.height + '.png'), animations: 'disabled'})
                        await drop.focus()
                        if (integrated) {
                            assert.equal(await drop.evaluate(el => getComputedStyle(el).outlineStyle), 'none')
                            assert.ok(await face.locator('.sk-surfboard-attack-bevel').evaluate(el => getComputedStyle(el).stroke !== 'none'))
                        }
                        await drop.click()
                        await page.getByText('Choose an opponent', {exact: true}).waitFor()
                        await hand.waitFor({state: 'detached'})
                        assert.equal(await result.count(), 0)
                        assert.deepEqual(await slots(), previousSlots)
                        assert.equal(await dock.getByRole('button', { name: 'Show cards', exact: true }).getAttribute('aria-expanded'), 'false')
                        assert.equal(await drop.getAttribute('aria-pressed'), 'true')
                        if (integrated) {
                            await page.waitForFunction(previous => getComputedStyle(document.querySelector('.sk-surfboard-attack-face')).filter !== previous, idleFilter)
                            assert.ok(await face.locator('.sk-surfboard-attack-bevel').count())
                        }
                        assert.equal(await dice.isDisabled(), true)
                        assert.equal(await dock.getByRole('button', { name: 'End turn' }).isDisabled(), true)
                        if (integrated) {
                            assert.equal(await diceFill.evaluate(el => getComputedStyle(el).fill), idleDiceFill, 'Disabled dice retains turquoise material')
                            assert.equal(await drop.evaluate(el => getComputedStyle(el).outlineStyle), 'none')
                            const aligned = await die.evaluate(el => {
                                const a = el.getBoundingClientRect(), b = el.closest('button').getBoundingClientRect()
                                return a.left + a.width / 2 > b.left + b.width / 2 && a.right <= b.right + 1
                            })
                            assert.ok(aligned, 'Dice is optically shifted right within its control')
                        }
                        const during = await dock.locator('.sk-surfboard-deck-slot').boundingBox()
                        assert.ok(Math.abs(beforeAttack.width - during.width) <= 2 && Math.abs(beforeAttack.height - during.height) <= 2, 'Attack selection preserves board dimensions')
                        await assertSurfboardCore(dock)
                        await dock.screenshot({path: path.join(output, 'attack-art-selected-' + edition + '-' + theme + '-' + viewport.width + 'x' + viewport.height + '.png'), animations: 'disabled'})
                        await page.getByRole('button', { name: 'Close attack selection' }).click()
                        assert.equal(await hand.count(), 0)
                        assert.equal(await drop.getAttribute('aria-pressed'), 'false')
                        assert.equal(await dice.isEnabled(), true)
                        assert.deepEqual(await slots(), previousSlots)
                        await dice.click()
                        await result.waitFor()
                        await drop.click()
                        await page.getByText('Choose an opponent', {exact: true}).waitFor()
                        await result.waitFor({state: 'detached'})
                        assert.equal(await hand.count(), 0)
                        assert.deepEqual(await slots(), previousSlots)
                        await page.getByRole('button', { name: 'Close attack selection' }).click()
                        assert.equal(await result.count(), 0)
                        assert.equal(await dice.isEnabled(), true)
                    }
                    if (viewport.width >= 1200) {
                        await dock.locator('.sk-surfboard-command-cap[data-command="dice"]').waitFor({ state: 'attached' })
                        assert.equal(await dock.locator('.sk-surfboard-command-cap[data-command="attack"]').count(), await drop.count())
                        if (await drop.count()) {
                            const diceBox = await dice.boundingBox(), attackBox = await drop.boundingBox()
                            assert.ok(diceBox.x < attackBox.x && attackBox.width > diceBox.width, 'Dice precedes the wider illustrated Attack band')
                        }
                        const commandHeight = await dice.evaluate(el => el.offsetHeight)
                        assert.equal(commandHeight, await dock.locator('.sk-surfboard-finish button').evaluate(el => el.offsetHeight))
                    }
                    await dock.screenshot({path: path.join(output, 'surfboard-integrated-commands-' + edition + '-' + theme + '-' + viewport.width + 'x' + viewport.height + '.png'), animations: 'disabled'})
                    assert.ok(boxes.every(b => b.left >= -1 && b.right <= viewport.width + 1 &&
                        b.top >= -1 && b.bottom <= viewport.height + 1), 'Actions must remain inside viewport')
                    if (viewport.width >= 1200 && viewport.height >= 651) {
                        const hand = await dock.locator('.sk-surfboard-inventory button.r1-hand-toggle').boundingBox()
                        const endTurn = await dock.locator('.sk-surfboard-finish').getByRole('button', { name: 'End turn' }).boundingBox()
                        assert.ok(hand && endTurn && hand.x + hand.width <= endTurn.x + 2 &&
                            endTurn.y >= after.y && endTurn.y + endTurn.height <= after.y + after.height,
                            'Inventory stays left and end turn stays at the nose')
                        assert.ok(Math.abs(hand.y + hand.height / 2 - endTurn.y - endTurn.height / 2) <= 3,
                            'Cards and the action row share the horizontal axis')
                        const finish = dock.locator('.sk-surfboard-finish').getByRole('button', { name: 'End turn' })
                        assert.equal(await finish.innerText(), '')
                        assert.equal(await finish.evaluate(el => getComputedStyle(el).boxShadow), 'none')
                        assert.ok(await finish.locator('svg').evaluate(el => {
                            const a = el.getBoundingClientRect(), b = el.closest('button').getBoundingClientRect()
                            return a.x + a.width / 2 > b.x + b.width / 2 && a.right <= b.right + 1
                        }))
                        await finish.focus()
                        assert.equal(await finish.evaluate(el => getComputedStyle(el).outlineStyle), 'none')
                    }
                }, { edition, theme })
            }
        }
        for (const theme of ['light', 'dark']) {
            for (const [name, selected] of [['Commands / interactive states (R1)', false], ['Commands / attack selected (R1)', true]]) {
                await open('Components/Match/Surfboard HUD', name, { width: 1440, height: 900 }, async page => {
                    const dock = page.getByRole('group', { name: 'Player control dock' })
                    const attack = dock.getByRole('button', { name: 'Drop In', exact: true })
                    const dice = dock.getByRole('button', { name: 'Dice result', exact: true })
                    const finish = dock.getByRole('button', { name: 'End turn' })
                    await attack.waitFor()
                    assert.equal(await attack.getAttribute('aria-pressed'), String(selected))
                    assert.equal(await dice.isDisabled(), selected)
                    assert.equal(await finish.isDisabled(), selected)
                    for (const kind of ['dice', 'nose', 'attack', 'tail']) {
                        const filter = await dock.locator('[data-command="' + kind + '"]').evaluate(el => getComputedStyle(el).filter)
                        assert.equal(filter.includes('grayscale(1)'), selected && ['dice', 'nose'].includes(kind), 'Gray only unavailable commands: ' + kind)
                    }
                    assert.equal(await dock.locator('.sk-surfboard-die-pips ellipse').count(), 3)
                    await assertSurfboardCore(dock)
                    const cap = dock.locator('.sk-surfboard-attack-cap')
                    const socket = dock.locator('.sk-surfboard-attack-socket')
                    const deck = dock.locator('.sk-surfboard-core')
                    await cap.waitFor()
                    assert.equal(await socket.count(), 1)
                    const offset = () => cap.evaluate(el => new DOMMatrix(getComputedStyle(el).transform).m42)
                    await page.waitForFunction(wanted => {
                        const el = document.querySelector('.sk-surfboard-attack-cap')
                        return el && Math.abs(new DOMMatrix(getComputedStyle(el).transform).m42 - wanted) < .1
                    }, selected ? 5 * deckScale({ width: 1440, height: 900 }) : 0)
                    assert.ok(selected ? await offset() > 2 : Math.abs(await offset()) < .1)
                    const bounds = await deck.boundingBox()
                    for (const kind of ['tail', 'dice', 'nose']) {
                        const panel = deck.locator('[data-command="' + kind + '"] .sk-surfboard-panel-keycap')
                        assert.equal(await panel.count(), 1, 'Shared tactile surface: ' + kind)
                    }
                    if (!selected) {
                        const inventory = dock.getByRole('button', { name: 'Show cards', exact: true })
                        const waitForPanel = (kind, pressed) => page.waitForFunction(({ kind, pressed }) => {
                            const panel = document.querySelector('[data-command="' + kind + '"] .sk-surfboard-panel-keycap')
                            return panel && (pressed ? new DOMMatrix(getComputedStyle(panel).transform).m42 > 1 : Math.abs(new DOMMatrix(getComputedStyle(panel).transform).m42) < .1)
                        }, { kind, pressed })
                        // Real disclosure controls, no duplicate visual fixture.
                        await inventory.click()
                        await waitForPanel('tail', true)
                        await deck.screenshot({path: path.join(output, 'inventory-raised-open-' + theme + '.png'), animations: 'disabled'})
                        await dock.getByRole('button', { name: 'Hide cards', exact: true }).click()
                        await waitForPanel('tail', false)
                        await dice.click()
                        await waitForPanel('dice', true)
                        await deck.screenshot({path: path.join(output, 'dice-raised-open-' + theme + '.png'), animations: 'disabled'})
                        await page.getByRole('button', { name: 'Close dice result', exact: true }).click()
                        await waitForPanel('dice', false)
                        await finish.hover()
                        await page.mouse.down()
                        await waitForPanel('nose', true)
                        await page.waitForFunction(() => Number(getComputedStyle(document.querySelector('[data-command="nose"] .sk-surfboard-command-recess')).opacity) === 1)
                        assert.equal(await deck.locator('[data-command="tail"] .sk-surfboard-command-recess').evaluate(el => Number(getComputedStyle(el).opacity)), 0, 'Pressing finish does not depress inventory')
                        await deck.screenshot({path: path.join(output, 'finish-pressed-' + theme + '.png'), animations: 'disabled'})
                        // Move off before release; do not invoke the finish action.
                        await page.mouse.move(0, 0)
                        await page.mouse.up()
                        await waitForPanel('nose', false)
                        await cap.locator('.sk-surfboard-attack-bevel').evaluate(el => {
                            if (parseFloat(getComputedStyle(el).strokeWidth) < 4) throw Error('Raised cap requires a visible bevel')
                        })
                        await deck.screenshot({path: path.join(output, 'attack-raised-' + theme + '.png'), animations: 'disabled'})
                        await attack.hover()
                        await page.waitForFunction(() => getComputedStyle(document.querySelector('.sk-surfboard-attack-face')).filter.includes('1.09'))
                        await deck.screenshot({path: path.join(output, 'attack-hover-' + theme + '.png'), animations: 'disabled'})
                        await attack.focus()
                        assert.equal(await attack.evaluate(el => getComputedStyle(el).outlineStyle), 'none')
                        await page.mouse.down()
                        await page.waitForFunction(() => new DOMMatrix(getComputedStyle(document.querySelector('.sk-surfboard-attack-cap')).transform).m42 > 2)
                        await deck.screenshot({path: path.join(output, 'attack-pressed-' + theme + '.png'), animations: 'disabled'})
                        await page.mouse.up()
                        await page.getByText('Choose an opponent', { exact: true }).waitFor()
                        assert.equal(await dice.isDisabled(), true)
                        await page.waitForFunction(() => new DOMMatrix(getComputedStyle(document.querySelector('.sk-surfboard-attack-cap')).transform).m42 > 2)
                        const after = await deck.boundingBox()
                        assert.ok(Math.abs(after.width - bounds.width) <= 2 && Math.abs(after.height - bounds.height) <= 2, 'Keycap depression never changes deck layout')
                    }
                    await deck.screenshot({path: path.join(output, 'attack-selected-' + theme + '-' + selected + '.png'), animations: 'disabled'})
                }, { theme, edition: 'dynamic' })
            }
        }
        for (const [theme, edition, viewport] of [
            ['light', 'dynamic', {width: 1440, height: 900}],
            ['dark', 'fixed', {width: 1440, height: 900}],
        ]) {
            await open('Components/Match/Surfboard HUD', 'Commands / state gallery (R1)', viewport, async page => {
                const gallery = page.locator('.sk-command-state-gallery')
                const rows = gallery.locator('.sk-command-state-row')
                assert.deepEqual(await rows.evaluateAll(nodes => nodes.map(n => n.dataset.galleryState)), ['normal', 'hover', 'pressed', 'disabled', 'focus'])
                for (const state of ['normal', 'hover', 'pressed', 'disabled', 'focus']) {
                    const row = gallery.locator('[data-gallery-state="' + state + '"]')
                    const primary = row.locator('fieldset').first()
                    const recovery = row.locator('fieldset').last()
                    await primary.locator('.sk-surfboard-attack-fill').waitFor()
                    const geometry = await primary.locator('.sk-surfboard-core').boundingBox()
                    assert.ok(geometry && geometry.x >= -1 && geometry.x + geometry.width <= viewport.width + 1)
                    const controls = primary.locator('button.r1-hand-toggle, button.r1-drop-shortcut, button.r1-reopen-dice, .sk-surfboard-finish > button')
                    assert.equal(await controls.count(), 4)
                    assert.equal(await recovery.locator('.r1-recovery-actions > button').count(), 2)
                    assert.ok(await row.locator('fieldset').evaluateAll(nodes => nodes.every(n => n.inert && n.disabled === (n.dataset.commandReviewState === 'disabled'))))
                    assert.ok(await controls.evaluateAll((nodes, disabled) => nodes.every(n => n.matches(':disabled') === disabled), state === 'disabled'))
                    const displacement = await primary.locator('.sk-surfboard-attack-cap').evaluate(el => new DOMMatrix(getComputedStyle(el).transform).m42)
                    assert.ok(state === 'pressed' ? displacement > 2 : Math.abs(displacement) < .1)
                    const panels = await primary.locator('.sk-surfboard-panel-keycap').evaluateAll(nodes => nodes.map(el => new DOMMatrix(getComputedStyle(el).transform).m42))
                    assert.ok(panels.length === 3 && panels.every(v => state === 'pressed' ? v >= 5 : Math.abs(v) < .1))
                    const cavities = await primary.locator('.sk-surfboard-command-recess').evaluateAll(nodes => nodes.map(el => Number(getComputedStyle(el).opacity)))
                    assert.equal(cavities.length, 4)
                    assert.ok(cavities.every(v => v === (state === 'pressed' ? 1 : 0)), 'Only the depressed faces show the stationary cavity')
                    await recovery.locator('.sk-surfboard-recovery-fill').first().waitFor({state: 'attached'})
                    const recoveryFaces = await recovery.locator('.sk-surfboard-command-cap[data-command^="recovery-"] .sk-surfboard-command-recess').evaluateAll(nodes => nodes.map(el => Number(getComputedStyle(el).opacity)))
                    assert.equal(recoveryFaces.length, 2)
                    assert.ok(recoveryFaces.every(v => v === (state === 'pressed' ? 1 : 0)), 'Recovery keeps visible cavity shading')
                    assert.ok(await recovery.locator('.sk-surfboard-command-cap[data-command^="recovery-"] .sk-surfboard-panel-keycap').evaluateAll(nodes => nodes.every(node =>
                        new DOMMatrix(getComputedStyle(node).transform).m42 === 0 &&
                        !node.firstElementChild.hasAttribute('transform') &&
                        node.querySelectorAll('.sk-surfboard-panel-lip').length === 1)),
                    'Recovery has no inset horizontal lip or translating artwork')
                    assert.ok(await recovery.locator('.r1-recovery-actions > button').evaluateAll(nodes => nodes.every(node => {
                        const bounds = node.getBoundingClientRect()
                        const footer = node.querySelector('.sk-compact-card-footer')
                        const children = [footer, ...footer.querySelectorAll('svg')]
                        return children.every(child => {
                            const box = child.getBoundingClientRect()
                            return box.width > 0 && box.height > 0 && box.top >= bounds.top &&
                                box.bottom <= bounds.bottom && box.left >= bounds.left && box.right <= bounds.right
                        }) && getComputedStyle(footer).translate === 'none'
                    })), 'Energy stays inside both recovery buttons in every review state')
                    assert.ok(state !== 'pressed' || displacement >= 5, 'Attack cap has visible travel')
                    if (state === 'hover') assert.ok((await primary.locator('.sk-surfboard-attack-face').evaluate(el => getComputedStyle(el).filter)).includes('1.09'))
                    if (state === 'focus') assert.equal(await primary.locator('.sk-surfboard-attack-focus').evaluate(el => getComputedStyle(el).stroke), 'rgb(255, 243, 204)')
                    const bandFilters = await primary.locator('.sk-surfboard-tail-cap, .sk-surfboard-command-cap, .sk-surfboard-nose-cap').evaluateAll(nodes => nodes.map(el => getComputedStyle(el).filter))
                    assert.equal(bandFilters.length, 4)
                    assert.ok(bandFilters.every(filter => filter.includes('grayscale(1)') === (state === 'disabled')), 'Only disabled command bands become neutral gray')
                    const recoveryFilters = await recovery.locator('.r1-recovery-actions > button').evaluateAll(nodes => nodes.map(el => getComputedStyle(el).filter))
                    assert.ok(recoveryFilters.every(filter => filter.includes('grayscale(1)') === (state === 'disabled')), 'Recovery follows the same disabled treatment')
                    if (state === 'disabled') assert.match(await primary.locator('.sk-surfboard-attack-face').evaluate(el => getComputedStyle(el).filter), /grayscale\(1\)/)
                    assert.equal(await primary.locator('.sk-surfboard-finish > button').evaluate(el => getComputedStyle(el).color), state === 'disabled' ? 'rgb(104, 113, 110)' : 'rgb(21, 92, 64)')
                }
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
                await page.screenshot({path: path.join(output, 'command-state-gallery-' + theme + '.png'), fullPage: true})
            }, {theme, edition})
        }
        for (const [theme, edition] of [['light', 'dynamic'], ['dark', 'fixed']]) {
            for (const [name, label] of [['Current / first step (R1)', 'Choose first hex · 1/2'], ['Current / second step (R1)', 'Choose final hex · 2/2']]) {
                await open('Components/Match/Surfboard HUD', name, { width: 390, height: 844 }, async page => {
                    const hint = page.locator('.r1-select-hex')
                    await hint.waitFor()
                    assert.equal(await hint.innerText(), label)
                    assert.equal(await hint.getAttribute('data-required'), 'true')
                    assert.equal(await hint.evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(255, 218, 145)')
                    await assertMovementWood(hint)
                    assert.equal(await hint.evaluate(el => getComputedStyle(el).borderTopColor), 'rgb(181, 122, 50)')
                    await assertThemeText(hint)
                    assert.equal(await hint.locator('svg').evaluate(el => getComputedStyle(el).color), 'rgb(133, 80, 22)')
                }, { theme, edition })
            }
        }
        await open('Components/Match/Surfboard HUD', 'Waiting viewer', { width: 390, height: 844 }, async page => {
            const dock = page.getByRole('group', { name: 'Player control dock' })
            await dock.waitFor()
            assert.equal(await dock.locator('.sk-surfboard-core').getAttribute('data-compact'), 'true')
            assert.equal(await dock.getByRole('button', { name: 'Drop In', exact: true }).count(), 0)
            await dock.getByRole('button', { name: 'Show cards', exact: true }).click()
            await page.getByRole('group', { name: /Player \d+ hand/ }).waitFor()
        }, { theme: 'dark' })
        // Review the same personal resource composition across modes, themes
        // and viewport classes. Hand disclosure must not alter viewer identity.
        for (const [edition, theme, viewport] of [
            ['dynamic', 'light', { width: 1440, height: 900 }],
            ['fixed', 'dark', { width: 320, height: 460 }],
            ['classic', 'light', { width: 390, height: 844 }],
            ['dynamic', 'dark', { width: 780, height: 320 }],
        ]) {
            await open('Components/Match/Surfboard HUD', 'Waiting viewer', viewport, async page => {
                const dock = page.getByRole('group', { name: 'Player control dock' })
                await dock.waitFor()
                assert.equal(await dock.locator('.sk-surfboard-core').getAttribute('data-compact'), 'true')
                assert.equal(await dock.locator('.sk-surfboard-actions').count(), 0)
                const card = dock.getByRole('button', { name: 'Show cards', exact: true })
                const art = card.locator('.sk-hand-inventory-art')
                await art.waitFor()
                await art.evaluate(img => img.decode())
                assert.ok(await art.evaluate(img => img.complete && img.naturalWidth > 0 && img.getAttribute('src').includes('cardback')))
                const cardBounds = await card.boundingBox()
                assert.ok(cardBounds && cardBounds.height >= 44)
                await assertSurfboardCore(dock)
                const core = dock.locator('.sk-surfboard-core')
                const rail = core.locator('.sk-surfboard-rail')
                const railBefore = await rail.getAttribute('d')
                await core.screenshot({path: path.join(output, 'inventory-restored-idle-' + edition + '-' + theme + '-' + viewport.width + '.png'), animations: 'disabled'})
                await card.click()
                await page.waitForFunction(() => new DOMMatrix(getComputedStyle(document.querySelector('.sk-surfboard-tail-cap .sk-surfboard-panel-keycap')).transform).m42 > 1)
                assert.equal(await rail.getAttribute('d'), railBefore, 'Inventory disclosure does not change the rail')
                await core.screenshot({path: path.join(output, 'inventory-restored-open-' + edition + '-' + theme + '-' + viewport.width + '.png'), animations: 'disabled'})
                const hand = page.getByRole('group', { name: /Player \d+ hand/ })
                await hand.waitFor()
                const identity = await hand.getAttribute('aria-label')
                assert.ok(identity)
                await dock.getByRole('button', { name: 'Hide cards', exact: true }).click()
                await hand.waitFor({ state: 'detached' })
                await card.click()
                await hand.waitFor()
                assert.equal(await hand.getAttribute('aria-label'), identity)
                await dock.getByRole('button', { name: 'Hide cards', exact: true }).click()
                await hand.waitFor({ state: 'detached' })
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
            }, { edition, theme })
        }
        for (const [name, edition, theme, viewport] of [
            ['Waiting / hand open', 'dynamic', 'light', { width: 1440, height: 900 }],
            ['Waiting / card detail', 'classic', 'dark', { width: 390, height: 844 }],
            ['Active / hand collapsed (R1)', 'fixed', 'dark', { width: 1440, height: 900 }],
        ]) {
            await open('Components/Match/Surfboard HUD', name, viewport, async page => {
                const dock = page.getByRole('group', { name: 'Player control dock' })
                if (name.startsWith('Waiting')) {
                    const toggle = dock.getByRole('button', { name: 'Hide cards', exact: true })
                    await toggle.waitFor()
                    assert.equal(await toggle.getAttribute('title'), null, 'Open waiting inventory has no native overlay')
                    await page.getByRole('group', { name: /Player \d+ hand/ }).waitFor()
                    if (name.includes('detail')) await page.getByRole('status', { name: 'Card information' }).waitFor()
                    const notice = page.locator('.sk-viewer-hand > small')
                    await notice.waitFor()
                    const noticeBox = await notice.boundingBox()
                    const cardsBox = await page.locator('.sk-viewer-hand-cards').boundingBox()
                    assert.ok(noticeBox && cardsBox && noticeBox.y + noticeBox.height <= cardsBox.y + 1,
                        'Waiting notice belongs above the cards, not between cards and inventory')
                    assert.ok(noticeBox.x >= 0 && noticeBox.x + noticeBox.width <= viewport.width + 1)
                    if (viewport.width >= 1200) await assertCenteredHand(page, dock, '.sk-viewer-hand-cards')
                    await page.screenshot({path: path.join(output, 'waiting-hand-visual-' + edition + '-' + theme + '-' + viewport.width + '.png'), animations: 'disabled'})
                } else {
                    await dock.getByRole('button', { name: 'Show cards', exact: true }).waitFor()
                    await page.locator('.r1-hand').waitFor({ state: 'detached' })
                }
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
            }, { edition, theme })
        }
        for (const [edition, theme, name] of [
            ['dynamic', 'light', 'Empty hand'], ['fixed', 'dark', 'Empty hand'],
            ['dynamic', 'dark', 'Waiting / empty hand'], ['classic', 'light', 'Waiting / empty hand'],
        ]) {
            await open('Components/Match/Surfboard HUD', name, { width: 1440, height: 900 }, async page => {
                const dock = page.getByRole('group', { name: 'Player control dock' })
                const toggle = dock.getByRole('button', { name: 'Show cards', exact: true })
                await toggle.waitFor()
                assert.equal(await toggle.isDisabled(), true)
                assert.equal(await toggle.getAttribute('aria-expanded'), 'false')
                assert.equal(await toggle.locator('.r1-hand-count').innerText(), '0')
                assert.equal(await page.locator('.r1-hand, .sk-viewer-hand').count(), 0)
                await assertSurfboardCore(dock)
            }, { edition, theme })
        }
        // A five-card fan must not scroll merely because its outer cards rotate.
        for (const edition of ['dynamic', 'fixed']) {
            for (const viewport of [{ width: 320, height: 844 }, { width: 1440, height: 900 }, { width: 1920, height: 1080 }]) {
                await open('Components/Match/Surfboard HUD', 'Full hand', viewport, async page => {
                    const dock = page.getByRole('group', { name: 'Player control dock' })
                    const hand = page.locator('.r1-hand')
                    await hand.waitFor()
                    await hand.locator('img').evaluateAll(nodes => Promise.all(nodes.map(img => img.decode())))
                    assert.equal(await hand.locator('.r1-card-view').count(), 5)
                    const geometry = await hand.evaluate(el => ({
                        client: el.clientWidth, scroll: el.scrollWidth,
                        cards: [...el.querySelectorAll('.r1-card-view')].map(card => {
                            const r = card.getBoundingClientRect(), row = el.getBoundingClientRect()
                            return { width: card.offsetWidth, height: card.offsetHeight,
                                visible: r.left >= row.left - 1 && r.right <= row.right + 1 &&
                                    r.top >= row.top - 1 && r.bottom <= row.bottom + 1 }
                        }),
                    }))
                    assert.ok(geometry.cards.every(card => Math.abs(card.width / card.height - 5 / 7) < .02))
                    if (viewport.width >= 1440) {
                        assert.ok(geometry.scroll <= geometry.client + 1, JSON.stringify(geometry))
                        assert.ok(geometry.cards.every(card => card.visible && card.width === 112 * deckScale(viewport)), JSON.stringify(geometry))
                        await assertCenteredHand(page, dock, '.r1-hand')
                    } else {
                        assert.ok(geometry.scroll > geometry.client, 'Narrow hand keeps genuine horizontal scrolling')
                        await hand.evaluate(el => { el.scrollLeft = el.scrollWidth })
                        assert.ok(await hand.evaluate(el => el.scrollLeft > 0 &&
                            el.lastElementChild.getBoundingClientRect().right <= el.getBoundingClientRect().right + 1))
                    }
                    await hand.screenshot({path: path.join(output, 'surfboard-full-hand-' + edition + '-' + viewport.width + 'x' + viewport.height + '.png'), animations: 'disabled'})
                }, { edition, theme: edition === 'fixed' ? 'dark' : 'light' })
            }
        }
        for (const [edition, theme, viewport] of [
            ['dynamic', 'light', { width: 1440, height: 900 }],
            ['fixed', 'dark', { width: 320, height: 460 }],
            ['fixed', 'dark', { width: 1920, height: 1080 }],
        ]) {
            await open('Components/Match/Surfboard HUD', 'Recovery (R1)', viewport, async page => {
                const dock = page.getByRole('group', { name: 'Player control dock' })
                const recovery = dock.getByRole('group', { name: 'Recovery options' })
                await recovery.getByRole('button', { name: 'Recover free (1 energy)' }).waitFor()
                assert.equal(await recovery.getByRole('button', { name: 'Recover free (1 energy)' }).isEnabled(), true)
                const lifeguard = recovery.getByRole('button', { name: 'Use Lifeguard float (3 energy)' })
                await lifeguard.waitFor()
                const art = lifeguard.locator('img.r1-card-thumbnail')
                await art.waitFor()
                assert.ok(await art.evaluate(img => img.complete && img.naturalWidth > 0 && img.src.includes('lifeguardfloat')))
                const chip = lifeguard.locator('.sk-recovery-energy')
                assert.equal(await chip.innerText(), '')
                assert.equal(await chip.locator('svg').count(), 3)
                await assertThemeText(chip)
                const free = recovery.getByRole('button', { name: 'Recover free (1 energy)' })
                assert.equal(await free.getAttribute('data-recovery-source'), 'free')
                assert.equal(await lifeguard.getAttribute('data-recovery-source'), 'card')
                assert.equal(await free.getAttribute('data-card-variant'), 'compact')
                assert.equal(await lifeguard.getAttribute('data-card-variant'), 'compact')
                assert.ok(await free.locator('img').evaluate(img => img.complete && img.naturalWidth > 0 && img.src.includes('recovery')))
                assert.equal(await free.locator('.sk-recovery-energy').innerText(), '')
                assert.equal(await free.locator('.sk-recovery-energy svg').count(), 1)
                const integrated = await dock.locator('.sk-surfboard-core').getAttribute('data-integrated-commands') === 'true'
                if (viewport.width >= 1200) assert.ok(integrated)
                if (integrated) {
                    const caps = dock.locator('.sk-surfboard-command-cap[data-command^="recovery-"]')
                    assert.equal(await caps.count(), 2)
                    assert.equal(await dock.locator('.sk-surfboard-recovery-tip').count(), 1)
                    for (const option of [free, lifeguard]) {
                        const source = await option.getAttribute('data-recovery-source')
                        const face = dock.locator(`.sk-surfboard-command-cap[data-command="recovery-${source}"] image.sk-surfboard-recovery-fill`)
                        assert.equal(await face.getAttribute('href'), await option.locator('img').getAttribute('src'))
                        assert.equal(await option.evaluate(el => getComputedStyle(el).backgroundColor), 'rgba(0, 0, 0, 0)')
                    }
                }
                for (const option of [free, lifeguard]) {
                    const illustration = option.locator('.sk-recovery-art')
                    const footer = option.locator('.sk-compact-card-footer')
                    assert.equal(await option.getAttribute('data-energy-placement'), 'bottom')
                    assert.equal(await option.locator('.sk-compact-card-header').count(), 0)
                    const effect = option.locator('.sk-recovery-energy')
                    await assertThemeText(effect)
                    const bounds = await option.boundingBox()
                    const imageBox = await illustration.boundingBox()
                    const footerBox = await footer.boundingBox()
                    const effectBox = await effect.boundingBox()
                    const symbolBox = await option.locator('.sk-card-family').boundingBox()
                    for (const box of [imageBox, footerBox, effectBox, symbolBox]) {
                        assert.ok(box && bounds && box.x >= bounds.x && box.y >= bounds.y &&
                            box.x + box.width <= bounds.x + bounds.width && box.y + box.height <= bounds.y + bounds.height,
                            'Recovery artwork, family and contextual effect fit the command')
                    }
                    assert.ok(imageBox.y + imageBox.height <= footerBox.y, 'Energy footer stays below the artwork')
                    assert.ok(symbolBox.y + symbolBox.height <= footerBox.y, 'Family symbol does not overlap energy')
                    assert.ok(imageBox.width >= bounds.width - 6 * deckScale(viewport) - 1 && footerBox.width < imageBox.width &&
                        footerBox.width <= bounds.width * .77 && Math.abs(footerBox.x + footerBox.width / 2 - bounds.x - bounds.width / 2) <= 1,
                        'Energy capsule is narrower and individually centered')
                    const bolts = await effect.locator('svg').evaluateAll(nodes => nodes.map(node => {
                        const {left, right, width} = node.getBoundingClientRect()
                        return {left, right, width}
                    }))
                    assert.ok(bolts.every((bolt, i) => bolt.width > 0 && bolt.left >= footerBox.x && bolt.right <= footerBox.x + footerBox.width && (!i || bolt.left > bolts[i-1].right)), 'Energy bolts are separated and contained')
                    assert.ok(Math.abs((imageBox.y + footerBox.y + footerBox.height) / 2 - (bounds.y + bounds.height / 2)) <= 2,
                        'The complete recovery stack is vertically centered')
                }
                // Exercise native pointer states as well as the forced review gallery.
                // Release outside the button so no recovery action is dispatched.
                for (const option of [free, lifeguard]) {
                    const snapshot = () => option.evaluate(node => {
                        const frame = node.getBoundingClientRect()
                        const footer = node.querySelector('.sk-compact-card-footer')
                        return [node, footer, ...footer.querySelectorAll('svg')].map(child => {
                            const box = child.getBoundingClientRect()
                            return [box.x - frame.x, box.y - frame.y, box.width, box.height]
                        })
                    })
                    const initial = await snapshot()
                    await option.hover()
                    assert.deepEqual(await snapshot(), initial, 'Recovery hover does not move energy')
                    await page.mouse.down()
                    try {
                        assert.ok(await option.evaluate(node => node.matches(':active')))
                        const source = await option.getAttribute('data-recovery-source')
                        if (integrated) {
                            const recess = dock.locator(`.sk-surfboard-command-cap[data-command="recovery-${source}"] .sk-surfboard-command-recess`)
                            await page.waitForFunction(source => Number(getComputedStyle(document.querySelector(`.sk-surfboard-command-cap[data-command="recovery-${source}"] .sk-surfboard-command-recess`)).opacity) === 1, source)
                            assert.equal(await recess.evaluate(el => getComputedStyle(el).opacity), '1')
                        } else {
                            await page.waitForFunction(source => Number(getComputedStyle(document.querySelector(`button[data-recovery-source="${source}"]`), '::after').opacity) === 1, source)
                        }
                        assert.deepEqual(await snapshot(), initial, 'Press leaves all recovery energy geometry unchanged')
                        await dock.screenshot({path: path.join(output, 'recovery-pressed-' + source + '-' + edition + '-' + theme + '-' + viewport.width + '.png')})
                    } finally {
                        await page.mouse.move(0, 0)
                        await page.mouse.up()
                    }
                    assert.deepEqual(await snapshot(), initial, 'Release restores the same geometry')
                }
                const freeFooter = await free.locator('.sk-compact-card-footer').boundingBox()
                const cardFooter = await lifeguard.locator('.sk-compact-card-footer').boundingBox()
                assert.ok(Math.abs(freeFooter.width - cardFooter.width) <= 1, 'Recovery capsules share width')
                assert.ok(freeFooter.x + freeFooter.width <= cardFooter.x || cardFooter.x + cardFooter.width <= freeFooter.x || freeFooter.y + freeFooter.height <= cardFooter.y || cardFooter.y + cardFooter.height <= freeFooter.y, 'Recovery capsules never overlap')
                const geometry = await recovery.locator(':scope > button').evaluateAll(nodes => nodes.map(node => {
                    const style = getComputedStyle(node)
                    return [node.offsetWidth, node.offsetHeight, style.borderRadius]
                }))
                assert.ok(geometry.every(g => g[0] === 48 * deckScale(viewport) && g[1] === 48 * deckScale(viewport) && parseFloat(g[2]) === (integrated ? 0 : 10 * deckScale(viewport))), JSON.stringify(geometry))
                assert.equal(await dock.locator('.sk-surfboard-finish').count(), 0)
                await assertSurfboardCore(dock)
                assert.ok(await dock.locator('.sk-surfboard-actions').getByRole('group', { name: 'Recovery options' }).count())
                assert.equal(await dock.locator('.sk-surfboard-tray').getByRole('group', { name: 'Recovery options' }).count(), 0)
                if (viewport.width >= 1200) {
                    const deck = await dock.locator('.sk-surfboard-deck-slot').boundingBox()
                    const action = await recovery.boundingBox()
                    assert.ok(action && deck && action.y >= deck.y && action.y + action.height <= deck.y + deck.height)
                }
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
                await recovery.locator('img').evaluateAll(nodes => Promise.all(nodes.map(img => img.decode())))
                await dock.screenshot({ path: path.join(output, 'cards-recovery-live-dock-' + edition + '-' + theme + '-' + viewport.width + 'x' + viewport.height + '.png'), animations: 'disabled' })
            }, { edition, theme, deviceScaleFactor: 3 })
        }
        for (const [name, viewport, theme, options, choice, confirm, edition] of [
            ['Free movement', { width: 1440, height: 900 }, 'light', 1, /Move.*Free/, 'Confirm move', 'dynamic'],
            ['Hazardous movement', { width: 320, height: 568 }, 'dark', 1, /Move.*energy/, 'Confirm move', 'dynamic'],
            ['Move or Drop In (R1)', { width: 1440, height: 900 }, 'light', 2, /Drop In.*Player/, 'Choose dice', 'fixed'],
            ['Full hex (R1)', { width: 390, height: 844 }, 'dark', 2, /Drop In.*Player/, 'Choose dice', 'fixed'],
            ['Protected opponent (R1)', { width: 768, height: 1024 }, 'light', 1, /Move/, 'Confirm move', 'dynamic'],
            ['Free movement', { width: 780, height: 320 }, 'dark', 1, /Move/, 'Confirm move', 'classic'],
            ['Blocking Stone (Classic)', { width: 320, height: 460 }, 'light', 0, null, null, 'classic'],
            ['Fixed dice (Classic)', { width: 1440, height: 900 }, 'dark', 1, /Drop In.*Player/, 'Confirm Drop In', 'classic'],
        ]) {
            await open('Components/Match/Hex inspection', name, viewport, async page => {
                const panel = page.locator('.r1-hex-inspector')
                await panel.waitFor()
                const review = page.locator('.sk-hex-review')
                const actions = panel.getByRole('group', { name: 'Available actions' })
                assert.equal(await actions.locator('.r1-hex-option').count(), options)
                assert.equal(await panel.evaluate(el => getComputedStyle(el).backgroundColor),
                    theme === 'dark' ? 'rgb(17, 51, 69)' : 'rgb(255, 255, 255)')
                const bounds = await panel.boundingBox()
                assert.ok(bounds && bounds.x >= 0 && bounds.y >= 0 &&
                    bounds.x + bounds.width <= viewport.width + 1 && bounds.y + bounds.height <= viewport.height + 1)
                assert.ok(await panel.evaluate(el => el.scrollWidth <= el.clientWidth + 2))
                assert.equal(await panel.locator('.r1-hex-confirm').count(), 0)
                if (name.includes('Protected')) assert.match(await panel.innerText(), /Amulet/)
                if (name.includes('Blocking Stone')) assert.match(await panel.innerText(), /Blocks movement/)
                if (name.includes('Fixed dice')) assert.match(await panel.innerText(), /Fixed dice/)
                if (choice) {
                    const option = actions.getByRole('button', { name: choice }).first()
                    await option.click()
                    assert.equal(await option.getAttribute('aria-pressed'), 'true')
                    assert.equal(await review.getAttribute('data-confirmed-option'), '')
                    await panel.getByRole('button', { name: confirm, exact: true }).click()
                    assert.match(await review.getAttribute('data-confirmed-option'), /^(move|drop-\d+)$/)
                }
                await panel.getByRole('button', { name: 'Close hex information' }).click()
                await panel.waitFor({ state: 'detached' })
                assert.equal(await review.getAttribute('data-review-closed'), 'true')
            }, { edition, theme })
        }
        await open('Assets & Studio/3D library', 'Obstacles', { width: 1440, height: 900 }, async page => {
            await page.getByLabel('Interactive 3D obstacle model').waitFor()
            await page.getByRole('button', { name: 'Cyclone', exact: true }).click()
            assert.equal(await page.getByRole('button', { name: 'Cyclone', exact: true }).getAttribute('aria-pressed'), 'true')
        })
        await open('Assets & Studio/3D library', 'Surfers, boards, poses and hands', { width: 1440, height: 900 }, async page => {
            await page.getByLabel('Rotating imported GLB asset review').waitFor()
            const save = page.getByRole('button', { name: 'Guardar visual', exact: true })
            await page.waitForFunction(() => [...document.querySelectorAll('button')].some(el => el.textContent.trim() === 'Guardar visual' && !el.disabled))
            const before = await page.evaluate(() => [localStorage.getItem('surf-king-surfer-preview-v1'), localStorage.getItem('surf-king-local-surfer-profiles-v1')])
            await save.click()
            assert.deepEqual(await page.evaluate(() => [localStorage.getItem('surf-king-surfer-preview-v1'), localStorage.getItem('surf-king-local-surfer-profiles-v1')]), before)
        })
        await open('Assets & Studio/3D library', 'Board catalog', { width: 1440, height: 900 }, async page => {
            await page.getByRole('region', { name: 'Interactive 3D board catalog' }).waitFor()
            await page.locator('canvas[aria-label="Interactive Surf King 3D board"]').waitFor()
        })
        await open('Assets & Studio/3D library', 'Animation studio and effects', { width: 1440, height: 900 }, async page => {
            await page.getByRole('complementary', { name: 'Animation library' }).waitFor()
            await page.locator('canvas[aria-label="Interactive Surf King 3D board"]').waitFor()
        })
        for (const edition of ['Classic', 'Fixed', 'Dynamic Random', 'Dynamic Draft']) {
            for (const view of ['2D', '3D']) {
                const name = edition + ' / ' + view + (edition === 'Dynamic Draft' ? ' after setup' : '')
                await open('Legacy/Gameplay/Match', name, { width: 390, height: 844 }, async page => {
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
        // Current gameplay shares the exact same local engine and fixtures.
        // Sample both themes, all editions/renderers and four viewport classes.
        const currentCases = [
            ['Playable match', { width: 1440, height: 900 }, '3D', 'light', 'dynamic'],
            ['Playable match', { width: 320, height: 568 }, '2D', 'light', 'dynamic'],
            ['Playable match', { width: 780, height: 320 }, '3D', 'dark', 'fixed'],
            ['Playable match', { width: 768, height: 1024 }, '2D', 'light', 'fixed'],
            ['Playable match', { width: 1440, height: 900 }, '3D', 'light', 'classic'],
            ['Playable match', { width: 390, height: 844 }, '2D', 'dark', 'classic'],
            ['Playable match', { width: 390, height: 844 }, '3D', 'dark', 'draft'],
            ['Playable match', { width: 1440, height: 900 }, '2D', 'light', 'draft'],
            ['Seven players / compact roster', { width: 320, height: 568 }, '2D', 'light', 'dynamic'],
        ]
        for (const [name, viewport, view, theme, edition] of currentCases) {
            await open('Gameplay/Match', name, viewport, async page => {
                const shell = page.locator('.sk-next-match')
                assert.equal(await shell.getAttribute('data-theme'), theme)
                if (edition === 'draft') {
                    const targets = page.getByRole('group', { name: 'Available starting hexes' })
                    await targets.waitFor()
                    for (let i = 0; i < 3; i++) await targets.getByRole('button').first().click()
                    await targets.waitFor({ state: 'detached' })
                }
                const board = shell.locator('.surf-match')
                const dock = page.getByRole('group', { name: 'Player control dock' })
                await dock.waitFor()
                await board.locator(view === '2D' ? '.surf-map-2d' : 'canvas[aria-label="Interactive Surf King 3D board"]').waitFor()
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
                const before = await board.boundingBox()
                assert.ok(before.width >= viewport.width - 2 && before.height >= viewport.height - 2)
                const history = page.getByRole('button', { name: 'History', exact: true })
                const mapToggle = shell.locator('.sk-map-tool-host .surf-camera-toggle')
                const railStyle = el => {
                    const css = getComputedStyle(el), box = el.getBoundingClientRect()
                    return { width: box.width, height: box.height, radius: css.borderTopLeftRadius, color: css.color, background: css.backgroundColor, border: css.borderTopColor }
                }
                const closed = await history.evaluate(railStyle)
                assert.ok(closed.width >= 44 && closed.width === closed.height)
                assert.equal(closed.radius, '50%')
                assert.deepEqual(await mapToggle.evaluate(railStyle), closed, 'Both map buttons share the same circular style')
                assert.equal(closed.background, theme === 'dark' ? 'rgb(25, 63, 80)' : 'rgb(237, 246, 245)')
                assert.equal(closed.color, theme === 'dark' ? 'rgb(242, 250, 249)' : 'rgb(18, 57, 74)')
                await history.click()
                await page.getByText('Match history', { exact: true }).waitFor()
                assert.equal(await history.getAttribute('aria-expanded'), 'true')
                assert.equal(await history.evaluate(el => getComputedStyle(el).backgroundColor), theme === 'dark' ? 'rgb(32, 91, 101)' : 'rgb(216, 243, 237)')
                await mapToggle.click()
                assert.equal(await page.getByText('Match history', { exact: true }).count(), 0)
                assert.equal(await history.getAttribute('aria-expanded'), 'false')
                assert.equal(await mapToggle.getAttribute('aria-expanded'), 'true')
                assert.equal(await mapToggle.evaluate(el => getComputedStyle(el).backgroundColor), theme === 'dark' ? 'rgb(32, 91, 101)' : 'rgb(216, 243, 237)')
                await mapToggle.click()
                assert.equal(await mapToggle.getAttribute('aria-expanded'), 'false')
                await page.mouse.move(0, 0)
                await shell.locator('.r1-history').screenshot({path: path.join(output, 'map-rail-' + theme + '-' + edition + '-' + view + '-' + viewport.width + '.png')})
                const after = await board.boundingBox()
                assert.deepEqual(after, before, 'utilities cannot resize the match')
                if (edition !== 'classic') {
                    const hand = board.locator('.r1-hand')
                    if (await hand.count()) {
                        const cards = hand.locator('button.r1-card-view')
                        const first = hand.locator('button.r1-card-view[aria-disabled="false"]').first()
                        if (await first.count()) {
                            const count = await cards.count()
                            await first.click()
                            const detail = board.getByLabel('Card information')
                            await detail.waitFor()
                            assert.equal(await detail.getAttribute('data-selected'),'true')
                            assert.equal(await cards.count(),count)
                            assert.ok(await hand.locator('button[aria-pressed="true"]').isVisible())
                            await detail.getByRole('button',{name:'Deselect card'}).click()
                            await detail.waitFor({state:'detached'})
                            assert.equal(await cards.count(),count)
                        }
                    }
                }
                await history.click()
                const historyPanel = shell.locator('.r1-history-panel')
                await historyPanel.waitFor()
                assert.equal(await historyPanel.evaluate(el => getComputedStyle(el).backgroundColor),
                    theme === 'dark' ? 'rgb(17, 51, 69)' : 'rgb(255, 255, 255)')
                await history.click()
                // In the actual 2D match, inspect a highlighted destination.
                // Opening/closing the inspector must not dispatch a move.
                if (view === '2D' && edition !== 'classic') {
                    const target = board.locator('.surf-map-2d g:has(> [data-target-highlight="move"]) > polygon[data-cell-id]').first()
                    if (await target.count()) {
                        await target.dispatchEvent('click')
                        const inspector = board.locator('.r1-hex-inspector')
                        await inspector.waitFor()
                        assert.equal(await inspector.locator('.r1-hex-confirm').count(), 0)
                        await assertThemeText(inspector.locator('.r1-hex-inspector-options > strong'))
                        await inspector.getByRole('button', { name: 'Close hex information' }).click()
                        await inspector.waitFor({ state: 'detached' })
                    }
                }
            }, { edition, theme, view: view.toLowerCase() })
        }
        // Exercise the actual manager toolbar, not just iframe URL globals.
        const manager = await browser.newPage({ viewport: { width: 1440, height: 900 } })
        manager.setDefaultTimeout(60000)
        try {
            const first = find('Components/Cards/Inspection', 'Waiting for turn')
            const second = find('Components/Players/Player HUD', 'Waiting viewer')
            await manager.goto(base + '/?path=/story/' + encodeURIComponent(first) + '&globals=surfKingTheme:light;surfKingMode:dynamic')
            const frame = manager.frameLocator('#storybook-preview-iframe')
            await frame.locator('.sk-next-match[data-theme="light"]').waitFor()
            await frame.getByRole('button', { name: 'Show cards', exact: true }).click()
            const card = frame.getByRole('button', { name: /^Inspect / }).first()
            await card.click()
            const selected = await card.getAttribute('aria-label')
            const detail = frame.getByRole('status', { name: 'Card information' })
            await detail.waitFor()
            const toolbar = manager.getByRole('button', { name: 'Theme', exact: true })
                .or(manager.getByText('Theme', { exact: true })).first()
            await toolbar.click()
            await manager.getByText('Dark', { exact: true }).click()
            await frame.locator('.sk-next-match[data-theme="dark"]').waitFor()
            assert.equal(await card.getAttribute('aria-label'), selected)
            assert.equal(await card.getAttribute('aria-pressed'), 'true')
            await detail.waitFor()
            const modes = manager.getByRole('button', { name: /Game mode|Dynamic Random/ }).first()
            await modes.click()
            await manager.getByText('Fixed', { exact: true }).click()
            await frame.locator('.sk-next-match[data-theme="dark"] .surf-match-r1').waitFor()
            // The component group can be collapsed in a fresh manager session.
            const nextStory = manager.locator('[data-item-id="' + second + '"], a[href*="' + second + '"]').first()
            if (!(await nextStory.isVisible())) {
                const group = manager.getByText('Player HUD', { exact: true }).first()
                if (!(await group.isVisible())) await manager.getByText('Components', { exact: true }).first().click()
                await group.click()
            }
            await nextStory.click()
            await frame.locator('.r1-player-badge[data-viewer="true"]').waitFor()
            await frame.locator('.sk-next-match[data-theme="dark"]').waitFor()
            await toolbar.click()
            await manager.getByText('Light', { exact: true }).click()
            await frame.locator('.sk-next-match[data-theme="light"]').waitFor()
            await manager.screenshot({ path: path.join(output, 'global-theme-toolbar.png') })
        } catch (error) {
            await manager.screenshot({ path: path.join(output, 'global-theme-toolbar-failure.png') }).catch(() => {})
            throw error
        } finally { await manager.close() }
        console.log('Current and Legacy edition/view match stories exercised.')

    } finally { await browser.close() }
}

main().catch(error => { console.error(error); process.exitCode = 1 })
))
                await page.waitForFunction(() => {
                    const node = document.querySelector('.sk-beach-illustrated-video')
                    return node && node.dataset.ready === 'true' && !node.paused && node.currentTime > 0
                }, undefined, {timeout:15000})
                assert.equal(await video.evaluate(node => getComputedStyle(node).objectFit), 'cover')
                await page.getByRole('button', {name:'Pause scenery'}).click()
                await page.waitForFunction(() => document.querySelector('.sk-beach-illustrated-video')?.paused)
                await page.getByRole('button', {name:'Resume scenery'}).click()
                await page.waitForFunction(() => document.querySelector('.sk-beach-illustrated-video')?.paused === false)
                await page.emulateMedia({ reducedMotion: 'reduce' })
                await video.waitFor({state:'detached'})
                await page.locator('.sk-beach-illustrated[data-illustrated-ready="true"]').waitFor()
                await page.getByRole('button', {name:'Continue as Guest',exact:true}).waitFor()
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
            }, {theme})
        }
        // Card information must coexist with the original hand in current R1.
        // Run before unrelated match chrome checks so regressions are reported independently.
        for (const [edition, theme, viewport] of [
            ['dynamic', 'light', {width:1440,height:900}],
            ['dynamic', 'dark', {width:320,height:568}],
            ['fixed', 'dark', {width:1440,height:900}],
            ['fixed', 'light', {width:780,height:320}],
        ]) {
            await open('Components/Match/Surfboard HUD', 'Full hand', viewport, async page => {
                const hand = page.locator('.r1-hand')
                const cards = hand.locator('button.r1-card-view')
                await hand.waitFor()
                const count = await cards.count()
                assert.equal(count,5)
                const card = hand.getByRole('button', {name:/^Stone/})
                assert.equal(await card.getAttribute('aria-disabled'),'false')
                await card.click()
                const detail = page.getByLabel('Card information')
                await detail.waitFor()
                assert.equal(await detail.getAttribute('data-selected'),'true')
                assert.equal(await card.getAttribute('aria-pressed'),'true')
                assert.equal(await cards.count(),count)
                assert.ok(await card.isVisible())
                await page.getByRole('button',{name:'Hide cards',exact:true}).waitFor()
                await detail.getByRole('button',{name:'Deselect card'}).click()
                await detail.waitFor({state:'detached'})
                assert.equal(await cards.count(),count)
                assert.equal(await card.getAttribute('aria-pressed'),'false')
            }, {edition,theme})
        }
        // Run shared dismiss interactions independently of gameplay smoke failures.
        for (const [theme,hasTouch,viewport] of [
            ['light',false,{width:1440,height:900}],
            ['dark',false,{width:1440,height:900}],
            ['light',true,{width:320,height:568}],
            ['dark',true,{width:780,height:320}],
        ]) {
            await open('Components/Actions/Close button','Interactive',viewport,async page => {
                const close = page.getByRole('button',{name:'Close example',exact:true})
                await close.scrollIntoViewIfNeeded()
                const svg = close.locator('svg')
                const geometry = await close.boundingBox()
                assert.equal(geometry.width,44)
                assert.equal(geometry.height,44)
                assert.equal(await svg.evaluate(el=>el.getBoundingClientRect().width),18)
                assert.equal(await close.evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)')
                assert.equal(await page.getByRole('button',{name:'Disabled close example'}).isDisabled(),true)
                const x=geometry.x+22, y=geometry.y+22
                const pressed = () => page.waitForFunction(()=>getComputedStyle(document.querySelector('[data-close-review] .r1-close-button')).boxShadow !== 'none')
                if (hasTouch) {
                    const session = await page.context().newCDPSession(page)
                    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
                    await page.waitForFunction(()=>document.querySelector('[data-close-review] .r1-close-button').hasAttribute('data-touch-pressed'))
                    await pressed()
                    await close.screenshot({path:path.join(output,'close-pressed-touch-'+theme+'.png')})
                    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
                    await page.getByText('Dismissals: 1',{exact:true}).waitFor()
                    await page.waitForFunction(()=>getComputedStyle(document.querySelector('[data-close-review] .r1-close-button')).backgroundColor==='rgba(0, 0, 0, 0)')
                    assert.equal(await close.getAttribute('data-touch-pressed'),null)
                    const next = await close.boundingBox()
                    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:next.x+22,y:next.y+22}]})
                    await page.waitForFunction(()=>document.querySelector('[data-close-review] .r1-close-button').hasAttribute('data-touch-pressed'))
                    await session.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]})
                    await page.waitForFunction(()=>!document.querySelector('[data-close-review] .r1-close-button').hasAttribute('data-touch-pressed'))
                    assert.equal(await page.getByText('Dismissals: 1',{exact:true}).count(),1,'Cancelled touch must not activate dismiss')
                    await session.detach()
                } else {
                    await close.hover()
                    await page.waitForFunction(()=>getComputedStyle(document.querySelector('[data-close-review] .r1-close-button')).backgroundColor!=='rgba(0, 0, 0, 0)')
                    await close.screenshot({path:path.join(output,'close-hover-'+theme+'.png')})
                    await page.mouse.down()
                    await pressed()
                    await close.screenshot({path:path.join(output,'close-pressed-'+theme+'.png')})
                    await page.mouse.up()
                    await page.getByText('Dismissals: 1',{exact:true}).waitFor()
                    await page.mouse.move(0,0)
                    await close.focus()
                    await page.keyboard.press('Tab')
                    await page.keyboard.press('Shift+Tab')
                    assert.equal(await close.evaluate(el=>el.matches(':focus-visible')),true)
                    await page.keyboard.press('Space')
                    await page.getByText('Dismissals: 2',{exact:true}).waitFor()
                }
                assert.equal((await close.boundingBox()).width,44,'Interaction never shrinks the hit area')
            },{theme,hasTouch})
        }
        for (const viewport of [{ width: 320, height: 568 }, { width: 1440, height: 900 }]) {
            await open('Legacy/Foundations', 'Brand And Type', viewport, async page => {
                await page.getByRole('heading', { name: 'Brand and typography baseline' }).waitFor()
                await page.getByRole('img', { name: 'Surf King' }).evaluate(img => img.decode())
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
            })
            await open('Legacy/Foundations', 'Existing Palette', viewport, async page => {
                await page.getByRole('heading', { name: 'Existing visual foundations' }).waitFor()
                assert.equal(await page.locator('.sk-review-swatch').count(), 16)
                assert.equal(await page.locator('.sk-review-swatch > span').first().evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(255, 245, 230)')
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
            })
            await open('Legacy/Foundations', 'Action Baseline', viewport, async page => {
                await page.getByRole('button', { name: 'Online', exact: true }).click()
                await page.getByText('Last action: Online', { exact: true }).waitFor()
                await page.getByRole('button', { name: '3', exact: true }).click()
                assert.equal(await page.getByRole('button', { name: 'Select' }).getAttribute('aria-pressed'), 'true')
                assert.equal(await page.getByRole('button', { name: 'Unavailable' }).isDisabled(), true)
                await page.getByRole('button', { name: 'Close', exact: true }).click()
                await page.getByText('Last action: Close', { exact: true }).waitFor()
            })
            await open('Legacy/Local entry', 'Home', viewport, async page => {
                await page.getByRole('heading', { name: 'Surf King' }).waitFor()
                await page.getByRole('link', { name: 'Online', exact: true }).click()
                await page.getByText('Story navigation only: /online', { exact: true }).waitFor()
            })
            for (const [name, ruleset, positions] of [
                ['Dynamic Setup', 'adaptive', 'random'], ['Fixed Setup', 'R1', 'random'],
                ['Classic Setup', 'legacy', 'random'], ['Draft Setup', 'adaptive', 'draft'],
            ]) {
                await open('Legacy/Local entry', name, viewport, async page => {
                    await page.getByRole('group', { name: 'Game Edition' }).waitFor()
                    await page.getByRole('button', { name: /Play$/ }).click()
                    await page.getByRole('heading', { name: 'Selected match configuration' }).waitFor()
                    const setup = JSON.parse(await page.locator('output').innerText())
                    assert.equal(setup.ruleset, ruleset)
                    assert.equal(setup.positions, positions)
                    await page.getByRole('button', { name: 'Reset setup' }).click()
                    await page.getByRole('group', { name: 'Game Edition' }).waitFor()
                })
            }
        }
        for (const viewport of [{ width: 320, height: 568 }, { width: 1440, height: 900 }]) {
            await open('Foundations/Visual direction', 'Visual direction', viewport, async page => {
                await page.getByRole('heading', { name: 'Surf King — Visual direction' }).waitFor()
                const brand = page.locator('.sk-next-brand-reference').getByRole('img', { name: 'Surf King', exact: true })
                await brand.evaluate(img => img.decode())
                assert.match(await brand.getAttribute('src'), /cardback[^/]*\.webp(?:\?.*)?$/)
                assert.equal(await page.locator('.sk-next-seat').count(), 7)
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
            })
            await open('Components/Actions/Button', 'Variants', viewport, async page => {
                await page.getByRole('button', { name: 'Play match' }).click()
                await page.getByText('Primary selected', { exact: true }).waitFor()
                assert.equal(await page.getByRole('button', { name: 'Coming soon' }).isDisabled(), true)
                assert.equal(await page.locator('.r1-card-view').count(), 0, 'Cards have one dedicated review location')
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
            })
            await open('Components/Actions/Icon button', 'Variants', viewport, async page => {
                assert.equal(await page.getByRole('button', {name:'Light'}).getAttribute('aria-pressed'),'true')
                assert.equal(await page.getByRole('button', {name:'Disabled example'}).isDisabled(),true)
                await page.getByRole('button', {name:'Dark',exact:true}).click()
                await page.waitForFunction(()=>document.querySelector('[data-review-canvas]').dataset.theme === 'dark')
                assert.equal(await page.getByRole('button', {name:'Dark',exact:true}).getAttribute('aria-pressed'),'true')
            })
            await open('Components/Forms & Selection/Selection control', 'Interactive', viewport, async page => {
                await page.getByRole('button', { name: 'Bots', exact: true }).click()
                assert.equal(await page.getByRole('button', { name: 'Bots', exact: true }).getAttribute('aria-pressed'), 'true')
                await page.getByText('Selected: Bots', { exact: true }).waitFor()
            })
            await open('Components/Forms & Selection/Text field', 'Interactive', viewport, async page => {
                await page.getByRole('textbox', { name: 'Nickname' }).fill('Test surfer')
                await page.getByText('Nickname: Test surfer', { exact: true }).waitFor()
            })
            await open('Components/Forms & Selection/Language picker', 'Interactive', viewport, async page => {
                const picker = page.getByRole('combobox',{name:'Language'})
                assert.equal(await picker.locator('option').count(),5)
                const width = (await picker.boundingBox()).width
                for (const locale of ['pt-PT','pt-BR','fr','es','en']) {
                    await picker.selectOption(locale)
                    assert.equal(await picker.inputValue(),locale)
                    assert.equal((await picker.boundingBox()).width,width)
                }
            })
            await open('Components/Feedback/Status badge', 'Variants', viewport, async page => {
                assert.equal(await page.locator('.sk-next-chip').count(),3)
                assert.equal(await page.locator('.sk-next-chip--alert').count(),1)
            })
            await open('Components/Feedback/Notice', 'Example', viewport, async page => {
                assert.equal(await page.getByRole('status').textContent(),'Your connection was interrupted. Game actions remain unavailable.')
            })
            await open('Components/Surfaces & Overlays/Panel', 'Example', viewport, async page => {
                await page.locator('.sk-next-panel').getByRole('heading',{name:'Panel'}).waitFor()
            })
            await open('Screens/Home', 'Public home', viewport, async page => {
                const logo = page.locator('.sk-next-brand-art').getByRole('img', { name: 'Surf King', exact: true })
                await logo.evaluate(img => img.decode())
                const originalSrc = await logo.getAttribute('src')
                const footer = page.locator('.sk-next-footer')
                assert.equal(await footer.evaluate(el => getComputedStyle(el).backgroundColor), 'rgba(0, 0, 0, 0)')
                assert.equal(await footer.getByRole('link', { name: 'Privacy Policy' }).getAttribute('href'), '/privacy/index.html')
                assert.equal(await footer.getByRole('link', { name: 'Terms of Service' }).getAttribute('href'), '/terms/index.html')
                assert.equal(await footer.getByRole('link').count(), 2)
                assert.ok(!(await page.locator('.sk-next').innerText()).match(/Storybook only|Design candidate|Preview only/))
                assert.match(originalSrc, /cardback[^/]*\.webp(?:\?.*)?$/)
                assert.equal(await page.getByRole('img', { name: 'Surf King', exact: true }).count(), 1)
                const sceneCards = page.locator('.sk-next-brand-card')
                assert.equal(await sceneCards.count(), 2)
                for (const art of await sceneCards.all()) await art.evaluate(img => img.decode())
                assert.match(await sceneCards.first().getAttribute('src'), /bigwave[^/]*\.webp(?:\?.*)?$/)
                assert.match(await sceneCards.last().getAttribute('src'), /hangloose[^/]*\.webp(?:\?.*)?$/)
                await page.emulateMedia({ reducedMotion: 'no-preference' })
                const shore = page.locator('.sk-beach-tide--shore')
                const birds = page.locator('.sk-beach-flight')
                assert.equal(await birds.count(), 4)
                const glide = birds.first().locator('.sk-beach-glide')
                const wing = birds.first().locator('.sk-beach-wing--left')
                assert.equal(await birds.first().locator('.sk-beach-wing').count(), 2)
                assert.equal(await glide.evaluate(el => getComputedStyle(el).animationName), 'sk-beach-glide')
                assert.equal(await wing.evaluate(el => getComputedStyle(el).animationName), 'sk-beach-wing-left')
                await page.waitForFunction(() => [...document.querySelectorAll('.sk-beach-flight')].every(el => el.dataset.routeReady === 'true'))
                assert.ok(await birds.evaluateAll(nodes => nodes.every(el => parseFloat(getComputedStyle(el).animationDuration) >= 120 && getComputedStyle(el).offsetPath.startsWith('path(') && el.style.getPropertyValue('--flight-path').includes(' C '))))
                assert.equal(await page.locator('.sk-beach-flight[data-returning="true"]').count(), 2)
                assert.equal(await page.locator('.sk-beach-grain').count(), 1)
                assert.equal(await shore.evaluate(el => getComputedStyle(el).animationName), 'sk-beach-tide')
                assert.equal(await birds.first().evaluate(el => getComputedStyle(el).animationName), 'sk-beach-flight')
                assert.notEqual(await birds.nth(0).getAttribute('data-direction'), await birds.nth(1).getAttribute('data-direction'))
                const scenery = page.getByRole('button', { name: 'Pause scenery' })
                assert.equal(await scenery.getAttribute('data-scenery-control'), 'pause')
                assert.equal(await scenery.locator('svg').count(), 1)
                assert.equal(await scenery.innerText(), '')
                await scenery.click()
                assert.equal(await shore.evaluate(el => getComputedStyle(el).animationPlayState), 'paused')
                assert.equal(await birds.first().evaluate(el => getComputedStyle(el).animationPlayState), 'paused')
                assert.equal(await glide.evaluate(el => getComputedStyle(el).animationPlayState), 'paused')
                assert.equal(await wing.evaluate(el => getComputedStyle(el).animationPlayState), 'paused')
                const resumeScenery = page.getByRole('button', { name: 'Resume scenery' })
                assert.equal(await resumeScenery.getAttribute('data-scenery-control'), 'play')
                await resumeScenery.click()
                assert.equal(await shore.evaluate(el => getComputedStyle(el).animationPlayState), 'running')
                await page.emulateMedia({ reducedMotion: 'reduce' })
                assert.equal(await shore.evaluate(el => getComputedStyle(el).animationName), 'none')
                assert.equal(await birds.first().evaluate(el => getComputedStyle(el).animationName), 'none')
                assert.equal(await birds.first().evaluate(el => getComputedStyle(el).offsetPath), 'none')
                assert.equal(await glide.evaluate(el => getComputedStyle(el).animationName), 'none')
                assert.equal(await wing.evaluate(el => getComputedStyle(el).animationName), 'none')
                assert.equal(await page.locator('.sk-next-hero-art').count(), 0)
                assert.equal(await page.locator('.sk-next-brand-art').locator('span').count(), 0)
                assert.ok(await page.locator('.sk-next-brand-art').evaluate(el => el.getBoundingClientRect().height <= 48))
                const primary = page.getByRole('button', { name: 'Continue as Guest', exact: true })
                assert.equal(await primary.evaluate(el => getComputedStyle(el).backgroundImage), 'none')
                assert.equal(await primary.evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(0, 119, 141)')
                assert.equal(await page.getByRole('button', { name: 'Play local' }).count(), 0)
                assert.equal(await page.getByRole('button', { name: 'Play online', exact: true }).count(), 0)
                assert.equal(await page.locator('.sk-next').getAttribute('data-theme'), 'light')
                await page.getByRole('button', { name: /Dark/ }).click()
                await page.locator('.sk-next[data-theme="dark"]').waitFor()
                assert.equal(await logo.getAttribute('src'), originalSrc)
                assert.equal(await primary.evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(117, 223, 212)')
                await page.getByRole('button', { name: 'Sign in with Google' }).click()
                await page.getByRole('heading', { name: 'Welcome, Alex' }).waitFor()
                await page.getByText('Google account', { exact: true }).waitFor()
                await page.getByRole('button', { name: 'Play', exact: true }).waitFor()
                assert.equal(await page.getByRole('button', { name: 'Save profile' }).count(), 0)
                assert.equal(await page.getByRole('button', { name: /Quick Play/ }).isDisabled(), true)
                assert.equal(await page.locator('.sk-next').getAttribute('data-theme'), 'dark')
                await page.getByRole('button', { name: 'Edit profile' }).click()
                await page.getByRole('textbox', { name: 'Nickname' }).fill('Wave Rider')
                await page.getByRole('button', { name: 'Save profile' }).click()
                await page.getByRole('heading', { name: 'Welcome, Wave Rider' }).waitFor()
                await page.getByRole('button', { name: 'Sign out', exact: true }).click()
                await page.getByRole('button', { name: 'Sign in with Google' }).waitFor()
                await page.getByRole('button', { name: /Light/ }).click()
                await page.locator('.sk-next[data-theme="light"]').waitFor()
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
            })
        }
        await open('Screens/Home', 'Development home', { width: 390, height: 844 }, async page => {
            await page.getByRole('button', { name: 'Play local' }).click()
            await page.getByRole('heading', { name: 'Play local', exact: true }).waitFor()
            await page.getByRole('button', { name: 'Back home', exact: true }).click()
            await page.getByRole('button', { name: 'Sign in with Google' }).waitFor()
            await page.getByRole('button', { name: 'Play local' }).waitFor()
        })
        await open('Screens/Home', 'Public home', { width: 390, height: 844 }, async page => {
            await page.getByRole('button', { name: 'Continue as Guest' }).click()
            assert.equal(await page.getByRole('button', { name: 'Play as Guest' }).isDisabled(), true)
            await page.getByRole('textbox', { name: 'Nickname' }).fill('  Wave Rider  ')
            await page.getByRole('button', { name: 'Play as Guest' }).click()
            await page.getByRole('heading', { name: 'Welcome, Wave Rider' }).waitFor()
            assert.equal(await page.getByRole('button', { name: 'Save profile' }).count(), 0)
            await page.getByRole('button', { name: 'Play', exact: true }).click()
            await page.getByRole('heading', { name: 'New game' }).waitFor()
            await page.getByRole('button', { name: 'Cancel', exact: true }).click()
            await page.getByRole('button', { name: 'Sign out', exact: true }).click()
            await page.getByRole('button', { name: 'Confirm sign out' }).click()
            await page.getByRole('button', { name: 'Sign in with Google' }).waitFor()
            assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
        })
        await open('Journeys/Online entry', 'Returning player', { width: 390, height: 844 }, async page => {
            await page.getByRole('heading', { name: 'Welcome, Alex' }).waitFor()
            assert.equal(await page.getByRole('button', { name: 'Sign in with Google' }).count(), 0)
            await page.getByRole('button', { name: 'Resume Game' }).click()
            assert.equal(await page.getByRole('button', { name: 'Resume Game' }).getAttribute('aria-pressed'), 'true')
        })
        for (const viewport of [{ width: 320, height: 460 }, { width: 390, height: 844 }, { width: 780, height: 320 }, { width: 1440, height: 900 }]) {
            await open('Screens/Home', 'Public home', viewport, async page => {
                const language = page.locator('.sk-next-language select')
                const shell = page.locator('.sk-next')
                const assertFits = async () => {
                    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'horizontal page overflow')
                    assert.deepEqual(await page.locator('.sk-next-top, .sk-next-hero-copy, .sk-next-auth-inline, .sk-next-auth-inline button, .sk-next-legal').evaluateAll(nodes => nodes.filter(el => el.scrollWidth > el.clientWidth + 2).map(el => el.className)), [], 'clipped localized controls')
                }
                // Home renders only after asynchronous locale initialization.
                await language.waitFor({ state: 'visible' })
                await page.getByRole('button', { name: 'Sign in with Google', exact: true }).waitFor()
                assert.equal(await language.locator('option').count(), 5)
                assert.equal(await page.locator('.sk-next-language-flag').count(), 1)
                assert.equal(await page.locator('.sk-next-language-chevron').count(), 1)
                const pickerWidth = await page.locator('.sk-next-language').evaluate(el => el.getBoundingClientRect().width)
                const compactHeader = viewport.width <= 900 || viewport.height <= 480
                for (const label of await shell.locator('.sk-next-theme .sk-next-header-label').all()) assert.equal(await label.isVisible(), !compactHeader)
                const sceneryControl = shell.locator('[data-scenery-control]')
                assert.equal(await sceneryControl.innerText(), '')
                assert.ok(await sceneryControl.evaluate(el => el.getBoundingClientRect().width >= 44 && el.getBoundingClientRect().height >= 44))
                for (const theme of ['light', 'dark']) {
                    await shell.locator('.sk-next-theme button').nth(theme === 'light' ? 0 : 1).click()
                    await page.locator('.sk-next[data-theme="' + theme + '"]').waitFor()
                    for (const [locale, google, guest] of [
                        ['pt-PT', 'Iniciar sessão com Google', 'Continuar como convidado'],
                        ['pt-BR', 'Entrar com Google', 'Continuar como convidado'],
                        ['fr', 'Se connecter avec Google', 'Continuer en tant qu’invité'],
                        ['es', 'Iniciar sesión con Google', 'Continuar como invitado'],
                        ['en', 'Sign in with Google', 'Continue as Guest'],
                    ]) {
                        await language.selectOption(locale)
                        await page.waitForFunction(locale => document.querySelector('.sk-next')?.lang === locale, locale)
                        await page.getByRole('button', { name: google, exact: true }).waitFor()
                        await page.getByRole('button', { name: guest, exact: true }).waitFor()
                        assert.equal(await shell.getAttribute('lang'), locale)
                        assert.equal(await shell.getAttribute('data-theme'), theme)
                        assert.equal(await page.locator('.sk-next-language').evaluate(el => el.getBoundingClientRect().width), pickerWidth)
                        await assertFits()
                        assert.ok(await sceneryControl.getAttribute('aria-label'))
                        assert.ok(await shell.locator('.sk-next-theme button').first().getAttribute('aria-label'))
                    }
                }
                await page.getByRole('button', { name: 'Continue as Guest' }).click()
                await page.getByRole('textbox', { name: 'Nickname' }).fill('Wave Rider')
                await language.selectOption('fr')
                await page.waitForFunction(() => document.querySelector('.sk-next')?.lang === 'fr')
                assert.equal(await page.getByRole('textbox', { name: 'Pseudo' }).inputValue(), 'Wave Rider')
                await assertFits()
                await page.getByRole('button', { name: 'Jouer en tant qu’invité' }).click()
                await page.getByRole('heading', { name: 'Bienvenue, Wave Rider' }).waitFor()
                await page.getByRole('button', { name: 'Jouer', exact: true }).waitFor()
                await assertFits()
                await language.selectOption('en')
                await page.getByRole('heading', { name: 'Welcome, Wave Rider' }).waitFor()
            })
        }
        await open('Screens/Online/Match setup', 'Configure participants', { width: 390, height: 844 }, async page => {
            await page.getByRole('button', { name: 'Play', exact: true }).click()
            const picker = page.locator('.sk-next-match-setup .sk-setup-bots')
            assert.equal(await picker.getByRole('button', { name: 'Your seat: Human' }).isDisabled(), true)
            assert.equal(await picker.locator('[data-controller="hard"]').count(), 3)
            const first = picker.locator('.sk-controller-carousel').first()
            const choose = async (control, level) => {
                assert.equal(await control.locator('.sk-controller-option').count(), 4)
                await control.locator('[data-option="' + level + '"]').click()
                assert.equal(await control.getAttribute('data-controller'), level)
            }
            await choose(first, 'easy')
            assert.equal(await first.getAttribute('data-controller'), 'easy')
            await picker.getByRole('button', { name: 'All humans' }).click()
            assert.equal(await picker.locator('[data-controller="human"]').count(), 3)
            await choose(first, 'easy')
            await picker.getByRole('button', { name: 'All bots' }).click()
            assert.equal(await picker.locator('[data-controller="easy"]').count(), 1)
            assert.equal(await picker.locator('[data-controller="hard"]').count(), 2)
            await page.getByRole('button', { name: '7', exact: true }).click()
            assert.equal(await picker.locator('.sk-controller-carousel').count(), 6)
            await page.getByRole('button', { name: 'Start game', exact: true }).click()
            assert.equal(await page.locator('.sk-next-auth-inline').getAttribute('data-game-action'), 'createSolo')
            await picker.getByRole('button', { name: 'All humans' }).click()
            await page.getByRole('button', { name: 'Create private room', exact: true }).click()
            await page.getByRole('heading', { name: 'Private room' }).waitFor()
            assert.equal(await page.locator('.sk-next-auth-inline').getAttribute('data-game-action'), 'create')
            assert.equal(await page.getByRole('button', { name: 'Start game', exact: true }).isDisabled(), true)
        })
        await open('Screens/Online/Private room', 'Waiting', { width: 390, height: 844 }, async page => {
            const lobby = page.getByRole('region', { name: 'Private room' })
            await lobby.getByRole('heading', { name: 'Private room' }).waitFor()
            assert.equal(await lobby.getByRole('button', { name: 'Start game', exact: true }).isDisabled(), true)
            assert.equal(await lobby.getByRole('combobox').count(), 0)
            assert.equal(await lobby.locator('.sk-controller-carousel').count(), 3)
            const invitation = lobby.getByRole('textbox', { name: 'Private invitation' })
            const before = await invitation.inputValue()
            await lobby.getByRole('button', { name: 'Replace invite' }).click()
            assert.notEqual(await invitation.inputValue(), before)
            await lobby.getByRole('button', { name: 'Ready', exact: true }).click()
            assert.equal(await lobby.getByRole('button', { name: 'Start game', exact: true }).isDisabled(), true)
            const controller = lobby.getByRole('group', { name: 'Change controller: Player 2' })
            assert.equal(await controller.locator('.sk-controller-option').count(), 4)
            await controller.getByRole('button', { name: 'Bot · Hard', exact: true }).click()
            assert.equal(await controller.getAttribute('data-controller'), 'hard')
            assert.equal(await lobby.getByRole('button', { name: 'Ready', exact: true }).getAttribute('aria-pressed'), 'false')
            await lobby.getByRole('button', { name: 'Ready', exact: true }).click()
            assert.equal(await lobby.getByRole('button', { name: 'Start game', exact: true }).isDisabled(), false)
            await controller.getByRole('button', { name: 'Bot · Hard', exact: true }).click()
            assert.equal(await lobby.getByRole('button', { name: 'Start game', exact: true }).isDisabled(), false)
            await page.locator('.sk-next-language select').selectOption('fr')
            await page.getByRole('heading', { name: 'Salon privé' }).waitFor()
            assert.equal(await page.getByRole('button', { name: 'Lancer la partie' }).isDisabled(), false)
            assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
            await page.getByRole('button', { name: 'Lancer la partie' }).click()
            assert.equal(await page.locator('.sk-next-auth-inline').getAttribute('data-game-action'), 'startMatch')
            await page.getByRole('button', { name: 'Quitter le salon' }).click()
            await page.getByRole('button', { name: 'Jouer', exact: true }).waitFor()
        })
        // Global mode chooses capacity; density changes only presentation.
        for (const [edition, cap, theme] of [['classic', 4, 'light'], ['fixed', 5, 'dark'], ['dynamic', 5, 'light']]) {
            for (const [name, viewport, visible] of [
                ['States and changes', { width: 1440, height: 900 }, true],
                ['Compact', { width: 390, height: 844 }, false],
                ['Responsive', { width: 320, height: 568 }, false],
                ['Responsive', { width: 1440, height: 900 }, true],
            ]) {
                await open('Components/Players/Energy', name, viewport, async page => {
                    const meters = page.getByRole('meter')
                    await meters.first().waitFor()
                    assert.equal(await meters.count(), cap + 4)
                    assert.ok(await meters.evaluateAll(nodes => nodes.every(node =>
                        node.querySelectorAll('[data-filled]').length === Number(node.getAttribute('aria-valuemax')) &&
                        node.querySelectorAll('[data-filled="true"]').length === Number(node.getAttribute('aria-valuenow')))))
                    assert.equal(await meters.first().getAttribute('aria-valuemax'), String(cap))
                    assert.equal(await meters.first().locator('.sk-energy-segments').isVisible(), visible)
                    assert.equal(await page.locator('.sk-energy-meter [data-lost="true"]').count(), 2)
                    assert.equal(await page.locator('.sk-energy-meter [data-gained="true"]').count(), 2)
                    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
                    await assertThemeText(meters.first().locator('.sk-energy-value'))
                }, { edition, theme })
            }
        }
        // Isolated shared HUD: real seeded state, independent viewer identity,
        // round progress, responsive disclosure and both coastal surfaces.
        // Verify Match Status independently before the portrait roster checks.
        for (const [theme, edition, viewport] of [
            ['light', 'dynamic', {width:390,height:844}],
            ['dark', 'dynamic', {width:390,height:844}],
            ['light', 'fixed', {width:1440,height:900}],
            ['dark', 'fixed', {width:780,height:320}],
            ['light', 'classic', {width:320,height:568}],
            ['dark', 'classic', {width:1440,height:900}],
        ]) {
            await open('Components/Match/Status', 'Round and players', viewport, async page => {
                const shell = page.locator('.sk-next-match')
                const round = shell.getByRole('progressbar', {name:'Completed turns this round'})
                assert.equal(await round.getAttribute('aria-valuemax'),'4')
                assert.equal(await round.locator('[data-status]').count(),4)
                assert.ok(await shell.locator('.sk-roster-players-icon').isVisible())
                assert.equal(await shell.locator('.r1-player-badge, .sk-roster-utilities').count(),0)
                const status = shell.locator('.sk-match-status')
                const toggle = status.locator('.sk-roster-toggle')
                const textColor = theme === 'dark' ? 'rgb(242, 250, 249)' : 'rgb(18, 57, 74)'
                const mutedColor = theme === 'dark' ? 'rgb(184, 210, 216)' : 'rgb(72, 101, 113)'
                const surface = theme === 'dark' ? 'rgb(17, 51, 69)' : 'rgb(237, 246, 245)'
                for (const tile of [status.locator('.r1-hud-brand'), toggle]) {
                    assert.equal(await tile.evaluate(el => getComputedStyle(el).backgroundColor), surface)
                    const gradient = await tile.evaluate(el => getComputedStyle(el).backgroundImage)
                    assert.ok(gradient.startsWith('linear-gradient('), 'Match Status tiles retain their shared themed surface, not generic glass')
                    assert.ok(gradient.includes(surface), 'Gradient ends at the expected theme surface')
                    assert.equal(await tile.evaluate(el => getComputedStyle(el).color), textColor)
                    assert.equal(await tile.evaluate(el => getComputedStyle(el).borderTopColor), theme === 'dark' ? 'rgb(52, 89, 106)' : 'rgb(214, 229, 229)')
                }
                for (const label of [status.locator('.r1-round-heading > span:not(.r1-brand-wave)'), toggle.locator('strong > span:first-child')]) {
                    assert.equal(await label.evaluate(el => getComputedStyle(el).color), mutedColor)
                    await assertThemeText(label, surface)
                }
                const roundValue = status.locator('.r1-round-heading > strong')
                const playerValue = toggle.locator('.sk-roster-count')
                for (const value of [roundValue, playerValue]) {
                    assert.equal(await value.evaluate(el => getComputedStyle(el).color), textColor, 'Actual numeric foreground must follow the theme, not the former cream palette')
                    await assertThemeText(value, surface)
                }
                const valueStyle = el => {
                    const {color, fontSize, fontWeight, textShadow} = getComputedStyle(el)
                    return {color, fontSize, fontWeight, textShadow}
                }
                assert.deepEqual(await roundValue.evaluate(valueStyle), await playerValue.evaluate(valueStyle), 'Round and Players share the same numeric visual hierarchy')
                assert.equal(await toggle.locator('.sk-roster-players-icon').evaluate(el => getComputedStyle(el).color), theme === 'dark' ? 'rgb(117, 223, 212)' : 'rgb(0, 119, 141)')
                const segments = await round.locator('[data-status]').evaluateAll(nodes => nodes.map(el => {
                    const style = getComputedStyle(el)
                    const probe = document.createElement('span')
                    probe.style.color = el.style.getPropertyValue('--sk-round-player-color')
                    el.appendChild(probe)
                    const seatColor = getComputedStyle(probe).color
                    probe.remove()
                    return {state:el.dataset.status, color:style.backgroundColor, seatColor}
                }))
                for (const segment of segments) assert.equal(segment.color, segment.state === 'next' ? mutedColor : segment.seatColor)
                const expanded = await toggle.getAttribute('aria-expanded')
                await status.screenshot({path: path.join(output, 'match-status-' + theme + '-' + edition + '-' + viewport.width + '.png')})
                await toggle.click()
                assert.notEqual(await toggle.getAttribute('aria-expanded'),expanded)
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
            }, {theme,edition})
        }
        for (const [name, viewport, count, waiting, theme, edition] of [
            ['Active viewer', { width: 1440, height: 900 }, 4, false, 'light', 'dynamic'],
            ['Waiting viewer', { width: 320, height: 568 }, 4, true, 'dark', 'dynamic'],
            ['Active viewer', { width: 768, height: 1024 }, 4, false, 'dark', 'fixed'],
            ['Waiting viewer', { width: 780, height: 320 }, 4, true, 'light', 'fixed'],
            ['Active viewer', { width: 1440, height: 900 }, 4, false, 'light', 'classic'],
            ['Waiting viewer', { width: 390, height: 844 }, 4, true, 'dark', 'classic'],
            ['Seven players / compact roster', { width: 320, height: 568 }, 7, false, 'light', 'dynamic'],
        ]) {
            await open('Components/Players/Player HUD', name, viewport, async page => {
                const shell = page.locator('.sk-next-match')
                const resources = shell.locator('.r1-player-badge[data-viewer="true"]')
                await resources.waitFor()
                assert.equal(await shell.getAttribute('data-theme'), theme)
                assert.equal(await shell.locator('.sk-match-status, .sk-roster-utilities').count(), 0)
                await page.waitForFunction(count => document.querySelectorAll('.sk-next-match .r1-player-badge').length === count, count)
                const active = shell.locator('.r1-player-badge[aria-current="step"]')
                assert.equal(await active.count(), 1)
                const playerId = label => label.match(/Player (\d+)/)[1]
                const viewerId = playerId(await resources.getAttribute('aria-label'))
                const activeId = playerId(await active.getAttribute('aria-label'))
                assert.equal(viewerId === activeId, !waiting)
                assert.match(await resources.locator('.r1-sidebar-player-copy strong').innerText(), /You/i)
                assert.equal(await shell.locator('.sk-personal-dock, .sk-surfboard-core, .surf-map, .surf-scene').count(), 0, 'Player HUD review excludes operational dock and board')
                assert.equal(await active.evaluate(el => getComputedStyle(el, '::before').borderTopColor), theme === 'dark' ? 'rgb(117, 223, 212)' : 'rgb(20, 126, 124)')
                assert.equal(await active.evaluate(el => getComputedStyle(el).outlineStyle), 'none', 'No duplicate active outline before keyboard focus')
                assert.equal(await active.evaluate(el => getComputedStyle(el).boxShadow), 'none', 'Only the strip paints the active surface')
                for (const badge of await shell.locator('.r1-player-badge').all()) {
                    assert.ok(await badge.locator('.sk-player-portrait').isVisible())
                    assert.ok(await badge.locator('.sk-player-number').isVisible())
                    assert.match(await badge.locator('.sk-player-number').innerText(), /^\d+$/)
                    assert.equal(await badge.locator('.r1-sidebar-turn-label').isVisible(), false)
                    assert.equal(await badge.locator('.r1-sidebar-turn-position').isVisible(), false)
                    assert.equal(await badge.locator('.sk-energy-segments').isVisible(), false)
                    assert.equal(await badge.locator('.sk-energy-cap').isVisible(), false)
                    assert.match(await badge.locator('.sk-energy-value').innerText(), /^\d+$/)
                    assert.equal(await badge.locator('.r1-sidebar-player-rank').isVisible(), (await badge.getAttribute('data-order-status')) === 'played')
                    assert.ok(await badge.locator('.r1-sidebar-hand-count').isVisible())
                    const geometry = await badge.boundingBox()
                    assert.ok(geometry.height >= 44 && geometry.height <= 76, 'Compact badge height: ' + geometry.height)
                    const endGap = await badge.evaluate(el => {
                        const right = el.getBoundingClientRect().right
                        const values = ['.sk-energy-value', '.r1-sidebar-hand-count'].map(s => el.querySelector(s).getBoundingClientRect().right)
                        return right - Math.max(...values)
                    })
                    assert.ok(endGap >= 6 && endGap <= 18, 'Resource strip ends after content: ' + endGap)
                    assert.ok(await badge.locator('.sk-energy-value').evaluate(el => {
                        const b = el.closest('button').getBoundingClientRect(), a = el.getBoundingClientRect()
                        return a.right <= b.right + 1
                    }))
                    assert.equal(await badge.locator('.sk-energy-value').evaluate(el => getComputedStyle(el).color), theme === 'dark' ? 'rgb(242, 250, 249)' : 'rgb(18, 57, 74)')
                }
                for (const avatar of await shell.locator('.r1-player-badge .r1-player-avatar').all())
                    assert.ok(await avatar.locator('.sk-player-number').isVisible())
                assert.ok(await resources.locator('.r1-player-avatar').evaluate(el => el.getBoundingClientRect().width >= 20))
                assert.ok(await active.evaluate(el => parseFloat(getComputedStyle(el, '::before').borderInlineStartWidth) >= 2))
                const colors = await shell.locator('.r1-player-badge').evaluateAll(nodes =>
                    nodes.map(el => el.style.getPropertyValue('--r1-player-color')))
                assert.equal(new Set(colors).size, count)
                await shell.locator('.sk-player-hud-roster').screenshot({path: path.join(output, 'player-medallions-' + theme + '-' + edition + '-' + viewport.width + '.png')})
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
            }, { edition, theme })
        }
        for (const [theme, edition, viewport] of [
            ['light','dynamic',{width:390,height:844}],
            ['dark','fixed',{width:320,height:568}],
            ['light','classic',{width:1440,height:900}],
            ['dark','dynamic',{width:1440,height:900}],
            ['light','fixed',{width:780,height:320}],
            ['dark','classic',{width:390,height:844}],
        ]) {
            await open('Components/Match/Utilities', 'Interactive controls', viewport, async page => {
                const shell = page.locator('.sk-next-match')
                assert.equal(await shell.locator('.r1-player-badge, .sk-match-status').count(),0)
                const utility = shell.getByRole('group',{name:'Match utilities'})
                assert.equal(await utility.getByRole('button').count(),2)
                await utility.getByRole('button',{name:'Rules',exact:true}).click()
                const rules = shell.getByRole('region',{name:'Rules',exact:true})
                await rules.waitFor()
                await assertRulesNavigationContrast(rules, theme)
                const dialog = shell.getByRole('dialog',{name:'Rules',exact:true})
                assert.ok(await dialog.evaluate(el=>el.matches(':modal')))
                const bounds = await dialog.boundingBox()
                assert.ok(Math.abs(bounds.x+bounds.width/2-viewport.width/2)<3)
                assert.ok(Math.abs(bounds.y+bounds.height/2-viewport.height/2)<3)
                assert.ok(bounds.width<=viewport.width-16 && bounds.height<=viewport.height-16)
                const fullLink=rules.getByRole('link',{name:'Open full rules in a new tab'})
                assert.equal(await fullLink.getAttribute('target'),'_blank')
                assert.match(await fullLink.getAttribute('href'),/current-rules-page--full-page/)
                await rules.screenshot({path:path.join(output,'rules-guide-'+theme+'-'+edition+'-'+viewport.width+'.png')})
                assert.ok((await rules.textContent()).includes('Maximum energy: ' + (edition === 'classic' ? 4 : 5)))
                assert.ok((await rules.innerText()).includes(edition === 'classic' ? 'Classic' : edition === 'fixed' ? 'Fixed Board' : 'Dynamic Board'))
                assert.equal(await rules.locator('.sk-rule-steps > li').count(),3)
                assert.equal(await rules.locator('.sk-rule-steps > li:last-child .sk-rule-step-icon path').getAttribute('d'),'m5 5 7 7-7 7m8-14 7 7-7 7')
                const recoveryCards = rules.locator('.sk-rule-recovery .sk-card-compact[data-card-tone="recovery"]')
                assert.equal(await recoveryCards.count(),edition === 'classic' ? 0 : 2)
                if (edition !== 'classic') {
                    assert.equal(await recoveryCards.first().getAttribute('data-card-art'),'recovery')
                    assert.equal(await recoveryCards.last().getAttribute('aria-label'),'Lifeguard float')
                    assert.ok(await recoveryCards.locator('img').evaluateAll(images=>images.every(img=>img.complete && img.naturalWidth>0)))
                }
                assert.ok(await rules.getByText('Reach the beach to win.',{exact:true}).isVisible())
                assert.ok(await rules.locator('.sk-rule-hud-key .r1-effect-chip').count() === 3)
                if (edition !== 'classic') {
                    const dice = rules.locator('.sk-rule-dice-example .r1-die')
                    assert.equal(await dice.count(),4)
                    assert.deepEqual(await dice.evaluateAll(nodes => nodes.map(el => el.querySelectorAll('[data-visible="true"]').length)),[6,4,2,3])
                    assert.equal(await rules.locator('[data-dice-pair]').count(),2)
                    assert.ok(await rules.getByText('Result: both lose 1 energy.',{exact:true}).isVisible())
                }
                assert.equal(await rules.locator('.sk-visual-details[open]').count(),0)
                await rules.locator('.sk-visual-details summary').first().click()
                assert.equal(await rules.locator('.sk-visual-details[open]').count(),1)
                await rules.getByRole('button',{name:'Card library'}).click()
                await assertRulesNavigationContrast(rules, theme)
                const cards = rules.locator('.sk-rules-card-grid button.r1-card-view')
                assert.equal(await cards.count(),edition === 'classic' ? 18 : edition === 'dynamic' ? 15 : 14)
                const scroll = rules.locator('.sk-rules-scroll')
                assert.equal(await scroll.evaluate(el => getComputedStyle(el).overflowY), 'auto')
                if (viewport.height <= 568) assert.ok(await scroll.evaluate(el => el.scrollHeight > el.clientHeight))
                await cards.last().scrollIntoViewIfNeeded()
                assert.ok(await cards.last().evaluate(el => {
                    const card = el.getBoundingClientRect()
                    const panel = el.closest('.sk-rules-scroll').getBoundingClientRect()
                    return card.bottom > panel.top && card.top < panel.bottom
                }), 'Last library card is reachable inside the rules modal')
                await scroll.evaluate(el => {el.scrollTop = 0})
                const checkLibraryFaces = async locator => {
                    const invalid = await locator.evaluateAll(nodes => nodes.flatMap(card => {
                        const style = getComputedStyle(card)
                        const title = card.querySelector('strong')
                        const box = title.getBoundingClientRect()
                        const cardBox = card.getBoundingClientRect()
                        const family = card.querySelector('.sk-card-family')
                        const range = document.createRange()
                        range.selectNodeContents(title)
                        const lines = [...range.getClientRects()]
                        const words = [...title.textContent.matchAll(/\S+/g)]
                        const text = title.firstChild
                        const intact = words.every(word => {
                            range.setStart(text,word.index)
                            range.setEnd(text,word.index+word[0].length)
                            return range.getClientRects().length === 1
                        })
                        const fits = lines.length <= 2 && lines.every(line =>
                            line.left >= box.left + box.width*.10-1 &&
                            line.right <= box.right-box.width*.10+1 &&
                            line.top >= box.top+box.height*.10-1 &&
                            line.bottom <= box.bottom-box.height*.10+1)
                        const valid = cardBox.width >= 87 && Math.abs(cardBox.width/cardBox.height-5/7)<.04 &&
                            family && family.dataset.family===card.dataset.cardTone &&
                            style.backgroundColor===getComputedStyle(family).backgroundColor &&
                            style.backgroundImage.includes('linear-gradient') &&
                            style.borderTopColor==='rgb(255, 243, 220)' &&
                            getComputedStyle(title).backgroundImage.includes('data:image/svg+xml') &&
                            intact && fits
                        return valid ? [] : [{name:title.textContent,width:cardBox.width,background:style.backgroundColor,lines:lines.length,intact,fits}]
                    }))
                    assert.deepEqual(invalid, [], 'Rules uses the original card face and an intact title inside its ivory ribbon')
                }
                await checkLibraryFaces(cards)
                await rules.getByRole('button',{name:'Island',exact:true}).click()
                const island = rules.getByRole('region',{name:'Island',exact:true})
                await island.waitFor()
                assert.ok(await island.getByText('Max. '+(edition==='classic'?4:5),{exact:true}).isVisible())
                await rules.getByRole('button',{name:'Tsunami',exact:true}).click()
                const detail = rules.getByRole('region',{name:'Tsunami'})
                await detail.waitFor()
                await checkLibraryFaces(cards)
                await checkLibraryFaces(detail.locator('.r1-card-view'))
                const facts = detail.locator('[data-card-effects="Tsunami"] .r1-effect-chip')
                assert.ok(await facts.count() >= 2)
                assert.equal(await detail.locator('.sk-visual-details[open]').count(),0)
                await detail.locator('.sk-visual-details summary').click()
                assert.equal(await detail.locator('.sk-visual-details[open]').count(),1)
                await detail.locator('.sk-visual-details summary').click()
                assert.ok((await detail.innerText()).includes('Copies in the deck: ' + (edition === 'classic' ? 4 : edition === 'fixed' ? 3 : 2)))
                assert.ok(await cards.first().evaluate(el => {const b=el.getBoundingClientRect();return Math.abs(b.width/b.height-5/7)<.04}))
                await rules.screenshot({path:path.join(output,'rules-cards-'+theme+'-'+edition+'.png')})
                const close = shell.getByRole('button',{name:'Close match utility'})
                assert.ok(await close.evaluate(el => el.classList.contains('r1-close-button')))
                assert.equal(await close.locator('svg').count(),1)
                await page.mouse.move(0,0)
                const closeStyle = await close.evaluate(el => {
                    const css = getComputedStyle(el), box = el.getBoundingClientRect()
                    return {background:css.backgroundColor, border:css.borderTopWidth, width:box.width,height:box.height}
                })
                assert.equal(closeStyle.background,'rgba(0, 0, 0, 0)')
                assert.equal(closeStyle.border,'0px')
                assert.ok(closeStyle.width >= 44 && closeStyle.height >= 44)
                await close.click()
                assert.ok(await utility.getByRole('button',{name:'Rules',exact:true}).evaluate(el => el === document.activeElement))
                await utility.getByRole('button',{name:'Settings',exact:true}).click()
                const settings = shell.getByRole('region',{name:'Settings',exact:true})
                assert.equal(await settings.getByRole('button',{name:'2D',exact:true}).count(),0)
                const next = theme === 'light' ? 'Dark' : 'Light'
                await settings.getByRole('button',{name:next,exact:true}).click()
                await page.waitForFunction(value => document.querySelector('.sk-next-match').dataset.theme === value,next.toLowerCase())
                await settings.getByRole('combobox',{name:'Language'}).selectOption('pt-PT')
                await shell.getByRole('region',{name:'Definições',exact:true}).waitFor()
                await shell.getByRole('combobox',{name:'Idioma'}).selectOption('en')
                await settings.waitFor()
                await settings.screenshot({path:path.join(output,'match-settings-'+theme+'-'+edition+'.png')})
                await settings.getByRole('button',{name:next,exact:true}).focus()
                await page.keyboard.press('Escape')
                assert.equal(await settings.count(),0)
            }, {theme,edition})
        }
        for (const [theme,edition,viewport] of [
            ['light','classic',{width:320,height:568}],
            ['dark','dynamic',{width:1440,height:900}],
            ['light','fixed',{width:780,height:320}],
            ['dark','classic',{width:390,height:844}],
            ['light','dynamic',{width:390,height:844}],
            ['dark','fixed',{width:320,height:568}],
        ]) {
            await open('Screens/Rules','Full page',viewport,async page => {
                const reference = page.locator('.sk-rules-page')
                await reference.getByRole('heading',{name:'Rules',level:1}).waitFor()
                await assertRulesNavigationContrast(reference, theme)
                assert.ok(await reference.getByText('Reach the beach to win.',{exact:true}).isVisible())
                await reference.getByRole('button',{name:'Card library'}).click()
                await assertRulesNavigationContrast(reference, theme)
                const cards = reference.locator('.sk-rules-card-grid button.r1-card-view')
                assert.equal(await cards.count(),edition==='classic'?18:edition==='dynamic'?15:14)
                const root = reference.locator('..')
                assert.equal(await root.evaluate(el => getComputedStyle(el).overflowY), 'visible')
                const scrollRange = await page.evaluate(() => document.scrollingElement.scrollHeight - innerHeight)
                if (viewport.height <= 568) assert.ok(scrollRange > 0, 'Short reference viewport must scroll')
                if (scrollRange > 0) {
                    await page.mouse.move(Math.floor(viewport.width/2), Math.floor(viewport.height/2))
                    await page.mouse.wheel(0, Math.min(300, scrollRange))
                    await page.waitForFunction(() => document.scrollingElement.scrollTop > 0)
                }
                await cards.last().scrollIntoViewIfNeeded()
                assert.ok(await cards.last().evaluate(el => {
                    const rect = el.getBoundingClientRect()
                    return rect.bottom > 0 && rect.top < innerHeight
                }), 'Last library card is reachable in the reference tab')
                await page.evaluate(() => window.scrollTo(0, 0))
                assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
                await reference.screenshot({path:path.join(output,'rules-page-'+theme+'-'+edition+'-'+viewport.width+'.png')})
            },{theme,edition})
        }
        for (const [theme, edition, view] of [['light', 'dynamic', '3d'], ['dark', 'fixed', '2d'], ['dark', 'classic', '3d']]) {
            await open('Components/Players/Player HUD', 'Roster / mixed states', {width: 1440, height: 900}, async page => {
                const roster = page.locator('.sk-player-hud-roster')
                await roster.locator('.r1-player-badge[data-turn-status="upNext"]').waitFor()
                for (const status of ['played', 'now', 'upNext', 'next']) {
                    assert.equal(await roster.locator('[data-turn-status="' + status + '"]').count(), 1)
                }
                const fallen = roster.locator('[data-player-condition="fallen"]')
                assert.equal(await fallen.count(), 1)
                assert.match(await fallen.getAttribute('aria-label'), /0 of \d+ energy/)
                assert.equal(await roster.locator('.sk-bot-identity').count(), 3)
                assert.equal(await page.locator('.sk-surfboard-core').count(), 0)
                assert.ok(await fallen.locator('.r1-player-compact-state').isVisible())
                assert.ok(await fallen.locator('.r1-player-compact-state svg').isVisible())
                assert.match(await fallen.locator('.sk-player-portrait').evaluate(el => getComputedStyle(el).filter), /grayscale/)
                const marker = await fallen.locator('.r1-player-compact-state').boundingBox()
                const portrait = await fallen.locator('.r1-player-avatar').boundingBox()
                assert.ok(marker.x >= portrait.x - 3 && marker.x + marker.width <= portrait.x + portrait.width + 3, 'Condition belongs to the avatar')
                assert.ok(await roster.locator('[data-order-status="played"] .r1-sidebar-player-rank').isVisible())
                assert.equal(await roster.locator('[data-order-status="now"] .r1-sidebar-player-rank').isVisible(), false)
                if (edition !== 'classic') {
                    const protectedPlayer = roster.locator('[data-player-condition="protected"]')
                    assert.match(await protectedPlayer.getAttribute('aria-label'), /Protected, Drop In shield/)
                    assert.ok(await protectedPlayer.locator('.r1-player-compact-state').isVisible())
                }
                assert.equal(await fallen.locator('.sk-roster-condition-label').isVisible(), false)
                const active = roster.locator('[data-current="true"]')
                await active.hover()
                await active.focus()
                assert.ok(await active.evaluate(el => getComputedStyle(el).outlineStyle !== 'none'))
                assert.equal(await active.getAttribute('aria-current'), 'step')
            }, {theme, edition, view})
        }
        await open('Components/Players/Player HUD', 'Roster / attack target (R1)', {width: 1440, height: 900}, async page => {
            const target = page.locator('.r1-player-badge[data-attack-target="true"]')
            await target.waitFor()
            assert.equal(await target.count(), 1)
            assert.ok(await target.locator('.r1-player-avatar .sk-roster-target-marker').isVisible())
            assert.equal(await target.evaluate(el => getComputedStyle(el, '::before').borderTopColor), 'rgb(255, 183, 164)')
            assert.equal(await page.locator('.sk-surfboard-core').count(), 0)
        }, {theme: 'dark', edition: 'dynamic'})
        await open('Components/Forms & Selection/Participant controller', 'Responsive chooser', { width: 1440, height: 900 }, async page => {
            const wrapper = page.locator('.sk-controller-review-width')
            const control = wrapper.locator('.sk-controller-carousel')
            for (const [width, density, columns] of [[500,'full',4],[324,'compact',4],[204,'compact',4],[180,'compact',2],[100,'compact',2],[500,'full',4]]) {
                await wrapper.evaluate((el, width) => { el.style.width = width + 'px' }, width)
                await page.waitForFunction(({ density, columns }) => {
                    const el = document.querySelector('.sk-controller-review-width .sk-controller-carousel')
                    return el?.dataset.density === density && el?.dataset.columns === String(columns)
                }, { density, columns })
                assert.equal(await control.locator('.sk-controller-option').count(), 4)
                assert.equal(await control.locator('.sk-controller-step').count(), 0)
                assert.equal(await control.getAttribute('data-controller'), 'hard')
                assert.equal(await control.locator('[aria-pressed="true"]').count(), 1)
                for (const [label, level] of [['Medium bot','medium'],['Easy bot','easy'],['Human','human'],['Hard bot','hard']]) {
                    const option = control.getByRole('button', { name: label, exact: true })
                    await option.click()
                    assert.equal(await control.getAttribute('data-controller'), level)
                    await option.click()
                    assert.equal(await control.getAttribute('data-controller'), level)
                    assert.ok(await option.evaluate(el => el.getBoundingClientRect().width >= 44 && el.getBoundingClientRect().height >= 44))
                }
                assert.ok(await control.evaluate(el => el.scrollWidth <= el.clientWidth + 2))
            }
        })
        for (const [width, height] of [[320,460],[390,844],[780,320],[768,1024],[1440,900]]) {
            await open('Screens/Online/Match setup', 'Configure participants', { width, height }, async page => {
                await page.getByRole('button', { name: 'Play', exact: true }).click()
                await page.getByRole('button', { name: '7', exact: true }).click()
                const seats = page.locator('.sk-setup-controller-grid[data-variant="carousel"] > div')
                assert.equal(await seats.count(), 7)
                const firstRow = await seats.evaluateAll(nodes => nodes.filter(el => Math.abs(el.getBoundingClientRect().top - nodes[0].getBoundingClientRect().top) < 2).length)
                if (width <= 390) assert.equal(firstRow, 1)
                if (width >= 1440) assert.ok(firstRow > 1)
                const controls = page.locator('.sk-next-match-setup .sk-controller-carousel')
                assert.equal(await controls.count(), 6)
                for (const locale of ['en','pt-PT','pt-BR','fr','es']) {
                    await page.locator('.sk-next-language select').selectOption(locale)
                    await page.waitForFunction(locale => document.querySelector('.sk-next')?.lang === locale, locale)
                    for (const theme of ['light','dark']) {
                        await page.locator('.sk-next-theme button').nth(theme === 'light' ? 0 : 1).click()
                        await page.locator('.sk-next[data-theme="' + theme + '"]').waitFor()
                        assert.equal(await controls.locator('.sk-controller-option').count(), 24)
                        assert.equal(await controls.locator('[aria-pressed="true"]').count(), 6)
                        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
                        assert.ok(await controls.locator('.sk-controller-option').evaluateAll(nodes => nodes.every(el => el.clientWidth >= 42 && el.clientHeight >= 42 && el.scrollWidth <= el.clientWidth + 2)))
                    }
                }
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
            })
        }
        await open('Components/Cards/Faces', 'Interactive face', { width: 390, height: 844 }, async page => {
            const card = page.getByRole('button', { name: 'Island', exact: true })
            await card.click()
            assert.equal(await card.getAttribute('aria-pressed'), 'true')
            await card.click()
            assert.equal(await card.getAttribute('aria-pressed'), 'false')
            await card.locator('img').evaluate(img => img.decode())
            assert.equal(await card.evaluate(el => getComputedStyle(el).aspectRatio), '5 / 7')
            const dimensions = await card.evaluate(el => ({ width: el.offsetWidth, height: el.offsetHeight }))
            assert.ok(Math.abs(dimensions.width / dimensions.height - 5 / 7) < .02)
        })
        // Capture the real DOM at native 48 CSS pixels, with high-DPI output.
        for (const theme of ['light', 'dark']) {
            await open('Legacy/Design comparisons/Card energy placement', 'Energy placement comparison', { width: 390, height: 844 }, async page => {
                const review = page.locator('[data-card-visual-review]')
                await review.waitFor()
                await review.locator('img').evaluateAll(nodes => Promise.all(nodes.map(img => img.decode())))
                await page.evaluate(() => document.fonts.ready)
                for (const placement of ['top', 'bottom']) {
                    const row = review.locator('[data-review-placement="' + placement + '"]')
                    const cards = row.locator('[data-card-variant="compact"]')
                    assert.equal(await cards.count(), 4)
                    assert.deepEqual(await row.locator('.sk-recovery-energy').allInnerTexts(), ['+1', '+3'])
                    assert.ok(await cards.evaluateAll(nodes => nodes.every(card => {
                        if (card.offsetWidth !== 48 || card.offsetHeight !== 48) return false
                        const effect = card.querySelector('.sk-recovery-energy')
                        if (!effect) return true
                        const art = card.querySelector('.sk-recovery-art').getBoundingClientRect()
                        const band = effect.parentElement.getBoundingClientRect()
                        const frame = card.getBoundingClientRect()
                        const icon = card.querySelector('.sk-card-family').getBoundingClientRect()
                        return card.dataset.energyPlacement === card.closest('[data-review-placement]').dataset.reviewPlacement &&
                            band.left >= frame.left && band.right <= frame.right &&
                            band.top >= frame.top && band.bottom <= frame.bottom &&
                            icon.left >= frame.left && icon.right <= frame.right &&
                            (card.dataset.energyPlacement === 'top' ? band.bottom <= art.top : band.top >= art.bottom)
                    })), 'Both energy placements fit the real command without covering the artwork')
                }
                await review.screenshot({path: path.join(output, 'cards-energy-comparison-' + theme + '-48px@3x.png'), animations: 'disabled', scale: 'device'})
            }, {theme, deviceScaleFactor: 3})
        }
        await open('Components/Cards/Faces', 'Compact action cards', { width: 320, height: 568 }, async page => {
            const choices = page.locator('[data-compact-recovery] [data-card-variant="compact"]')
            await choices.first().waitFor()
            assert.equal(await choices.count(), 2)
            assert.deepEqual(await choices.locator('.sk-recovery-energy').allInnerTexts(), ['+1', '+3'])
            assert.equal(await page.locator('[data-compact-catalog] [data-card-variant="compact"]').count(), 16)
            assert.ok(await choices.evaluateAll(nodes => nodes.every(node => node.offsetWidth === 48 && node.offsetHeight === 48)))
            const compactFaces = page.locator('[data-compact-catalog] [data-card-variant="compact"]')
            assert.equal(new Set(await compactFaces.evaluateAll(nodes => nodes.map(node => getComputedStyle(node).backgroundColor))).size, 6)
            for (const theme of ['Light', 'Dark']) {
                await page.getByRole('button', { name: theme, exact: true }).click()
                for (const group of [choices, compactFaces]) {
                    assert.ok(await group.evaluateAll(nodes => nodes.every(node => {
                        const outer = node.getBoundingClientRect()
                        const art = node.querySelector('.sk-recovery-art').getBoundingClientRect()
                        const image = node.querySelector('img').getBoundingClientRect()
                        const footer = node.querySelector('.sk-compact-card-footer')?.getBoundingClientRect()
                        const effect = node.querySelector('.sk-recovery-energy')?.getBoundingClientRect()
                        const family = node.querySelector('.sk-card-family')
                        const style = getComputedStyle(node)
                        const aligned = Math.abs(art.left - image.left) < 1 && Math.abs(art.width - image.width) < 1 &&
                            Math.abs(art.height - image.height) < 1 && art.width >= outer.width - 6
                        return aligned && family?.dataset.family === node.dataset.cardTone &&
                            style.backgroundColor === getComputedStyle(family).backgroundColor &&
                            (effect ? node.dataset.energyPlacement === 'bottom' && !!footer &&
                            Math.abs(footer.width - art.width) < 1 &&
                            Math.abs(footer.left - art.left) < 1 && footer.top >= art.bottom &&
                            footer.top - art.bottom <= 2 && effect.top >= footer.top &&
                            effect.bottom <= footer.bottom && effect.right <= footer.right + 1
                            : !footer && art.height >= outer.height - 6)
                    })), 'Compact art, family color and lower contextual footer remain aligned')
                }
            }
        })
        await open('Components/Cards/Faces', 'Card backs', { width: 390, height: 844 }, async page => {
            const backs = page.locator('[data-card-side="back"]')
            await backs.first().waitFor()
            assert.equal(await backs.count(), 2)
            for (const theme of ['Light', 'Dark']) {
                await page.getByRole('button', { name: theme, exact: true }).click()
                for (const back of await backs.all()) {
                    assert.equal(await back.locator('.sk-card-family, .sk-recovery-energy, strong').count(), 0)
                    assert.equal(await back.getAttribute('aria-label'), 'Card back')
                    assert.ok(await back.locator('img').evaluate(async img => {
                        await img.decode()
                        const style = getComputedStyle(img)
                        const inner = img.getBoundingClientRect()
                        const frame = img.parentElement.getBoundingClientRect()
                        return img.naturalWidth === 750 && img.naturalHeight === 1050 &&
                            style.objectFit === 'cover' && inner.width >= frame.width - 10 &&
                            inner.height >= frame.height - 10 && img.src.includes('cardback-full')
                    }))
                    const box = await back.boundingBox()
                    const compact = await back.getAttribute('data-card-variant') === 'compact'
                    assert.ok(compact ? box.width === 48 && box.height === 48 : Math.abs(box.width / box.height - 5 / 7) < .02)
                }
            }
        })
        for (const viewport of [{ width: 320, height: 568 }, { width: 1440, height: 900 }]) {
            await open('Components/Cards/Faces', 'Recovery artwork', viewport, async page => {
                const variants = page.locator('[data-recovery-variants] img, [data-recovery-compact-variants] img')
                await variants.first().waitFor()
                assert.equal(await variants.count(), 4)
                for (const theme of ['Light', 'Dark']) {
                    await page.getByRole('button', { name: theme, exact: true }).click()
                    const art = await variants.evaluateAll(async nodes => {
                        await Promise.all(nodes.map(img => img.decode()))
                        return nodes.map(img => ({ src: img.src, width: img.naturalWidth, height: img.naturalHeight,
                            position: getComputedStyle(img).objectPosition }))
                    })
                    assert.equal(new Set(art.map(img => img.src)).size, 1)
                    assert.ok(art.every(img => img.width === 720 && img.height === 710))
                    assert.equal(art[3].position, '50% 0%')
                    assert.equal(await page.locator('[data-recovery-variants] .sk-recovery-energy').count(), 0)
                    assert.equal(await page.locator('[data-recovery-compact-variants] .sk-recovery-energy').innerText(), '+1')
                    await assertUniformCards(page.locator('[data-recovery-variants] .r1-card-view'), 1)
                }
            })
        }
        for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 780, height: 320 }, { width: 768, height: 1024 }, { width: 1440, height: 900 }]) {
            await open('Components/Cards/Faces', 'All R1 artwork', viewport, async page => {
                const cards = page.locator('[data-card-category] .r1-card-view')
                await cards.first().waitFor()
                for (const theme of ['Light', 'Dark']) {
                    await page.getByRole('button', { name: theme, exact: true }).click()
                    await page.locator('.sk-next[data-theme="' + theme.toLowerCase() + '"]').waitFor()
                    await assertUniformCards(cards, 15)
                    const groups = await page.locator('[data-card-category]').evaluateAll(nodes => nodes.map(el => ({
                        tone: el.dataset.cardCategory, cards: [...el.children].map(card => card.dataset.cardTone),
                    })))
                    assert.equal(groups.length, 6)
                    assert.deepEqual(groups.map(g => g.cards.length), [3, 4, 2, 3, 1, 2])
                    assert.ok(groups.every(g => g.cards.every(tone => tone === g.tone)))
                    const coconut = cards.filter({hasText:'Coconut'})
                    assert.equal(await coconut.count(), 1)
                    assert.equal(await coconut.getAttribute('data-card-tone'), 'recovery')
                    const faces = await cards.evaluateAll(nodes => nodes.map(card => ({
                        family: card.querySelector('.sk-card-family')?.dataset.family,
                        tone: card.dataset.cardTone,
                        icon: card.querySelector('.sk-card-family svg')?.innerHTML,
                        visible: getComputedStyle(card.querySelector('.sk-card-family')).display !== 'none',
                        color: getComputedStyle(card).getPropertyValue('--r1-card-accent').trim(),
                        text: card.textContent.trim(),
                        title: card.querySelector('strong').textContent.trim(),
                    })))
                    assert.ok(faces.every(face => face.family === face.tone && face.visible && face.icon && face.text === face.title))
                    assert.equal(new Set(faces.map(face => face.icon)).size, 6)
                    assert.equal(new Set(faces.map(face => face.color)).size, 6)
                    const overflowingTitles = await cards.evaluateAll(nodes => nodes.flatMap(card => {
                        const title = card.querySelector('strong')
                        const box = title.getBoundingClientRect()
                        const range = document.createRange()
                        range.selectNodeContents(title)
                        const lines = [...range.getClientRects()]
                        // The central ivory portion of the wave ribbon is wider
                        // and taller than its decorative curled ends.
                        return lines.every(line =>
                            line.left >= box.left + box.width * .10 - 1 &&
                            line.right <= box.right - box.width * .10 + 1 &&
                            line.top >= box.top + box.height * .10 - 1 &&
                            line.bottom <= box.bottom - box.height * .10 + 1
                        ) ? [] : [title.textContent]
                    }))
                    assert.deepEqual(overflowingTitles, [], 'Every title fits inside the ivory ribbon, including wrapped names')
                    assert.ok(await cards.evaluateAll(nodes => nodes.every(el => el.tagName === 'DIV' && !el.hasAttribute('aria-disabled'))))
                    await cards.locator('img').evaluateAll(imgs => Promise.all(imgs.map(img => img.decode())))
                    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
                }
            })
            await open('Components/Cards/Faces', 'State comparison', viewport, async page => {
                const cards = page.locator('.sk-next-cards .r1-card-view')
                await cards.first().waitFor()
                await assertUniformCards(cards, 6)
                assert.equal(await page.locator('.r1-new-card-badge').count(), 2)
                assert.equal(await page.locator('.r1-card-unavailable-icon').count(), 2)
                const combined = page.locator('.r1-card-view[data-new-card="true"][aria-disabled="true"]')
                assert.equal(await combined.count(), 1)
                await combined.press('Enter')
                await page.getByRole('status').filter({ hasText: 'Inspected (unavailable): Island' }).waitFor()
                assert.equal(await combined.count(), 0)
                assert.equal(await page.getByRole('status').filter({ hasText: 'Inspected (unavailable): Island' }).count(), 1)
                assert.equal(await page.locator('.r1-card-view[aria-pressed="true"]').count(), 1)
                assert.equal(await page.locator('.r1-card-unavailable-icon').count(), 2)
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
            })
        }
        for (const name of ['Dynamic / waiting', 'Fixed / waiting', 'Classic / waiting', 'Classic / opening phase']) {
            await open('Legacy/Gameplay/Card inspection', name, { width: 390, height: 844 }, async page => {
                if (name.endsWith('/ waiting')) {
                    await page.getByRole('button', { name: 'Show cards', exact: true }).click()
                }
                const inspect = page.getByRole('button', { name: /^Inspect / }).first()
                await inspect.focus()
                const detail = page.getByRole('status', { name: 'Card information' })
                await detail.waitFor()
                if (await detail.locator('.sk-visual-details summary').count()) {
                    assert.ok(await detail.locator('[data-card-effects] .r1-effect-chip').count() > 0)
                    await detail.locator('.sk-visual-details summary').click()
                }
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
        await open('Legacy/Gameplay/Discard', 'Public cards', { width: 390, height: 844 }, async page => {
            await page.getByRole('button', { name: 'Inspect discarded Island' }).click()
            await page.getByRole('status', { name: 'Discarded card detail' }).waitFor()
            await page.getByRole('button', { name: 'Close discarded cards' }).click()
            assert.equal(await page.getByLabel('Discarded cards', { exact: true }).count(), 0)
        })
        await open('Legacy/Gameplay/Player HUD', 'Waiting viewer', { width: 320, height: 568 }, async page => {
            await page.getByRole('group', { name: /^Your resources:/ }).waitFor()
            assert.match(await page.getByRole('group', { name: /^Your resources:/ }).innerText(), /Waiting/)
        })
        for (const name of ['Round one', 'Fixed round one']) {
            for (const viewport of [
                { width: 320, height: 568 }, { width: 390, height: 844 },
                { width: 320, height: 460 }, { width: 780, height: 320 },
                { width: 768, height: 1024 }, { width: 1440, height: 900 },
            ]) {
                await open('Legacy/Gameplay/Turn Dock', name, viewport, async page => {
                    const dock = page.getByRole('group', { name: 'Player control dock' })
                    const resources = dock.getByRole('group', { name: /3 of 5 energy, 2 cards/ })
                    await resources.waitFor()
                    const cards = dock.getByRole('button', { name: 'Hide cards', exact: true })
                    const drop = dock.getByRole('button', { name: 'Drop In', exact: true })
                    await cards.waitFor()
                    assert.equal(await cards.getAttribute('aria-expanded'), 'true')
                    assert.equal(await drop.isDisabled(), true)
                    await dock.locator('.r1-drop-unavailable').waitFor()
                    assert.equal(await dock.locator('.r1-drop-unavailable').innerText(), 'Attacks unlock in round 2.')
                    await dock.locator('.r1-select-hex').waitFor()
                    await cards.click()
                    const show = dock.getByRole('button', { name: 'Show cards', exact: true })
                    assert.equal(await show.getAttribute('aria-expanded'), 'false')
                    await page.locator('.r1-hand').waitFor({ state: 'detached' })
                    await show.click()
                    await page.locator('.r1-hand').waitFor()
                    assert.equal(await cards.getAttribute('aria-expanded'), 'true')
                    const box = await dock.boundingBox()
                    assert.ok(box && box.x >= -1 && box.x + box.width <= viewport.width + 1, 'Dock must fit the viewport')
                    await dock.screenshot({ path: path.join(output, 'turn-dock-' + name.replaceAll(' ', '-') + '-' + viewport.width + 'x' + viewport.height + '.png') })
                })
            }
        }
        for (const name of ['Post movement / Dynamic', 'Post movement / Fixed']) {
            for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 720 }, { width: 1440, height: 900 }]) {
                await open('Legacy/Gameplay/Turn Dock', name, viewport, async page => {
                    const result = page.getByLabel('Drop In dice results')
                    await result.waitFor()
                    assert.equal(await result.locator('[data-role="attacker"] .r1-dice-role').innerText(), 'Attacker')
                    assert.equal(await result.locator('[data-role="defender"] .r1-dice-role').innerText(), 'Defender')
                    await page.getByRole('button', { name: 'Close dice result' }).click()
                    const dock = page.getByRole('group', { name: 'Player control dock' })
                    const row = dock.locator('.r1-turn-summary')
                    await row.getByRole('button', { name: 'End turn' }).waitFor()
                    await row.getByRole('button', { name: 'Reopen dice result' }).waitFor()
                    const boxes = await row.locator(':scope > button, :scope > .r1-turn-card > button').evaluateAll(buttons =>
                        buttons.filter(b => b.getClientRects().length).map(b => {
                            const r = b.getBoundingClientRect()
                            return { left: r.left, right: r.right, top: r.top, bottom: r.bottom }
                        }))
                    assert.equal(boxes.length, 4)
                    assert.ok(boxes.every(b => b.left >= -1 && b.right <= viewport.width + 1 &&
                        b.top >= -1 && b.bottom <= viewport.height + 1), 'Actions must remain inside viewport')
                    if (viewport.width >= 1280)
                        assert.ok(Math.max(...boxes.map(b => b.top)) - Math.min(...boxes.map(b => b.top)) < 2,
                            'Cards, Drop In, dice and End turn must share a desktop row')
                })
            }
        }
        await open('Legacy/Gameplay/Turn Dock', 'Waiting viewer', { width: 390, height: 844 }, async page => {
            const dock = page.getByRole('group', { name: 'Player control dock' })
            await dock.getByRole('group', { name: /3 of 5 energy, 2 cards/ }).waitFor()
            assert.match(await dock.innerText(), /Waiting/)
            assert.equal(await dock.getByRole('button', { name: 'Drop In', exact: true }).count(), 0)
            await dock.getByRole('button', { name: 'Show cards', exact: true }).click()
            await page.getByRole('group', { name: /Player \d+ hand/ }).waitFor()
        })
        for (const [name, edition, theme, waiting] of [
            ['Waiting for turn', 'dynamic', 'light', true],
            ['Waiting for turn', 'fixed', 'dark', true],
            ['Waiting for turn', 'classic', 'light', true],
            ['Opening phase (Classic)', 'classic', 'dark', false],
        ]) {
            await open('Components/Cards/Inspection', name, { width: 390, height: 844 }, async page => {
                if (waiting) {
                    await page.getByRole('button', { name: 'Show cards', exact: true }).click()
                }
                const inspect = page.getByRole('button', { name: /^Inspect / }).first()
                await inspect.focus()
                const detail = page.getByRole('status', { name: 'Card information' })
                await detail.waitFor()
                assert.equal(await page.locator('.sk-next-match').getAttribute('data-theme'), theme)
                assert.equal(await detail.evaluate(el => getComputedStyle(el).backgroundColor),
                    theme === 'dark' ? 'rgb(17, 51, 69)' : 'rgb(255, 255, 255)')
                if (await detail.locator('.sk-visual-details summary').count()) {
                    assert.ok(await detail.locator('[data-card-effects] .r1-effect-chip').count() > 0)
                    await detail.locator('.sk-visual-details summary').click()
                }
                assert.ok((await detail.locator('p').innerText()).trim().length > 0)
                assert.notEqual(await detail.locator('p').innerText(), 'No effect description available for this card.')
                await inspect.click()
                await detail.waitFor()
                assert.equal(await inspect.getAttribute('aria-pressed'), 'true')
                await assertThemeText(detail.locator('p'), theme === 'dark' ? 'rgb(17, 51, 69)' : 'rgb(255, 255, 255)')
                if (waiting) {
                    assert.match(await detail.innerText(), /Read only/)
                    const raised = theme === 'dark' ? 'rgb(25, 63, 80)' : 'rgb(237, 246, 245)'
                    await assertThemeText(detail.locator('small'), raised)
                    await assertThemeText(page.locator('.sk-viewer-hand > small'), raised)
                    assert.equal(await page.locator('.r1-player-badge[data-viewer="true"] .sk-energy-value').evaluate(el => getComputedStyle(el).color), theme === 'dark' ? 'rgb(242, 250, 249)' : 'rgb(18, 57, 74)')
                    assert.match(await page.locator('.sk-surfboard-outline').evaluate(el => getComputedStyle(el).fill), /url\(.*-rim/ )
                }
                await page.getByRole('button', { name: 'Close card information' }).click()
                await detail.waitFor({ state: 'detached' })
            }, { edition, theme })
        }
        for (const edition of ['dynamic', 'fixed']) {
            for (const viewport of [
                { width: 320, height: 460 }, { width: 780, height: 320 },
                { width: 1024, height: 500 }, { width: 1440, height: 900 }, { width: 1920, height: 1080 },
            ]) {
                await open('Components/Match/Surfboard HUD', 'Opening turn', viewport, async page => {
                    const dock = page.getByRole('group', { name: 'Player control dock' })
                    await dock.waitFor()
                    await assertSurfboardCore(dock)
                    const cards = dock.getByRole('button', { name: 'Hide cards', exact: true })
                    await cards.waitFor()
                    assert.equal(await cards.getAttribute('aria-expanded'), 'true')
                    assert.equal(await dock.getByRole('button', { name: 'Drop In', exact: true }).count(), 0)
                    assert.equal(await dock.locator('.r1-drop-unavailable').count(), 0)
                    const guidance = dock.locator('.r1-select-hex')
                    await guidance.waitFor()
                    await assertThemeText(guidance)
                    assert.equal(await guidance.locator('svg.r1-feedback-icon').count(), 1)
                    assert.equal(await guidance.locator('[data-icon="hex"]').count(), 1)
                    assert.equal(await guidance.locator('[data-icon="hex-range"]').count(), 0)
                    assert.equal(await guidance.locator('svg').evaluate(el => getComputedStyle(el).color), 'rgb(8, 113, 125)')
                    await assertMovementWood(guidance)
                    const hintBox = await guidance.boundingBox()
                    assert.equal(await guidance.evaluate(el => getComputedStyle(el).backgroundColor),
                        'rgb(255, 240, 204)', 'Guidance masks the decorative stringer')
                    const inventoryBox = await cards.boundingBox()
                    const deckBox = await dock.locator('.sk-surfboard-deck-slot').boundingBox()
                    const wing = dock.locator('.sk-surfboard-actions')
                    assert.ok(hintBox && inventoryBox && deckBox)
                    assert.ok(inventoryBox.x + inventoryBox.width <= hintBox.x + 2, 'Inventory is the tail, guidance follows')
                    assert.ok(hintBox.y >= deckBox.y && hintBox.y + hintBox.height <= deckBox.y + deckBox.height)
                    assert.ok(deckBox.width < 440 * deckScale(viewport), 'Opening deck uses content width even on desktop')
                    assert.ok(inventoryBox.height >= 48 * deckScale(viewport), 'Inventory follows responsive control density')
                    assert.ok(deckBox.height >= 72 * deckScale(viewport), 'Deck grows with its actual contents')
                    assert.equal(await dock.locator('.sk-surfboard-finish').count(), 0)
                    assert.equal(await wing.evaluate(el => getComputedStyle(el).backgroundColor), 'rgba(0, 0, 0, 0)')
                    await cards.click()
                    const show = dock.getByRole('button', { name: 'Show cards', exact: true })
                    assert.equal(await show.getAttribute('aria-expanded'), 'false')
                    await page.locator('.r1-hand').waitFor({ state: 'detached' })
                    await show.click()
                    await page.locator('.r1-hand').waitFor()
                    if (viewport.width >= 1200) await assertCenteredHand(page, dock, '.r1-hand')
                    assert.equal(await cards.getAttribute('aria-expanded'), 'true')
                    const box = await dock.boundingBox()
                    assert.ok(box && box.x >= -1 && box.x + box.width <= viewport.width + 1, 'Dock must fit the viewport')
                    await dock.screenshot({ path: path.join(output, 'current-turn-dock-' + edition + '-' + viewport.width + 'x' + viewport.height + '.png') })
                }, { edition, theme: edition === 'fixed' ? 'dark' : 'light' })
            }
        }
        for (const edition of ['dynamic', 'fixed']) {
            for (const [theme, viewport] of [
                ['light', { width: 390, height: 844 }], ['dark', { width: 390, height: 844 }],
                ['light', { width: 1440, height: 900 }], ['dark', { width: 1440, height: 900 }],
            ]) {
                await open('Components/Match/Surfboard HUD', 'Attack / before first roll (R1)', viewport, async page => {
                    const dock = page.getByRole('group', { name: 'Player control dock' })
                    await dock.getByRole('button', { name: 'Drop In', exact: true }).waitFor()
                    assert.equal(await dock.getByRole('button', { name: 'Dice result', exact: true }).count(), 0)
                    await dock.locator('.r1-select-hex').waitFor()
                    const tail = dock.locator('.sk-surfboard-tail-cap')
                    const attack = dock.locator('.sk-surfboard-command-cap[data-command="attack"]')
                    // Narrow layouts may legitimately fall back to individual controls.
                    if (viewport.width >= 600) await attack.waitFor({ state: 'attached' })
                    if (await attack.count()) {
                        assert.equal(await tail.getAttribute('data-band-end'), await attack.getAttribute('data-band-start'),
                            'Cards and Attack must share a seam when no Dice result exists')
                    }
                    assert.equal(await dock.locator('.sk-surfboard-command-cap[data-command="dice"]').count(), 0)
                    await dock.locator('.sk-surfboard-core').screenshot({ path: path.join(output, 'attack-before-dice-' + edition + '-' + theme + '-' + viewport.width + '.png'), animations: 'disabled' })
                }, { edition, theme })
                await open('Components/Match/Surfboard HUD', 'Post-movement decision (R1)', viewport, async page => {
                    const result = page.getByLabel('Drop In dice results')
                    await result.waitFor()
                    assert.equal(await result.locator('[data-role="attacker"] .r1-dice-role').innerText(), 'Attacker')
                    assert.equal(await result.locator('[data-role="defender"] .r1-dice-role').innerText(), 'Defender')
                    const dock = page.getByRole('group', { name: 'Player control dock' })
                    const before = await assertSurfboardCore(dock)
                    for (const meter of await result.locator('.sk-energy-meter').all()) {
                        const value = meter.locator('.sk-energy-value')
                        await assertThemeText(value)
                        assert.equal(await meter.evaluate(el => getComputedStyle(el).backgroundColor), 'rgba(0, 0, 0, 0)')
                        assert.equal(await value.evaluate(el => getComputedStyle(el).borderTopWidth), '0px')
                        assert.equal(await meter.locator('.sk-energy-segments').evaluate(el => getComputedStyle(el).borderTopWidth), '0px')
                    }
                    assert.ok(await dock.locator('.sk-surfboard-tray').isVisible())
                    assert.ok(await dock.locator('.sk-surfboard-tray').locator('[aria-label="Drop In dice results"]').count())
                    const dice = dock.getByRole('button', { name: 'Dice result', exact: true })
                    await dice.waitFor()
                    assert.equal(await dice.getAttribute('aria-expanded'), 'true')
                    assert.equal(await page.locator('.r1-hand').count(), 0)
                    await dice.click()
                    assert.equal(await result.isVisible(), true, 'An already open result stays open')
                    const trayBox = await dock.locator('.sk-surfboard-tray').boundingBox()
                    assert.ok(trayBox && Math.abs(trayBox.x + trayBox.width / 2 - before.x - before.width / 2) <= 3)
                    await dock.getByRole('button', { name: 'Show cards', exact: true }).click()
                    await page.locator('.r1-hand').waitFor()
                    await result.waitFor({ state: 'detached' })
                    await dice.click()
                    await result.waitFor()
                    await page.locator('.r1-hand').waitFor({ state: 'detached' })
                    await page.getByRole('button', { name: 'Close dice result' }).click()
                    await dock.locator('.sk-surfboard-tray').waitFor({ state: 'hidden' })
                    const after = await assertSurfboardCore(dock)
                    assert.ok(Math.abs(before.width - after.width) <= 2 && Math.abs(before.x - after.x) <= 2,
                        'Closing the dice tray preserves the deck width and horizontal anchor')
                    const row = dock.locator('.r1-turn-summary')
                    await dock.locator('.sk-surfboard-finish').getByRole('button', { name: 'End turn' }).waitFor()
                    await row.getByRole('button', { name: 'Dice result' }).waitFor()
                    const die = row.locator('.sk-surfboard-die img')
                    await die.evaluate(img => img.decode())
                    assert.ok(await die.evaluate(img => img.naturalWidth === 80 && img.naturalHeight === 85))
                    assert.ok(await dock.locator('.sk-surfboard-rim-depth').count())
                    assert.ok(await dock.locator('.sk-surfboard-panel-lip').count())
                    const boxes = await row.locator(':scope > button').evaluateAll(buttons =>
                        buttons.filter(b => b.getClientRects().length).map(b => {
                            const r = b.getBoundingClientRect()
                            return { left: r.left, right: r.right, top: r.top, bottom: r.bottom }
                        }))
                    assert.ok(boxes.length === 1 || boxes.length === 2)
                    const geometry = await row.locator(':scope > button').evaluateAll(nodes => nodes.map(node => {
                        const style = getComputedStyle(node)
                        return [node.offsetWidth, node.offsetHeight, style.borderRadius,
                            node.closest('.sk-surfboard-core').dataset.integratedCommands === 'true',
                            node.classList.contains('r1-drop-shortcut') ? 'attack' : 'dice']
                    }))
                    assert.ok(geometry.every(g => Math.abs(g[0] - (viewport.width >= 600 ? (g[4] === 'attack' ? 94 : 70) : 48) * deckScale(viewport)) <= .5 &&
                        g[1] === 48 * deckScale(viewport) &&
                        parseFloat(g[2]) === (g[3] ? 0 : 10 * deckScale(viewport))), JSON.stringify(geometry))
                    const drop = row.getByRole('button', { name: 'Drop In', exact: true })
                    if (await drop.count()) {
                        assert.equal(await drop.isEnabled(), true)
                        const art = drop.locator('img.sk-attack-command-art')
                        await art.evaluate(img => img.decode())
                        assert.ok(await art.evaluate(img => img.naturalWidth === 180 && img.naturalHeight === 120))
                        await dock.getByRole('button', { name: 'Show cards', exact: true }).click()
                        const hand = page.locator('.r1-hand')
                        await hand.waitFor()
                        const beforeAttack = await dock.locator('.sk-surfboard-deck-slot').boundingBox()
                        const face = dock.locator('.sk-surfboard-attack-face')
                        const integrated = await face.count() > 0
                        const diceFill = dock.locator('.sk-surfboard-command-cap[data-command="dice"] .sk-surfboard-command-fill')
                        const idleDiceFill = integrated ? await diceFill.evaluate(el => getComputedStyle(el).fill) : null
                        const idleFilter = integrated ? await face.evaluate(el => getComputedStyle(el).filter) : null
                        const slots = () => dock.locator('.sk-surfboard-core button').evaluateAll(nodes => nodes.map(node => node.className))
                        const previousSlots = await slots()
                        await dock.locator('.sk-surfboard-core').screenshot({path: path.join(output, 'attack-art-idle-' + edition + '-' + theme + '-' + viewport.width + 'x' + viewport.height + '.png'), animations: 'disabled'})
                        await drop.focus()
                        if (integrated) {
                            assert.equal(await drop.evaluate(el => getComputedStyle(el).outlineStyle), 'none')
                            assert.ok(await face.locator('.sk-surfboard-attack-bevel').evaluate(el => getComputedStyle(el).stroke !== 'none'))
                        }
                        await drop.click()
                        await page.getByText('Choose an opponent', {exact: true}).waitFor()
                        await hand.waitFor({state: 'detached'})
                        assert.equal(await result.count(), 0)
                        assert.deepEqual(await slots(), previousSlots)
                        assert.equal(await dock.getByRole('button', { name: 'Show cards', exact: true }).getAttribute('aria-expanded'), 'false')
                        assert.equal(await drop.getAttribute('aria-pressed'), 'true')
                        if (integrated) {
                            await page.waitForFunction(previous => getComputedStyle(document.querySelector('.sk-surfboard-attack-face')).filter !== previous, idleFilter)
                            assert.ok(await face.locator('.sk-surfboard-attack-bevel').count())
                        }
                        assert.equal(await dice.isDisabled(), true)
                        assert.equal(await dock.getByRole('button', { name: 'End turn' }).isDisabled(), true)
                        if (integrated) {
                            assert.equal(await diceFill.evaluate(el => getComputedStyle(el).fill), idleDiceFill, 'Disabled dice retains turquoise material')
                            assert.equal(await drop.evaluate(el => getComputedStyle(el).outlineStyle), 'none')
                            const aligned = await die.evaluate(el => {
                                const a = el.getBoundingClientRect(), b = el.closest('button').getBoundingClientRect()
                                return a.left + a.width / 2 > b.left + b.width / 2 && a.right <= b.right + 1
                            })
                            assert.ok(aligned, 'Dice is optically shifted right within its control')
                        }
                        const during = await dock.locator('.sk-surfboard-deck-slot').boundingBox()
                        assert.ok(Math.abs(beforeAttack.width - during.width) <= 2 && Math.abs(beforeAttack.height - during.height) <= 2, 'Attack selection preserves board dimensions')
                        await assertSurfboardCore(dock)
                        await dock.screenshot({path: path.join(output, 'attack-art-selected-' + edition + '-' + theme + '-' + viewport.width + 'x' + viewport.height + '.png'), animations: 'disabled'})
                        await page.getByRole('button', { name: 'Close attack selection' }).click()
                        assert.equal(await hand.count(), 0)
                        assert.equal(await drop.getAttribute('aria-pressed'), 'false')
                        assert.equal(await dice.isEnabled(), true)
                        assert.deepEqual(await slots(), previousSlots)
                        await dice.click()
                        await result.waitFor()
                        await drop.click()
                        await page.getByText('Choose an opponent', {exact: true}).waitFor()
                        await result.waitFor({state: 'detached'})
                        assert.equal(await hand.count(), 0)
                        assert.deepEqual(await slots(), previousSlots)
                        await page.getByRole('button', { name: 'Close attack selection' }).click()
                        assert.equal(await result.count(), 0)
                        assert.equal(await dice.isEnabled(), true)
                    }
                    if (viewport.width >= 1200) {
                        await dock.locator('.sk-surfboard-command-cap[data-command="dice"]').waitFor({ state: 'attached' })
                        assert.equal(await dock.locator('.sk-surfboard-command-cap[data-command="attack"]').count(), await drop.count())
                        if (await drop.count()) {
                            const diceBox = await dice.boundingBox(), attackBox = await drop.boundingBox()
                            assert.ok(diceBox.x < attackBox.x && attackBox.width > diceBox.width, 'Dice precedes the wider illustrated Attack band')
                        }
                        const commandHeight = await dice.evaluate(el => el.offsetHeight)
                        assert.equal(commandHeight, await dock.locator('.sk-surfboard-finish button').evaluate(el => el.offsetHeight))
                    }
                    await dock.screenshot({path: path.join(output, 'surfboard-integrated-commands-' + edition + '-' + theme + '-' + viewport.width + 'x' + viewport.height + '.png'), animations: 'disabled'})
                    assert.ok(boxes.every(b => b.left >= -1 && b.right <= viewport.width + 1 &&
                        b.top >= -1 && b.bottom <= viewport.height + 1), 'Actions must remain inside viewport')
                    if (viewport.width >= 1200 && viewport.height >= 651) {
                        const hand = await dock.locator('.sk-surfboard-inventory button.r1-hand-toggle').boundingBox()
                        const endTurn = await dock.locator('.sk-surfboard-finish').getByRole('button', { name: 'End turn' }).boundingBox()
                        assert.ok(hand && endTurn && hand.x + hand.width <= endTurn.x + 2 &&
                            endTurn.y >= after.y && endTurn.y + endTurn.height <= after.y + after.height,
                            'Inventory stays left and end turn stays at the nose')
                        assert.ok(Math.abs(hand.y + hand.height / 2 - endTurn.y - endTurn.height / 2) <= 3,
                            'Cards and the action row share the horizontal axis')
                        const finish = dock.locator('.sk-surfboard-finish').getByRole('button', { name: 'End turn' })
                        assert.equal(await finish.innerText(), '')
                        assert.equal(await finish.evaluate(el => getComputedStyle(el).boxShadow), 'none')
                        assert.ok(await finish.locator('svg').evaluate(el => {
                            const a = el.getBoundingClientRect(), b = el.closest('button').getBoundingClientRect()
                            return a.x + a.width / 2 > b.x + b.width / 2 && a.right <= b.right + 1
                        }))
                        await finish.focus()
                        assert.equal(await finish.evaluate(el => getComputedStyle(el).outlineStyle), 'none')
                    }
                }, { edition, theme })
            }
        }
        for (const theme of ['light', 'dark']) {
            for (const [name, selected] of [['Commands / interactive states (R1)', false], ['Commands / attack selected (R1)', true]]) {
                await open('Components/Match/Surfboard HUD', name, { width: 1440, height: 900 }, async page => {
                    const dock = page.getByRole('group', { name: 'Player control dock' })
                    const attack = dock.getByRole('button', { name: 'Drop In', exact: true })
                    const dice = dock.getByRole('button', { name: 'Dice result', exact: true })
                    const finish = dock.getByRole('button', { name: 'End turn' })
                    await attack.waitFor()
                    assert.equal(await attack.getAttribute('aria-pressed'), String(selected))
                    assert.equal(await dice.isDisabled(), selected)
                    assert.equal(await finish.isDisabled(), selected)
                    for (const kind of ['dice', 'nose', 'attack', 'tail']) {
                        const filter = await dock.locator('[data-command="' + kind + '"]').evaluate(el => getComputedStyle(el).filter)
                        assert.equal(filter.includes('grayscale(1)'), selected && ['dice', 'nose'].includes(kind), 'Gray only unavailable commands: ' + kind)
                    }
                    assert.equal(await dock.locator('.sk-surfboard-die-pips ellipse').count(), 3)
                    await assertSurfboardCore(dock)
                    const cap = dock.locator('.sk-surfboard-attack-cap')
                    const socket = dock.locator('.sk-surfboard-attack-socket')
                    const deck = dock.locator('.sk-surfboard-core')
                    await cap.waitFor()
                    assert.equal(await socket.count(), 1)
                    const offset = () => cap.evaluate(el => new DOMMatrix(getComputedStyle(el).transform).m42)
                    await page.waitForFunction(wanted => {
                        const el = document.querySelector('.sk-surfboard-attack-cap')
                        return el && Math.abs(new DOMMatrix(getComputedStyle(el).transform).m42 - wanted) < .1
                    }, selected ? 5 * deckScale({ width: 1440, height: 900 }) : 0)
                    assert.ok(selected ? await offset() > 2 : Math.abs(await offset()) < .1)
                    const bounds = await deck.boundingBox()
                    for (const kind of ['tail', 'dice', 'nose']) {
                        const panel = deck.locator('[data-command="' + kind + '"] .sk-surfboard-panel-keycap')
                        assert.equal(await panel.count(), 1, 'Shared tactile surface: ' + kind)
                    }
                    if (!selected) {
                        const inventory = dock.getByRole('button', { name: 'Show cards', exact: true })
                        const waitForPanel = (kind, pressed) => page.waitForFunction(({ kind, pressed }) => {
                            const panel = document.querySelector('[data-command="' + kind + '"] .sk-surfboard-panel-keycap')
                            return panel && (pressed ? new DOMMatrix(getComputedStyle(panel).transform).m42 > 1 : Math.abs(new DOMMatrix(getComputedStyle(panel).transform).m42) < .1)
                        }, { kind, pressed })
                        // Real disclosure controls, no duplicate visual fixture.
                        await inventory.click()
                        await waitForPanel('tail', true)
                        await deck.screenshot({path: path.join(output, 'inventory-raised-open-' + theme + '.png'), animations: 'disabled'})
                        await dock.getByRole('button', { name: 'Hide cards', exact: true }).click()
                        await waitForPanel('tail', false)
                        await dice.click()
                        await waitForPanel('dice', true)
                        await deck.screenshot({path: path.join(output, 'dice-raised-open-' + theme + '.png'), animations: 'disabled'})
                        await page.getByRole('button', { name: 'Close dice result', exact: true }).click()
                        await waitForPanel('dice', false)
                        await finish.hover()
                        await page.mouse.down()
                        await waitForPanel('nose', true)
                        await page.waitForFunction(() => Number(getComputedStyle(document.querySelector('[data-command="nose"] .sk-surfboard-command-recess')).opacity) === 1)
                        assert.equal(await deck.locator('[data-command="tail"] .sk-surfboard-command-recess').evaluate(el => Number(getComputedStyle(el).opacity)), 0, 'Pressing finish does not depress inventory')
                        await deck.screenshot({path: path.join(output, 'finish-pressed-' + theme + '.png'), animations: 'disabled'})
                        // Move off before release; do not invoke the finish action.
                        await page.mouse.move(0, 0)
                        await page.mouse.up()
                        await waitForPanel('nose', false)
                        await cap.locator('.sk-surfboard-attack-bevel').evaluate(el => {
                            if (parseFloat(getComputedStyle(el).strokeWidth) < 4) throw Error('Raised cap requires a visible bevel')
                        })
                        await deck.screenshot({path: path.join(output, 'attack-raised-' + theme + '.png'), animations: 'disabled'})
                        await attack.hover()
                        await page.waitForFunction(() => getComputedStyle(document.querySelector('.sk-surfboard-attack-face')).filter.includes('1.09'))
                        await deck.screenshot({path: path.join(output, 'attack-hover-' + theme + '.png'), animations: 'disabled'})
                        await attack.focus()
                        assert.equal(await attack.evaluate(el => getComputedStyle(el).outlineStyle), 'none')
                        await page.mouse.down()
                        await page.waitForFunction(() => new DOMMatrix(getComputedStyle(document.querySelector('.sk-surfboard-attack-cap')).transform).m42 > 2)
                        await deck.screenshot({path: path.join(output, 'attack-pressed-' + theme + '.png'), animations: 'disabled'})
                        await page.mouse.up()
                        await page.getByText('Choose an opponent', { exact: true }).waitFor()
                        assert.equal(await dice.isDisabled(), true)
                        await page.waitForFunction(() => new DOMMatrix(getComputedStyle(document.querySelector('.sk-surfboard-attack-cap')).transform).m42 > 2)
                        const after = await deck.boundingBox()
                        assert.ok(Math.abs(after.width - bounds.width) <= 2 && Math.abs(after.height - bounds.height) <= 2, 'Keycap depression never changes deck layout')
                    }
                    await deck.screenshot({path: path.join(output, 'attack-selected-' + theme + '-' + selected + '.png'), animations: 'disabled'})
                }, { theme, edition: 'dynamic' })
            }
        }
        for (const [theme, edition, viewport] of [
            ['light', 'dynamic', {width: 1440, height: 900}],
            ['dark', 'fixed', {width: 1440, height: 900}],
        ]) {
            await open('Components/Match/Surfboard HUD', 'Commands / state gallery (R1)', viewport, async page => {
                const gallery = page.locator('.sk-command-state-gallery')
                const rows = gallery.locator('.sk-command-state-row')
                assert.deepEqual(await rows.evaluateAll(nodes => nodes.map(n => n.dataset.galleryState)), ['normal', 'hover', 'pressed', 'disabled', 'focus'])
                for (const state of ['normal', 'hover', 'pressed', 'disabled', 'focus']) {
                    const row = gallery.locator('[data-gallery-state="' + state + '"]')
                    const primary = row.locator('fieldset').first()
                    const recovery = row.locator('fieldset').last()
                    await primary.locator('.sk-surfboard-attack-fill').waitFor()
                    const geometry = await primary.locator('.sk-surfboard-core').boundingBox()
                    assert.ok(geometry && geometry.x >= -1 && geometry.x + geometry.width <= viewport.width + 1)
                    const controls = primary.locator('button.r1-hand-toggle, button.r1-drop-shortcut, button.r1-reopen-dice, .sk-surfboard-finish > button')
                    assert.equal(await controls.count(), 4)
                    assert.equal(await recovery.locator('.r1-recovery-actions > button').count(), 2)
                    assert.ok(await row.locator('fieldset').evaluateAll(nodes => nodes.every(n => n.inert && n.disabled === (n.dataset.commandReviewState === 'disabled'))))
                    assert.ok(await controls.evaluateAll((nodes, disabled) => nodes.every(n => n.matches(':disabled') === disabled), state === 'disabled'))
                    const displacement = await primary.locator('.sk-surfboard-attack-cap').evaluate(el => new DOMMatrix(getComputedStyle(el).transform).m42)
                    assert.ok(state === 'pressed' ? displacement > 2 : Math.abs(displacement) < .1)
                    const panels = await primary.locator('.sk-surfboard-panel-keycap').evaluateAll(nodes => nodes.map(el => new DOMMatrix(getComputedStyle(el).transform).m42))
                    assert.ok(panels.length === 3 && panels.every(v => state === 'pressed' ? v >= 5 : Math.abs(v) < .1))
                    const cavities = await primary.locator('.sk-surfboard-command-recess').evaluateAll(nodes => nodes.map(el => Number(getComputedStyle(el).opacity)))
                    assert.equal(cavities.length, 4)
                    assert.ok(cavities.every(v => v === (state === 'pressed' ? 1 : 0)), 'Only the depressed faces show the stationary cavity')
                    await recovery.locator('.sk-surfboard-recovery-fill').first().waitFor({state: 'attached'})
                    const recoveryFaces = await recovery.locator('.sk-surfboard-command-cap[data-command^="recovery-"] .sk-surfboard-command-recess').evaluateAll(nodes => nodes.map(el => Number(getComputedStyle(el).opacity)))
                    assert.equal(recoveryFaces.length, 2)
                    assert.ok(recoveryFaces.every(v => v === (state === 'pressed' ? 1 : 0)), 'Recovery keeps visible cavity shading')
                    assert.ok(await recovery.locator('.sk-surfboard-command-cap[data-command^="recovery-"] .sk-surfboard-panel-keycap').evaluateAll(nodes => nodes.every(node =>
                        new DOMMatrix(getComputedStyle(node).transform).m42 === 0 &&
                        !node.firstElementChild.hasAttribute('transform') &&
                        node.querySelectorAll('.sk-surfboard-panel-lip').length === 1)),
                    'Recovery has no inset horizontal lip or translating artwork')
                    assert.ok(await recovery.locator('.r1-recovery-actions > button').evaluateAll(nodes => nodes.every(node => {
                        const bounds = node.getBoundingClientRect()
                        const footer = node.querySelector('.sk-compact-card-footer')
                        const children = [footer, ...footer.querySelectorAll('svg')]
                        return children.every(child => {
                            const box = child.getBoundingClientRect()
                            return box.width > 0 && box.height > 0 && box.top >= bounds.top &&
                                box.bottom <= bounds.bottom && box.left >= bounds.left && box.right <= bounds.right
                        }) && getComputedStyle(footer).translate === 'none'
                    })), 'Energy stays inside both recovery buttons in every review state')
                    assert.ok(state !== 'pressed' || displacement >= 5, 'Attack cap has visible travel')
                    if (state === 'hover') assert.ok((await primary.locator('.sk-surfboard-attack-face').evaluate(el => getComputedStyle(el).filter)).includes('1.09'))
                    if (state === 'focus') assert.equal(await primary.locator('.sk-surfboard-attack-focus').evaluate(el => getComputedStyle(el).stroke), 'rgb(255, 243, 204)')
                    const bandFilters = await primary.locator('.sk-surfboard-tail-cap, .sk-surfboard-command-cap, .sk-surfboard-nose-cap').evaluateAll(nodes => nodes.map(el => getComputedStyle(el).filter))
                    assert.equal(bandFilters.length, 4)
                    assert.ok(bandFilters.every(filter => filter.includes('grayscale(1)') === (state === 'disabled')), 'Only disabled command bands become neutral gray')
                    const recoveryFilters = await recovery.locator('.r1-recovery-actions > button').evaluateAll(nodes => nodes.map(el => getComputedStyle(el).filter))
                    assert.ok(recoveryFilters.every(filter => filter.includes('grayscale(1)') === (state === 'disabled')), 'Recovery follows the same disabled treatment')
                    if (state === 'disabled') assert.match(await primary.locator('.sk-surfboard-attack-face').evaluate(el => getComputedStyle(el).filter), /grayscale\(1\)/)
                    assert.equal(await primary.locator('.sk-surfboard-finish > button').evaluate(el => getComputedStyle(el).color), state === 'disabled' ? 'rgb(104, 113, 110)' : 'rgb(21, 92, 64)')
                }
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
                await page.screenshot({path: path.join(output, 'command-state-gallery-' + theme + '.png'), fullPage: true})
            }, {theme, edition})
        }
        for (const [theme, edition] of [['light', 'dynamic'], ['dark', 'fixed']]) {
            for (const [name, label] of [['Current / first step (R1)', 'Choose first hex · 1/2'], ['Current / second step (R1)', 'Choose final hex · 2/2']]) {
                await open('Components/Match/Surfboard HUD', name, { width: 390, height: 844 }, async page => {
                    const hint = page.locator('.r1-select-hex')
                    await hint.waitFor()
                    assert.equal(await hint.innerText(), label)
                    assert.equal(await hint.getAttribute('data-required'), 'true')
                    assert.equal(await hint.evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(255, 218, 145)')
                    await assertMovementWood(hint)
                    assert.equal(await hint.evaluate(el => getComputedStyle(el).borderTopColor), 'rgb(181, 122, 50)')
                    await assertThemeText(hint)
                    assert.equal(await hint.locator('svg').evaluate(el => getComputedStyle(el).color), 'rgb(133, 80, 22)')
                }, { theme, edition })
            }
        }
        await open('Components/Match/Surfboard HUD', 'Waiting viewer', { width: 390, height: 844 }, async page => {
            const dock = page.getByRole('group', { name: 'Player control dock' })
            await dock.waitFor()
            assert.equal(await dock.locator('.sk-surfboard-core').getAttribute('data-compact'), 'true')
            assert.equal(await dock.getByRole('button', { name: 'Drop In', exact: true }).count(), 0)
            await dock.getByRole('button', { name: 'Show cards', exact: true }).click()
            await page.getByRole('group', { name: /Player \d+ hand/ }).waitFor()
        }, { theme: 'dark' })
        // Review the same personal resource composition across modes, themes
        // and viewport classes. Hand disclosure must not alter viewer identity.
        for (const [edition, theme, viewport] of [
            ['dynamic', 'light', { width: 1440, height: 900 }],
            ['fixed', 'dark', { width: 320, height: 460 }],
            ['classic', 'light', { width: 390, height: 844 }],
            ['dynamic', 'dark', { width: 780, height: 320 }],
        ]) {
            await open('Components/Match/Surfboard HUD', 'Waiting viewer', viewport, async page => {
                const dock = page.getByRole('group', { name: 'Player control dock' })
                await dock.waitFor()
                assert.equal(await dock.locator('.sk-surfboard-core').getAttribute('data-compact'), 'true')
                assert.equal(await dock.locator('.sk-surfboard-actions').count(), 0)
                const card = dock.getByRole('button', { name: 'Show cards', exact: true })
                const art = card.locator('.sk-hand-inventory-art')
                await art.waitFor()
                await art.evaluate(img => img.decode())
                assert.ok(await art.evaluate(img => img.complete && img.naturalWidth > 0 && img.getAttribute('src').includes('cardback')))
                const cardBounds = await card.boundingBox()
                assert.ok(cardBounds && cardBounds.height >= 44)
                await assertSurfboardCore(dock)
                const core = dock.locator('.sk-surfboard-core')
                const rail = core.locator('.sk-surfboard-rail')
                const railBefore = await rail.getAttribute('d')
                await core.screenshot({path: path.join(output, 'inventory-restored-idle-' + edition + '-' + theme + '-' + viewport.width + '.png'), animations: 'disabled'})
                await card.click()
                await page.waitForFunction(() => new DOMMatrix(getComputedStyle(document.querySelector('.sk-surfboard-tail-cap .sk-surfboard-panel-keycap')).transform).m42 > 1)
                assert.equal(await rail.getAttribute('d'), railBefore, 'Inventory disclosure does not change the rail')
                await core.screenshot({path: path.join(output, 'inventory-restored-open-' + edition + '-' + theme + '-' + viewport.width + '.png'), animations: 'disabled'})
                const hand = page.getByRole('group', { name: /Player \d+ hand/ })
                await hand.waitFor()
                const identity = await hand.getAttribute('aria-label')
                assert.ok(identity)
                await dock.getByRole('button', { name: 'Hide cards', exact: true }).click()
                await hand.waitFor({ state: 'detached' })
                await card.click()
                await hand.waitFor()
                assert.equal(await hand.getAttribute('aria-label'), identity)
                await dock.getByRole('button', { name: 'Hide cards', exact: true }).click()
                await hand.waitFor({ state: 'detached' })
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
            }, { edition, theme })
        }
        for (const [name, edition, theme, viewport] of [
            ['Waiting / hand open', 'dynamic', 'light', { width: 1440, height: 900 }],
            ['Waiting / card detail', 'classic', 'dark', { width: 390, height: 844 }],
            ['Active / hand collapsed (R1)', 'fixed', 'dark', { width: 1440, height: 900 }],
        ]) {
            await open('Components/Match/Surfboard HUD', name, viewport, async page => {
                const dock = page.getByRole('group', { name: 'Player control dock' })
                if (name.startsWith('Waiting')) {
                    const toggle = dock.getByRole('button', { name: 'Hide cards', exact: true })
                    await toggle.waitFor()
                    assert.equal(await toggle.getAttribute('title'), null, 'Open waiting inventory has no native overlay')
                    await page.getByRole('group', { name: /Player \d+ hand/ }).waitFor()
                    if (name.includes('detail')) await page.getByRole('status', { name: 'Card information' }).waitFor()
                    const notice = page.locator('.sk-viewer-hand > small')
                    await notice.waitFor()
                    const noticeBox = await notice.boundingBox()
                    const cardsBox = await page.locator('.sk-viewer-hand-cards').boundingBox()
                    assert.ok(noticeBox && cardsBox && noticeBox.y + noticeBox.height <= cardsBox.y + 1,
                        'Waiting notice belongs above the cards, not between cards and inventory')
                    assert.ok(noticeBox.x >= 0 && noticeBox.x + noticeBox.width <= viewport.width + 1)
                    if (viewport.width >= 1200) await assertCenteredHand(page, dock, '.sk-viewer-hand-cards')
                    await page.screenshot({path: path.join(output, 'waiting-hand-visual-' + edition + '-' + theme + '-' + viewport.width + '.png'), animations: 'disabled'})
                } else {
                    await dock.getByRole('button', { name: 'Show cards', exact: true }).waitFor()
                    await page.locator('.r1-hand').waitFor({ state: 'detached' })
                }
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
            }, { edition, theme })
        }
        for (const [edition, theme, name] of [
            ['dynamic', 'light', 'Empty hand'], ['fixed', 'dark', 'Empty hand'],
            ['dynamic', 'dark', 'Waiting / empty hand'], ['classic', 'light', 'Waiting / empty hand'],
        ]) {
            await open('Components/Match/Surfboard HUD', name, { width: 1440, height: 900 }, async page => {
                const dock = page.getByRole('group', { name: 'Player control dock' })
                const toggle = dock.getByRole('button', { name: 'Show cards', exact: true })
                await toggle.waitFor()
                assert.equal(await toggle.isDisabled(), true)
                assert.equal(await toggle.getAttribute('aria-expanded'), 'false')
                assert.equal(await toggle.locator('.r1-hand-count').innerText(), '0')
                assert.equal(await page.locator('.r1-hand, .sk-viewer-hand').count(), 0)
                await assertSurfboardCore(dock)
            }, { edition, theme })
        }
        // A five-card fan must not scroll merely because its outer cards rotate.
        for (const edition of ['dynamic', 'fixed']) {
            for (const viewport of [{ width: 320, height: 844 }, { width: 1440, height: 900 }, { width: 1920, height: 1080 }]) {
                await open('Components/Match/Surfboard HUD', 'Full hand', viewport, async page => {
                    const dock = page.getByRole('group', { name: 'Player control dock' })
                    const hand = page.locator('.r1-hand')
                    await hand.waitFor()
                    await hand.locator('img').evaluateAll(nodes => Promise.all(nodes.map(img => img.decode())))
                    assert.equal(await hand.locator('.r1-card-view').count(), 5)
                    const geometry = await hand.evaluate(el => ({
                        client: el.clientWidth, scroll: el.scrollWidth,
                        cards: [...el.querySelectorAll('.r1-card-view')].map(card => {
                            const r = card.getBoundingClientRect(), row = el.getBoundingClientRect()
                            return { width: card.offsetWidth, height: card.offsetHeight,
                                visible: r.left >= row.left - 1 && r.right <= row.right + 1 &&
                                    r.top >= row.top - 1 && r.bottom <= row.bottom + 1 }
                        }),
                    }))
                    assert.ok(geometry.cards.every(card => Math.abs(card.width / card.height - 5 / 7) < .02))
                    if (viewport.width >= 1440) {
                        assert.ok(geometry.scroll <= geometry.client + 1, JSON.stringify(geometry))
                        assert.ok(geometry.cards.every(card => card.visible && card.width === 112 * deckScale(viewport)), JSON.stringify(geometry))
                        await assertCenteredHand(page, dock, '.r1-hand')
                    } else {
                        assert.ok(geometry.scroll > geometry.client, 'Narrow hand keeps genuine horizontal scrolling')
                        await hand.evaluate(el => { el.scrollLeft = el.scrollWidth })
                        assert.ok(await hand.evaluate(el => el.scrollLeft > 0 &&
                            el.lastElementChild.getBoundingClientRect().right <= el.getBoundingClientRect().right + 1))
                    }
                    await hand.screenshot({path: path.join(output, 'surfboard-full-hand-' + edition + '-' + viewport.width + 'x' + viewport.height + '.png'), animations: 'disabled'})
                }, { edition, theme: edition === 'fixed' ? 'dark' : 'light' })
            }
        }
        for (const [edition, theme, viewport] of [
            ['dynamic', 'light', { width: 1440, height: 900 }],
            ['fixed', 'dark', { width: 320, height: 460 }],
            ['fixed', 'dark', { width: 1920, height: 1080 }],
        ]) {
            await open('Components/Match/Surfboard HUD', 'Recovery (R1)', viewport, async page => {
                const dock = page.getByRole('group', { name: 'Player control dock' })
                const recovery = dock.getByRole('group', { name: 'Recovery options' })
                await recovery.getByRole('button', { name: 'Recover free (1 energy)' }).waitFor()
                assert.equal(await recovery.getByRole('button', { name: 'Recover free (1 energy)' }).isEnabled(), true)
                const lifeguard = recovery.getByRole('button', { name: 'Use Lifeguard float (3 energy)' })
                await lifeguard.waitFor()
                const art = lifeguard.locator('img.r1-card-thumbnail')
                await art.waitFor()
                assert.ok(await art.evaluate(img => img.complete && img.naturalWidth > 0 && img.src.includes('lifeguardfloat')))
                const chip = lifeguard.locator('.sk-recovery-energy')
                assert.equal(await chip.innerText(), '')
                assert.equal(await chip.locator('svg').count(), 3)
                await assertThemeText(chip)
                const free = recovery.getByRole('button', { name: 'Recover free (1 energy)' })
                assert.equal(await free.getAttribute('data-recovery-source'), 'free')
                assert.equal(await lifeguard.getAttribute('data-recovery-source'), 'card')
                assert.equal(await free.getAttribute('data-card-variant'), 'compact')
                assert.equal(await lifeguard.getAttribute('data-card-variant'), 'compact')
                assert.ok(await free.locator('img').evaluate(img => img.complete && img.naturalWidth > 0 && img.src.includes('recovery')))
                assert.equal(await free.locator('.sk-recovery-energy').innerText(), '')
                assert.equal(await free.locator('.sk-recovery-energy svg').count(), 1)
                const integrated = await dock.locator('.sk-surfboard-core').getAttribute('data-integrated-commands') === 'true'
                if (viewport.width >= 1200) assert.ok(integrated)
                if (integrated) {
                    const caps = dock.locator('.sk-surfboard-command-cap[data-command^="recovery-"]')
                    assert.equal(await caps.count(), 2)
                    assert.equal(await dock.locator('.sk-surfboard-recovery-tip').count(), 1)
                    for (const option of [free, lifeguard]) {
                        const source = await option.getAttribute('data-recovery-source')
                        const face = dock.locator(`.sk-surfboard-command-cap[data-command="recovery-${source}"] image.sk-surfboard-recovery-fill`)
                        assert.equal(await face.getAttribute('href'), await option.locator('img').getAttribute('src'))
                        assert.equal(await option.evaluate(el => getComputedStyle(el).backgroundColor), 'rgba(0, 0, 0, 0)')
                    }
                }
                for (const option of [free, lifeguard]) {
                    const illustration = option.locator('.sk-recovery-art')
                    const footer = option.locator('.sk-compact-card-footer')
                    assert.equal(await option.getAttribute('data-energy-placement'), 'bottom')
                    assert.equal(await option.locator('.sk-compact-card-header').count(), 0)
                    const effect = option.locator('.sk-recovery-energy')
                    await assertThemeText(effect)
                    const bounds = await option.boundingBox()
                    const imageBox = await illustration.boundingBox()
                    const footerBox = await footer.boundingBox()
                    const effectBox = await effect.boundingBox()
                    const symbolBox = await option.locator('.sk-card-family').boundingBox()
                    for (const box of [imageBox, footerBox, effectBox, symbolBox]) {
                        assert.ok(box && bounds && box.x >= bounds.x && box.y >= bounds.y &&
                            box.x + box.width <= bounds.x + bounds.width && box.y + box.height <= bounds.y + bounds.height,
                            'Recovery artwork, family and contextual effect fit the command')
                    }
                    assert.ok(imageBox.y + imageBox.height <= footerBox.y, 'Energy footer stays below the artwork')
                    assert.ok(symbolBox.y + symbolBox.height <= footerBox.y, 'Family symbol does not overlap energy')
                    assert.ok(imageBox.width >= bounds.width - 6 * deckScale(viewport) - 1 && footerBox.width < imageBox.width &&
                        footerBox.width <= bounds.width * .77 && Math.abs(footerBox.x + footerBox.width / 2 - bounds.x - bounds.width / 2) <= 1,
                        'Energy capsule is narrower and individually centered')
                    const bolts = await effect.locator('svg').evaluateAll(nodes => nodes.map(node => {
                        const {left, right, width} = node.getBoundingClientRect()
                        return {left, right, width}
                    }))
                    assert.ok(bolts.every((bolt, i) => bolt.width > 0 && bolt.left >= footerBox.x && bolt.right <= footerBox.x + footerBox.width && (!i || bolt.left > bolts[i-1].right)), 'Energy bolts are separated and contained')
                    assert.ok(Math.abs((imageBox.y + footerBox.y + footerBox.height) / 2 - (bounds.y + bounds.height / 2)) <= 2,
                        'The complete recovery stack is vertically centered')
                }
                // Exercise native pointer states as well as the forced review gallery.
                // Release outside the button so no recovery action is dispatched.
                for (const option of [free, lifeguard]) {
                    const snapshot = () => option.evaluate(node => {
                        const frame = node.getBoundingClientRect()
                        const footer = node.querySelector('.sk-compact-card-footer')
                        return [node, footer, ...footer.querySelectorAll('svg')].map(child => {
                            const box = child.getBoundingClientRect()
                            return [box.x - frame.x, box.y - frame.y, box.width, box.height]
                        })
                    })
                    const initial = await snapshot()
                    await option.hover()
                    assert.deepEqual(await snapshot(), initial, 'Recovery hover does not move energy')
                    await page.mouse.down()
                    try {
                        assert.ok(await option.evaluate(node => node.matches(':active')))
                        const source = await option.getAttribute('data-recovery-source')
                        if (integrated) {
                            const recess = dock.locator(`.sk-surfboard-command-cap[data-command="recovery-${source}"] .sk-surfboard-command-recess`)
                            await page.waitForFunction(source => Number(getComputedStyle(document.querySelector(`.sk-surfboard-command-cap[data-command="recovery-${source}"] .sk-surfboard-command-recess`)).opacity) === 1, source)
                            assert.equal(await recess.evaluate(el => getComputedStyle(el).opacity), '1')
                        } else {
                            await page.waitForFunction(source => Number(getComputedStyle(document.querySelector(`button[data-recovery-source="${source}"]`), '::after').opacity) === 1, source)
                        }
                        assert.deepEqual(await snapshot(), initial, 'Press leaves all recovery energy geometry unchanged')
                        await dock.screenshot({path: path.join(output, 'recovery-pressed-' + source + '-' + edition + '-' + theme + '-' + viewport.width + '.png')})
                    } finally {
                        await page.mouse.move(0, 0)
                        await page.mouse.up()
                    }
                    assert.deepEqual(await snapshot(), initial, 'Release restores the same geometry')
                }
                const freeFooter = await free.locator('.sk-compact-card-footer').boundingBox()
                const cardFooter = await lifeguard.locator('.sk-compact-card-footer').boundingBox()
                assert.ok(Math.abs(freeFooter.width - cardFooter.width) <= 1, 'Recovery capsules share width')
                assert.ok(freeFooter.x + freeFooter.width <= cardFooter.x || cardFooter.x + cardFooter.width <= freeFooter.x || freeFooter.y + freeFooter.height <= cardFooter.y || cardFooter.y + cardFooter.height <= freeFooter.y, 'Recovery capsules never overlap')
                const geometry = await recovery.locator(':scope > button').evaluateAll(nodes => nodes.map(node => {
                    const style = getComputedStyle(node)
                    return [node.offsetWidth, node.offsetHeight, style.borderRadius]
                }))
                assert.ok(geometry.every(g => g[0] === 48 * deckScale(viewport) && g[1] === 48 * deckScale(viewport) && parseFloat(g[2]) === (integrated ? 0 : 10 * deckScale(viewport))), JSON.stringify(geometry))
                assert.equal(await dock.locator('.sk-surfboard-finish').count(), 0)
                await assertSurfboardCore(dock)
                assert.ok(await dock.locator('.sk-surfboard-actions').getByRole('group', { name: 'Recovery options' }).count())
                assert.equal(await dock.locator('.sk-surfboard-tray').getByRole('group', { name: 'Recovery options' }).count(), 0)
                if (viewport.width >= 1200) {
                    const deck = await dock.locator('.sk-surfboard-deck-slot').boundingBox()
                    const action = await recovery.boundingBox()
                    assert.ok(action && deck && action.y >= deck.y && action.y + action.height <= deck.y + deck.height)
                }
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
                await recovery.locator('img').evaluateAll(nodes => Promise.all(nodes.map(img => img.decode())))
                await dock.screenshot({ path: path.join(output, 'cards-recovery-live-dock-' + edition + '-' + theme + '-' + viewport.width + 'x' + viewport.height + '.png'), animations: 'disabled' })
            }, { edition, theme, deviceScaleFactor: 3 })
        }
        for (const [name, viewport, theme, options, choice, confirm, edition] of [
            ['Free movement', { width: 1440, height: 900 }, 'light', 1, /Move.*Free/, 'Confirm move', 'dynamic'],
            ['Hazardous movement', { width: 320, height: 568 }, 'dark', 1, /Move.*energy/, 'Confirm move', 'dynamic'],
            ['Move or Drop In (R1)', { width: 1440, height: 900 }, 'light', 2, /Drop In.*Player/, 'Choose dice', 'fixed'],
            ['Full hex (R1)', { width: 390, height: 844 }, 'dark', 2, /Drop In.*Player/, 'Choose dice', 'fixed'],
            ['Protected opponent (R1)', { width: 768, height: 1024 }, 'light', 1, /Move/, 'Confirm move', 'dynamic'],
            ['Free movement', { width: 780, height: 320 }, 'dark', 1, /Move/, 'Confirm move', 'classic'],
            ['Blocking Stone (Classic)', { width: 320, height: 460 }, 'light', 0, null, null, 'classic'],
            ['Fixed dice (Classic)', { width: 1440, height: 900 }, 'dark', 1, /Drop In.*Player/, 'Confirm Drop In', 'classic'],
        ]) {
            await open('Components/Match/Hex inspection', name, viewport, async page => {
                const panel = page.locator('.r1-hex-inspector')
                await panel.waitFor()
                const review = page.locator('.sk-hex-review')
                const actions = panel.getByRole('group', { name: 'Available actions' })
                assert.equal(await actions.locator('.r1-hex-option').count(), options)
                assert.equal(await panel.evaluate(el => getComputedStyle(el).backgroundColor),
                    theme === 'dark' ? 'rgb(17, 51, 69)' : 'rgb(255, 255, 255)')
                const bounds = await panel.boundingBox()
                assert.ok(bounds && bounds.x >= 0 && bounds.y >= 0 &&
                    bounds.x + bounds.width <= viewport.width + 1 && bounds.y + bounds.height <= viewport.height + 1)
                assert.ok(await panel.evaluate(el => el.scrollWidth <= el.clientWidth + 2))
                assert.equal(await panel.locator('.r1-hex-confirm').count(), 0)
                if (name.includes('Protected')) assert.match(await panel.innerText(), /Amulet/)
                if (name.includes('Blocking Stone')) assert.match(await panel.innerText(), /Blocks movement/)
                if (name.includes('Fixed dice')) assert.match(await panel.innerText(), /Fixed dice/)
                if (choice) {
                    const option = actions.getByRole('button', { name: choice }).first()
                    await option.click()
                    assert.equal(await option.getAttribute('aria-pressed'), 'true')
                    assert.equal(await review.getAttribute('data-confirmed-option'), '')
                    await panel.getByRole('button', { name: confirm, exact: true }).click()
                    assert.match(await review.getAttribute('data-confirmed-option'), /^(move|drop-\d+)$/)
                }
                await panel.getByRole('button', { name: 'Close hex information' }).click()
                await panel.waitFor({ state: 'detached' })
                assert.equal(await review.getAttribute('data-review-closed'), 'true')
            }, { edition, theme })
        }
        await open('Assets & Studio/3D library', 'Obstacles', { width: 1440, height: 900 }, async page => {
            await page.getByLabel('Interactive 3D obstacle model').waitFor()
            await page.getByRole('button', { name: 'Cyclone', exact: true }).click()
            assert.equal(await page.getByRole('button', { name: 'Cyclone', exact: true }).getAttribute('aria-pressed'), 'true')
        })
        await open('Assets & Studio/3D library', 'Surfers, boards, poses and hands', { width: 1440, height: 900 }, async page => {
            await page.getByLabel('Rotating imported GLB asset review').waitFor()
            const save = page.getByRole('button', { name: 'Guardar visual', exact: true })
            await page.waitForFunction(() => [...document.querySelectorAll('button')].some(el => el.textContent.trim() === 'Guardar visual' && !el.disabled))
            const before = await page.evaluate(() => [localStorage.getItem('surf-king-surfer-preview-v1'), localStorage.getItem('surf-king-local-surfer-profiles-v1')])
            await save.click()
            assert.deepEqual(await page.evaluate(() => [localStorage.getItem('surf-king-surfer-preview-v1'), localStorage.getItem('surf-king-local-surfer-profiles-v1')]), before)
        })
        await open('Assets & Studio/3D library', 'Board catalog', { width: 1440, height: 900 }, async page => {
            await page.getByRole('region', { name: 'Interactive 3D board catalog' }).waitFor()
            await page.locator('canvas[aria-label="Interactive Surf King 3D board"]').waitFor()
        })
        await open('Assets & Studio/3D library', 'Animation studio and effects', { width: 1440, height: 900 }, async page => {
            await page.getByRole('complementary', { name: 'Animation library' }).waitFor()
            await page.locator('canvas[aria-label="Interactive Surf King 3D board"]').waitFor()
        })
        for (const edition of ['Classic', 'Fixed', 'Dynamic Random', 'Dynamic Draft']) {
            for (const view of ['2D', '3D']) {
                const name = edition + ' / ' + view + (edition === 'Dynamic Draft' ? ' after setup' : '')
                await open('Legacy/Gameplay/Match', name, { width: 390, height: 844 }, async page => {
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
        // Current gameplay shares the exact same local engine and fixtures.
        // Sample both themes, all editions/renderers and four viewport classes.
        const currentCases = [
            ['Playable match', { width: 1440, height: 900 }, '3D', 'light', 'dynamic'],
            ['Playable match', { width: 320, height: 568 }, '2D', 'light', 'dynamic'],
            ['Playable match', { width: 780, height: 320 }, '3D', 'dark', 'fixed'],
            ['Playable match', { width: 768, height: 1024 }, '2D', 'light', 'fixed'],
            ['Playable match', { width: 1440, height: 900 }, '3D', 'light', 'classic'],
            ['Playable match', { width: 390, height: 844 }, '2D', 'dark', 'classic'],
            ['Playable match', { width: 390, height: 844 }, '3D', 'dark', 'draft'],
            ['Playable match', { width: 1440, height: 900 }, '2D', 'light', 'draft'],
            ['Seven players / compact roster', { width: 320, height: 568 }, '2D', 'light', 'dynamic'],
        ]
        for (const [name, viewport, view, theme, edition] of currentCases) {
            await open('Gameplay/Match', name, viewport, async page => {
                const shell = page.locator('.sk-next-match')
                assert.equal(await shell.getAttribute('data-theme'), theme)
                if (edition === 'draft') {
                    const targets = page.getByRole('group', { name: 'Available starting hexes' })
                    await targets.waitFor()
                    for (let i = 0; i < 3; i++) await targets.getByRole('button').first().click()
                    await targets.waitFor({ state: 'detached' })
                }
                const board = shell.locator('.surf-match')
                const dock = page.getByRole('group', { name: 'Player control dock' })
                await dock.waitFor()
                await board.locator(view === '2D' ? '.surf-map-2d' : 'canvas[aria-label="Interactive Surf King 3D board"]').waitFor()
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
                const before = await board.boundingBox()
                assert.ok(before.width >= viewport.width - 2 && before.height >= viewport.height - 2)
                const history = page.getByRole('button', { name: 'History', exact: true })
                const mapToggle = shell.locator('.sk-map-tool-host .surf-camera-toggle')
                const railStyle = el => {
                    const css = getComputedStyle(el), box = el.getBoundingClientRect()
                    return { width: box.width, height: box.height, radius: css.borderTopLeftRadius, color: css.color, background: css.backgroundColor, border: css.borderTopColor }
                }
                const closed = await history.evaluate(railStyle)
                assert.ok(closed.width >= 44 && closed.width === closed.height)
                assert.equal(closed.radius, '50%')
                assert.deepEqual(await mapToggle.evaluate(railStyle), closed, 'Both map buttons share the same circular style')
                assert.equal(closed.background, theme === 'dark' ? 'rgb(25, 63, 80)' : 'rgb(237, 246, 245)')
                assert.equal(closed.color, theme === 'dark' ? 'rgb(242, 250, 249)' : 'rgb(18, 57, 74)')
                await history.click()
                await page.getByText('Match history', { exact: true }).waitFor()
                assert.equal(await history.getAttribute('aria-expanded'), 'true')
                assert.equal(await history.evaluate(el => getComputedStyle(el).backgroundColor), theme === 'dark' ? 'rgb(32, 91, 101)' : 'rgb(216, 243, 237)')
                await mapToggle.click()
                assert.equal(await page.getByText('Match history', { exact: true }).count(), 0)
                assert.equal(await history.getAttribute('aria-expanded'), 'false')
                assert.equal(await mapToggle.getAttribute('aria-expanded'), 'true')
                assert.equal(await mapToggle.evaluate(el => getComputedStyle(el).backgroundColor), theme === 'dark' ? 'rgb(32, 91, 101)' : 'rgb(216, 243, 237)')
                await mapToggle.click()
                assert.equal(await mapToggle.getAttribute('aria-expanded'), 'false')
                await page.mouse.move(0, 0)
                await shell.locator('.r1-history').screenshot({path: path.join(output, 'map-rail-' + theme + '-' + edition + '-' + view + '-' + viewport.width + '.png')})
                const after = await board.boundingBox()
                assert.deepEqual(after, before, 'utilities cannot resize the match')
                if (edition !== 'classic') {
                    const hand = board.locator('.r1-hand')
                    if (await hand.count()) {
                        const cards = hand.locator('button.r1-card-view')
                        const first = hand.locator('button.r1-card-view[aria-disabled="false"]').first()
                        if (await first.count()) {
                            const count = await cards.count()
                            await first.click()
                            const detail = board.getByLabel('Card information')
                            await detail.waitFor()
                            assert.equal(await detail.getAttribute('data-selected'),'true')
                            assert.equal(await cards.count(),count)
                            assert.ok(await hand.locator('button[aria-pressed="true"]').isVisible())
                            await detail.getByRole('button',{name:'Deselect card'}).click()
                            await detail.waitFor({state:'detached'})
                            assert.equal(await cards.count(),count)
                        }
                    }
                }
                await history.click()
                const historyPanel = shell.locator('.r1-history-panel')
                await historyPanel.waitFor()
                assert.equal(await historyPanel.evaluate(el => getComputedStyle(el).backgroundColor),
                    theme === 'dark' ? 'rgb(17, 51, 69)' : 'rgb(255, 255, 255)')
                await history.click()
                // In the actual 2D match, inspect a highlighted destination.
                // Opening/closing the inspector must not dispatch a move.
                if (view === '2D' && edition !== 'classic') {
                    const target = board.locator('.surf-map-2d g:has(> [data-target-highlight="move"]) > polygon[data-cell-id]').first()
                    if (await target.count()) {
                        await target.dispatchEvent('click')
                        const inspector = board.locator('.r1-hex-inspector')
                        await inspector.waitFor()
                        assert.equal(await inspector.locator('.r1-hex-confirm').count(), 0)
                        await assertThemeText(inspector.locator('.r1-hex-inspector-options > strong'))
                        await inspector.getByRole('button', { name: 'Close hex information' }).click()
                        await inspector.waitFor({ state: 'detached' })
                    }
                }
            }, { edition, theme, view: view.toLowerCase() })
        }
        // Exercise the actual manager toolbar, not just iframe URL globals.
        const manager = await browser.newPage({ viewport: { width: 1440, height: 900 } })
        manager.setDefaultTimeout(60000)
        try {
            const first = find('Components/Cards/Inspection', 'Waiting for turn')
            const second = find('Components/Players/Player HUD', 'Waiting viewer')
            await manager.goto(base + '/?path=/story/' + encodeURIComponent(first) + '&globals=surfKingTheme:light;surfKingMode:dynamic')
            const frame = manager.frameLocator('#storybook-preview-iframe')
            await frame.locator('.sk-next-match[data-theme="light"]').waitFor()
            await frame.getByRole('button', { name: 'Show cards', exact: true }).click()
            const card = frame.getByRole('button', { name: /^Inspect / }).first()
            await card.click()
            const selected = await card.getAttribute('aria-label')
            const detail = frame.getByRole('status', { name: 'Card information' })
            await detail.waitFor()
            const toolbar = manager.getByRole('button', { name: 'Theme', exact: true })
                .or(manager.getByText('Theme', { exact: true })).first()
            await toolbar.click()
            await manager.getByText('Dark', { exact: true }).click()
            await frame.locator('.sk-next-match[data-theme="dark"]').waitFor()
            assert.equal(await card.getAttribute('aria-label'), selected)
            assert.equal(await card.getAttribute('aria-pressed'), 'true')
            await detail.waitFor()
            const modes = manager.getByRole('button', { name: /Game mode|Dynamic Random/ }).first()
            await modes.click()
            await manager.getByText('Fixed', { exact: true }).click()
            await frame.locator('.sk-next-match[data-theme="dark"] .surf-match-r1').waitFor()
            // The component group can be collapsed in a fresh manager session.
            const nextStory = manager.locator('[data-item-id="' + second + '"], a[href*="' + second + '"]').first()
            if (!(await nextStory.isVisible())) {
                const group = manager.getByText('Player HUD', { exact: true }).first()
                if (!(await group.isVisible())) await manager.getByText('Components', { exact: true }).first().click()
                await group.click()
            }
            await nextStory.click()
            await frame.locator('.r1-player-badge[data-viewer="true"]').waitFor()
            await frame.locator('.sk-next-match[data-theme="dark"]').waitFor()
            await toolbar.click()
            await manager.getByText('Light', { exact: true }).click()
            await frame.locator('.sk-next-match[data-theme="light"]').waitFor()
            await manager.screenshot({ path: path.join(output, 'global-theme-toolbar.png') })
        } catch (error) {
            await manager.screenshot({ path: path.join(output, 'global-theme-toolbar-failure.png') }).catch(() => {})
            throw error
        } finally { await manager.close() }
        console.log('Current and Legacy edition/view match stories exercised.')

    } finally { await browser.close() }
}

main().catch(error => { console.error(error); process.exitCode = 1 })
