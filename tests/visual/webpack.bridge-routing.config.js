const path = require('path')
const base = require('./webpack.group-expansion.config')
module.exports = (env, argv) => {
    const config = base(env, argv)
    return { ...config, entry: path.resolve(__dirname, 'TopologyBridgeRouting.tsx'),
        output: { ...config.output, path: process.env.NETDIVE_PERF_OUTPUT || '/tmp/netdive-bridge-after-build' } }
}
