import * as React from 'react'
import type { TopologyAstraIconKind } from './TopologyAstraIcon'

/** The six v1 silhouettes, redrawn on the same centered SVG grid. Regular
 * and grouped glyphs have different stroke weights to balance their paint. */
export const topologyAstraGlyphs: Record<TopologyAstraIconKind, { outline: string; detail?: string }> = {
    switch: {
        outline: 'M-13-7H13Q15-7 15-5V5Q15 7 13 7H-13Q-15 7-15 5V-5Q-15-7-13-7Z M-11 7v2h4V7 M7 7v2h4V7',
        detail: 'M-11-2h5v4h-1v1h-3V2h-1Z M-2.5-2h5v4h-1v1h-3V2h-1Z M6-2h5v4h-1v1H7V2H6Z'
    },
    host: {
        outline: 'M-12-11H12Q14-11 14-9V-5Q14-3 12-3H-12Q-14-3-14-5V-9Q-14-11-12-11Z M-12 1H12Q14 1 14 3V7Q14 9 12 9H-12Q-14 9-14 7V3Q-14 1-12 1Z M0 9v5 M-6 14H6',
        detail: 'M10-7a1.35 1.35 0 1 0-2.7 0 1.35 1.35 0 0 0 2.7 0Z M10 5a1.35 1.35 0 1 0-2.7 0 1.35 1.35 0 0 0 2.7 0Z'
    },
    'host-bridge': {
        outline: 'M-15-9h8v8h-8Z M7-9h8v8H7Z M-4 5h8v8h-8Z M-7-5H7 M0-5V5'
    },
    'switch-port-group': {
        outline: 'M-16.5 13v-22H-10v-5h20v5h6.5v22Z M-8 0v7 M0 0v7 M8 0v7'
    },
    'nic-group': {
        outline: 'M-17-13h4v26 M-13-8h25q4 0 4 4v6q0 4-4 4H-5l-3 3h-5 M-4 6v6H9V6 M2.5 6v6 M4-3v5 M10-3v5'
    },
    'vlan-group': {
        outline: 'M-5-14H5v9H-5Z M-17 6h8v8h-8Z M-4 6h8v8h-8Z M9 6h8v8H9Z M0-5V6 M-13 6V.5H13V6'
    }
}

export const TopologyAstraGlyphV2 = ({ kind, group, ink, strokeScale = 1 }: {
    kind: TopologyAstraIconKind; group: boolean; ink: string; strokeScale?: number
}) => {
    const { outline, detail } = topologyAstraGlyphs[kind]
    return <g className="topology-astra-glyph" color={ink}>
        <path d={outline} fill="none" stroke="currentColor" strokeWidth={(group ? 2.55 : 2.3) * strokeScale}
            strokeLinecap="round" strokeLinejoin="round" />
        {detail && <path className={kind === 'host' ? 'topology-astra-fine-detail' : undefined} d={detail} fill="currentColor" />}
    </g>
}
