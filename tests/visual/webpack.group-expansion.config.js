const path = require('path')
const base = require('./webpack.performance.config')
module.exports = (env, argv) => {
    const config = base(env, argv)
    return { ...config, entry: path.resolve(__dirname, 'TopologyGroupExpansion.tsx'),
        output: { ...config.output, path: process.env.NETDIVE_PERF_OUTPUT || '/tmp/netdive-group-after-build' },
        module: { rules: config.module.rules.map(rule => rule.use?.loader === 'ts-loader'
            ? { ...rule, use: { ...rule.use, options: { transpileOnly: true } } } : rule) } }
}
