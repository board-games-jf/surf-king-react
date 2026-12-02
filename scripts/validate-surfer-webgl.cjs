// Capture real WebGL pixels for human review; not automatic visual acceptance.
const fs = require('fs')
const assert = require('node:assert/strict')
const { chromium } = require(process.env.PLAYWRIGHT_MODULE)
const candidate = process.env.SURFER_CANDIDATE_GLB
const output = candidate ? 'artifacts/male-review' : 'artifacts/surfer-review'
fs.mkdirSync(output, { recursive: true })
async function capture(page, canvas, name) {
  await page.waitForTimeout(800)
  await canvas.screenshot({ path: output + '/' + name + '.png', timeout: 60000 })
}
async function verifyBoardMotion(page, board, id, label) {
  const state = value => page.waitForFunction(({ id, value }) => {
    const canvas = document.querySelector('canvas[data-athlete-male-ready="true"][data-athlete-female-ready="true"]')
    return canvas?.getAttribute('data-surfer-motion' + id) === value
  }, { id, value })
  await page.getByRole('button', { name: 'Focus on the selected ' + label + ' surfer' }).click()
  await state('riding')
  await page.getByRole('button', { name: 'Glide to nearby hex' }).click()
  await state('moving')
  await state('riding')
  await capture(page, board, 'catalog-' + label + '-after-glide')
  await page.getByRole('button', { name: 'Fall off board' }).click()
  await state('falling')
  await state('fallen')
  await capture(page, board, 'catalog-' + label + '-fallen')
  await page.getByRole('button', { name: 'Get back on board' }).click()
  await state('remounting')
  await page.waitForFunction(id => {
    const canvas = document.querySelector('canvas[data-athlete-male-ready="true"][data-athlete-female-ready="true"]')
    return canvas?.getAttribute('data-surfer-remount' + id) === 'press'
  }, id)
  await board.screenshot({ path: output + '/catalog-' + label + '-remount-press.png', timeout: 60000 })
  await state('riding')
  await capture(page, board, 'catalog-' + label + '-remounted')
}
async function verifyFingers(page, canvas, label) {
  await page.getByRole('button', { name: 'Editar pose livre' }).click()
  await page.waitForFunction(() => !!document.querySelector('.art-review-canvas canvas')?.dataset.fingerRig)
  const status = await canvas.getAttribute('data-finger-rig')
  const diagnostic = await canvas.getAttribute('data-finger-diagnostics')
  console.log('Finger rig ' + label + ': ' + status + ' ' + diagnostic)
  const select = page.getByRole('combobox', { name: 'Articulação' })
  const joints = await select.locator('option').allTextContents()
  const fingers = joints.filter(name => /\((Left|Right)Hand(Thumb|Index|Middle|Ring|Pinky)0?[123]\)/.test(name))
  assert.equal(status, 'Left,Right', label + ' did not produce two complete hands: ' + diagnostic)
  assert.equal(fingers.length, 30, label + ' must expose 30 weighted finger joints')
  for (const side of ['Left', 'Right']) {
    const option = joints.find(name => name.includes('(' + side + 'HandIndex1)') || name.includes('(' + side + 'HandIndex01)'))
    assert.ok(option)
    await select.selectOption({ label: option })
    await page.getByRole('button', { name: 'Aproximar articulação' }).click()
    assert.ok((await canvas.getAttribute('data-hand-review'))?.startsWith(side + 'Hand:palm:'),
      'Hand review must isolate actual hand triangles')
    const presets = [['Abrir mão', 'open'], ['Fechar mão', 'fist'],
      ['Shaka', 'shaka'], ['Positivo', 'thumbs-up'], ['Vitória', 'victory'], ['Mão relaxada', 'relaxed']]
    for (const [button, name] of presets) {
      await page.getByRole('button', { name: button, exact: true }).click()
      const contact = JSON.parse(await canvas.getAttribute('data-gesture-contact'))[side]
      const expected = { open: ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'], fist: [],
        shaka: ['Thumb', 'Pinky'], 'thumbs-up': ['Thumb'], victory: ['Index', 'Middle'], relaxed: [] }[name]
      await capture(page, canvas, label + '-' + side + '-' + name)
      await page.getByRole('button', { name: 'Dorso da mão' }).click()
      assert.ok((await canvas.getAttribute('data-hand-review'))?.startsWith(side + 'Hand:back:'))
      await capture(page, canvas, label + '-' + side + '-' + name + '-back')
      await page.getByRole('button', { name: 'Palma da mão' }).click()
      console.log('Gesture contact ' + label + ' ' + side + ' ' + name + ': ' + JSON.stringify(contact))
      assert.equal(contact?.length, 5)
      assert.deepEqual(contact.filter(d => d.mode === 'extended').map(d => d.digit), expected)
      for (const digit of contact) {
        assert.ok(digit.surface?.samples > 0 && digit.surface.bandSamples.every(count => count > 0), 'Missing weighted finger samples')
        assert.ok(Number.isFinite(digit.surface.contactError) && Number.isFinite(digit.surface.bend), 'Invalid rendered geometry')
        if (digit.mode === 'extended') {
          assert.ok(digit.extension > .995 && digit.alignment > .995 && digit.segmentAlignment > .995,
            'Each extended phalanx must align: ' + digit.digit)
          assert.ok(digit.surface.extension > .72 && digit.surface.alignment > .7 && digit.surface.segmentAlignment > .65,
            'Rendered finger bends away from target: ' + digit.digit)
        } else if (digit.mode === 'folded') {
          assert.ok(digit.extension < .8 && digit.surface.extension < .88 && digit.surface.contactError < .25,
            'Finger did not fold toward palm: ' + digit.digit)
        } else if (digit.mode === 'opposed') {
          assert.ok(digit.extension < .92 && digit.surface.extension < 1 && digit.after < .3,
            'Thumb did not oppose toward attainable target')
        } else if (digit.mode === 'relaxed') {
          assert.ok(digit.bend > 30 && digit.extension > .8 && digit.palmOffset > .25 &&
            digit.surface.palmOffset > .15 && digit.surface.bend > 10, 'Relaxed finger lacks natural curl: ' + digit.digit)
        }
      }
      if (name === 'victory' || name === 'shaka') {
        const [a, b] = contact.filter(d => d.mode === 'extended').map(d => d.surface.direction)
        const cosine = a.reduce((sum, value, i) => sum + value * b[i], 0)
        assert.ok(cosine < Math.cos((name === 'victory' ? 38 : 85) * Math.PI / 180),
          'Rendered extended fingers do not separate sufficiently: ' + name)
      }
    }
    await page.getByRole('button', { name: 'Repor mão', exact: true }).click()
    assert.equal(await page.getByRole('slider', { name: 'Rotação X' }).inputValue(), '0')
    await page.getByRole('button', { name: 'Corpo inteiro' }).click()
    assert.equal(await canvas.getAttribute('data-hand-review'), null)
  }
  await page.getByRole('button', { name: 'Sair da pose livre' }).click()
}

