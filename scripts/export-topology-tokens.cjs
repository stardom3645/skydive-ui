/** Export the same contract the renderer consumes; no Figma/network dependency. */
const fs = require('fs')
const path = require('path')
const vm = require('vm')
const ts = require('typescript')
const source = path.resolve(__dirname, '../src/design-system/TopologyTokens.ts')
const context = { exports: {} }
vm.createContext(context)
vm.runInContext(ts.transpileModule(fs.readFileSync(source, 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2018, module: ts.ModuleKind.CommonJS }
}).outputText, context, { filename: source })
const data = { version: 1, source: 'src/design-system/TopologyTokens.ts',
    units: { node: 'canvas units', layout: 'canvas units', canvas: 'screen px', border: 'screen px' },
    tokens: context.exports.topologyTokens,
    css: { light: context.exports.topologyLightVariables, components: context.exports.topologyComponentVariables } }
const output = JSON.stringify(data, null, 2) + '\n'
if (process.argv[2]) fs.writeFileSync(path.resolve(process.argv[2]), output)
else process.stdout.write(output)
