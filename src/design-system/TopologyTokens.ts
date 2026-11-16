/** Netdive topology design contract. Canvas units unless explicitly screen px.
 * Derived from the approved Pure White reference (2026-11-15), not a Figma runtime dependency.
 * Keep numeric geometry and CSS consumers on this single source of truth. */
export const topologyTokens = {
    color: {
        canvas: '#ffffff', surface: '#ffffff', border: '#d9d9d9', hoverBorder: '#bdbdbd',
        text: '#262626', muted: '#6b6b6b', countText: '#525252', countSurface: '#f2f2f2',
        normal: '#269b73', warning: '#cb870f', critical: '#d65157', unknown: '#858585',
        selection: '#1677ff', region: '#d6d6d6', regionLabel: '#5c5c5c', layer: '#e8e8e8',
        dot: '#dedede', bundle: '#ededed', link: '#adadad', hierarchy: '#b7b7b7'
    },
    node: { width: 360, height: 112, radius: 14, paddingX: 16, paddingY: 10,
        headerHeight: 26, headerGap: 12, nameGap: 5, typeGap: 8, badgeSlot: 48, groupAccent: 4,
        icon: 24, status: 22, nameSize: 28, nameLine: 30, typeSize: 21, typeLine: 26 },
    typography: { regularWeight: 400, strongWeight: 600 },
    count: { width: 44, height: 26, radius: 6, fontSize: 21 },
    // Preserve the established group lane/packing envelope. Paint and edge clips
    // use node.height; the existing layout algorithm retains its original inputs.
    layout: { groupReservedHeight: 144 },
    canvas: { dotStep: 20, dotRadius: .65, regionStroke: .75, layerStroke: .65, bundleStroke: .5,
        labelSize: 12, labelLine: 20 },
    border: { normal: 1, selected: 1.5 },
    shadow: { normal: '0 0 0 rgba(0,0,0,0)', hover: '0 1px 2px rgba(0,0,0,.035)' }
} as const

const t = topologyTokens
const px = (value: number) => `${value}px`

/** Existing theme aliases remain supported. This replaces the Light values in
 * AppStyles, leaving the existing Dark theme and non-topology UI independent. */
export const topologyLightVariables = {
    '--topology-bg': t.color.canvas,
    '--topology-object-surface': t.color.surface,
    '--topology-object-border': t.color.border,
    '--topology-object-selected-border': t.color.selection,
    '--topology-object-text': t.color.text,
    '--topology-object-muted': t.color.muted,
    '--topology-object-icon-surface': t.color.surface,
    '--topology-object-chip': t.color.countSurface,
    '--topology-object-group-border': t.color.border,
    '--topology-group-guide-color': t.color.region,
    '--topology-group-guide-opacity': 1,
    '--topology-level-panel-fill': t.color.surface,
    '--topology-level-panel-start': t.color.surface,
    '--topology-hiera-links': t.color.hierarchy,
    '--topology-hiera-link': t.color.hierarchy,
    '--topology-links': t.color.link,
    '--topology-link-marker': t.color.link,
    '--topology-node-name': t.color.text
}

/** Shared component geometry is inherited by the SVG and its HTML nodes. */
export const topologyComponentVariables = {
    '--topology-font-regular-weight': t.typography.regularWeight, '--topology-font-strong-weight': t.typography.strongWeight,
    '--topology-node-padding-x': px(t.node.paddingX), '--topology-node-padding-y': px(t.node.paddingY),
    '--topology-node-header-height': px(t.node.headerHeight), '--topology-node-header-gap': px(t.node.headerGap),
    '--topology-node-name-gap': px(t.node.nameGap), '--topology-node-type-gap': px(t.node.typeGap),
    '--topology-node-group-accent': px(t.node.groupAccent),
    '--topology-node-badge-slot': px(t.node.badgeSlot), '--topology-node-icon-size': px(t.node.icon),
    '--topology-node-status-size': px(t.node.status), '--topology-node-radius': px(t.node.radius),
    '--topology-node-name-size': px(t.node.nameSize), '--topology-node-name-line': px(t.node.nameLine),
    '--topology-node-type-size': px(t.node.typeSize), '--topology-node-type-line': px(t.node.typeLine),
    '--topology-count-width': px(t.count.width), '--topology-count-height': px(t.count.height),
    '--topology-count-radius': px(t.count.radius), '--topology-count-size': px(t.count.fontSize),
    '--topology-count-surface': t.color.countSurface, '--topology-count-text': t.color.countText,
    '--topology-status-normal': t.color.normal, '--topology-status-warning': t.color.warning,
    '--topology-status-critical': t.color.critical, '--topology-status-unknown': t.color.unknown,
    '--topology-node-hover-border': t.color.hoverBorder,
    '--topology-node-stroke': px(t.border.normal), '--topology-node-selected-stroke': px(t.border.selected),
    '--topology-node-shadow': t.shadow.normal, '--topology-node-hover-shadow': t.shadow.hover,
    '--topology-canvas-dot-step': px(t.canvas.dotStep), '--topology-canvas-dot-radius': px(t.canvas.dotRadius),
    '--topology-canvas-dot-color': t.color.dot, '--topology-layer-guide-color': t.color.layer,
    '--topology-region-stroke': px(t.canvas.regionStroke), '--topology-layer-stroke': px(t.canvas.layerStroke),
    '--topology-bundle-stroke': px(t.canvas.bundleStroke), '--topology-bundle-border': t.color.bundle,
    '--topology-region-label-color': t.color.regionLabel, '--topology-region-label-size': px(t.canvas.labelSize),
    '--topology-region-label-line': px(t.canvas.labelLine)
}

export type TopologyCanvasPattern = 'plain' | 'dots'
