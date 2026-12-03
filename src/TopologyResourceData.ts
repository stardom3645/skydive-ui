import { topologyJSONRequest } from './api/topologyJSONRequest'
import type { Node } from './Topology'
import { topologyServiceVMRole } from './TopologyServiceVM'
import { createKubernetesNodeVMMatcher, KubernetesNodeVMMatch } from './KubernetesNodeVMIdentity'

export interface TopologyResourceSnapshot { detail?: any; summary?: any; wall?: any; inventory?: any; host?: any; service?: any; nodeVM?: KubernetesNodeVMMatch }
export interface TopologyNodeResourceSource {
    nodeResourceSnapshot(node: Node): TopologyResourceSnapshot
    subscribeNodeResources(listener: () => void): () => void
}
export interface TopologyResourceRef { detail?: string; summary?: string; wall?: string; host?: string; service?: string; nodeVM?: KubernetesNodeVMMatch }
export interface TopologyResourceRequest { key: string; url: string }
interface Entry { request: TopologyResourceRequest; checked?: number; data?: any; controller?: AbortController }

// One cache per topology/session. Repaints never issue duplicate requests, and
// collapsed/deleted resources release their queued work and cached responses.
export class TopologyResourceData {
    private entries = new Map<string, Entry>()
    private active = 0
    private disposed = false
    private token?: string
    constructor(private notify: () => void,
        private fetcher: typeof topologyJSONRequest = topologyJSONRequest, private now = Date.now) {}

    sync(requests: TopologyResourceRequest[], token?: string) {
        if (this.disposed) return
        this.token = token
        const wanted = new Set(requests.map(request => request.key))
        this.entries.forEach((entry, key) => {
            if (wanted.has(key)) return
            this.entries.delete(key)
            entry.controller?.abort()
        })
        requests.forEach(request => {
            if (!this.entries.has(request.key)) this.entries.set(request.key, { request })
        })
        this.pump()
    }

    get(key?: string) { return key ? this.entries.get(key)?.data : undefined }
    dispose() {
        this.disposed = true
        this.entries.forEach(entry => entry.controller?.abort())
        this.entries.clear()
    }

    private pump() {
        if (this.disposed) return
        for (const [key, entry] of this.entries) {
            if (this.active >= 3) break
            if (entry.controller || (entry.checked !== undefined && this.now() - entry.checked < 55000)) continue
            const controller = new AbortController()
            entry.controller = controller
            this.active++
            const timeout = setTimeout(() => controller.abort(), 15000)
            this.fetcher(entry.request.url, { cache: 'no-store', signal: controller.signal,
                headers: this.token ? { 'X-Auth-Token': this.token } : undefined })
                .then(response => { if (!response.ok) throw new Error('resource data unavailable'); return response.json() })
                .then(data => {
                    entry.data = entry.request.url.includes('/api/wall/')
                        ? { ...(data.rawLabels?.source ? { source: data.rawLabels.source } : {}),
                            series: (data.series || []).map(item => {
                                const last = (item.values || []).filter(point => point?.value !== null && point?.value !== undefined).slice(-1)[0]
                                return { key: item.key, lastValue: item.lastValue,
                                    ...(item.key === 'rootDiskTotal' && item.labels ? { labels: {
                                        partition_mountpoint: item.labels.partition_mountpoint, mountpoint: item.labels.mountpoint } } : {}),
                                    ...(Number.isFinite(last?.timestamp) ? { timestamp: last.timestamp } : {}) }
                            }) }
                        : entry.request.url.includes('/api/mold/hosts/detail')
                            ? data?.moldMatched === false ? undefined : normalizeTopologyHost(data?.mold || data?.host || data?.data || data)
                        : entry.request.url.includes('/api/mold/system-vms/detail')
                            ? data?.moldMatched === true ? data.systemVM : undefined
                        : entry.request.url.includes('/nodes/detail')
                            ? { usage: data.usage || data.currentUsage || data.metrics?.usage, allocatable: data.allocatable,
                                capacity: data.capacity, podCount: data.podCount, maxPodCount: data.maxPodCount }
                            : { resources: data.resources }
                })
                .catch(() => { entry.data = undefined })
                .finally(() => {
                    clearTimeout(timeout)
                    entry.checked = this.now()
                    entry.controller = undefined
                    this.active--
                    if (!this.disposed && this.entries.get(key) === entry) this.notify()
                    this.pump()
                })
        }
    }
}

