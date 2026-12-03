import fork from '@ant-design/icons-svg/lib/asn/ForkOutlined'
import { topologyTokens } from './design-system/TopologyTokens'

// Use the same Ant Design Fork icon as Mold, including SVG-only graph surfaces.
export const virtualRouterIconPath: string = (fork.icon as any).children[0].attrs.d
const virtualRouterIconWithFill = (fill: string) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="64 64 896 896" fill="${fill}"><path d="${virtualRouterIconPath}"/></svg>`)

export const virtualRouterIconHref = virtualRouterIconWithFill('#1890ff')
export const astraVirtualRouterIconHref = virtualRouterIconWithFill(topologyTokens.astraIcon.ink)
