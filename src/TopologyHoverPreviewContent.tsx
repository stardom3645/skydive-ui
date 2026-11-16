import * as React from 'react'
import type { TopologyMetric, TopologyNodePresentation } from './TopologyNodePresentation'
import { TopologyTypeIcon, TopologyVMIcons } from './TopologyNodeCard'
import { TopologyNodeStatusIndicator } from './TopologyNodeIndicators'

const MetricRows = ({ metrics }: { metrics: TopologyMetric[] }) => <div className="topology-hover-content__rows">
    {metrics.map(metric => <div key={metric.key} className="topology-hover-content__row"
        title={[`${metric.label}: ${metric.value}`, metric.sourceLabel, metric.description].filter(Boolean).join(' · ')}>
        <span>{metric.label}</span><strong>{metric.value}</strong>
    </div>)}
</div>

/** Screen-space presentation of the same canonical model; never aggregates or
 * invents observations. Incident counts and operational link state stay separate. */
export const TopologyHoverPreviewContent = ({ model, icon, iconClass, href }: {
    model: TopologyNodePresentation; icon: string; iconClass?: string; href?: string
}) => {
    const counts = model.group ? model.children : undefined
    const total = model.groupResourceCount ?? counts?.total
    const different = !!counts && total !== counts.total
    const discovery = model.lldpDiscoveryCount !== undefined
    const information = model.systemVMInformation
    const subtitle = counts ? `${model.kind}${different ? ` · 전체 ${total}개` : ''}`
        : information?.role || (!model.infrastructure && model.subtitle ? model.subtitle : model.kind)
    return <article className="topology-hover-content" aria-label={`${model.kind}: ${model.name}`}>
        <header className="topology-hover-content__header">
            {counts || model.linkState ? <TopologyTypeIcon icon={icon} iconClass={iconClass} href={href} />
                : <TopologyVMIcons model={model} icon={icon} iconClass={iconClass} href={href} />}
            <div className="topology-hover-content__identity">
                <strong>{model.name}</strong><span>{subtitle}</span>
            </div>
            {counts ? <span className="topology-hover-content__count" title={`직접 하위 자원 ${counts.total}개`}
                aria-label={`직접 하위 자원 ${counts.total}개`}>{different ? '직접 ' : ''}{counts.total}</span>
                : <TopologyNodeStatusIndicator status={model.status} />}
        </header>
        {counts ? discovery ? <div className="topology-hover-content__discovery">
            <span>LLDP 발견 <strong>{model.lldpDiscoveryCount}</strong></span><span>운영 상태 미수집</span>
        </div> : <>
            <div className="topology-hover-content__health" aria-label="직접 하위 자원 이상 판정">
                {([
                    ['normal', model.infrastructure ? '이상 없음' : '정상'],
                    ['warning', '하위 이상'], ['critical', '자체 이상'], ['inactive', '비활성']
                ] as const).filter(([tone]) => counts[tone] > 0).map(([tone, label]) =>
                    <span key={tone} className={`is-${tone}`}><i aria-hidden="true" />{label} <strong>{counts[tone]}</strong></span>)}
            </div>
            {model.linkStates && <div className="topology-hover-content__operation" aria-label="동작 상태 (이상 판정과 별개)">
                <span>Up <strong>{model.linkStates.up}</strong></span><span>Down <strong>{model.linkStates.down}</strong></span>
                {model.linkStates.unknown > 0 && <span>미확인 <strong>{model.linkStates.unknown}</strong></span>}
            </div>}
        </> : <>
            {model.status.tone !== 'normal' && <div className={`topology-hover-content__finding is-${model.status.tone}`}
                title={model.status.description}>{model.status.label}</div>}
            {model.linkState && <div className="topology-hover-content__context" title="동작 상태이며 이상 판정과는 별개입니다.">동작 상태 {model.linkState}</div>}
            {!!model.networkSummary?.trim() && <div className="topology-hover-content__context" title={model.networkSummary}>
                {model.networkCount && model.networkCount > 1 ? `${model.networkCount}개 네트워크` : model.networkSummary}
            </div>}
            {information ? <>
                <MetricRows metrics={[information.state, information.agent]} />
                <div className="topology-hover-content__note" title={information.purpose}>
                    {information.sessions !== undefined ? `활성 콘솔 세션 ${information.sessions}개` : information.purpose}
                </div>
            </> : model.metrics.length > 0 && <MetricRows metrics={model.metrics} />}
        </>}
    </article>
}
