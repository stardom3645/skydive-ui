import { compactRouteFromPoints } from './InfrastructureCompactRouting'
import type { CompactRoute, RoutePoint, RoutingCard, RoutingEdge } from './InfrastructureCompactRouting'
import { convergenceRoutesCross } from './InfrastructureBridgeConvergenceRouting'
import { verticalCurve } from './InfrastructureVMInterfaceRouting'

const ordered = (route: CompactRoute) => route.points[0].y > route.points[route.points.length - 1].y ? route.points.slice().reverse() : route.points
const crossed = (family: CompactRoute[]) => family.some((a, i) => family.slice(i + 1).some(b => convergenceRoutesCross(ordered(a), ordered(b))))

/** A single bridge must not enter the same side corridor at several heights.
 * Independent shortening creates a wedge/loop between a horizontal departure
 * and a second curved departure. Share one validated curved entry instead. */
export function coordinateBridgeCorridors(cards: RoutingCard[], edges: RoutingEdge[], routes: Map<string, CompactRoute>,
    fallbacks: Map<string, CompactRoute>, clear: (edge: RoutingEdge, route: CompactRoute) => boolean) {
    const byID = new Map(cards.map(card => [card.id, card]))
    const families = new Map<string, Array<{ edge: RoutingEdge; current: CompactRoute; base: RoutePoint[]; trunk: number }>>()
    for (const edge of edges) {
        const current = routes.get(edge.id), fallback = fallbacks.get(edge.id)
        const a = byID.get(edge.sourceID), b = byID.get(edge.targetID)
        if (!a || !b || !current || !fallback || edge.hierarchy) continue
        const bridge = ['bridge', 'ovsbridge', 'openvswitch'].includes(a.type || '') ? a : b, target = bridge === a ? b : a
        if (!['bridge', 'ovsbridge', 'openvswitch'].includes(bridge.type || '') || bridge.group || bridge.y >= target.y || bridge.vmOwnerID === target.id) continue
        const base = ordered(fallback), points = ordered(current)
        // The side bus is deliberately outside the card block; do not alter
        // clear local curves that never use it in the first place.
        let trunk = -1
        for (let i = 1; i < base.length; i++) if (Math.abs(base[i].x - base[i - 1].x) < .01
            && base[i].y - base[i - 1].y > 192 && Math.abs(base[i].x - bridge.x) > bridge.width / 2 + 24
            && (trunk < 0 || base[i].y - base[i - 1].y > base[trunk].y - base[trunk - 1].y)) trunk = i
        if (trunk < 0) continue
        const corridorX = base[trunk].x
        if (!points.some((point, i) => i > 0 && Math.abs(point.x - corridorX) < .01
            && Math.abs(points[i - 1].x - corridorX) < .01 && point.y > points[i - 1].y + 1)) continue
        const key = JSON.stringify([bridge.id, corridorX, base[0].x, base[0].y])
        const family = families.get(key) || []; family.push({ edge, current, base, trunk }); families.set(key, family)
    }
    for (const family of families.values()) {
        family.sort((a, b) => a.edge.id.localeCompare(b.edge.id))
        const first = family[0], start = first.base[0], x = first.base[first.trunk].x
        const latest = Math.min(...family.map(item => item.base[item.trunk].y)) - 64
        const reach = Math.min(latest - start.y, Math.max(128, Math.abs(x - start.x) * .65))
        // Prefer a broad vertical-tangent departure; use a shorter entry only
        // if an actual card/ownership region blocks it. Endpoints stay intact.
        for (const height of Array.from(new Set([reach, reach * .75, reach * .5, 96]))) {
            const join = { x, y: start.y + height }
            if (height < 48 || join.y > latest) continue
            const prefix = verticalCurve(start, join), proposed = new Map<string, CompactRoute>()
            for (const item of family) {
                const reversed = item.current.points[0].y > item.current.points[item.current.points.length - 1].y
                const vertices = [join, ...item.base.slice(item.trunk)]
                const tail = compactRouteFromPoints(reversed ? vertices.slice().reverse() : vertices)
                const reversePrefix = reversed ? verticalCurve(join, start) : undefined
                const combine = (tail: CompactRoute): CompactRoute => {
                    return reversed ? { ...item.current, path: tail.path + reversePrefix!.path.slice(reversePrefix!.path.indexOf(' C')),
                        points: tail.points.concat(reversePrefix!.points.slice(1)) }
                        : { ...item.current, path: prefix.path + tail.path.slice(tail.path.indexOf(' L')), points: prefix.points.concat(tail.points.slice(1)) }
                }
                // Keep the established row corridor. Its corner rounding is
                // independent of the new common departure and revalidated.
                const candidate = combine(roundTrafficDetour(tail, candidate => clear(item.edge, combine(candidate))))
                if (!clear(item.edge, candidate)) break
                proposed.set(item.edge.id, candidate)
            }
            if (proposed.size === family.length) { proposed.forEach((route, id) => routes.set(id, route)); break }
        }
    }
}

