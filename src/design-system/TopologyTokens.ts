/** Netdive topology design contract. Canvas units unless explicitly screen px.
 * Derived from the approved Pure White reference (2026-11-15), not a Figma runtime dependency.
 * Keep numeric geometry and CSS consumers on this single source of truth. */
export const topologyTokens = {
    color: {
        canvas: '#ffffff', surface: '#ffffff', border: '#d9d9d9', hoverBorder: '#bdbdbd',
        text: '#262626', muted: '#6b6b6b', countText: '#525252', countSurface: '#f2f2f2',
        normal: '#269b73', warning: '#cb870f', critical: '#d65157', unknown: '#858585',
        selection: '#1677ff', region: '#d6d6d6', regionLabel: '#5c5c5c', layer: '#e8e8e8',
        dot: '#dedede', bundle: '#ededed', link: '#555555', hierarchy: '#999999'
    },
    astraIcon: {
        surface: '#fff', ink: '#202643', rim: '#525d84',
        groupSurface: '#f5f8f9', groupRim: '#457683', countInk: '#232a42', countRim: '#bcc3cf'
    },
    infrastructureGroup: {
        border: '#94A3B8', surface: '#F8F9FC', headerIcon: '#64748B',
        relatedBorder: '#6482B7', relatedSurface: '#F5F7FB',
        countInk: '#64748B', countWeight: 500
    },
    node: { width: 360, height: 112, radius: 14, paddingX: 16, paddingY: 10,
        headerHeight: 26, headerGap: 12, nameGap: 5, typeGap: 8, badgeSlot: 48, groupAccent: 4,
        icon: 24, status: 22, nameSize: 28, nameLine: 30, typeSize: 21, typeLine: 26 },
    // Paint into the existing row gap instead of enlarging the packing slot.
    // Centers stay fixed, so zoom and density never move relationship ports.
    fieldNode: { paintHeight: 136, iconOffsetY: -26, icon: 70, glyph: 32,
        representativeIcon: 76, representativeGlyph: 34, denseIcon: 64, denseGlyph: 30,
        standaloneIcon: 88, standaloneGlyph: 40, standaloneRepresentativeIcon: 92, standaloneRepresentativeGlyph: 42,
        standaloneNameSize: 30, standaloneNameLine: 32, standaloneNameGap: 6,
        standaloneMinimumNameScreenSize: 12.5, standaloneMinimumLineScreenSize: 13.5, standaloneMinimumGlyphScreenSize: 14,
        cellsIcon: 62, cellsGlyph: 28, nameGap: 4, nameLine: 26, railIcon: 24, routeGap: 4,
        memberNameMaxHeight: 64, statusOverhang: 16,
        minimumNameScreenSize: 11, minimumNameScreenLine: 12, minimumGlyphScreenSize: 12,
        minimumReadabilityScale: .26, labelWidth: 344, iconStrokeScreen: 1.2 },
    fieldGroup: { headerHeight: 56, routeGap: 16, width: 160, icon: 72, infrastructureIcon: 80, iconRadius: 12, headerIcon: 40, headerIconRadius: 7,
        iconOffsetY: -26, nameSize: 26, nameLine: 24, aggregationAnchorOffset: 122,
        minimumNameScreenSize: 11, minimumCountScreenSize: 10, minimumToggleScreenSize: 14 },
    fieldEdge: { cornerRadius: 18, clearance: 24, laneGap: 18, memberRowReserveLimit: 72 },
    typography: { regularWeight: 400, strongWeight: 600 },
    count: { width: 44, height: 26, radius: 6, fontSize: 21 },
    groupTile: { virtualInk: '#766980', computeInk: '#7d7161' },
    // Preserve the established group lane/packing envelope. Paint and edge clips
    // use node.height; the existing layout algorithm retains its original inputs.
    layout: { groupReservedHeight: 144 },
    canvas: { dotStep: 20, dotRadius: .65, regionStroke: .75, layerStroke: .65, bundleStroke: .5,
        labelSize: 12, labelLine: 20, regionHeaderHeight: 96, regionHeaderInset: 24 },
    border: { normal: 1, selected: 1.5 },
    // Stroke and terminal sizes are screen pixels at every topology zoom.
    graph: { hostBoundary: .8, boundary: 1.1, nestedBoundary: 1, selectedBoundary: 2, relatedBoundary: 1.8, guide: .4, edge: 1.5, selectedEdge: 2.2,
        hostColor: '#d0d0d0', hostSurface: '#f8f9fa', hostRim: '#cfd5db',
        groupColor: '#8da1b8', nestedGroupColor: '#a5b5c8', guideColor: '#f0f0f0',
        selectedGroupColor: '#4169a8', relatedColor: '#4f838d',
        selectedColor: '#008b87', infrastructureRelationAccent: '#496DAB',
        portSize: 6, selectedPortSize: 7, arrowSize: 7, selectedArrowSize: 8,
        separation: 4, guideDash: '2 12', hostDash: '3 9', membershipDash: '6 4' },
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
    '--topology-field-icon-border': '#939393',
    '--topology-object-chip': t.color.countSurface,
    '--topology-object-group-border': t.color.border,
    '--topology-group-guide-color': t.color.region,
    '--topology-group-guide-opacity': 1,
    '--topology-level-panel-fill': t.color.surface,
    '--topology-level-panel-start': t.color.surface,
    '--topology-hiera-links': t.color.hierarchy,
    '--topology-hiera-link': t.color.hierarchy,
    '--topology-links': t.color.link,
    '--topology-edge-color': t.color.link,
    '--topology-edge-selected': t.graph.selectedColor,
    '--topology-host-boundary-color': t.graph.hostColor,
    '--topology-host-region-surface': t.graph.hostSurface,
    '--topology-host-region-rim': t.graph.hostRim,
    '--topology-boundary-color': t.graph.groupColor,
    '--topology-boundary-inner-color': t.graph.nestedGroupColor,
    '--topology-group-selected': t.graph.selectedGroupColor,
    '--topology-direct-related': t.graph.relatedColor,
    '--topology-guide-color': t.graph.guideColor,
    '--topology-link-marker': t.color.link,
    '--topology-node-name': t.color.text
}

