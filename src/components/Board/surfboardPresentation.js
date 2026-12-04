// Presentation priority only; edition-specific rule queries own legality.
export function surfboardDisclosure({ rolling, mandatory, selection, result, cards }) {
    if (rolling) return 'rolling'
    if (mandatory) return result ? 'result' : 'decision'
    if (selection) return 'selection'
    if (result) return 'result'
    return cards ? 'cards' : 'none'
}
