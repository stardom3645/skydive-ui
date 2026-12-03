import { topologyTokens } from './design-system/TopologyTokens'

/** Screen-space guide geometry. Graph coordinates and camera behavior stay independent. */
export type LayerGuideItem = { weight: number; y: number; expandedHeight: number; span?: [number, number] }
export type LayerGuideLayout = LayerGuideItem & { compact: boolean; visible: boolean; members: number[] }
export const layerGuideIconPixels = topologyTokens.fieldNode.railIcon
export const layerGuideCompactHeight = 36
export const layerGuideTickRowHeight = 22
export const layerGuideStackedIconPixels = 24
export const layerGuideStackedCompactHeight = (expandedHeight: number) =>
    Math.max(layerGuideTickRowHeight, expandedHeight - layerGuideStackedIconPixels - 4)
const restoreGap = 10

export function topologyLayerGuide(items: LayerGuideItem[], viewportHeight: number,
    selectedWeight: number | null, previous: ReadonlyMap<number, LayerGuideLayout> = new Map(),
    options?: { ticks?: true; stacked?: true; visibleBottom?: number }): Map<number, LayerGuideLayout> {
    const stacked = options?.stacked === true
    const visibleBottom = Math.min(viewportHeight, options?.visibleBottom ?? viewportHeight)
    const compactHeight = (item: LayerGuideItem) => options?.ticks ? layerGuideTickRowHeight
        : stacked ? layerGuideStackedCompactHeight(item.expandedHeight) : layerGuideCompactHeight
    const fitsViewport = (item: LayerGuideItem, halfHeight: number) =>
        item.y >= halfHeight && item.y <= visibleBottom - halfHeight
    const sorted = items.map(item => {
        if (!stacked || !item.span || fitsViewport(item, compactHeight(item) / 2)) return item
        const top = Math.max(0, item.span[0]), bottom = Math.min(visibleBottom, item.span[1])
        // A tall lane can still be on-screen after its center has moved out of view.
        return bottom - top >= compactHeight(item) ? { ...item, y: (top + bottom) / 2 } : item
    }).sort((a, b) => a.y - b.y || a.weight - b.weight)
    const padding = [...previous.values()].some(item => item.compact) ? restoreGap : 0
    const compact = stacked || !options?.ticks && sorted.some((item, i) => i > 0 && item.y - sorted[i - 1].y <
        (item.expandedHeight + sorted[i - 1].expandedHeight) / 2 + padding)
    const rows = sorted.map((item): LayerGuideLayout => ({ ...item, compact, visible: false, members: [] }))
    const candidates = rows.filter(item => fitsViewport(item, compactHeight(item) / 2))
    // Keep the selected layer at its real position, then retain as many other
    // layers as fit. Never push labels away from their corresponding lane.
    const priority = [...candidates].sort((a, b) => Number(b.weight === selectedWeight) -
        Number(a.weight === selectedWeight) || a.y - b.y)
    const visible: LayerGuideLayout[] = []
    const height = (item: LayerGuideLayout) => options?.ticks ? layerGuideTickRowHeight
        : item.compact ? compactHeight(item) : item.expandedHeight
    for (const item of priority) {
        if (visible.every(other => Math.abs(item.y - other.y) >= (height(item) + height(other)) / 2)) {
            item.visible = true
            visible.push(item)
        }
    }
    if (stacked) {
        // Fit the names first, then restore icons wherever both elements fit.
        for (const item of visible) {
            if (item.compact && fitsViewport(item, item.expandedHeight / 2) && visible.every(other =>
                other === item || Math.abs(item.y - other.y) >= (item.expandedHeight + height(other)) / 2)) {
                item.compact = false
            }
        }
    }
    for (const item of candidates) {
        const representative = item.visible ? item : [...visible].sort((a, b) => Math.abs(a.y - item.y) - Math.abs(b.y - item.y)
            || Number(b.weight === selectedWeight) - Number(a.weight === selectedWeight) || a.y - b.y)[0]
        representative?.members.push(item.weight)
    }
    return new Map(rows.map(item => [item.weight, item]))
}
