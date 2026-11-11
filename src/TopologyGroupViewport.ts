/** Translate the camera after relayout, retaining the clicked group's screen
 * point and zoom, constrained only by the visible canvas and detail panel. */
export function groupViewportTranslation(anchor: { x: number; y: number }, point: { x: number; y: number }, scale: number,
    viewport: { left: number; right: number; height: number }, card: { width: number; height: number }) {
    const clamp = (value: number, min: number, max: number) => min <= max ? Math.max(min, Math.min(max, value)) : (min + max) / 2
    const x = clamp(anchor.x, viewport.left + card.width * scale / 2 + 12, viewport.right - card.width * scale / 2 - 12)
    const y = clamp(anchor.y, card.height * scale / 2 + 12, viewport.height - card.height * scale / 2 - 12)
    return { x: x - point.x * scale, y: y - point.y * scale }
}
