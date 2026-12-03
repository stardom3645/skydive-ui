import { isExpiredLLDPLink } from '../src/LLDPTopologyValidity'
import { strict as assert } from 'assert'
import * as fs from 'fs'
import * as path from 'path'
import * as ts from 'typescript'
import * as vm from 'vm'
import { isCurrentKubernetesPod, isKubernetesPod } from '../src/KubernetesPodLifecycle'

// Exercise the actual visibility, selection and edge policy without mounting
// the whole React/SVG application or requiring a backend.
const source = fs.readFileSync(path.resolve(__dirname, '../src/Topology.tsx'), 'utf8')
const ast = ts.createSourceFile('Topology.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
const topologyClass = ast.statements.filter(ts.isClassDeclaration).find(node => node.name?.text === 'Topology')!
const names = ['usesObjectFieldLayout', 'fitAfterBranchChange', 'captureGroupViewport', 'expand', 'collapse', 'expandAllNodes', 'setFullGroupDisplay', 'syncGroupDisplaySize', 'toggleGroupListNode', 'setGroupListNodes',
    'groupVisibleNodeIDs', 'groupify', 'selectNode', 'nodeByID', 'visibleNodeIDForID', 'isLinkVisible', 'isLinkNodeSelected',
    'linkOriginalSourceID', 'linkOriginalTargetID', 'isInfrastructureGroupLink', 'linkDisplayOpacity',
    'infrastructureFieldRelationFocus']
const methods = topologyClass.members.filter(member => member.name && names.includes(member.name.getText(ast)))
    .map(member => member.getText(ast)).join('\n')

function probe(count = 50, manager = 'libvirt') {
    const selection = {
        classed: () => selection, select: () => selection, attr: () => selection,
        raise: () => selection, node: () => null
    }
    const context: any = { isExpiredLLDPLink, isCurrentKubernetesPod, isKubernetesPod, topologyAutoFitMaxScale: 0.8,
        LinkTagState: { Hidden: 0, EventBased: 1, Visible: 2 }, WrapperType: { Group: 3 },
        Node: class { constructor(public id: string, public tags: string[], public data: any, public state: any) {} },
        NodeWrapper: class {
            children = []
            constructor(public id: string, public type: number, public wrapped: any, public parent: any) {}
        },
        nodeWidth: 320, nodeHeight: 440,
        select: () => selection }
    vm.createContext(context)
    vm.runInContext(ts.transpile(`class Topology { ${methods} }; this.Topology = Topology`,
        { target: ts.ScriptTarget.ES2018 }), context)
    const topology = new context.Topology()
    const children = Array.from({ length: count }, (_, index) => ({ id: `vm-${index}`, parent: null,
        data: { Type: manager === 'k8s' ? 'pod' : 'libvirt', Manager: manager,
            K8s: { Extra: { Status: { Phase: 'Running' } } } },
        state: { selected: false, expanded: false }, children: [] }))
    const group = { id: 'vm-group', children, state: { selected: true, expanded: false, groupFullSize: false, groupOffset: 0 } }
    let renders = 0, autoFits = 0
    Object.assign(topology, {
        props: {}, nodeTagActive: manager === 'k8s' ? 'kubernetes' : 'infrastructure',
        root: group, groups: new Map([[group.id, { wrapped: group }]]),
        nodes: new Map(children.map(child => [child.id, child])),
        groupStates: new Map([[group.id, group.state]]),
        nodeGroup: new Map(children.map(child => [child.id, { id: group.id, wrapped: group }])),
        selectedGroupListNodeIDs: new Set(), d3nodes: new Map(),
        fieldSummarizedLinkIDs: new Set(),
        linkTagStates: new Map([['layer2', context.LinkTagState.EventBased]]),
        hideNodeContextMenu: () => undefined, hideLinks: () => undefined,
        retargetConnectionFocus: () => undefined,
        zoomFitAfterRender: () => { autoFits++ }, currentZoom: () => 0.55,
        renderTree: () => { renders++ }, resetCacheAndRenderTree: () => { renders++ },
        normalizeTree: () => undefined,
        unselectAllLinks: () => undefined, highlightNeighborLinks: () => undefined,
        syncContainerMiniCardActiveClass: () => undefined, syncContainerMiniLinkVisibility: () => undefined,
        updateLevelLabelActiveClass: () => undefined, activeContainerMiniNodeIDs: () => new Set(),
        isContainerProxyLink: () => false,
        unselectAllNodes: (except: string) => {
            const unselected = [...children, group].filter(node => node.id !== except && node.state.selected)
            unselected.forEach(node => { node.state.selected = false })
            return unselected
        }
    })
    const sourceNode = { id: 'bridge', state: { selected: false } }
    topology.nodes.set(sourceNode.id, sourceNode)
    const links = children.map(child => ({ id: `edge-${child.id}`, source: sourceNode, target: child,
        tags: ['layer2'], data: {}, state: { selected: false } }))
    return { topology, children, group, links, renders: () => renders, autoFits: () => autoFits, modes: context.LinkTagState }
}

describe('Group visibility does not select its resources', () => {
    it('folds an object-field group without resetting nested expansion or the selected real resource', () => {
        const { topology, children, group } = probe(39)
        topology.props.infrastructureNodeView = 'objects'
        topology.objectFieldPlan = {}
        group.state.selected = false
        children[17].state.selected = true
        children[17].state.expanded = true
        topology.expand(group)
        topology.expand(group)
        assert.equal(group.state.expanded, false)
        assert.equal(children[17].state.selected, true)
        assert.equal(children[17].state.expanded, true)
        topology.expand(group)
        assert.equal(topology.groupVisibleNodeIDs().size, 39)
        assert.equal(children[17].state.selected, true)
    })
    it('reveals real member relations from a selected field header without selecting its resources', () => {
        const { topology, children, group, links } = probe(15)
        topology.props.infrastructureNodeView = 'objects'
        topology.objectFieldPlan = {}
        topology.expand(group)
        assert.ok(links.every(link => topology.isLinkNodeSelected(link)))
        assert.ok(children.every(child => !child.state.selected))
        group.state.selected = false
        assert.ok(links.every(link => !topology.isLinkNodeSelected(link)))
    })
    it('expands all 50 VMs while leaving related-only edges hidden', () => {
        const { topology, children, group, links, renders, autoFits } = probe()
        topology.expand(group)
        assert.equal(group.state.expanded, true)
        assert.equal(group.state.groupFullSize, true)
        assert.equal(topology.groupVisibleNodeIDs().size, 50)
        assert.ok(children.every(child => !child.state.selected))
        assert.equal(group.state.selected, true)
        assert.ok(links.every(link => topology.linkDisplayOpacity(link) === 0))
        assert.equal(renders(), 1)
        assert.equal(autoFits(), 1)
    })

    it('shows only the directly selected VM edges and retains explicit selection across expansion', () => {
        const { topology, children, group, links } = probe()
        topology.expand(group)
        children.forEach(child => topology.d3nodes.set(child.id, { data: { wrapped: child } }))
        topology.selectNode(children[17].id)
        assert.deepEqual(links.filter(link => topology.linkDisplayOpacity(link) > 0).map(link => link.id), ['edge-vm-17'])
        topology.expand(group) // collapse
        topology.expand(group) // expand again
        assert.equal(topology.groupVisibleNodeIDs().size, 50)
        assert.equal(children.filter(child => child.state.selected).length, 1)
        assert.equal(children[17].state.selected, true)
    })

    it('changes group-list visibility without selecting or unselecting any VM', () => {
        const { topology, children, group, links } = probe()
        topology.expand(group)
        topology.toggleGroupListNode(children[1])
        assert.equal(topology.groupVisibleNodeIDs().size, 49)
        assert.equal(group.state.groupFullSize, false)
        assert.ok(children.every(child => !child.state.selected))
        topology.setGroupListNodes(children, true)
        assert.equal(topology.groupVisibleNodeIDs().size, 50)
        assert.equal(group.state.groupFullSize, true)
        assert.ok(links.every(link => topology.linkDisplayOpacity(link) === 0))
        children[0].state.selected = true
        topology.setGroupListNodes(children, false)
        assert.equal(topology.groupVisibleNodeIDs().size, 0)
        assert.equal(group.state.expanded, false)
        assert.equal(children[0].state.selected, true)
    })

    it('restores the collapsed Infrastructure group when its last list member is hidden', () => {
        const { topology, children, group } = probe(7)
        topology.toggleGroupListNode(children[0])
        topology.toggleGroupListNode(children[1])
        assert.equal(group.state.expanded, true)
        assert.equal(group.state.groupFullSize, false)

        topology.toggleGroupListNode(children[0])
        assert.equal(topology.groupVisibleNodeIDs().size, 1)
        assert.equal(group.state.expanded, true)

        topology.toggleGroupListNode(children[1])
        assert.equal(topology.groupVisibleNodeIDs().size, 0)
        assert.equal(group.state.expanded, false)
        assert.equal(group.state.selected, true)

        topology.toggleGroupListNode(children[0])
        assert.equal(group.state.expanded, true)
        assert.equal(topology.groupVisibleNodeIDs().size, 1)
    })

    it('folds a partial Infrastructure group while its selected member is filtered out', () => {
        const { topology, children } = probe(3)
        topology.props.infrastructureNodeView = 'objects'
        topology.props.groupThreshold = 1
        topology.nodeTagStates = new Map([['infrastructure', true]])
        topology.groupStateOwners = new Map()
        topology.groupStateMembers = new Map()
        children.forEach(child => Object.assign(child, { tags: ['infrastructure'], getWeight: () => 7080 }))

        const groupID = 'host_libvirt_7080'
        const render = (visibleChildren: typeof children) => {
            const parent = {
                wrapped: { id: 'host', children },
                children: visibleChildren.map(wrapped => ({ id: wrapped.id, wrapped }))
            }
            const renderedGroup = topology.groupify(parent).get(groupID).wrapped
            return { group: renderedGroup, visibleIDs: Array.from(parent.children, child => child.id) }
        }

        render(children)
        topology.toggleGroupListNode(children[0])
        const opened = render(children)
        assert.equal(opened.group.state.expanded, true)
        assert.deepEqual(opened.visibleIDs, [groupID, children[0].id])

        const filtered = render(children.slice(1))
        assert.equal(filtered.group.state.expanded, false)
        assert.deepEqual(filtered.visibleIDs, [groupID])
        assert.equal(filtered.group.children.length, 3)
        assert.equal(topology.selectedGroupListNodeIDs.has(children[0].id), true)

        const restored = render(children)
        assert.equal(restored.group.state.expanded, true)
        assert.deepEqual(restored.visibleIDs, [groupID, children[0].id])
    })

    it('keeps all-links mode and hidden-layer mode independent of group expansion', () => {
        const { topology, group, links, modes } = probe()
        topology.expand(group)
        topology.linkTagStates.set('layer2', modes.Visible)
        assert.ok(links.every(link => topology.linkDisplayOpacity(link) === 1))
        topology.linkTagStates.set('layer2', modes.Hidden)
        assert.ok(links.every(link => topology.linkDisplayOpacity(link) === 0))
    })

    it('also keeps expand-all from selecting resources or enabling all their edges', () => {
        const { topology, children, links, renders } = probe()
        topology.expandAllNodes()
        assert.equal(renders(), 1, 'only the final expanded tree is painted')
        assert.equal(topology.groupVisibleNodeIDs().size, 50)
        assert.ok(children.every(child => child.state.expanded && !child.state.selected))
        assert.ok(links.every(link => topology.linkDisplayOpacity(link) === 0))
    })

    it('retains the existing Kubernetes exclusion of completed Pods', () => {
        const { topology, children, group } = probe(3, 'k8s')
        children[1].data.K8s.Extra.Status.Phase = 'Succeeded'
        topology.expand(group)
        assert.deepEqual(Array.from(topology.groupVisibleNodeIDs()).sort(), ['vm-0', 'vm-2'])
        assert.ok(children.every(child => !child.state.selected))
    })
})


describe('Expired LLDP relation visibility (F05)', () => {
    it('keeps an expired relation hidden even when selected or all links are enabled', () => {
        const { topology, links, modes } = probe(1)
        topology.linkTagStates.set('layer2', modes.Visible)
        links[0].state.selected = true
        assert.equal(topology.isLinkVisible(links[0]), true)
        ;(links[0].data as any).LLDP = { ExpiresAt: 1 }
        assert.equal(topology.isLinkVisible(links[0]), false)
    })
})

describe('Original endpoint selection through a proxy', () => {
    it('keeps a selected real NIC relation visible through a folded field group and respects hidden tags', () => {
        const { topology, children, group, links, modes } = probe(15)
        topology.objectFieldPlan = {}
        topology.d3nodes.set(group.id, { data: { type: 3, wrapped: group } })
        group.state.selected = false
        children[0].state.selected = true
        const proxy = { ...links[0], target: group, data: { __targetNodeID: children[0].id } }
        assert.equal(topology.linkDisplayOpacity(proxy), 1)
        topology.linkTagStates.set('layer2', modes.Hidden)
        assert.equal(topology.linkDisplayOpacity(proxy), 0)
    })
    it('reveals event-based collected relations for a selected original NIC without overriding hidden tags', () => {
        const { topology, children, group, links, modes } = probe(1)
        children[0].state.selected = true
        const proxy = { ...links[0], target: group, data: { __targetNodeID: children[0].id } }
        group.state.selected = false
        assert.equal(topology.isLinkVisible(proxy), true)
        topology.linkTagStates.set('layer2', modes.Hidden)
        assert.equal(topology.isLinkVisible(proxy), false)
    })
})

describe('Infrastructure group relationship focus', () => {
    it('keeps external links in all four port/NIC display states without confusing a proxy with membership', () => {
        const { topology, children, group, links } = probe(2)
        topology.objectFieldPlan = {}
        const port = { id: 'port-1', state: { selected: false } }
        const portGroup = { id: 'port-group', state: { selected: false } }
        topology.nodes.set(port.id, port)
        topology.nodeGroup.set(port.id, { id: portGroup.id, wrapped: portGroup })
        topology.nodeGroup.set(children[0].id, { id: group.id, wrapped: group })
        topology.nodeGroup.set(children[1].id, { id: group.id, wrapped: group })
        for (const portOpen of [false, true]) {
            for (const nicOpen of [false, true]) {
                const projected = { ...links[0], source: portOpen ? port : portGroup,
                    target: nicOpen ? children[0] : group, data: { __sourceNodeID: port.id, __targetNodeID: children[0].id } }
                assert.equal(topology.infrastructureFieldRelationFocus(projected).targetGroupID, group.id)
                assert.equal(topology.linkDisplayOpacity(projected), 1)
                assert.equal(projected.id, links[0].id)
            }
        }
    })

    it('shows an internal edge only as base context or when a real endpoint is selected', () => {
        const { topology, children, group, links, modes } = probe(2)
        topology.objectFieldPlan = {}
        topology.fieldRelationContextActive = true
        const internal = { ...links[0], source: children[0], target: children[1] }
        assert.equal(topology.isLinkNodeSelected(internal), false)
        assert.equal(topology.linkDisplayOpacity(internal), 0)
        topology.linkTagStates.set('layer2', modes.Visible)
        assert.equal(topology.linkDisplayOpacity(internal), .12)
        children[0].state.selected = true
        topology.linkTagStates.set('layer2', modes.EventBased)
        assert.equal(topology.infrastructureFieldRelationFocus(internal).sourceDirect, true)
        assert.equal(topology.linkDisplayOpacity(internal), 1)
        topology.linkTagStates.set('layer2', modes.Hidden)
        assert.equal(topology.linkDisplayOpacity(internal), 0)
    })

    it('evaluates nested membership on both original endpoints and ignores a stale projected owner', () => {
        const { topology, children, group, links } = probe(3)
        topology.objectFieldPlan = {}
        const downstream = { ...children[2], parent: children[1] }
        topology.nodes.set(downstream.id, downstream)
        topology.nodeGroup.delete(downstream.id)
        const internal = { ...links[0], source: children[0], target: downstream }
        assert.equal(topology.isLinkNodeSelected(internal), false)
        const staleProxy = { ...links[0], target: group, data: { __targetNodeID: 'deleted' } }
        assert.equal(topology.isLinkNodeSelected(staleProxy), false)
    })

    it('reveals the selected VM’s visible vNIC evidence with the original edge ID', () => {
        const { topology, children, group, links, modes } = probe(2)
        topology.objectFieldPlan = {}
        group.state.selected = false
        const [vm, nic] = children
        vm.state.selected = true
        const [supported, unrelated] = links
        supported.target = nic
        unrelated.target = nic
        const collapsed = { ...supported, target: vm, data: { __targetNodeID: nic.id } }
        topology.hierarchicalOverview = { ownerID: vm.id, group: false, coveredIDs: new Set([supported.id]), visibleEvidence: new Map() }
        assert.equal(topology.linkDisplayOpacity(collapsed), 0)

        topology.hierarchicalOverview.visibleEvidence.set(supported.id, nic.id)
        assert.equal(topology.linkDisplayOpacity(supported), 1)
        assert.equal(topology.infrastructureFieldRelationFocus(supported).targetDirect, true)
        assert.equal(topology.linkDisplayOpacity(unrelated), 0)
        assert.equal(nic.state.selected, false)
        topology.linkTagStates.set('layer2', modes.Hidden)
        assert.equal(topology.linkDisplayOpacity(supported), 0)
    })

    it('preserves the Kubernetes group visibility policy', () => {
        const { topology, children, links } = probe(2, 'k8s')
        topology.objectFieldPlan = {}
        const internal = { ...links[0], source: children[0], target: children[1] }
        assert.equal(topology.isLinkNodeSelected(internal), true)
        assert.equal(topology.linkDisplayOpacity(internal), 1)
    })
})
