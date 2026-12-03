export const TOPOLOGY_HOVER_PREVIEW_WIDTH = 280
export const TOPOLOGY_HOVER_PREVIEW_DELAY = 300
export const topologyHoverPreviewEnabled = (scale: number) => Number.isFinite(scale) && scale > 0 && scale <= .2

export interface HoverPreviewRect { left: number; right: number; top: number; bottom: number }

/** Keep the identifying tooltip near its node and leave the active Quick View readable. */
export function topologyIdentityPreviewPosition(anchor: HoverPreviewRect, size: { width: number; height: number },
    viewport: { width: number; height: number; top: number }, quickView?: HoverPreviewRect) {
    const margin = 8, gap = 12
    const minTop = viewport.top + margin
    const maxTop = viewport.height - size.height - margin
    const maxLeft = viewport.width - size.width - margin
    const left = Math.max(margin, Math.min(anchor.left, maxLeft))
    const top = Math.max(minTop, Math.min(anchor.top, maxTop))
    return [
        { left, top: anchor.top - size.height - gap },
        { left, top: anchor.bottom + gap },
        { left: anchor.right + gap, top },
        { left: anchor.left - size.width - gap, top }
    ].find(position => position.left >= margin && position.left <= maxLeft && position.top >= minTop
        && position.top <= maxTop && (!quickView || position.left + size.width + margin <= quickView.left
            || position.left >= quickView.right + margin || position.top + size.height + margin <= quickView.top
            || position.top >= quickView.bottom + margin))
}
export function topologyHoverPreviewViewport(viewport: { width: number; height: number }, panels: HoverPreviewRect[]) {
    const visible = panels.filter(p => p.right > p.left && p.bottom > p.top && p.left >= 0
        && p.left < viewport.width && p.right > 0 && p.bottom > 0 && p.top < viewport.height)
    return { width: Math.max(1, Math.min(viewport.width, ...visible.map(p => p.left - 8))), height: viewport.height }
}

/** Screen coordinates only; never participates in graph geometry or Fit. */
export function topologyHoverPreviewPosition(anchor: { left: number; right: number; top: number; bottom: number },
    size: { width: number; height: number }, viewport: { width: number; height: number; top?: number },
    preferredSide?: 'left' | 'right') {
    const margin = 8, nearby = 12
    const minTop = (viewport.top ?? 0) + margin
    if (preferredSide) {
        const side = preferredSide === 'left' ? anchor.left - size.width - nearby : anchor.right + nearby
        if (side >= margin && side + size.width <= viewport.width - margin)
            return { left: side, top: Math.max(minTop, Math.min(anchor.top, viewport.height - size.height - margin)) }
    }
    const left = Math.max(margin, Math.min(anchor.left, viewport.width - size.width - margin))
    // Above/below keeps the adjacent card in the same row reachable.
    if (anchor.top - size.height - nearby >= minTop)
        return { left, top: anchor.top - size.height - nearby }
    const below = Math.max(minTop, anchor.bottom + nearby)
    if (below + size.height <= viewport.height - margin)
        return { left, top: below }
    // When the vertical space is tight, keep a neighbouring card free.
    const gap = nearby
    let side = anchor.right + gap
    if (side + size.width > viewport.width - margin) side = anchor.left - size.width - gap
    return { left: Math.max(margin, Math.min(side, viewport.width - size.width - margin)),
        top: Math.max(minTop, Math.min(anchor.top, viewport.height - size.height - margin)) }
}
