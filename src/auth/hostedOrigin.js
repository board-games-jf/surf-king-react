// Hosted rooms accept a canonical HTTPS root on the existing Render host family
// or the owner-approved Surf King apex. The configured origin remains exact.
// Keep the .js extension: CRA 5 treats .cjs imports as static assets.
function isHostedRoot(value) {
    return typeof value === 'string' &&
        /^https:\/\/(?:[a-z0-9][a-z0-9-]*\.onrender\.com|surfking\.com\.br)\/$/.test(value) &&
        !/[\r\n]/.test(value)
}

module.exports = { isHostedRoot }
