const path = require('path')
const base = require('./webpack.performance.config')
module.exports = (env, argv) => {
    const config = base(env, argv)
    return { ...config, entry: path.resolve(__dirname, 'TopologyHoverPreview.tsx'),
        output: { ...config.output, path: '/tmp/netdive-hover-preview' },
        module: { rules: config.module.rules.map(rule => rule.use?.loader === 'ts-loader'
            ? { ...rule, use: { ...rule.use, options: { transpileOnly: true } } } : rule) },
        devServer: { ...config.devServer, port: 8097 } }
}
