import { topologyMotion } from './design-system/TopologyMotion'
import { topologyObjectIconGeometry } from './TopologyObjectField'

type Point = { x: number; y: number }
type Camera = Point & { k: number }
type Card = Point & { width: number; height: number }
type NodePaint = Point & { element: SVGGElement; opacity: number }
type PathPaint = { element: SVGPathElement; d: string; source: string; target: string; opacity: number; exitStyle?: string }
type Geometry = { from: Point; to: Point }

const origin = { x: 0, y: 0 }
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const position = ({ element }: NodePaint, x: number, y: number) => element.setAttribute('transform', `translate(${x},${y})`)
const number = /[-+]?(?:\d*\.\d+|\d+\.?\d*)(?:e[-+]?\d+)?/gi
const nodeID = (node: Element) => node.id.slice(5)
const opacity = (element: SVGElement) => Number(element.style.opacity || 1)
const svgNamespace = 'http://www.w3.org/2000/svg'
const maxBranchFrameStep = 64
const pathPaintProperties = ['fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-opacity',
    'stroke-linecap', 'stroke-linejoin', 'vector-effect', 'marker-start', 'marker-end']
const pathAppearance = (element: SVGPathElement) => {
    const css = getComputedStyle(element)
    return pathPaintProperties.map(property => `${property}:${css.getPropertyValue(property)}`).join(';')
}

function renderedNodes(scene: SVGGElement) {
    const nodes = new Map<string, NodePaint>()
    scene.querySelectorAll<SVGGElement>('g.nodes > g.node').forEach(element => {
        if (!element.transform.baseVal.numberOfItems) return
        const transform = element.transform.baseVal.getItem(0)?.matrix
        if (!transform) return
        nodes.set(nodeID(element), { element, x: transform.e, y: transform.f, opacity: opacity(element) })
    })
    return nodes
}

function renderedPaths(scene: SVGGElement) {
    const paths = new Map<string, PathPaint>()
    const hierarchy = scene.querySelector('.hiera-links')
    const hierarchySelector = hierarchy && getComputedStyle(hierarchy).display !== 'none'
        ? ', g.hiera-links > path.hiera-link' : ''
    const existing = 'g.links > path.link, g.link-overlays > path.link-overlay, g.link-wraps > path.link-wrap'
    scene.querySelectorAll<SVGPathElement>(existing + hierarchySelector).forEach(element => {
        const alpha = opacity(element)
        const hitPath = element.classList.contains('link-wrap')
        if (hitPath ? element.style.pointerEvents === 'none' : alpha === 0) return
        const data = (element as SVGPathElement & { __data__?: any }).__data__
        const source = data?.source?.id ?? data?.source?.data?.id
        const target = data?.target?.id ?? data?.target?.data?.id
        const d = element.getAttribute('d')
        if (source && target && d) paths.set(element.id || `${element.getAttribute('class')}:${source}:${target}`,
            { element, d, source, target, opacity: alpha })
    })
    return paths
}

const enclosure = (scene: SVGGElement, id: string, selector = 'path.topology-object-enclosure') =>
    Array.from(scene.querySelectorAll<SVGPathElement>(selector)).find(element => element.dataset.ownerId === id)

function groupIconBox(node: NodePaint, infrastructure: boolean): Card {
    const { diameter, iconRadius, iconOffsetY } = topologyObjectIconGeometry('', true, 'regular', false, infrastructure)
    return { x: node.x - iconRadius, y: node.y + iconOffsetY - iconRadius, width: diameter, height: diameter }
}

export function captureBranchPaint(scene: SVGGElement, camera: Camera, groupID: string) {
    const groupFrame = enclosure(scene, groupID, 'path.topology-object-enclosure, path.topology-branch-exiting-frame')
    const paths = renderedPaths(scene)
    for (const path of paths.values()) {
        if (!path.opacity || path.element.classList.contains('link-wrap')) continue
        path.exitStyle = pathAppearance(path.element)
    }
    return { nodes: renderedNodes(scene), paths, camera,
        frame: groupFrame && { d: groupFrame.getAttribute('d')!, style: pathAppearance(groupFrame), opacity: opacity(groupFrame),
            box: groupFrame.getBBox(), transform: groupFrame.transform.baseVal.consolidate()?.matrix } }
}

/** Move a resolved absolute path with its endpoint nodes. Commands and final
 * routing are reused, with the controls nearest each end moving with that end. */
export function branchPathTween(path: string, source: Point, target: Point) {
    const values = (path.match(number) || []).map(Number)
    if (values.length < 4 || values.length % 2 || !/^[MLCQSTZmlcqstz\d\s,\.eE+\-]+$/.test(path)
        || /[mlcqst]/.test(path)) return () => path
    const parts = path.split(number)
    const offsets = values.map((_, index) => {
        const ratio = Math.floor(index / 2) / (values.length / 2 - 1)
        return index % 2 ? mix(source.y, target.y, ratio) : mix(source.x, target.x, ratio)
    })
    return (remaining: number) => values.reduce((result, value, i) =>
        result + (Math.round((value + offsets[i] * remaining) * 100) / 100) + parts[i + 1], parts[0])
}

