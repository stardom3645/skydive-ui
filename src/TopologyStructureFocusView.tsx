import * as React from 'react'
import { Button } from 'antd'
import { DownOutlined, NodeIndexOutlined } from '@ant-design/icons'
import type { TopologyStructureFocusSource, StructureFocusBucket, StructureFocusRelation } from './TopologyStructureFocus'
import './TopologyStructureFocusView.css'

const categoryLabels = { connection: '직접 연결', ownership: '소속·실행 위치', other: '기타 수집 관계' }
const rate = (value?: number) => value === undefined ? '—' : value >= 1e9 ? `${(value / 1e9).toFixed(1)} Gbit/s`
    : value >= 1e6 ? `${(value / 1e6).toFixed(1)} Mbit/s` : value >= 1e3 ? `${(value / 1e3).toFixed(1)} Kbit/s` : `${Math.round(value)} bit/s`
const Relation = ({ relation: r }: { relation: StructureFocusRelation }) => <li className="topology-structure-focus__relation">
    <span>{r.label}{r.rawType && <small> · {r.rawType}</small>}</span>
    <small>{r.source.name} {r.directed ? '→' : '—'} {r.target.name}</small>
    <small>{r.evidence}</small>
    {r.traffic && <small className="topology-structure-focus__traffic">
        인터페이스 측정 · {r.traffic.node.name} · {r.traffic.seconds}s<br />
        Rx {rate(r.traffic.received)} · Tx {rate(r.traffic.transmitted)}<br />관계 전용 트래픽이 아닙니다.
    </small>}
</li>

const Bucket = ({ bucket, source }: { bucket: StructureFocusBucket; source: TopologyStructureFocusSource }) => {
    const [limit, setLimit] = React.useState(20)
    return <details className="topology-structure-focus__bucket" open={bucket.targets.length <= 4 || undefined}>
        <summary><span>{bucket.label}</span><small>{bucket.targets.length}개 대상 · {bucket.relationCount}개 관계</small></summary>
        <p>{bucket.group ? '실제 그룹 소속으로 요약' : '같은 유형으로 요약 · 소속 그룹을 뜻하지 않음'}</p>
        <ul>{bucket.targets.slice(0, limit).map(target => <li key={target.id}>
            <div className="topology-structure-focus__target">
                <Button type="link" disabled={!target.available} onClick={() => source.inspectStructureFocusTarget(target.id)}
                    title={target.name} aria-label={`${target.name} ${target.visible ? '선택' : '표시하고 선택'}`}>{target.name}</Button>
                <small>{target.visible ? target.kind : target.available ? '접힘 · 선택 시 표시' : '필터로 숨김'}</small>
            </div>
            <details><summary>{target.relations.length}개 관계 · 원본 확인</summary>
                <ul>{target.relations.map(relation => <Relation key={relation.id} relation={relation} />)}</ul>
            </details>
        </li>)}</ul>
        {limit < bucket.targets.length && <Button type="text" size="small" onClick={() => setLimit(limit + 20)}>
            다음 {Math.min(20, bucket.targets.length - limit)}개 표시 · 남은 {bucket.targets.length - limit}개
        </Button>}
    </details>
}

/** Lives inside the existing detail scroll surface. Its disclosure state is
 * local: opening/closing never calls the topology layout or camera. */
export const TopologyStructureFocusView = ({ source, nodeID, revision }: {
    source: TopologyStructureFocusSource; nodeID: string; revision: number
}) => {
    const [refresh, setRefresh] = React.useState(0)
    React.useEffect(() => source.subscribeStructureFocus(() => setRefresh(value => value + 1)), [source])
    const snapshot = React.useMemo(() => source.structureFocusSnapshot(nodeID), [source, nodeID, revision, refresh])
    if (!snapshot) return null
    return <details className="topology-structure-focus" open>
        <summary><NodeIndexOutlined /><strong>관계 집중 보기</strong><small>{snapshot.relationCount}개 관계</small><DownOutlined className="topology-structure-focus__disclosure" /></summary>
        <p>{snapshot.scope === 'group' ? `직접 구성원 ${snapshot.memberCount}개의 외부 관계` : '선택 객체의 직접 관계'} · 대상 {snapshot.targetCount}개</p>
        {!snapshot.relationCount && <p>현재 수집된 직접 관계가 없습니다.</p>}
        {(['connection', 'ownership', 'other'] as const).map(category => {
            const buckets = snapshot.buckets.filter(bucket => bucket.category === category)
            return buckets.length > 0 && <section key={category} aria-label={categoryLabels[category]}>
                <h4>{categoryLabels[category]}</h4>
                {buckets.map(bucket => <Bucket key={bucket.id} bucket={bucket} source={source} />)}
            </section>
        })}
    </details>
}
