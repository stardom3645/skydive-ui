/** Read-only DOM audit, evaluated in a browser against the production Topology. */
module.exports = function topologyDesignAudit() {
    const root = document.querySelector('.netdive-topology-canvas') || document.querySelector('[data-topology-startup]')
    const scene = root.querySelector('.topology-scene')
    const scale = Number(scene.getAttribute('transform').match(/scale\(([^)]+)/)[1])
    const nodes = [...scene.querySelectorAll('.node-object-card:not(.topology-node-exiting)')].map(el => {
        const box = el.querySelector('.node-card-bg'), article = el.querySelector('.topology-object-node')
        const name = el.querySelector('.topology-object-node__name') || article?.querySelector('strong')
        const badge = el.querySelector('.topology-object-node__badge'), a = name?.getBoundingClientRect(), b = badge?.getBoundingClientRect()
        const physical = box.getBoundingClientRect(), [x, y] = el.getAttribute('transform').match(/-?[\d.]+/g).map(Number)
        return { id: el.id, x, y, group: el.classList.contains('node-group-card'), selected: el.classList.contains('node-selected'),
            width: Number(box.getAttribute('width')), height: Number(box.getAttribute('height')),
            pixelWidth: physical.width, pixelHeight: physical.height, fill: getComputedStyle(box).fill,
            name: name?.textContent, clamp: name && getComputedStyle(name).webkitLineClamp,
            nameSize: name && parseFloat(getComputedStyle(name).fontSize) * scale,
            typeSize: article?.querySelector('.topology-object-node__type') && parseFloat(getComputedStyle(article.querySelector('.topology-object-node__type')).fontSize) * scale,
            overlap: !!(a && b && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top),
            visible: physical.right > 220 && physical.left < innerWidth && physical.bottom > 64 && physical.top < innerHeight,
            metrics: article?.querySelectorAll('.topology-metric-chip').length || 0 }
    })
    const byID = new Map(nodes.map(n => [n.id.slice(5), n]))
    const onEdge = (n, p) => Math.abs(Math.abs(p.x - n.x) - n.width / 2) < 1 && Math.abs(p.y - n.y) <= n.height / 2 + 1
        || Math.abs(Math.abs(p.y - n.y) - n.height / 2) < 1 && Math.abs(p.x - n.x) <= n.width / 2 + 1
    const links = [...scene.querySelectorAll('.links > path.link')].map(el => {
        const data = el.__data__, sourceID = data?.source?.data?.id || data?.source?.id, targetID = data?.target?.data?.id || data?.target?.id
        const source = byID.get(sourceID), target = byID.get(targetID), hasPath = !!el.getAttribute('d'), resolvable = source && target && hasPath
        return { id: el.id, sourceID, targetID, opacity: getComputedStyle(el).opacity,
            resolved: !!resolvable, group: !!(source?.group || target?.group),
            detached: resolvable ? !(onEdge(source, el.getPointAtLength(0)) && onEdge(target, el.getPointAtLength(el.getTotalLength()))) : null }
    })
    const regions = [...scene.querySelectorAll('.topology-group-region__shade, .topology-namespace-region__shade')].map(el => ({
        shape: el.parentElement.getAttribute('data-shape') || 'namespace', d: el.getAttribute('d'),
        x: el.getAttribute('x'), y: el.getAttribute('y'), width: el.getAttribute('width'), height: el.getAttribute('height'),
        fill: getComputedStyle(el).fill, stroke: getComputedStyle(el).stroke }))
    return { viewport: { width: innerWidth, height: innerHeight }, scale, pattern: root.getAttribute('data-canvas-pattern'), canvasColor: getComputedStyle(root).backgroundColor,
        dotSize: getComputedStyle(root).backgroundSize, nodes, links, regions,
        selected: nodes.filter(n => n.selected).map(n => n.id),
        summary: { nodes: nodes.length, groups: nodes.filter(n => n.group).length,
            overlap: nodes.filter(n => n.overlap).length, metrics: nodes.reduce((n, v) => n + v.metrics, 0),
            resolvedLinks: links.filter(n => n.resolved).length, detached: links.filter(n => n.detached).length,
            groupDetached: links.filter(n => n.group && n.detached).length,
            visibleLinks: links.filter(n => Number(n.opacity) > 0).length,
            white: nodes.every(n => n.fill === 'rgb(255, 255, 255)'),
            sharedSize: nodes.every(n => n.width === 360 && n.height === 112),
            twoLine: nodes.every(n => n.clamp === '2') }
    }
}
