const assert = require('node:assert/strict')

// Shared real-WebGL parity assertions used by standalone review and Storybook.
async function verifyBoardMotion(page, board, id, label, capture) {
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
  await capture(page, board, 'catalog-' + label + '-remount-press', false)
  await state('riding')
  await capture(page, board, 'catalog-' + label + '-remounted')
}
async function verifyFingers(page, canvas, label, capture) {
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


module.exports = { verifyBoardMotion, verifyFingers }