const first = (data: any, paths: string[]) => {
    for (const path of paths) {
        const value = path.split('.').reduce((source, key) => source?.[key], data)
        if (value !== undefined && value !== null && value !== '') return Array.isArray(value) ? value[0] : value
    }
}

// Shared with HostDetailPanel: Mold uses lower-case fields while topology
// collectors use canonical names. Missing fields must not erase collected data.
export const normalizeTopologyHost = (host: any) => {
    const fields: Record<string, string[]> = {
        MoldHostId: ['MoldHostId', 'CloudStackHostId', 'HostId', 'HostID', 'id', 'uuid'],
        Name: ['Name', 'name', 'Hostname', 'hostname', 'HostName'],
        Hostname: ['Hostname', 'hostname', 'Name', 'name', 'HostName'],
        ManagementIP: ['ManagementIP', 'ManagementIp', 'managementIp', 'managementip', 'managementipaddress', 'privateIpAddress', 'privateipaddress', 'IpAddress', 'ipaddress'],
        Zone: ['Zone', 'zone', 'ZoneName', 'zonename'], Pod: ['Pod', 'pod', 'PodName', 'podname'],
        Cluster: ['Cluster', 'cluster', 'ClusterName', 'clustername'],
        Hypervisor: ['Hypervisor', 'hypervisor', 'HypervisorType', 'hypervisorType', 'hypervisortype'],
        ResourceState: ['ResourceState', 'resourceState', 'resourcestate', 'AllocationState', 'allocationState'],
        State: ['State', 'state', 'Status', 'status', 'AgentStatus', 'agentStatus'],
        Platform: ['Platform', 'platform', 'OsCategoryName', 'oscategoryname'],
        PlatformVersion: ['PlatformVersion', 'platformVersion', 'platformversion', 'Version', 'version'],
        CPUAllocatedPercent: ['CPUAllocatedPercent', 'cpuAllocatedPercent'],
        MemoryAllocatedPercent: ['MemoryAllocatedPercent', 'memoryAllocatedPercent'],
        CPUAllocated: ['CPUAllocated', 'cpuAllocated', 'cpuallocated'], CPUTotal: ['CPUTotal', 'cpuTotal', 'cputotal'],
        MemoryAllocated: ['MemoryAllocated', 'memoryAllocated', 'memoryallocated'], MemoryTotal: ['MemoryTotal', 'memoryTotal', 'memorytotal'],
        CpuNumber: ['CpuNumber', 'cpuNumber', 'cpunumber', 'CPUNumber', 'CpuCount', 'cpuCount', 'cpucount', 'CPUCount'],
        StorageUsedPercent: ['StorageUsedPercent', 'storageUsedPercent'],
        RunningVMCount: ['RunningVMCount', 'runningVmCount', 'runningVMCount', 'UserVMCount', 'userVmCount', 'VmCount', 'vmCount'],
        UserVMCount: ['UserVMCount', 'userVmCount', 'RunningVMCount', 'runningVmCount', 'VmCount', 'vmCount'],
        SystemVMCount: ['SystemVMCount', 'systemVmCount', 'systemVMCount'],
        VirtualRouterCount: ['VirtualRouterCount', 'virtualRouterCount', 'RouterCount', 'routerCount', 'VRCount'],
        NetworkCount: ['NetworkCount', 'networkCount', 'ConnectedNetworkCount', 'connectedNetworkCount']
    }
    const result: any = {}
    Object.entries(fields).forEach(([key, paths]) => { const value = first(host, paths); if (value !== undefined) result[key] = value })
    return result
}

