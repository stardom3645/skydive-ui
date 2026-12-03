import * as React from 'react'
import { Button, Checkbox, Select, Space, Tag, Typography } from 'antd'
import type { kubernetesObjectIdentity } from './KubernetesRelations'
import { infrastructureRelationLabels } from './InfrastructureRelations'
import { RelationshipRelationType } from './TopologyRelations'
export interface RelationshipExplorerInfo {
    sourceIdentity?: ReturnType<typeof kubernetesObjectIdentity>; targetIdentity?: ReturnType<typeof kubernetesObjectIdentity>
    id: string; source: string; target: string; label: string; relation: string; evidence: string; directed?: boolean
}
interface Props {
    labels?: Partial<Record<RelationshipRelationType, string>>; kubernetes?: boolean
    summaryCount?: number
    derivedSummary?: boolean
    name: string; hops: number; types: Set<RelationshipRelationType>; nodes: number; edges: number
    omitted: number; unknown: number; truncated: boolean; selectedName?: string; relation?: RelationshipExplorerInfo
    relations: RelationshipExplorerInfo[]; onRelation: (id: string) => void
    onHops: (hops: number) => void; onTypes: (types: Set<RelationshipRelationType>) => void
    onMore: () => void; onAnchor: () => void; onExit: () => void; onFit: () => void
}
const direction = (relation: RelationshipExplorerInfo) => relation.directed === undefined ? '—' : relation.directed ? '→' : '↔'

export function RelationshipExplorerControls(p: Props) {
    const summary = p.summaryCount !== undefined
    const single = p.summaryCount === 1
    const title = p.derivedSummary ? '하위 경유 관계 탐색' : single ? '원본 관계 탐색' : summary ? '대표선 관계 탐색' : '주변 관계 탐색'
    return <aside className="relationship-explorer" aria-label={title}>
        <div className="relationship-explorer__header"><strong>{title}</strong><Button size="small" onClick={p.onExit}>전체 보기로 돌아가기</Button></div>
        <div className="relationship-explorer__anchor" title={p.name}>{p.name} {!summary && <Tag>{p.hops}-hop</Tag>}</div>
        <Space size="small" wrap>
            {!summary && <Button size="small" disabled={p.hops === 1} onClick={() => p.onHops(1)}>1-hop</Button>}
            {!summary && <Button size="small" disabled={p.hops >= 6} onClick={() => p.onHops(p.hops + 1)}>한 단계 확장</Button>}
            <Button size="small" disabled={summary && !p.nodes} onClick={p.onFit}>범위 맞춤</Button>
        </Space>
        {!summary && <div className="relationship-explorer__filters" role="group" aria-label="관계 유형 필터">
            {(Object.keys(p.labels || infrastructureRelationLabels) as RelationshipRelationType[]).map(type =>
                <Checkbox key={type} checked={p.types.has(type)} onChange={e => {
                    const types = new Set(p.types); e.target.checked ? types.add(type) : types.delete(type); p.onTypes(types)
                }}>{(p.labels || infrastructureRelationLabels)[type]}</Checkbox>)}
        </div>}
        <div role="status" aria-live="polite">
            {summary ? `${p.derivedSummary || single ? '선택 범위' : '대표선 구성'} ${p.summaryCount}개 · 현재 원본 관계 ${p.edges}개`
                : `객체 ${p.nodes}개 · 관계 ${p.edges}개${p.omitted > 0 ? ` · 대기 ${p.omitted}개` : ''}`}
        </div>
        {!summary && p.nodes > 30 && <small>밀집 범위는 중심 객체부터 표시합니다. 관계 유형 필터로 범위를 좁히거나 이동하여 탐색하세요.</small>}
        {p.omitted > 0 && <Button size="small" onClick={p.onMore}>자원 100개 더 표시</Button>}
        {!summary && p.selectedName && <Button size="small" onClick={p.onAnchor} title={p.selectedName}>선택 객체를 중심으로 탐색</Button>}
        <Select size="small" aria-label="수집 관계 선택" placeholder={p.derivedSummary || single ? '원본 관계 선택' : summary ? '대표선의 원본 관계 선택' : '연결선을 선택하거나 관계 검색'} showSearch
            disabled={summary && !p.relations.length}
            value={p.relation?.id} optionFilterProp="label" onChange={p.onRelation}
            options={p.relations.map(r => ({ value: r.id, label: `${r.source}${r.sourceIdentity?.namespace ? ` (${r.sourceIdentity.namespace})` : ''} ${direction(r)} ${r.target}${r.targetIdentity?.namespace ? ` (${r.targetIdentity.namespace})` : ''} · ${r.label} (${r.relation})` }))} />
        {p.relation && <div className="relationship-explorer__relation" aria-label="선택 관계 정보" data-relationship-id={p.relation.id}>
            <strong>{p.relation.label}</strong>
            <span>{p.relation.source} {direction(p.relation)} {p.relation.target}</span>
            <span>{p.relation.relation} · {p.relation.evidence}</span>
            {[p.relation.sourceIdentity, p.relation.targetIdentity].map((identity, index) => identity && <div key={index}>
                <span>{index ? '대상' : '출발'} · {identity.clusterName} / {identity.namespace || '클러스터 범위'}</span>
                <Typography.Text copyable={{ text: identity.uid || identity.graphID }}>UID: {identity.uid || '클러스터 레코드'}</Typography.Text>
            </div>)}
            {p.relation.directed === undefined && <span>관계 방향 미확인</span>}
            {p.relation.directed === false && <span>네트워크 인접 관계 · 저장 방향은 트래픽 방향이 아닙니다.</span>}
        </div>}
        <small>수집된 관계만 표시합니다. {p.kubernetes ? '참조·스케줄링은 통신이나 장애 전파를 뜻하지 않습니다.' : '인터페이스 트래픽은 종단 간 통신 경로를 뜻하지 않습니다.'}
            {p.unknown > 0 && ` 미분류 ${p.unknown}건은 확장하지 않습니다.`}
            {p.truncated && ' 안전 한도에 도달해 일부만 표시합니다.'}</small>
    </aside>
}
