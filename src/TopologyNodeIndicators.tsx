import * as React from 'react'
import { CheckCircleFilled, WarningFilled, ExclamationCircleFilled, QuestionCircleOutlined, MinusCircleOutlined } from '@ant-design/icons'
import type { TopologyNodePresentation } from './TopologyNodePresentation'
import { TopologyCardTooltip } from './TopologyNodeCard'

/** Preserve status semantics and tooltip behavior; only the compact visual changes. */
export const TopologyNodeStatusIndicator = ({ status }: { status: TopologyNodePresentation['status'] }) => {
    const Icon = status.tone === 'normal' ? CheckCircleFilled : status.tone === 'warning' ? WarningFilled
        : status.tone === 'critical' ? ExclamationCircleFilled : status.tone === 'inactive' ? MinusCircleOutlined : QuestionCircleOutlined
    return <TopologyCardTooltip title={status.description}>
        <span className={`topology-node-status is-${status.tone}`} role="img" aria-label={status.label}><Icon aria-hidden="true" /></span>
    </TopologyCardTooltip>
}

export const TopologyNodeCountBadge = ({ count, description, suffix = '' }: { count: number; description: string; suffix?: string }) =>
    <TopologyCardTooltip title={description}>
        <span className="topology-node-count" aria-label={`직접 하위 자원 ${count}개`}>{count}{suffix}</span>
    </TopologyCardTooltip>
