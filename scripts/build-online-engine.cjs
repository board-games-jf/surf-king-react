// Reuse the locked Webpack shipped with react-scripts to compile only the
// existing server engine modules. No browser assets, new package or credentials.
const path = require('node:path')
const webpack = require(require.resolve('webpack', { paths: [path.dirname(require.resolve('react-scripts/package.json'))] }))
const root = path.resolve(__dirname, '..')
const output = path.join(root, 'node_modules/.cache/surf-king-online-engine')
webpack({
    mode: 'production',
    target: 'node22',
    entry: path.join(root, 'src/server/createOnlineMatch.js'),
    output: { path: output, filename: 'authority.cjs', library: { type: 'commonjs2' } },
    externals: {
        'boardgame.io/client': 'commonjs boardgame.io/client',
        'boardgame.io/core': 'commonjs boardgame.io/core',
        lodash: 'commonjs lodash',
    },
    optimization: { minimize: false },
    devtool: false,
}, (error, stats) => {
    if (error || !stats || stats.hasErrors()) {
        console.error(error || stats?.toString({ all: false, errors: true }))
        process.exitCode = 1
        return
    }
    console.log('Online authority engine compiled.')
})