async function main() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] })
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
    page.setDefaultTimeout(60000)
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.goto('http://127.0.0.1:4173/#/customize')
    await page.locator('canvas[data-athlete-character="female"]').waitFor({state:'visible'})
    if (candidate) {
      await page.getByRole('button', {name: 'Masculino'}).click()
      await page.locator('canvas[data-athlete-character="male"]').waitFor({state:'visible'})
    }
    const canvas = page.locator('.art-review-canvas canvas')
    const surf = page.getByRole('button', { name: /^(Surf|A surfar)$/ }).first()
    await page.waitForFunction(() => Array.from(document.querySelectorAll('button')).some(button => /^(Surf|A surfar)$/.test(button.textContent.trim()) && !button.disabled))
    assert.equal(await surf.getAttribute('aria-pressed'), 'true')
    await capture(page, canvas, 'desktop-surf')
    const standing = page.getByRole('button', { name: /^(Base|Em pé)$/ }).first()
    await standing.click()
    assert.equal(await standing.getAttribute('aria-pressed'), 'true')
    await capture(page, canvas, 'desktop-standing')
    if (process.env.VERIFY_FINGER_RIG === 'true') await verifyFingers(page, canvas, candidate ? 'male' : 'female')
    const relaxed = page.getByRole('button', { name: /^(Relaxed|Relaxado|Relaxada)$/ }).first()
    await relaxed.click()
    assert.equal(await relaxed.getAttribute('aria-pressed'), 'true')
    await capture(page, canvas, 'desktop-relaxed')
    await page.waitForTimeout(200)
    await capture(page, canvas, 'desktop-relaxed-wave')
    await surf.click()
    assert.equal(await surf.getAttribute('aria-pressed'), 'true')
    const box = await canvas.boundingBox()
    for (const [index, drag] of [.15,.25,.3].entries()) {
      const x = box.x + box.width*.5, y = box.y + box.height*.5
      await page.mouse.move(x,y)
      await page.mouse.down()
      await page.mouse.move(x+box.height*drag,y,{steps:12})
      await page.mouse.up()
      await capture(page,canvas,'desktop-orbit-'+(index+1))
    }
    if (candidate) {
      assert.equal(await page.getByRole('button', {name: 'Guardar visual'}).isDisabled(), false)
      await page.getByRole('button', {name: 'Guardar visual'}).click()
      await page.reload()
      await page.locator('canvas[data-athlete-character="male"]').waitFor({state:'visible'})
      await page.getByRole('link', {name: 'Ver no tabuleiro'}).click()
      const board = page.locator('canvas[data-athlete-male-ready="true"][data-athlete-female-ready="true"]')
      await board.waitFor({state:'visible'})
      await page.getByRole('button', {name: 'Focus on the selected male surfer'}).click()
      await page.waitForTimeout(1200)
      await capture(page, board, 'catalog-selected-male')
      await verifyBoardMotion(page, board, 0, 'male')
      await page.getByRole('link', {name: 'Customize surfer'}).click()
      await page.locator('canvas[data-athlete-character="male"]').waitFor({state:'visible'})
      await page.getByRole('button', {name: 'Feminina'}).click()
      await page.locator('canvas[data-athlete-character="female"]').waitFor({state:'visible'})
      await capture(page, canvas, 'female-restored')
      assert.deepEqual(errors,[])
      console.log('Approved male selection, save/reload, real catalog placement and female restoration exercised.')
      return
    }
    await page.setViewportSize({width:390,height:844})
    await capture(page,canvas,'mobile-surf')
    await page.setViewportSize({width:1440,height:1000})
    await page.getByRole('link', {name: 'Ver no tabuleiro'}).click()
    const board=page.locator('canvas[data-athlete-male-ready="true"][data-athlete-female-ready="true"]')
    await board.waitFor({state:'visible'})
    await page.getByRole('button',{name:'Focus on the selected female surfer'}).click()
    await page.waitForTimeout(1200)
    await capture(page,board,'catalog-selected-female')
    await verifyBoardMotion(page, board, 1, 'female')
    assert.deepEqual(errors,[])
    console.log('Actual WebGL athlete viewer and catalog loaded; orbit and pose switching exercised.')
  } finally { await browser.close() }
}
main().catch(error=>{console.error(error);process.exitCode=1})