// Keep the collected libvirt domain name/state; only normalize resource and
// lookup fields from the same Mold VM data used by the detail panel.
export const normalizeTopologyVM = (vm: any) => {
    const fields: Record<string, string[]> = {
        CpuNumber: ['CpuNumber', 'cpuNumber', 'cpunumber', 'CPUNumber', 'Cpus', 'cpus', 'CpuCount', 'cpuCount', 'cpucount', 'CPUCount'],
        Memory: ['Memory', 'memory', 'MemoryTotal', 'memoryTotal', 'memorytotal', 'MaxMemory', 'maxMemory', 'maxmemory'],
        InstanceName: ['InstanceName', 'instanceName', 'instancename', 'instance_name'],
        DisplayName: ['DisplayName', 'displayName', 'displayname']
    }
    const result: any = {}
    Object.entries(fields).forEach(([key, paths]) => {
        for (const path of paths) {
            const value = first(vm, [path])
            const text = value === undefined ? '' : String(value).trim().toLowerCase()
            if (!text || text === '-' || text === 'n/a') continue
            result[key] = value
            break
        }
    })
    return result
}

export const topologyInfrastructureData = (node: Node, snapshot: TopologyResourceSnapshot = {}) => {
    const type = String(node.data?.Type).toLowerCase()
    const data = { ...node.data, ...(type === 'host' ? normalizeTopologyHost(node.data) : {}), ...snapshot.inventory, ...snapshot.host }
    return { ...data, ...(type === 'libvirt' ? { ...normalizeTopologyVM(node.data), ...normalizeTopologyVM(snapshot.inventory) } : {}),
        Type: node.data?.Type, Manager: node.data?.Manager }
}
export const topologyKubernetesCluster = (node: Node, clusters: any[] = []) => {
    const keys = new Set<string>()
    const visited = new Set<Node>()
    for (let parent: Node | null = node; parent && !visited.has(parent); parent = parent.parent) {
        visited.add(parent)
        const data = parent.data || {}
        for (const path of ['MoldClusterId', 'MoldClusterID', 'ClusterID', 'ClusterId', 'clusterId', 'K8s.ClusterID', 'Cluster', 'ClusterName', 'clusterName', 'K8s.ClusterName']) {
            const value = first(data, [path]); if (value) keys.add(String(value).toLowerCase())
        }
        if (String(data.Type).toLowerCase() === 'cluster') {
            keys.add(parent.id.toLowerCase())
            keys.add(String(data.Name || '').toLowerCase())
        }
    }
    return clusters.find(cluster => [cluster.id, cluster.name].some(value => value && keys.has(String(value).toLowerCase())))
}

// Inventory responses are immutable snapshots. Build alias lookups once per
// snapshot instead of scanning every VM for every card and search result.
const vmInventoryPaths = ['UUID', 'uuid', 'ID', 'Id', 'id', 'ExtID', 'VirtualMachineID', 'virtualMachineId', 'vmid', 'vm_id',
    'InstanceName', 'instanceName', 'instancename', 'instance_name', 'Name', 'name', 'VMName', 'vmName', 'DisplayName', 'displayName', 'displayname']
const hostInventoryPaths = ['id', 'ID', 'Id', 'uuid', 'UUID', 'HostId', 'hostid', 'Name', 'name', 'hostname', 'Hostname', 'HostName', 'ManagementIP', 'ManagementIp', 'managementip', 'managementipaddress', 'ipaddress']
const vmInventoryIndexes = new WeakMap<any[], Map<string, { value: any; rank: number }>>()
const hostInventoryIndexes = new WeakMap<any[], Map<string, { value: any; rank: number }>>()
const detailInventoryIndexes = new WeakMap<object, Map<string, any>>()
const inventoryAliases = (items: any[], paths: string[], cache: WeakMap<any[], Map<string, { value: any; rank: number }>>) => {
    let index = cache.get(items)
    if (!index) {
        index = new Map()
        items.forEach((value, rank) => paths.forEach(path => {
            const alias = first(value, [path])
            if (alias === undefined || alias === null || alias === '') return
            const key = String(alias).toLowerCase()
            if (!index!.has(key)) index!.set(key, { value, rank })
        }))
        cache.set(items, index)
    }
    return index
}
const emptyInventory: any[] = []

