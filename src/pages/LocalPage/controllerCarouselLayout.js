// Widths match the shared CSS: 112px option, 44px chevron, 4px gap.
export function visibleControllerCount(width, total) {
    if (total <= 1) return total
    if (width >= total * 112 + (total - 1) * 4) return total
    return Math.max(1, Math.min(total - 1, Math.floor((width - 92) / 116)))
}

export function visibleControllerOptions(options, value, count) {
    const index = Math.max(0, options.indexOf(value))
    const start = Math.max(0, Math.min(index - Math.floor((count - 1) / 2), options.length - count))
    return options.slice(start, start + count)
}