export function animateBranchPaint(scene: SVGGElement, before: ReturnType<typeof captureBranchPaint>, camera: Camera,
    groupID: string, expanding: boolean, view: { width: number; height: number }, dispose: (element: Element) => void,
    contentReady: Promise<void>, onFinish: () => void): (finish?: boolean) => void {
    const after = renderedNodes(scene), afterPaths = renderedPaths(scene)
    const beforeGroup = before.nodes.get(groupID), afterGroup = after.get(groupID)
    const duration = expanding ? topologyMotion.branchExpand : topologyMotion.branchCollapse
    const cameraDelta = { x: (before.camera.x - camera.x) / camera.k, y: (before.camera.y - camera.y) / camera.k }
    const moves = new Map<string, Geometry>(), exits = new Map<string, Geometry>()
    const frames: Array<(t: number) => void> = []
    const finishers: Array<() => void> = []
    const nearView = (point: Point) => {
        const x = point.x * camera.k + camera.x, y = point.y * camera.k + camera.y
        return x > -120 && x < view.width + 120 && y > -120 && y < view.height + 120
    }
    for (const [id, node] of after) {
        const previous = before.nodes.get(id)
        const exiting = node.element.classList.contains('topology-node-exiting')
        const old = previous || beforeGroup || node
        const from = { x: old.x + cameraDelta.x, y: old.y + cameraDelta.y }
        const to = exiting ? afterGroup || node : node
        if (exiting) {
            exits.set(id, { from, to })
            finishers.push(() => { dispose(node.element); node.element.remove() })
        } else moves.set(id, { from, to })
        if (!nearView(from) && !nearView(to)) continue
        if (from.x === to.x && from.y === to.y && previous && !exiting && previous.opacity === 1) continue
        const startOpacity = previous?.opacity ?? 0
        frames.push(t => {
            position(node, mix(from.x, to.x, t), mix(from.y, to.y, t))
            if (exiting || startOpacity !== 1) {
                node.element.style.opacity = String(exiting ? startOpacity * (1 - t) : mix(startOpacity, 1, Math.min(1, t * 1.6)))
            }
        })
        if (!exiting) finishers.push(() => { position(node, to.x, to.y); node.element.style.opacity = '1' })
    }
    const groupFrame = enclosure(scene, groupID)
    const infrastructure = scene.classList.contains('is-infrastructure-scene')
    const fromFrame = before.frame
    const oldBox = fromFrame ? {
        x: fromFrame.box.x * (fromFrame.transform?.a ?? 1) + (fromFrame.transform?.e ?? 0),
        y: fromFrame.box.y * (fromFrame.transform?.d ?? 1) + (fromFrame.transform?.f ?? 0),
        width: fromFrame.box.width * (fromFrame.transform?.a ?? 1), height: fromFrame.box.height * (fromFrame.transform?.d ?? 1)
    } : beforeGroup && groupIconBox(beforeGroup, infrastructure)
    const finalBox = groupFrame?.getBBox() || (afterGroup && groupIconBox(afterGroup, infrastructure))
    const paintedFrame = groupFrame || (fromFrame && document.createElementNS(svgNamespace, 'path'))
    if (paintedFrame && oldBox && finalBox) {
        const transitFrames = groupFrame ? Array.from(scene.ownerSVGElement?.querySelectorAll<SVGPathElement>('path.topology-transit-frame') || [])
            .filter(frame => frame.dataset.ownerId === groupID) : []
        if (!groupFrame && fromFrame) {
            paintedFrame.setAttribute('d', fromFrame.d)
            paintedFrame.setAttribute('style', fromFrame.style)
            paintedFrame.setAttribute('class', 'topology-branch-exiting-frame')
            paintedFrame.dataset.ownerId = groupID
            paintedFrame.setAttribute('pointer-events', 'none')
            paintedFrame.setAttribute('aria-hidden', 'true')
            scene.querySelector('.topology-group-regions')?.appendChild(paintedFrame)
        }
        const bounds = groupFrame ? finalBox : fromFrame!.box
        const startOpacity = fromFrame?.opacity ?? 1
        if (bounds.width > 0 && bounds.height > 0) frames.push(t => {
            const x = mix(oldBox.x + cameraDelta.x, finalBox.x, t), y = mix(oldBox.y + cameraDelta.y, finalBox.y, t)
            const sx = mix(oldBox.width, finalBox.width, t) / bounds.width
            const sy = mix(oldBox.height, finalBox.height, t) / bounds.height
            const transform = `translate(${x},${y}) scale(${sx},${sy}) translate(${-bounds.x},${-bounds.y})`
            paintedFrame.setAttribute('transform', transform)
            transitFrames.forEach(frame => frame.setAttribute('transform', transform))
            if (!groupFrame) paintedFrame.style.opacity = String(Math.min(startOpacity, (1 - t) * 4))
            else if (startOpacity !== 1) paintedFrame.style.opacity = String(mix(startOpacity, 1, t))
        })
        if (groupFrame) finishers.push(() => {
            groupFrame.removeAttribute('transform')
            transitFrames.forEach(frame => frame.removeAttribute('transform'))
            if (startOpacity !== 1) groupFrame.style.removeProperty('opacity')
        })
    }

    const delta = (move: Geometry | undefined) => move ? { x: move.from.x - move.to.x, y: move.from.y - move.to.y } : origin
    const sameEnds = (a: PathPaint, b?: PathPaint) => a.source === b?.source && a.target === b?.target
    for (const [key, path] of afterPaths) {
        const from = moves.get(path.source), to = moves.get(path.target)
        let a = delta(from), b = delta(to)
        const old = before.paths.get(key)
        const interactive = path.element.classList.contains('link-wrap')
        if ((!interactive && !path.opacity) || (![from, to].some(move => move && (nearView(move.from) || nearView(move.to))))) continue
        if (old && sameEnds(path, old)) {
            // A frame may change size or anchor side while its node moves.
            // Follow the visible old ports as well as the new node positions.
            const prior = old.d.match(number)?.map(Number)
            const end = path.d.match(number)?.map(Number)
            if (prior && end && prior.length >= 4 && end.length >= 4) {
                a = { x: prior[0] - end[0] + cameraDelta.x, y: prior[1] - end[1] + cameraDelta.y }
                b = { x: prior[prior.length - 2] - end[end.length - 2] + cameraDelta.x,
                    y: prior[prior.length - 1] - end[end.length - 1] + cameraDelta.y }
            }
        }
        if (a.x || a.y || b.x || b.y) {
            const tween = branchPathTween(path.d, a, b)
            let last = path.d
            const paint = (d: string) => {
                if (path.element.getAttribute('d') !== last) return
                path.element.setAttribute('d', d)
                last = d
            }
            frames.push(t => paint(tween(1 - t)))
            finishers.push(() => paint(path.d))
        }
        if (!sameEnds(path, old) && !interactive) {
            let last = path.element.style.opacity
            const paint = (value: number) => {
                if (path.element.style.opacity !== last) return
                path.element.style.opacity = String(value)
                last = path.element.style.opacity
            }
            frames.push(t => paint(path.opacity * t))
            finishers.push(() => paint(path.opacity))
        }
    }
    const exitLayer = document.createElementNS(svgNamespace, 'g')
    exitLayer.setAttribute('pointer-events', 'none')
    exitLayer.setAttribute('aria-hidden', 'true')
    exitLayer.setAttribute('class', 'topology-branch-exiting-links')
    scene.insertBefore(exitLayer, scene.querySelector('g.links'))
    // An Infrastructure group switches between projected and member edges.
    // Keep the new edges attached to the moving nodes without ghost copies of
    // the previous representation of those same relations.
    const replaceProjections = infrastructure && !!afterGroup?.element.classList.contains('node-field-container')
    for (const [key, path] of before.paths) {
        if (replaceProjections || sameEnds(path, afterPaths.get(key)) || !path.exitStyle) continue
        const from = exits.get(path.source) || moves.get(path.source)
        const to = exits.get(path.target) || moves.get(path.target)
        if (![from, to].some(move => move && (nearView(move.from) || nearView(move.to)))) continue
        const clone = document.createElementNS(svgNamespace, 'path')
        clone.setAttribute('style', path.exitStyle)
        exitLayer.appendChild(clone)
        clone.setAttribute('transform', `translate(${cameraDelta.x},${cameraDelta.y})`)
        const a = delta(from), b = delta(to)
        const tween = branchPathTween(path.d, { x: -a.x, y: -a.y }, { x: -b.x, y: -b.y })
        frames.push(t => { clone.setAttribute('d', tween(t)); clone.style.opacity = String(path.opacity * (1 - t)) })
    }
    let frame = 0, stopped = false, elapsed = 0
    let previousFrame: number | undefined
    const stop = (finish = false) => {
        stopped = true
        cancelAnimationFrame(frame)
        exitLayer.remove()
        if (!groupFrame) paintedFrame?.remove()
        if (finish) finishers.forEach(apply => apply())
    }
    const tick = (now: number) => {
        // A long frame must not use up the entire transition between paints.
        elapsed += Math.min(now - (previousFrame ?? now), maxBranchFrameStep)
        previousFrame = now
        if (elapsed >= duration) { stop(true); onFinish(); return }
        const t = 1 - Math.pow(1 - elapsed / duration, 2)
        frames.forEach(apply => apply(t))
        frame = requestAnimationFrame(tick)
    }
    // Show the start geometry immediately and start its clock after the new
    // cards have committed, including on the first visit to any branch.
    frames.forEach(apply => apply(0))
    void contentReady.then(() => {
        if (!stopped) frame = requestAnimationFrame(tick)
    })
    return stop
}
