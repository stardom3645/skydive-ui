export const TOPOLOGY_HOVER_PREVIEW_WIDTH = 280
export const TOPOLOGY_HOVER_PREVIEW_DELAY = 300
export const topologyHoverPreviewEnabled = (scale: number) => Number.isFinite(scale) && scale > 0 && scale <= .2

export interface HoverPreviewRect { left: number; right: number; top: number; bottom: number }
export function topologyHoverPreviewViewport(viewport: { width: number; height: number }, panels: HoverPreviewRect[]) {
    const visible = panels.filter(p => p.right > p.left && p.bottom > p.top && p.left >= 0
        && p.left < viewport.width && p.right > 0 && p.bottom > 0 && p.top < viewport.height)
    return { width: Math.max(1, Math.min(viewport.width, ...visible.map(p => p.left - 8))), height: viewport.height }
}

/** Screen coordinates only; never participates in graph geometry or Fit. */
export function topologyHoverPreviewPosition(anchor: { left: number; right: number; top: number; bottom: number },
    size: { width: number; height: number }, viewport: { width: number; height: number }) {
    const margin = 8, nearby = 12
    const left = Math.max(margin, Math.min(anchor.left, viewport.width - size.width - margin))
    // Above/below keeps the adjacent card in the same row reachable.
    if (anchor.top - size.height - nearby >= margin)
        return { left, top: anchor.top - size.height - nearby }
    if (anchor.bottom + nearby + size.height <= viewport.height - margin)
        return { left, top: anchor.bottom + nearby }
    // When the vertical space is tight, keep a neighbouring card free.
    const gap = Math.max(0, anchor.right - anchor.left) + 32
    let side = anchor.right + gap
    if (side + size.width > viewport.width - margin) side = anchor.left - size.width - gap
    return { left: Math.max(margin, Math.min(side, viewport.width - size.width - margin)),
        top: Math.max(margin, Math.min(anchor.top, viewport.height - size.height - margin)) }
}
