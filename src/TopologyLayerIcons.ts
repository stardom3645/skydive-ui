import { topologyAstraGlyphs } from './TopologyAstraGlyphV2'

/** Layer weights are stable graph identities; translated titles and synthetic
 * group names must not decide which resource icon is shown. */
export const WEIGHT_SYSTEM_VMS = 7060
export const WEIGHT_PHY_NIC = 5030
const layerGlyphs: Record<number, string> = {
    3000: '\uf0e8', 3010: '\uf542', 3020: '\uf233', 3030: '\uf07b',
    3035: '\uf5fd', 3040: '\uf1b3', 3050: '\uf1b3', 3060: '\uf6ff',
    3070: '\uf1c0', 3200: '\uf542',
    5010: '\uf0ac', 5015: '\uf6ff', 5018: '\uf796', 5020: '\uf233',
    [WEIGHT_PHY_NIC]: '\uf538', 5032: '\uf0c1', 5035: '\uf542', 5040: '\uf0e8',
    5050: '\uf538', 5060: '\uf796',
    7010: '\uf24d', 7030: '\uf49e', 7040: '\uf247', 7050: '\uf538',
    [WEIGHT_SYSTEM_VMS]: '\uf085', 7070: '\uf4d7', 7080: '\uf108', 7090: '\uf796',
    20000: '\uf538'
}

export const topologyLayerGlyph = (weight?: number): string | undefined => weight === undefined ? undefined : layerGlyphs[weight]

// Centered outlines for the compact rail. Reuse the node glyphs where available.
const spotlightGlyphs: Partial<Record<number, { outline: string; detail?: string }>> = {
    5010: { outline: 'M-15 7H15 M-12 7a9 9 0 0 1 8-12 7 7 0 0 1 13 3 5 5 0 0 1 6 9' },
    5015: topologyAstraGlyphs.switch,
    5018: topologyAstraGlyphs['switch-port-group'],
    5020: topologyAstraGlyphs.host,
    [WEIGHT_PHY_NIC]: topologyAstraGlyphs['nic-group'],
    5035: topologyAstraGlyphs['host-bridge'],
    5040: topologyAstraGlyphs['vlan-group'],
    7040: { outline: 'M-15-11H15V11H-15Z M-8-5H8V5H-8Z M-15-11l7 6 M15-11l-7 6 M-15 11l7-6 M15 11l-7-6' },
    7050: { outline: 'M-15-8H15V8H-15Z M-9-2v4 M-3-2v4 M3-2v4 M9-2v4' },
    [WEIGHT_SYSTEM_VMS]: { outline: 'M-15-11H15V7H-15Z M0 7v6 M-6 13H6 M-5-5l-4 3 4 3 M5-5l4 3-4 3' },
    7070: { outline: 'M0 8l-9-15 M0 8L9-7 M-13-8a4 4 0 1 0 8 0 4 4 0 1 0-8 0 M5-8a4 4 0 1 0 8 0 4 4 0 1 0-8 0 M-4 11a4 4 0 1 0 8 0 4 4 0 1 0-8 0' },
    7080: { outline: 'M-15-11H15V7H-15Z M0 7v6 M-7 13H7' }
}

const unclassifiedOutline = { outline: 'M-15-10H15V10H-15Z M-15 0H15 M-5-10V0 M5-10V0 M-5 0V10 M5 0V10' }

export const topologyLayerSpotlightGlyph = (weight: number, seamless = false): { outline: string; detail?: string } | undefined =>
    seamless && weight === 20000 ? unclassifiedOutline : spotlightGlyphs[weight]

// These layers share a collector Type, so Type alone loses their actual role.
const layerKinds: Record<number, string> = {
    7010: '가상 네임스페이스', 7030: '가상 컨테이너', 7040: '가상 브리지',
    [WEIGHT_SYSTEM_VMS]: '시스템 가상머신', 7070: '가상 라우터', 7080: '사용자 가상머신'
}
export const topologyLayerKind = (weight?: number): string | undefined => weight === undefined ? undefined : layerKinds[weight]

export type TopologyGroupTileFamily = 'virtual' | 'compute'
const groupTileFamilies: Partial<Record<number, TopologyGroupTileFamily>> = {
    7040: 'virtual', 7050: 'virtual', 7070: 'virtual', 7090: 'virtual',
    [WEIGHT_SYSTEM_VMS]: 'compute', 7080: 'compute'
}
export const topologyGroupTileFamily = (weight: number) => groupTileFamilies[weight]

/** Keep Kubernetes guide labels on a stable prefix/kind pair at every zoom. */
export const topologyLayerTitleLines = (title: string): string[] | undefined => {
    const parts = title.trim().match(/^(쿠버네티스|Kubernetes)\s+(.+)$/i)
    return parts ? [parts[1], parts[2].replace(/\s+/g, ' ')] : undefined
}
