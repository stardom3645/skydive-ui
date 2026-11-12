#!/usr/bin/env node
// Prepare a reviewable Grafana/Wall dashboard JSON. Never write to a Wall API.
const fs = require('fs')
function prepareDashboard(input, netdiveURL) {
    const source = input.dashboard || input
    if (!source.uid || !Array.isArray(source.templating?.list)) throw new Error('Exported Wall dashboard with UID and variables is required')
    const variables = source.templating.list.filter(v => v.type === 'query' && /^[a-zA-Z_][a-zA-Z\d_]{0,63}$/.test(v.name)
        && /^label_values\(libvirt_domain_info_meta(?:\{[^{}\r\n$]*\})?\s*,\s*uuid\s*\)$/.test(typeof v.query === 'string' ? v.query : v.query?.query || ''))
    if (variables.length !== 1) throw new Error('A unique collected libvirt UUID variable is required; names and IPs are not object identities')
    const base = new URL(netdiveURL)
    if (!['http:', 'https:'].includes(base.protocol) || base.username || base.password || base.search || base.hash) throw new Error('Netdive UI URL must be HTTP(S), without credentials, query or fragment')
    const dashboard = JSON.parse(JSON.stringify(source)), variable = variables[0].name
    const url = base.href + `?ndv=1&ndKind=vm&ndID=\${${variable}:percentencode}&from=\${__from}&to=\${__to}&wallDashboard=\${__dashboard.uid}&wallOrg=\${__org.id}`
    const title = 'Netdive 관계 탐색'
    dashboard.links = [{ title, type: 'link', icon: 'external link', url, tooltip: '단일 VM을 선택한 뒤 주변 관계를 탐색합니다.',
        targetBlank: true, includeVars: false, keepTime: false, asDropdown: false, tags: [] }, ...(dashboard.links || []).filter(link => link.title !== title)]
    return dashboard
}
module.exports = { prepareDashboard }
if (require.main === module) {
    try {
        const args = process.argv.slice(2), options = {}
        for (let i = 0; i < args.length; i += 2) {
            if (!['--input', '--output', '--netdive-url'].includes(args[i]) || !args[i + 1]) throw new Error('Usage: --input exported-dashboard.json --output reviewed-dashboard.json --netdive-url http://netdive:8082/ui_v2/')
            options[args[i]] = args[i + 1]
        }
        if (!options['--input'] || !options['--output'] || !options['--netdive-url']) throw new Error('All three options are required')
        if (require('path').resolve(options['--input']) === require('path').resolve(options['--output'])) throw new Error('Use a separate output file to preserve the original export')
        const dashboard = prepareDashboard(JSON.parse(fs.readFileSync(options['--input'], 'utf8')), options['--netdive-url'])
        fs.writeFileSync(options['--output'], JSON.stringify(dashboard, null, 2) + '\n', { flag: 'wx' })
        process.stdout.write('Prepared dashboard JSON; no Wall server was changed.\n')
    } catch (error) { process.stderr.write(error.message + '\n'); process.exitCode = 1 }
}
