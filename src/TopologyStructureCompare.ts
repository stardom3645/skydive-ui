/** Session-only comparison. Never persisted as a product preference. */
export type TopologyStructureMode = 'current' | 'staggered' | 'horizontal' | 'host-lanes' | 'host-lanes-focus' | 'adaptive-grid' | 'shared-bands'
export type SwitchPortGridColumns = 5 | 6
export const topologyStructureComparisonEnabled = (development: boolean, search: string) =>
    development && new URLSearchParams(search).get('topologyCompare') === '1'

export const topologyUsesHostLanes = (mode?: TopologyStructureMode) =>
    mode === 'host-lanes' || mode === 'host-lanes-focus'

export const topologyStructureLayoutKey = (mode?: TopologyStructureMode) =>
    topologySpaceMode(mode) || (mode === 'staggered' ? 'staggered' : mode === 'horizontal' ? 'horizontal' : topologyUsesHostLanes(mode) ? 'host-lanes' : 'vertical')

export const topologySpaceComparisonEnabled = (development: boolean, search: string) =>
    development && new URLSearchParams(search).get('topologyLayout') === '1'

export const topologySpaceMode = (mode?: TopologyStructureMode) =>
    mode === 'adaptive-grid' || mode === 'shared-bands' ? mode : undefined
