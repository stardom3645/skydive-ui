import type { RoutingCard, RoutingEdge } from '../../src/InfrastructureCompactRouting'

/** Reconstructed from the reported screenshot: left bridge group, right CCVM
 * and router group, followed by six-column VM rows. Coordinates are fixed so
 * tests exercise the reported routing shape, independently of the layout. */
export function reportedBridgeCorridor(count = 30) {
    const cards: RoutingCard[] = [
        { id: 'bridge0', type: 'bridge', x: 0, y: 0, width: 340, height: 136 },
        { id: 'cloud0', type: 'bridge', x: 376, y: 0, width: 340, height: 136 },
        { id: 'vlans', type: 'vlan', group: true, x: 1094, y: 600, width: 440, height: 416 },
        { id: 'bridges', type: 'bridge', group: true, x: -208, y: 975, width: 440, height: 416 },
        { id: 'ccvm', type: 'libvirt', x: 706, y: 1578, width: 480, height: 388 },
        { id: 'routers', type: 'libvirt', group: true, x: 706, y: 2106, width: 480, height: 380 },
        { id: 'vm-group', type: 'libvirt', group: true, x: -924, y: 2683.5, width: 480, height: 558 },
        ...Array.from({ length: count }, (_, i) => ({ id: `vm-${i}`, type: 'libvirt', x: -368 + (i % 6) * 544,
            y: 2724 + Math.floor(i / 6) * 758.5, width: 480, height: 558, above: 40.5 }))
    ]
    const edges: RoutingEdge[] = cards.filter(card => !card.group && card.type === 'libvirt')
        .map(card => ({ id: `bridge-${card.id}`, sourceID: 'bridge0', targetID: card.id }))
    // Seven collected router NICs currently project onto the router summary.
    // They keep distinct identities even while their drawing endpoint is shared.
    edges.push(...Array.from({ length: 7 }, (_, i) => ({ id: `bridge-router-nic-${i}`, sourceID: 'bridge0', targetID: 'routers' })))
    return { cards, edges }
}
