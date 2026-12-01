import { createFinishGatePostFactory } from './createFinishGatePosts'
import { sampleOceanHeight } from './createCoastalScenery'

test('finish gates reuse their bounded meshes, remain anchored and stop in reduced motion', () => {
    const create = createFinishGatePostFactory(sampleOceanHeight)
    const gate = create({ id: 50, x: -1.99, z: -8.0325 })
    const collect = () => {
        const nodes = []
        gate.group.traverse(node => nodes.push(node))
        return nodes
    }
    const before = collect()
    expect(gate.group.visible).toBe(false)
    expect(gate.group.children).toHaveLength(2)
    gate.group.visible = true
    let visibleSpray = false
    for (let i = 0; i < 600; i++) {
        gate.update(i / 30)
        visibleSpray ||= gate.group.children.some(post => post.children.slice(-3).some(drop => drop.visible))
    }
    expect(visibleSpray).toBe(true)
    expect(collect()).toEqual(before)
    gate.update(21, true)
    for (const post of gate.group.children) {
        expect(post.position.y).toBe(0)
        expect(post.children[0].position.y).toBe(-.19)
        expect(post.children[1].position.y).toBe(-.17)
        expect(post.children[1].rotation.x).toBe(0)
        expect(post.children[1].rotation.z).toBe(0)
        expect(post.children.slice(-3).every(drop => !drop.visible)).toBe(true)
    }
    gate.group.visible = false
    gate.update(40)
    expect(gate.group.visible).toBe(false)
})