export const topologyInventoryData = (node: Node, inventory?: any, vmDetails?: Record<string, any>) => {
    const data = node.data || {}
    const keys = ['Name', 'Hostname', 'HostName', 'UUID', 'uuid', 'ID', 'Id', 'ExtID', 'VirtualMachineID', 'InstanceName', 'DisplayName',
        'MoldHostId', 'CloudStackHostId', 'HostId', 'HostID', 'IPV4', 'IPV6', 'IP', 'Addr', 'ManagementIP', 'ManagementIp', 'IpAddress', 'ipaddress']
        .reduce<any[]>((values, path) => values.concat(Array.isArray(data[path]) ? data[path] : [data[path]]), [])
        .filter(Boolean).map(value => String(value).toLowerCase())
    keys.push(node.id.toLowerCase())
    if (String(data.Type).toLowerCase() === 'libvirt') {
        const name = String(first(data, ['Name', 'name']) || '').toLowerCase()
        // These local system VMs are not registered Mold virtual machines.
        if (name === 'ccvm' || name === 'scvm') return data
        const vmPaths = vmInventoryPaths
        const vmKeys = vmPaths.map(path => first(data, [path])).filter(Boolean).map(value => String(value).toLowerCase())
        vmKeys.push(node.id.toLowerCase())
        let details = vmDetails && detailInventoryIndexes.get(vmDetails)
        if (vmDetails && !details) {
            details = new Map()
            Object.entries(vmDetails).forEach(([key, value]) => { if (!details!.has(key.toLowerCase())) details!.set(key.toLowerCase(), value) })
            detailInventoryIndexes.set(vmDetails, details)
        }
        const vms = [inventory?.virtualMachines, inventory?.virtualmachines, inventory?.vms, inventory?.VMs,
            inventory?.data?.virtualMachines, inventory?.data?.virtualmachines, inventory?.data?.vms,
            inventory?.inventory?.virtualMachines, inventory?.inventory?.virtualmachines,
            inventory?.listvirtualmachinesresponse?.virtualmachine, inventory?.listVirtualMachinesResponse?.virtualmachine,
            inventory?.ListVirtualMachinesResponse?.VirtualMachine, inventory?.items].find(Array.isArray) || emptyInventory
        const aliases = inventoryAliases(vms, vmInventoryPaths, vmInventoryIndexes)
        const detail = vmKeys.map(key => details?.get(key)).find(Boolean)
            || vmKeys.map(key => aliases.get(key)?.value).find(Boolean)
        return { ...data, ...detail, ...normalizeTopologyVM(data), ...normalizeTopologyVM(detail),
            Name: first(data, ['Name', 'name']) || first(detail, ['Name', 'name']), Type: data.Type, Manager: data.Manager }
    }
    const hosts = [inventory?.hosts, inventory?.host, inventory?.Hosts, inventory?.data?.hosts, inventory?.data?.host,
        inventory?.inventory?.hosts, inventory?.listhostsresponse?.host, inventory?.listHostsResponse?.host, inventory?.ListHostsResponse?.Host, inventory?.items]
        .find(Array.isArray) || []
    const aliases = inventoryAliases(hosts, hostInventoryPaths, hostInventoryIndexes)
    const detail = keys.map(key => aliases.get(key)).filter(Boolean).sort((a, b) => a!.rank - b!.rank)[0]?.value
    return { ...data, ...detail, ...normalizeTopologyHost(detail), Type: data.Type, Manager: data.Manager }
}

/** Guest NIC identity is separate from the host tap's own MAC. */
export const topologyVMGuestMACs = (node: Node): string[] => Array.from(new Set((node.children || [])
    .map(child => first(child.data, ['PeerIntfMAC', 'Libvirt.MAC']))
    .filter(value => typeof value === 'string' && /^(?:[0-9a-f]{2}:){5}[0-9a-f]{2}$/i.test(value.trim()))
    .map(value => String(value).trim().toLowerCase())))

