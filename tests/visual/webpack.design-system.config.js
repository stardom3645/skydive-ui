const path = require('path')
const HtmlWebpackPlugin = require('html-webpack-plugin')
const CopyWebpackPlugin = require('copy-webpack-plugin')
const base = require('./webpack.performance.config')
module.exports = (env, argv) => {
    const config = base(env, argv)
    return { ...config,
        entry: { gallery: path.resolve(__dirname, 'TopologyDesignPreview.tsx'), topology: path.resolve(__dirname, 'InfrastructureObjectPilot.tsx') },
        output: { ...config.output, filename: '[name].js', path: process.env.NETDIVE_DESIGN_OUTPUT || '/tmp/netdive-design-system-preview' },
        devServer: { ...config.devServer, port: Number(process.env.NETDIVE_DESIGN_PORT || 8099) },
        plugins: [
            ...config.plugins.filter(plugin => plugin.constructor.name !== 'HtmlWebpackPlugin'),
            ...['gallery', 'topology'].map(name => new HtmlWebpackPlugin({ title: name === 'gallery' ? 'Netdive Design System' : 'Netdive Topology Fixture',
                templateContent: ({ htmlWebpackPlugin }) => `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${htmlWebpackPlugin.options.title}</title></head><body><div id="root"></div></body></html>`,
                filename: name === 'gallery' ? 'index.html' : 'topology.html', chunks: [name] })),
            new CopyWebpackPlugin({ patterns: [{ from: path.resolve(__dirname, '../../assets'), to: 'assets' }] })
        ]
    }
}