/** Shared component geometry is inherited by the SVG and its HTML nodes. */
export const topologyComponentVariables = {
    '--topology-infrastructure-relation-accent': t.graph.infrastructureRelationAccent,
    '--topology-infrastructure-group-border': t.infrastructureGroup.border,
    '--topology-infrastructure-group-surface': t.infrastructureGroup.surface,
    '--topology-infrastructure-group-header-icon': t.infrastructureGroup.headerIcon,
    '--topology-infrastructure-group-related-border': t.infrastructureGroup.relatedBorder,
    '--topology-infrastructure-group-related-surface': t.infrastructureGroup.relatedSurface,
    '--topology-infrastructure-group-count-ink': t.infrastructureGroup.countInk,
    '--topology-infrastructure-group-count-weight': t.infrastructureGroup.countWeight,
    '--topology-astra-surface': t.astraIcon.surface, '--topology-astra-ink': t.astraIcon.ink,
    '--topology-astra-rim': t.astraIcon.rim, '--topology-astra-group-surface': t.astraIcon.groupSurface,
    '--topology-astra-group-rim': t.astraIcon.groupRim,
    '--topology-astra-count-ink': t.astraIcon.countInk, '--topology-astra-count-rim': t.astraIcon.countRim,
    '--topology-group-selected': t.graph.selectedGroupColor, '--topology-direct-related': t.graph.relatedColor,
    '--topology-field-icon-offset-y': px(t.fieldNode.iconOffsetY),
    '--topology-field-min-name': px(t.fieldNode.minimumNameScreenSize),
    '--topology-field-min-line': px(t.fieldNode.minimumNameScreenLine),
    '--topology-field-min-glyph': px(t.fieldNode.minimumGlyphScreenSize),
    '--topology-field-readability-floor': t.fieldNode.minimumReadabilityScale,
    '--topology-field-icon-stroke-screen': px(t.fieldNode.iconStrokeScreen),
    '--topology-standalone-name-size': px(t.fieldNode.standaloneNameSize), '--topology-standalone-name-line': px(t.fieldNode.standaloneNameLine),
    '--topology-standalone-min-name': px(t.fieldNode.standaloneMinimumNameScreenSize), '--topology-standalone-min-line': px(t.fieldNode.standaloneMinimumLineScreenSize),
    '--topology-standalone-min-glyph': px(t.fieldNode.standaloneMinimumGlyphScreenSize), '--topology-standalone-name-gap': px(t.fieldNode.standaloneNameGap),
    '--topology-field-name-gap': px(t.fieldNode.nameGap), '--topology-field-name-line': px(t.fieldNode.nameLine),
    '--topology-field-group-width': px(t.fieldGroup.width),
    '--topology-field-group-radius': px(t.fieldGroup.iconRadius),
    '--topology-field-group-header-icon': px(t.fieldGroup.headerIcon), '--topology-field-group-header-radius': px(t.fieldGroup.headerIconRadius),
    '--topology-field-group-name-size': px(t.fieldGroup.nameSize), '--topology-field-group-name-line': px(t.fieldGroup.nameLine),
    '--topology-field-group-aggregation-anchor': px(t.fieldGroup.aggregationAnchorOffset),
    '--topology-field-group-min-name': px(t.fieldGroup.minimumNameScreenSize),
    '--topology-field-group-min-count': px(t.fieldGroup.minimumCountScreenSize),
    '--topology-field-group-min-toggle': px(t.fieldGroup.minimumToggleScreenSize),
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
    '--topology-group-tile-virtual-ink': t.groupTile.virtualInk, '--topology-group-tile-compute-ink': t.groupTile.computeInk,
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
    '--topology-region-label-line': px(t.canvas.labelLine),
    '--topology-host-boundary-width': px(t.graph.hostBoundary),
    '--topology-host-boundary-dash': t.graph.hostDash,
    '--topology-boundary-width': px(t.graph.boundary), '--topology-boundary-inner-width': px(t.graph.nestedBoundary),
    '--topology-boundary-selected-width': px(t.graph.selectedBoundary), '--topology-boundary-related-width': px(t.graph.relatedBoundary),
    '--topology-guide-width': px(t.graph.guide), '--topology-guide-dash': t.graph.guideDash,
    '--topology-edge-width': px(t.graph.edge), '--topology-edge-selected-width': px(t.graph.selectedEdge),
    '--topology-edge-separation-width': px(t.graph.separation), '--topology-membership-dash': t.graph.membershipDash
}

export type TopologyCanvasPattern = 'plain' | 'dots'
