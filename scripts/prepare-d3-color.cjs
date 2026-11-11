/* d3-color 3.1.1 ships a fixed ESM bundle and an official UMD bundle.
 * Expose that exact UMD as CommonJS for the existing D3 1.x consumers.
 * No parser, graph API or upstream ESM code is patched. See docs/D3_COLOR_SECURITY.md.
 */
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
const { createRequire } = require('module')

function prepare() {
    const resolve = createRequire(path.join(__dirname, '..', 'package.json'))
    // Locate the manifest without using exports.require, so a removed generated
    // .cjs entry can also be repaired by rerunning this script.
    const root = (resolve.resolve.paths('d3-color') || []).map(dir => path.join(dir, 'd3-color'))
        .find(dir => fs.existsSync(path.join(dir, 'package.json')))
    if (!root) {
        const devOmitted = process.env.NODE_ENV === 'production' || /\bdev\b/.test(process.env.npm_config_omit || '')
        const consumersPresent = ['d3-interpolate', 'd3-transition'].some(name => {
            try { resolve.resolve(name); return true } catch (error) {
                if (error.code !== 'MODULE_NOT_FOUND') throw error
                return false
            }
        })
        // A static-runtime-only install omits the topology's dev dependencies.
        // Never silently skip a missing color package while a consumer remains.
        if (devOmitted && !consumersPresent) return
        throw new Error('Missing d3-color: install the reviewed dependencies before preparing the compatibility bridge')
    }
    const manifestPath = path.join(root, 'package.json')
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
    if (manifest.name !== 'd3-color' || manifest.version !== '3.1.1'
        || !manifest.exports || manifest.exports.default !== './dist/d3-color.mjs'
        || (manifest.exports.require && manifest.exports.require !== './dist/d3-color.cjs')) {
        throw new Error('Unexpected d3-color distribution; review the security compatibility bridge before installing')
    }
    const source = fs.readFileSync(path.join(root, 'dist/d3-color.min.js'))
    const digest = crypto.createHash('sha256').update(source).digest('hex')
    if (digest !== '41ebabc615acf63e5af87a1d565f16c3ce73f00c1394772a624780f7c6c7244b') {
        throw new Error('d3-color UMD integrity mismatch; refusing to create the CommonJS entry point')
    }
    const target = path.join(root, 'dist/d3-color.cjs')
    if (!fs.existsSync(target) || !fs.readFileSync(target).equals(source)) fs.writeFileSync(target, source)
    if (!manifest.exports.require) {
        // Conditional exports are ordered: require must precede default.
        manifest.exports = { require: './dist/d3-color.cjs', ...manifest.exports }
        fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n')
    }
    // Older npm may ignore overrides. Reject such installs instead of allowing
    // a legacy consumer to retain its own vulnerable color copy unnoticed.
    const fixed = fs.realpathSync(resolve.resolve('d3-color'))
    for (const [name, version] of [['d3-interpolate', '1.4.0'], ['d3-transition', '1.3.2']]) {
        const consumerEntry = resolve.resolve(name)
        const consumerManifest = JSON.parse(fs.readFileSync(path.join(path.dirname(consumerEntry), '..', 'package.json'), 'utf8'))
        if (consumerManifest.version !== version) throw new Error(`Unreviewed ${name} version; review color compatibility`)
        const consumer = createRequire(consumerEntry)
        if (fs.realpathSync(consumer.resolve('d3-color')) !== fixed) {
            throw new Error(`${name} does not resolve the reviewed d3-color; install with npm that applies the scoped overrides`)
        }
    }
}

if (require.main === module) prepare()
module.exports = prepare
