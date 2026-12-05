import { surfboardDisclosure } from './surfboardPresentation'

test.each([
    [{}, 'none'],
    [{ cards: true }, 'cards'],
    [{ cards: true, result: true }, 'result'],
    [{ cards: true, result: true, selection: true }, 'selection'],
    [{ cards: true, selection: true, mandatory: true }, 'decision'],
    [{ cards: true, result: true, mandatory: true }, 'result'],
    [{ cards: true, result: true, selection: true, mandatory: true, rolling: true }, 'rolling'],
])('resolves a single disclosure for %j', (input, expected) => {
    expect(surfboardDisclosure(input)).toBe(expected)
})
