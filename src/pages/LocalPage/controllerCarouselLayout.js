// The chooser never hides controller choices. Density and columns follow its own width.
export function controllerLayout(width, total) {
    const full = width >= total * 112 + (total - 1) * 4
    const columns = width >= total * 48 + (total - 1) * 4
        ? total : width >= 100 ? Math.min(2, total) : 1
    return { density: full ? 'full' : 'compact', columns }
}

export function controllerAfterClick(options, value, clicked) {
    return options.includes(clicked) ? clicked : value
}