export const topologyResourcePlan = (nodes: Node[], endpoint: string, clusters: any[] = [], inventory?: any, vmDetails?: Record<string, any>, hostDetail: (id: string) => any = () => undefined) => {
    const requests = new Map<string, TopologyResourceRequest>()
    const refs = new Map<string, TopologyResourceRef>()
    const matchVM = createKubernetesNodeVMMatcher(inventory, vmDetails)
    const add = (path: string, params: URLSearchParams) => {
        const url = `${endpoint.replace(/\/$/, '')}${path}?${params}`
        requests.set(url, { key: url, url }); return url
    }
    nodes.forEach(node => {
        const type = String(node.data?.Type || '').toLowerCase()
        const ref: TopologyResourceRef = {}
        if (String(node.data?.Manager || '').toLowerCase() === 'k8s') {
            const cluster = topologyKubernetesCluster(node, clusters)
            if (cluster?.id) ref.summary = add('/api/mold/kubernetes-clusters/summary', new URLSearchParams({ id: cluster.id }))
            if (type === 'node') {
                const uid = first(node.data, ['K8s.Extra.ObjectMeta.UID', 'K8s.UID', 'UID', 'uid']) || node.id
                if (cluster?.id) ref.detail = add('/api/mold/kubernetes-clusters/nodes/detail', new URLSearchParams({ id: cluster.id, uid: String(uid) }))
                ref.nodeVM = matchVM(node)
                if (ref.nodeVM) {
                    const { uuid, domain } = ref.nodeVM
                    ref.wall = add('/api/wall/vms/trend', new URLSearchParams({ range: '1h', step: '60s',
                        name: domain, domain, instanceName: domain, uuid, vmId: uuid }))
                }
            }
        } else if (['host', 'libvirt'].includes(type)) {
            const inventoryData = topologyInventoryData(node, inventory, vmDetails)
            if (type === 'host') {
                const lookup = new URLSearchParams({ nodeId: node.id, name: String(first(node.data, ['Name', 'Hostname', 'HostName']) || node.id) })
                const id = first(inventoryData, ['MoldHostId', 'CloudStackHostId', 'HostId', 'HostID'])
                if (id) lookup.set('hostId', String(id))
                ref.host = add('/api/mold/hosts/detail', lookup)
            }
            const data = { ...inventoryData, ...(type === 'host' ? hostDetail(node.id) : undefined) }
            const name = String(first(data, ['Name', 'name', 'Hostname', 'HostName']) || node.id)
            const role = topologyServiceVMRole(node, data)
            if (role && role !== '가상 라우터') {
                const lookup = new URLSearchParams({ name: String(first(data, ['InstanceName', 'instanceName', 'instancename']) || name) })
                const id = first(data, ['UUID', 'uuid', 'VirtualMachineID', 'virtualMachineId', 'vmid'])
                if (id) lookup.set('id', String(id))
                ref.service = add('/api/mold/system-vms/detail', lookup)
                refs.set(node.id, ref)
                return
            }
            const params = new URLSearchParams({ range: '1h', step: '60s', name })
            if (type === 'host') {
                params.set('host', String(first(data, ['Hostname', 'HostName', 'Name']) || name))
                params.set('job', 'cube'); params.set('port', '3003')
                const ip = first(data, ['ManagementIP', 'ManagementIp', 'managementIp', 'managementip', 'IpAddress', 'ipaddress', 'IPV4', 'IPv4', 'ipv4', 'IfAddr'])
                if (ip) { params.set('managementIp', String(ip)); params.set('ip', String(ip)) }
            } else {
                params.set('domain', name)
                const guestMACs = topologyVMGuestMACs(node)
                if (guestMACs.length) params.set('guestMAC', guestMACs.join(','))
                const instance = first(data, ['InstanceName', 'instanceName', 'instancename'])
                const uuid = first(data, ['UUID', 'uuid', 'ID', 'Id', 'id', 'ExtID', 'VirtualMachineID', 'virtualMachineId', 'vmid'])
                const display = first(data, ['DisplayName', 'displayName', 'displayname'])
                if (instance) params.set('instanceName', String(instance))
                if (uuid) { params.set('uuid', String(uuid)); params.set('vmId', String(uuid)) }
                if (display) params.set('displayName', String(display))
            }
            ref.wall = add(`/api/wall/${type === 'host' ? 'hosts' : 'vms'}/trend`, params)
        }
        refs.set(node.id, ref)
    })
    return { requests: Array.from(requests.values()), refs }
}
