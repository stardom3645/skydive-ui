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

const groupFindings = [
    ['warning', '하위 이상'], ['critical', '자체 이상'], ['inactive', '비활성']
] as const

export const TopologyIdentityPreviewContent = ({ model }: { model: TopologyNodePresentation }) => {
    const counts = model.group ? model.children : undefined
    const total = model.groupResourceCount ?? counts?.total
    const findings = counts && groupFindings
        .filter(([tone]) => counts[tone] > 0).map(([tone, label]) => `${label} ${counts[tone]}개`)
    return <div className="topology-hover-content topology-hover-content--identity">
        <strong>{model.name}</strong>
        <span>{model.kind}{total !== undefined && ` · 전체 ${total}개`}</span>
        {!model.group && <span className={`topology-hover-content__identity-status is-${model.status.tone}`}>
            <i aria-hidden="true" />{model.status.label}
        </span>}
        {model.lldpDiscoveryCount !== undefined ? <span>LLDP 발견 · 운영 상태 미수집</span>
            : !!findings?.length && <span>{findings.join(' · ')} · 직접 객체 기준</span>}
    </div>
}

/** Screen-space presentation of the same canonical model; never aggregates or
 * invents observations. Incident counts and operational link state stay separate. */
export const TopologyHoverPreviewContent = ({ model, icon, iconClass, href, onInspectName, groupRelations, vmQuickView, exiting }: {
    model: TopologyNodePresentation; icon: string; iconClass?: string; href?: string
    onInspectName?: () => void; groupRelations?: { targetCount: number; viaCount: number }; vmQuickView?: boolean; exiting?: boolean
}) => {
    const counts = model.group ? model.children : undefined
    const total = model.groupResourceCount ?? counts?.total
    const different = !!counts && total !== counts.total
    const discovery = model.lldpDiscoveryCount !== undefined
    const information = model.systemVMInformation
    const compactGroup = !!counts && !!onInspectName
    const subtitle = vmQuickView ? [model.kind, information?.role,
        model.networkCount ? `네트워크 ${model.networkCount}개` : model.networkSummary?.trim()].filter(Boolean).join(' · ')
        : counts ? `${model.kind}${compactGroup || different ? ` · 전체 ${total}개` : ''}`
            : information?.role || (!model.infrastructure && model.subtitle ? model.subtitle : model.kind)
    return <article className="topology-hover-content" aria-label={`${model.kind}: ${model.name}`}>
        <header className="topology-hover-content__header">
            {counts || model.linkState ? <TopologyTypeIcon icon={icon} iconClass={iconClass} href={href} />
                : <TopologyVMIcons model={model} icon={icon} iconClass={iconClass} href={href} />}
            <div className="topology-hover-content__identity">
                {onInspectName ? <button type="button" className="topology-hover-content__name" tabIndex={exiting ? -1 : undefined}
                    aria-label={`${model.name} 상세 정보 열기`}
                    onClick={event => { event.stopPropagation(); onInspectName() }}>
                    {vmQuickView ? <span>{model.name}</span> : model.name}<svg aria-hidden="true" viewBox="0 0 12 12" width="12" height="12">
                        <path d="m4.5 2.5 3.5 3.5-3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
                    </svg>
                </button> : <strong>{model.name}</strong>}
                <span>{subtitle}</span>
            </div>
            {counts ? !compactGroup && <span className="topology-hover-content__count" title={`직접 하위 자원 ${counts.total}개`}
                aria-label={`직접 하위 자원 ${counts.total}개`}>{different ? '직접 ' : ''}{counts.total}</span>
                : <TopologyNodeStatusIndicator status={model.status} />}
        </header>
        {compactGroup && <dl className="topology-hover-content__totals">
            <div><dt>직접 객체</dt><dd>{counts.total}</dd></div>
            {groupRelations && <>
                <div><dt>연결 대상</dt><dd>{groupRelations.targetCount}</dd></div>
                <div><dt title="수집된 외부 관계의 경유 하위 객체 수">공유 객체</dt><dd>{groupRelations.viaCount}</dd></div>
            </>}
        </dl>}
        {counts ? discovery ? <div className="topology-hover-content__discovery">
            <span>LLDP 발견 <strong>{model.lldpDiscoveryCount}</strong></span><span>운영 상태 미수집</span>
        </div> : <>
            {compactGroup && <div className="topology-hover-content__health-label">직접 객체 상태</div>}
            <div className="topology-hover-content__health" aria-label="직접 하위 자원 이상 판정">
                {([
                    ['normal', model.infrastructure && !compactGroup ? '이상 없음' : '정상'],
                    ...groupFindings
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
            {!vmQuickView && !!model.networkSummary?.trim() && <div className="topology-hover-content__context" title={model.networkSummary}>
                {model.networkCount && model.networkCount > 1 ? `${model.networkCount}개 네트워크` : model.networkSummary}
            </div>}
            {model.metrics.length > 0 && (!information || vmQuickView) && <MetricRows metrics={model.metrics} />}
            {information && <>
                <MetricRows metrics={[information.state, information.agent]} />
                <div className="topology-hover-content__note" title={information.purpose}>
                    {information.sessions !== undefined ? `활성 콘솔 세션 ${information.sessions}개` : information.purpose}
                </div>
            </>}
        </>}
    </article>
}