/** Reuse safe bend proportions across a bridge's destination row. Independent
 * shortest curves can reverse their order even though a common clear fan fits. */
export function coordinateBridgeDepartures(cards: RoutingCard[], edges: RoutingEdge[], routes: Map<string, CompactRoute>,
    clear: (edge: RoutingEdge, route: CompactRoute) => boolean) {
    const byID = new Map(cards.map(card => [card.id, card]))
    const families = new Map<string, RoutingEdge[]>()
    for (const edge of edges) {
        const a = byID.get(edge.sourceID), b = byID.get(edge.targetID), route = routes.get(edge.id)
        if (!a || !b || !route || edge.hierarchy || a.group || b.group || !route.path.includes(' C')) continue
        const bridge = ['bridge', 'ovsbridge', 'openvswitch'].includes(a.type || '') ? a : b, target = bridge === a ? b : a
        if (!['bridge', 'ovsbridge', 'openvswitch'].includes(bridge.type || '') || target.type !== 'libvirt' || target.y <= bridge.y) continue
        const points = ordered(route), first = points[0], last = points[points.length - 1]
        if (points.some((p, i) => i > 0 && p.y < points[i - 1].y) || last.y <= first.y) continue
        const key = JSON.stringify([bridge.id, first.y, last.y, Math.sign(last.x - first.x)])
        const family = families.get(key) || []; family.push(edge); families.set(key, family)
    }
    for (const family of families.values()) {
        family.sort((a, b) => a.id.localeCompare(b.id))
        if (family.length < 2 || !crossed(family.map(edge => routes.get(edge.id)!))) continue
        // A direct fan and the existing safe curves are the only templates.
        // Recheck all cards/ownership regions before accepting a replacement.
        const templates: Array<{ knots: RoutePoint[]; absolute?: boolean }> = [{ knots: [] }]
        for (const edge of family) {
            const route = routes.get(edge.id)!, points = ordered(route), first = points[0], last = points[points.length - 1]
            if (points.length !== (route.path.match(/ C/g) || []).length * 16 + 1 || Math.abs(last.x - first.x) < 1) continue
            const knots = points.filter((_, i) => i > 0 && i < points.length - 1 && i % 16 === 0)
                .map(p => ({ x: (p.x - first.x) / (last.x - first.x), y: (p.y - first.y) / (last.y - first.y) }))
            if (knots.every(p => p.x >= 0 && p.x <= 1 && p.y > 0 && p.y < 1)) templates.push({ knots })
            // A system VM/group may force every curve outside its endpoint's
            // horizontal span. Reuse that proven corridor as a common trunk,
            // then fan out in endpoint order, instead of crossing on re-entry.
            templates.push({ absolute: true, knots: points.filter((_, i) => i > 0 && i < points.length - 1 && i % 16 === 0) })
        }
        for (const { knots, absolute } of templates) {
            const proposed = new Map<string, CompactRoute>()
            for (const edge of family) {
                const old = routes.get(edge.id)!, points = ordered(old), first = points[0], last = points[points.length - 1]
                const stops = [first, ...knots.map(p => absolute ? p : ({ x: first.x + (last.x - first.x) * p.x, y: first.y + (last.y - first.y) * p.y })), last]
                if (old.points[0].y > old.points[old.points.length - 1].y) stops.reverse()
                const legs = stops.slice(1).map((point, i) => verticalCurve(stops[i], point))
                const route = { ...old, path: legs[0].path + legs.slice(1).map(leg => leg.path.slice(leg.path.indexOf(' C'))).join(''),
                    points: legs[0].points.concat(...legs.slice(1).map(leg => leg.points.slice(1))) }
                if (!clear(edge, route)) break
                proposed.set(edge.id, route)
            }
            if (proposed.size === family.length && !crossed(Array.from(proposed.values()))) {
                proposed.forEach((route, id) => routes.set(id, route)); break
            }
        }
    }
}

/** Multiple collected NICs can project onto the same VM card. Give coincident
 * curves separate ports on the actual card rims, retaining every edge/value. */
