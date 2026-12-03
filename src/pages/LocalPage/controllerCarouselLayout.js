// Widths match the shared CSS: 112px option and 4px gap; no navigation arrows.
export function visibleControllerCount(width, total) {
    if (total <= 1) return total
    return Math.max(1, Math.min(total, Math.floor((width + 4) / 116)))
}

export function visibleControllerOptions(options, value, count) {
    const index = Math.max(0, options.indexOf(value))
    const start = Math.max(0, Math.min(index - Math.floor((count - 1) / 2), options.length - count))
    return options.slice(start, start + count)
}

// Clicking an already selected compact card cycles to the next controller.
export function controllerAfterClick(options, value, clicked, count) {
    if (!options.includes(clicked)) return value
    if (clicked !== value) return clicked
    if (count >= options.length) return value
    return options[(options.indexOf(value) + 1) % options.length]
}
