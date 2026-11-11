const path = require('path')
const base = require('./webpack.group-expansion.config')
module.exports = (env, argv) => { const config = base(env, argv); return { ...config,
    entry: path.resolve(__dirname, 'TopologyStartup.tsx'), output: { ...config.output, path: '/tmp/netdive-startup-build' } } }
