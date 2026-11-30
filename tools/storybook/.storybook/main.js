const path = require('node:path')

const root = path.resolve(__dirname, '../../..')
const fromRoot = name => require.resolve(name, { paths: [root] })
const rootPackage = name => path.dirname(fromRoot(name + '/package.json'))

/** @type {import('@storybook/react-webpack5').StorybookConfig} */
module.exports = {
    stories: ['../stories/**/*.stories.jsx'],
    addons: ['@storybook/addon-essentials', '@storybook/addon-webpack5-compiler-babel'],
    framework: { name: '@storybook/react-webpack5', options: {} },
    staticDirs: ['../../../public'],
    core: { disableTelemetry: true },
    env: config => ({ ...config, PUBLIC_URL: '' }),
    babel: async options => ({
        ...options,
        presets: [[require.resolve('@babel/preset-react'), { runtime: 'automatic' }]],
    }),
    webpackFinal: async config => {
        // The game and the preview renderer must use a single React instance.
        config.resolve = config.resolve || {}
        config.resolve.alias = {
            ...config.resolve.alias,
            react: rootPackage('react'),
            'react-dom': rootPackage('react-dom'),
        }
        return config
    },
}
