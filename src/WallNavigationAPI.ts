import type { session } from './Store'
import type { ExternalObjectContext } from './ExternalObjectNavigation'
import { canonicalVMUUID, validExternalObjectContext } from './ExternalObjectNavigation'
import { authenticatedRequestOptions } from './api/authentication'
import { serviceBrowserURL } from './RelatedServicesLinks'

export interface WallNavigationCatalog {
    version: number; state: string; message?: string; wallURL?: string; orgId?: number; vmUUID?: string; domains?: string[]
    dashboards?: Array<{ uid: string; title: string; uuidVariable: string }>
}
export async function getWallNavigation(userSession: session, uuid: string, signal?: AbortSignal): Promise<WallNavigationCatalog> {
    if (!canonicalVMUUID(uuid)) throw new Error('VM UUID를 확인할 수 없습니다.')
    const response = await fetch(`${userSession.endpoint.replace(/\/$/, '')}/api/wall/navigation?vmUUID=${encodeURIComponent(uuid)}`,
        authenticatedRequestOptions(userSession.token, { signal, credentials: 'same-origin', cache: 'no-store' }))
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(response.status === 404 ? 'Netdive 서버에 Wall 객체 연동 API가 필요합니다.'
        : response.status === 401 ? 'Netdive 로그인이 필요합니다.' : response.status === 403 ? '객체 연동 정보를 조회할 권한이 없습니다.'
        : data.message || 'Wall 연동 정보를 조회하지 못했습니다.')
    return data
}

/** Only catalog entries fetched through the authenticated Netdive API may
 * produce a URL. Caller-supplied return URLs and Wall credentials are unused. */
export function wallObjectLinks(catalog: WallNavigationCatalog, uuid: string, domain: string, context: ExternalObjectContext = {}) {
    const trustedBase = serviceBrowserURL(catalog.wallURL)
    if (!trustedBase || !validExternalObjectContext(context) || catalog.version !== 1 || catalog.state !== 'ready' || canonicalVMUUID(catalog.vmUUID) !== canonicalVMUUID(uuid)
        || !Number.isSafeInteger(catalog.orgId) || catalog.orgId! <= 0 || context.orgID && context.orgID !== String(catalog.orgId)
        || !canonicalVMUUID(uuid) || !domain || catalog.domains?.length !== 1 || catalog.domains[0] !== domain) return []
    return (catalog.dashboards || []).filter(d => /^[a-zA-Z\d_-]{1,40}$/.test(d.uid) && /^[a-zA-Z_][a-zA-Z\d_]{0,63}$/.test(d.uuidVariable))
        .map(dashboard => {
            const base = new URL(trustedBase); base.search = ''; base.hash = ''
            base.pathname = base.pathname.replace(/\/?$/, '/') + `d/${encodeURIComponent(dashboard.uid)}`
            base.searchParams.set(`var-${dashboard.uuidVariable}`, canonicalVMUUID(uuid)!)
            base.searchParams.set('orgId', String(catalog.orgId))
            if (context.from && context.to) { base.searchParams.set('from', context.from); base.searchParams.set('to', context.to) }
            if (context.dashboardUID === dashboard.uid && context.panelID) base.searchParams.set('viewPanel', context.panelID)
            return { uid: dashboard.uid, title: dashboard.title, url: base.href }
        }).sort((a, b) => Number(b.uid === context.dashboardUID) - Number(a.uid === context.dashboardUID))
}
