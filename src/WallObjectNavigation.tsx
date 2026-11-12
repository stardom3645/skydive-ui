import * as React from 'react'
import { Alert, Button, Popover, Space, Spin, Tooltip } from 'antd'
import { AreaChartOutlined, ExportOutlined } from '@ant-design/icons'
import type { session } from './Store'
import type { ExternalObjectContext } from './ExternalObjectNavigation'
import { getWallNavigation, wallObjectLinks } from './WallNavigationAPI'

export default function WallObjectNavigation({ userSession, uuid, domain, context, identityReason }: {
    userSession: session; uuid: string; domain: string; context?: ExternalObjectContext; identityReason?: string
}) {
    const [open, setOpen] = React.useState(false), [loading, setLoading] = React.useState(false)
    const [error, setError] = React.useState(''), [links, setLinks] = React.useState<ReturnType<typeof wallObjectLinks>>([])
    const [retry, setRetry] = React.useState(0)
    React.useEffect(() => {
        setLinks([]); setError('')
        if (!open || identityReason) { setLoading(false); return }
        let active = true
        const controller = new AbortController(), timer = window.setTimeout(() => controller.abort(), 15000)
        setLoading(true)
        getWallNavigation(userSession, uuid, controller.signal).then(data => {
            const validated = wallObjectLinks(data, uuid, domain, context)
            if (!active) return
            setLinks(validated)
            if (!validated.length) setError(context?.orgID && String(data.orgId) !== context.orgID ? '요청한 Wall 조직과 확인된 대시보드의 조직이 다릅니다.'
                : data.message || '이 객체와 일치하는 Wall 메트릭 또는 UUID 대시보드를 확인할 수 없습니다.')
        }).catch(reason => { if (active) setError(controller.signal.aborted ? 'Wall 연결 확인 시간이 초과됐습니다.' : reason.message || 'Wall 연결을 확인하세요.') })
            .finally(() => { if (active) setLoading(false) })
        return () => { active = false; controller.abort(); window.clearTimeout(timer) }
    }, [open, retry, uuid, domain, identityReason, userSession.endpoint, userSession.token, context?.from, context?.to, context?.dashboardUID, context?.panelID, context?.orgID])
    if (identityReason) return <Tooltip title={identityReason}><span><Button size="small" icon={<AreaChartOutlined />} disabled
        aria-label="Wall 메트릭: 객체 식별 확인 필요">Wall 메트릭</Button></span></Tooltip>
    return <Popover open={open} onOpenChange={setOpen} trigger="click" placement="bottomRight" content={
        <Space orientation="vertical" style={{ maxWidth: 360 }} aria-label="Wall 객체 메트릭 연결">
            <strong>Wall 메트릭</strong>
            {loading ? <Spin size="small" /> : error ? <Alert type="info" showIcon title={error}
                action={<Button size="small" onClick={() => setRetry(value => value + 1)}>다시 확인</Button>} />
                : links.map(link => <Button key={link.uid} type="link" href={link.url} target="_blank" rel="noopener noreferrer" icon={<ExportOutlined />}>{link.title}</Button>)}
            {context?.from && <small>Wall 시간 범위를 유지합니다. 관계는 현재 수집 기준입니다.</small>}
        </Space>}>
        <Button size="small" icon={<AreaChartOutlined />}>Wall 메트릭</Button>
    </Popover>
}