export function spreadBridgeParallelLinks(cards: RoutingCard[], edges: RoutingEdge[], routes: Map<string, CompactRoute>,
    clear: (edge: RoutingEdge, route: CompactRoute) => boolean) {
    const byID = new Map(cards.map(card => [card.id, card])), pairs = new Map<string, RoutingEdge[]>()
    for (const edge of edges) {
        const a = byID.get(edge.sourceID), b = byID.get(edge.targetID), route = routes.get(edge.id)
        if (!a || !b || a.group || b.group || edge.hierarchy || !route || (!route.path.includes(' C') && !route.path.includes(' L'))) continue
        const bridge = ['bridge', 'ovsbridge', 'openvswitch'].includes(a.type || '') ? a : b, vm = bridge === a ? b : a
        if (!['bridge', 'ovsbridge', 'openvswitch'].includes(bridge.type || '') || vm.type !== 'libvirt' || vm.y <= bridge.y || bridge.vmOwnerID === vm.id) continue
        const key = JSON.stringify([bridge.id, vm.id, ordered(route)])
        const pair = pairs.get(key) || []; pair.push(edge); pairs.set(key, pair)
    }
    for (const pair of pairs.values()) {
        if (pair.length < 2) continue
        pair.sort((a, b) => a.id.localeCompare(b.id))
        const ends = [byID.get(pair[0].sourceID)!, byID.get(pair[0].targetID)!]
        for (const step of [24, 16, 8]) {
            const spacing = Math.min(step, ...ends.map(card => card.width * .5 / (pair.length - 1)))
            const proposed = new Map<string, CompactRoute>()
            for (let i = 0; i < pair.length; i++) {
                const edge = pair[i], old = routes.get(edge.id)!, delta = (i - (pair.length - 1) / 2) * spacing
                if (!old.path.includes(' C')) {
                    const route = { ...old, ...compactRouteFromPoints(old.points.map(point => ({ x: point.x + delta, y: point.y }))) }
                    if (!clear(edge, route)) break
                    proposed.set(edge.id, route); continue
                }
                if (old.points.length !== (old.path.match(/ C/g) || []).length * 16 + 1) break
                const stops = old.points.filter((_, index) => index % 16 === 0).map(point => ({ x: point.x + delta, y: point.y }))
                const legs = stops.slice(1).map((point, index) => verticalCurve(stops[index], point))
                const route = { ...old, path: legs[0].path + legs.slice(1).map(leg => leg.path.slice(leg.path.indexOf(' C'))).join(''),
                    points: legs[0].points.concat(...legs.slice(1).map(leg => leg.points.slice(1))) }
                if (!clear(edge, route)) break
                proposed.set(edge.id, route)
            }
            if (proposed.size === pair.length) { proposed.forEach((route, id) => routes.set(id, route)); break }
        }
    }
}

/** Round necessary orthogonal detours at a readable radius. Validate sampled
 * quadratic curves too: their inner corners must not cut through a card. */
export function roundTrafficDetour(route: CompactRoute, clear: (route: CompactRoute) => boolean): CompactRoute {
    if (!route.path.includes(' L') || route.path.includes(' C') || route.points.length < 3) return route
    const vertices = route.points
    for (const radius of [96, 64, 32]) {
        const points: RoutePoint[] = [vertices[0]]
        let path = `M${vertices[0].x},${vertices[0].y}`
        for (let i = 1; i < vertices.length - 1; i++) {
            const a = vertices[i - 1], b = vertices[i], c = vertices[i + 1]
            const r = Math.min(radius, Math.hypot(a.x - b.x, a.y - b.y) / 2, Math.hypot(c.x - b.x, c.y - b.y) / 2)
            const entry = { x: b.x + Math.sign(a.x - b.x) * r, y: b.y + Math.sign(a.y - b.y) * r }
            const exit = { x: b.x + Math.sign(c.x - b.x) * r, y: b.y + Math.sign(c.y - b.y) * r }
            path += ` L${entry.x},${entry.y} Q${b.x},${b.y} ${exit.x},${exit.y}`
            points.push(entry)
            for (let j = 1; j <= 16; j++) {
                const t = j / 16, u = 1 - t
                points.push({ x: u * u * entry.x + 2 * u * t * b.x + t * t * exit.x,
                    y: u * u * entry.y + 2 * u * t * b.y + t * t * exit.y })
            }
        }
        const end = vertices[vertices.length - 1]; points.push(end); path += ` L${end.x},${end.y}`
        const candidate = { ...route, path, points }
        if (clear(candidate)) return candidate
    }
    return route
}
