import { CompactRoute, RoutingCard, compactRouteFromPoints } from './InfrastructureCompactRouting'

/** Center an existing orthogonal detour inside its bounded free corridor.
 * Do not add grid vertices or rerun path search. Endpoints and unbounded outer
 * detours stay fixed, and every proposed move must pass the scene's hit test. */
export function centerTrafficCorridors(route: CompactRoute, obstacles: RoutingCard[],
    clear: (route: CompactRoute) => boolean): CompactRoute {
    if (!route.path.includes(' L') || route.path.includes(' C')) return route
    let result = route
    const passLimit = route.points.length * 2
    for (let i = 0; i < result.points.length - 1 && i < passLimit; i++) {
        const a = result.points[i], b = result.points[i + 1]
        const vertical = Math.abs(a.x - b.x) < .01
        if (!vertical && Math.abs(a.y - b.y) >= .01) continue
        const position = vertical ? a.x : a.y
        const start = Math.min(vertical ? a.y : a.x, vertical ? b.y : b.x)
        const end = Math.max(vertical ? a.y : a.x, vertical ? b.y : b.x)
        if (end - start < 32) continue
        let lower = -Infinity, upper = Infinity
        let lowerSpan: [number, number] | undefined, upperSpan: [number, number] | undefined
        for (const card of obstacles) {
            if (card.width <= 0 || card.height <= 0) continue
            const left = card.x - card.width / 2, right = card.x + card.width / 2
            const top = card.y - card.height / 2 - (card.above || 0), bottom = card.y + card.height / 2 + (card.below || 0)
            if ((vertical ? bottom : right) <= start + .01 || (vertical ? top : left) >= end - .01) continue
            const lo = vertical ? left : top, hi = vertical ? right : bottom
            const span: [number, number] = vertical ? [top, bottom] : [left, right]
            const earlier = (other?: [number, number]) => !other || span[0] < other[0] || (span[0] === other[0] && span[1] < other[1])
            if (hi <= position + .01 && (hi > lower || (hi === lower && earlier(lowerSpan)))) { lower = hi; lowerSpan = span }
            if (lo >= position - .01 && (lo < upper || (lo === upper && earlier(upperSpan)))) { upper = lo; upperSpan = span }
        }
        if (!lowerSpan || !upperSpan || upper - lower <= .01) continue
        // A corridor needs opposing cards in the same row, not unrelated
        // borders at different heights that would create a fictitious lane.
        const occupiedStart = Math.max(lowerSpan[0], upperSpan[0]), occupiedEnd = Math.min(lowerSpan[1], upperSpan[1])
        if (occupiedEnd <= occupiedStart + .01) continue
        const center = (lower + upper) / 2
        if (Math.abs(center - position) < .01) continue
        const points = result.points.map(point => ({ ...point }))
        const anchored = i === 0 || i + 1 === points.length - 1
        if (anchored) {
            // Do not add an out-and-back shelf beside a traffic port.
            if (occupiedStart < start + 24 || occupiedEnd > end - 24) continue
            // A straight departure can itself pass the gap. Leave the port
            // fixed and shift only the section spanning the intervening row.
            const entry = Math.max(start + 24, occupiedStart - 64), exit = Math.min(end - 24, occupiedEnd + 64)
            if (entry >= exit) continue
            const point = (along: number, across: number) => vertical ? { x: across, y: along } : { x: along, y: across }
            let middle = [point(entry, position), point(entry, center), point(exit, center), point(exit, position)]
            if ((vertical ? a.y : a.x) > (vertical ? b.y : b.x)) middle = middle.reverse()
            points.splice(i + 1, 0, ...middle)
        } else if (vertical) points[i].x = points[i + 1].x = center
        else points[i].y = points[i + 1].y = center
        const candidate = { ...result, ...compactRouteFromPoints(points) }
        if (clear(candidate)) {
            result = candidate
            // The inserted approach/exit legs already belong to this centered
            // passage. Reprocessing them can insert new legs indefinitely in
            // staggered multi-host rows. Continue at the ORIGINAL segment end.
            if (anchored) {
                const endIndex = result.points.findIndex(point => Math.abs(point.x - b.x) < .01 && Math.abs(point.y - b.y) < .01)
                if (endIndex > i) i = endIndex - 1
            }
        }
    }
    return result
}
