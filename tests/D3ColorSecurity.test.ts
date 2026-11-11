import { strict as assert } from 'assert'
import { createRequire } from 'module'
import { spawnSync } from 'child_process'
import * as path from 'path'
import { pathToFileURL } from 'url'

const color = require('d3-color')
const interpolate = require('d3-interpolate')

describe('D3 color security and legacy consumer compatibility', () => {
    it('resolves the fixed color package from both unchanged legacy consumers', () => {
        for (const consumer of ['d3-interpolate', 'd3-transition']) {
            const resolve = createRequire(require.resolve(consumer))
            assert.equal(resolve.resolve('d3-color'), require.resolve('d3-color'))
        }
        const manifest = require(path.join(path.dirname(require.resolve('d3-color')), '..', 'package.json'))
        assert.equal(manifest.version, '3.1.1')
        assert.equal(require('d3-interpolate/package.json').version, '1.4.0')
        assert.equal(require('d3-transition/package.json').version, '1.3.2')
    })
    it('preserves topology palette parsing and legacy animated color interpolation', () => {
        for (const hex of ['#1677ff', '#ff4d4f', '#faad14', '#ffffff', '#25334b', '#63748d']) {
            const parsed = color.rgb(hex)
            assert.equal(parsed.formatHex(), hex)
            assert.equal(interpolate.interpolateRgb('#000000', hex)(1), parsed.toString())
            assert.equal(interpolate.interpolate('#000000', hex)(1), parsed.toString())
        }
        assert.equal(interpolate.interpolateRgb('#000000', '#ffffff')(.5), 'rgb(128, 128, 128)')
        assert.equal(color.color('rgba(22, 119, 255, 0.5)').opacity, .5)
        assert.equal(color.color('transparent').opacity, 0)
        assert.equal(color.color('not-a-color'), null)
        require('d3-transition')
        assert.equal(typeof require('d3-selection').selection.prototype.transition, 'function')
        assert.equal(typeof require('d3-zoom').zoom, 'function')
    })
    it('retains the upstream ESM entry and equivalent CommonJS color results', async () => {
        const file = pathToFileURL(path.join(path.dirname(require.resolve('d3-color')), 'd3-color.mjs')).href
        const esm = await new Function('file', 'return import(file)')(file)
        for (const value of ['#1677ff', 'rgba(1, 2, 3, 0.25)', 'hsl(180, 50%, 50%)', 'transparent']) {
            assert.equal(esm.color(value).toString(), color.color(value).toString())
        }
    })
    it('rejects adversarial numeric color strings without blocking the process', () => {
        // Bound the child so this test can never hang CI if a vulnerable copy returns.
        const result = spawnSync(process.execPath, ['-e', `
            const {color}=require('d3-color');
            for (const kind of ['rgb', 'rgba', 'hsl', 'hsla']) {
                if (color(kind+'('+'1'.repeat(200000)+'x)')!==null) process.exit(1);
            }
            process.stdout.write('rejected');
        `], { cwd: path.resolve(__dirname, '..'), timeout: 3000, encoding: 'utf8' })
        assert.ifError(result.error)
        assert.equal(result.status, 0)
        assert.equal(result.stdout, 'rejected')
    })
})
