import * as React from 'react'
import { createPortal } from 'react-dom'
import { TopologyHoverPreviewContent, TopologyIdentityPreviewContent } from './TopologyHoverPreviewContent'
import type { TopologyNodePresentation } from './TopologyNodePresentation'
import { TOPOLOGY_HOVER_PREVIEW_WIDTH, TOPOLOGY_HOVER_PREVIEW_DELAY, topologyHoverPreviewEnabled, topologyHoverPreviewPosition, topologyHoverPreviewViewport, topologyIdentityPreviewPosition } from './TopologyHoverPreviewLayout'
import { TOPOLOGY_TOOLTIP_DISMISS_EVENT } from './TopologyTooltipAnchor'
import './TopologyHoverPreview.css'

export interface TopologyHoverPreviewCard {
    id: string; model: TopologyNodePresentation; icon: string; iconClass?: string; href?: string; compact?: boolean; sourceWidth?: number
}
export interface RelationshipPreviewOverview {
    targets: Array<{ id: string; name: string; via: string[]; viaCount: number; relationCount: number }>
    targetCount: number; viaCount: number; relationCount: number; drawnCount: number; group: boolean
    preferredSide?: 'left' | 'right'
    kinds: Array<{ label: string; count: number }>
    onInspect: () => void
}
interface Props {
    getZoom: () => number; onInspect?: (id: string) => void; motion?: boolean; identity?: boolean
    getIdentityPreview?: () => TopologyHoverPreview | undefined; quickViewBounds?: () => DOMRect | undefined
}
interface State { card?: TopologyHoverPreviewCard; anchor?: DOMRect; source?: DOMRect; sourceRadius?: number; tokens?: React.CSSProperties; viewport?: { width: number; height: number }; previewHeight?: number; exiting?: boolean; overview?: RelationshipPreviewOverview }

/** Independent state: hovering never updates Topology or its D3/React card roots. */
export class TopologyHoverPreview extends React.PureComponent<Props, State> {
    state: State = {}
    private opening?: number
    private closing?: number
    private pending?: TopologyHoverPreviewCard
    private element = React.createRef<HTMLDivElement>()
    private disposed = false
    private visible = false
    private anchorElement?: Element
    private suspended = false
    private panelResize?: ResizeObserver
    private previewResize?: ResizeObserver
    private panelMutation?: MutationObserver
    private panelFrame = 0
    private panels: Element[] = []
    private origin: 'pointer' | 'keyboard' | 'selection' = 'pointer'
    private dismissedAnchor?: Element
    private get descriptionID() { return this.props.identity ? 'topology-identity-preview' : 'topology-hover-preview' }

    quickViewBounds = () => this.visible && this.origin === 'selection'
        ? this.element.current?.getBoundingClientRect() : undefined

    componentDidMount() {
        window.addEventListener('resize', this.hideImmediately)
        window.addEventListener('blur', this.dismissTransient)
        document.addEventListener('wheel', this.onOutsideMove, true)
        document.addEventListener('scroll', this.onOutsideMove, true)
        document.addEventListener('mousedown', this.onOutsideMove, true)
        document.addEventListener('keydown', this.onKeyDown)
        document.addEventListener('focusin', this.onFocusChange)
        document.addEventListener('visibilitychange', this.dismissTransient)
    }
    componentDidUpdate() {
        const identity = this.props.getIdentityPreview?.()
        if (identity?.visible) identity.forceUpdate()
        const content = this.element.current?.querySelector<HTMLElement>('.topology-hover-preview-body, .topology-hover-content')
        if (!content) return
        this.measurePreview()
        if (!this.previewResize && typeof ResizeObserver !== 'undefined') {
            this.previewResize = new ResizeObserver(this.measurePreview)
            this.previewResize.observe(content)
        }
    }
    private measurePreview = () => {
        const content = this.element.current?.querySelector<HTMLElement>('.topology-hover-preview-body, .topology-hover-content')
        if (!content || !this.visible || this.disposed) return
        const previewHeight = Math.ceil(content.getBoundingClientRect().height + 2)
        if (previewHeight > 2 && previewHeight !== this.state.previewHeight) this.setState({ previewHeight })
    }
    componentWillUnmount() {
        this.disposed = true
        this.cancelTimers()
        this.stopPanelWatch()
        window.removeEventListener('resize', this.hideImmediately)
        window.removeEventListener('blur', this.dismissTransient)
        document.removeEventListener('wheel', this.onOutsideMove, true)
        document.removeEventListener('scroll', this.onOutsideMove, true)
        document.removeEventListener('mousedown', this.onOutsideMove, true)
        document.removeEventListener('keydown', this.onKeyDown)
        document.removeEventListener('focusin', this.onFocusChange)
        document.removeEventListener('visibilitychange', this.dismissTransient)
    }
    private cancelTimers() {
        if (this.opening !== undefined) window.clearTimeout(this.opening)
        if (this.closing !== undefined) window.clearTimeout(this.closing)
        this.opening = this.closing = undefined
    }
    private dismissTransient = () => {
        if (this.origin !== 'selection') this.hide()
    }
    hide = () => {
        this.props.getIdentityPreview?.()?.hideImmediately()
        this.dismiss(!this.props.identity)
    }
    private hideImmediately = () => {
        this.props.getIdentityPreview?.()?.hideImmediately()
        this.dismiss(false)
    }
    private dismiss(animate: boolean) {
        this.cancelTimers()
        this.stopPanelWatch()
        this.pending = undefined
        this.anchorElement?.querySelector(`[aria-describedby="${this.descriptionID}"]`)?.removeAttribute('aria-describedby')
        this.anchorElement = undefined
        const wasVisible = this.visible
        this.visible = false
        if (this.disposed || (!wasVisible && (animate || !this.state.card))) return
        if (animate && this.props.motion) this.setState({ exiting: true, source: undefined })
        else this.setState({ card: undefined, anchor: undefined, source: undefined, previewHeight: undefined })
    }
    show(card: TopologyHoverPreviewCard, anchor: Element, origin: 'pointer' | 'keyboard' | 'selection' = 'pointer',
        overview?: RelationshipPreviewOverview) {
        if (origin === 'keyboard' && this.dismissedAnchor === anchor) return
        const identity = this.props.getIdentityPreview?.()
        if (identity && card.model.infrastructure && origin !== 'selection') {
            if (this.suspended || (this.visible && this.state.card?.id === card.id)) return
            identity.show(card, anchor, origin)
            return
        }
        if (origin === 'selection') identity?.hideImmediately()
        if (this.visible && this.origin === 'selection' && origin !== 'selection') return
        this.dismissedAnchor = undefined
        const canShow = (current: TopologyHoverPreviewCard) => this.props.identity
            ? origin === 'keyboard' || window.matchMedia?.('(hover: hover)')?.matches !== false
            : current.compact || topologyHoverPreviewEnabled(this.props.getZoom())
        if (this.suspended || !canShow(card)) { this.hide(); return }
        const instant = origin === 'keyboard' || this.visible && !this.props.identity
        this.origin = origin
        if (this.pending?.id === card.id && this.opening !== undefined) return
        this.cancelTimers()
        if (this.anchorElement !== anchor) this.anchorElement?.querySelector(`[aria-describedby="${this.descriptionID}"]`)?.removeAttribute('aria-describedby')
        if (this.visible && this.state.card?.id === card.id) {
            this.anchorElement = anchor
            this.pending = card
            return
        }
        this.anchorElement = anchor
        this.pending = card
        // Let existing card tooltips settle, then dismiss them once. Drive-by
        // movement never mounts an overlay or scans/rebuilds the graph.
        const open = () => {
            this.opening = undefined
            const current = this.pending, target = this.anchorElement
            if (this.disposed || this.suspended || current?.id !== card.id || !target?.isConnected
                || (this.origin === 'keyboard' && !target.contains(document.activeElement))
                || (this.origin === 'pointer' && !target.matches(':hover'))
                || !canShow(current)) return
            const rect = current.compact ? this.sourceBounds(target) : target.getBoundingClientRect()
            if (rect.width <= 0 || rect.height <= 0) return
            const computed = getComputedStyle(target), tokens = {} as React.CSSProperties
            for (let i = 0; i < computed.length; i++) {
                const key = computed[i]
                if (key.startsWith('--')) tokens[key] = computed.getPropertyValue(key)
            }
            window.dispatchEvent(new Event(TOPOLOGY_TOOLTIP_DISMISS_EVENT))
            this.visible = true
            target.querySelector('.topology-object-node__type[role="button"]')?.setAttribute('aria-describedby', this.descriptionID)
            this.watchPanels()
            this.setState({ card: current, anchor: rect, source: this.sourceBounds(target), sourceRadius: this.sourceRadius(target),
                tokens, viewport: this.readViewport(), exiting: false, overview,
                previewHeight: this.props.identity ? undefined : this.state.previewHeight })
        }
        if (origin === 'selection') open()
        else this.opening = window.setTimeout(open, instant ? 0 : TOPOLOGY_HOVER_PREVIEW_DELAY)
    }
    updateRelationshipOverview(id?: string, overview?: RelationshipPreviewOverview) {
        if (!this.visible || this.origin !== 'selection' || this.state.overview === overview) return
        this.setState({ overview: this.state.card?.id === id ? overview : undefined })
    }
    suspend() { if (this.suspended) return; this.suspended = true; this.hideImmediately() }
    resume() { this.suspended = false }
    private sourceBounds(anchor: Element) {
        // Use the card itself, excluding numeric badges and relation decorations.
        // The portal paints outside it without touching SVG geometry or styles.
        return (anchor.querySelector('.topology-object-node__type') || anchor.querySelector(':scope > .node-card-bg') || anchor).getBoundingClientRect()
    }
    private sourceRadius(anchor: Element): number | undefined {
        const icon = anchor.querySelector<HTMLElement>('.topology-object-node__type')
        if (!icon?.closest?.('.is-group')) return undefined
        const radius = parseFloat(getComputedStyle(icon).borderTopLeftRadius)
        return Number.isFinite(radius) && icon.offsetWidth > 0
            ? radius * icon.getBoundingClientRect().width / icon.offsetWidth + 1 : undefined
    }
    private readViewport() {
        const panels = this.panels.filter(panel => {
            const style = getComputedStyle(panel)
            return style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0'
        }).map(panel => panel.getBoundingClientRect())
        return topologyHoverPreviewViewport({ width: window.innerWidth, height: window.innerHeight }, panels)
    }
    private stopPanelWatch() {
        this.previewResize?.disconnect()
        this.previewResize = undefined
        this.panelResize?.disconnect()
        this.panelMutation?.disconnect()
        if (this.panelFrame) window.cancelAnimationFrame(this.panelFrame)
        this.panelFrame = 0
        this.panels = []
    }
    private reposition = () => {
        if (!this.visible || this.panelFrame) return
        this.panelFrame = window.requestAnimationFrame(() => {
            this.panelFrame = 0
            if (!this.visible || this.disposed) return
            const viewport = this.readViewport()
            if (viewport.width !== this.state.viewport?.width || viewport.height !== this.state.viewport?.height) this.setState({ viewport })
        })
    }
    private watchPanels() {
        this.stopPanelWatch()
        this.panels = Array.from(document.querySelectorAll('[data-netdive-object-panel="true"]')).map(panel =>
            panel.querySelector(':scope > .MuiPaper-root') || panel)
        if (typeof ResizeObserver !== 'undefined') {
            this.panelResize = new ResizeObserver(this.reposition)
            this.panels.forEach(panel => this.panelResize!.observe(panel))
        }
        if (typeof MutationObserver !== 'undefined') {
            this.panelMutation = new MutationObserver(this.reposition)
            this.panels.forEach(panel => this.panelMutation!.observe(panel, { attributes: true, attributeFilter: ['class', 'style', 'hidden'] }))
        }
    }
    /** A graph/metric refresh replaces the model, not the user's hover session. */
    updateCard(card: TopologyHoverPreviewCard, anchor: Element) {
        this.props.getIdentityPreview?.()?.updateCard(card, anchor)
        if ((!this.visible && this.opening === undefined) || (this.pending || this.state.card)?.id !== card.id) return
        this.anchorElement = anchor
        this.pending = card
        if (this.visible && this.state.card?.id === card.id) {
            if (this.state.card !== card) this.setState({ card, anchor: card.compact ? this.sourceBounds(anchor) : anchor.getBoundingClientRect(), source: this.sourceBounds(anchor), sourceRadius: this.sourceRadius(anchor) })
        }
    }
    validate(exists: (id: string) => boolean) {
        this.props.getIdentityPreview?.()?.validate(exists)
        const card = this.pending || this.state.card
        if (!card || (!this.visible && this.opening === undefined)) return
        if (!exists(card.id) || !this.anchorElement?.isConnected) this.hide()
    }
    leave = () => {
        this.props.getIdentityPreview?.()?.leave()
        if (this.origin === 'selection') return
        if (this.isHovered()) return
        if (this.props.identity) { this.hideImmediately(); return }
        this.cancelTimers()
        this.pending = undefined
        if (this.visible) this.closing = window.setTimeout(() => { if (!this.isHovered()) this.hide() }, 280)
    }
    private isHovered = () => !!this.anchorElement?.matches(':hover') || !!this.element.current?.matches(':hover')
        || this.origin === 'keyboard' && (!!this.anchorElement?.contains(document.activeElement) || !!this.element.current?.contains(document.activeElement))
    private onFocusChange = () => {
        if (this.origin === 'keyboard' && !this.isHovered()) this.hide()
    }
    private keepOpen = () => {
        if (this.closing !== undefined) window.clearTimeout(this.closing)
        this.closing = undefined
    }
    private onOutsideMove = (event: Event) => {
        if (this.origin === 'selection' && event.type === 'mousedown' && this.anchorElement?.contains(event.target as Node)) return
        if (this.visible && this.origin === 'selection' && this.state.card?.model.infrastructure
            && event.type === 'mousedown' && (event.target as Element)?.closest?.('g.nodes > g.node')) return
        if (this.element.current?.contains(event.target as Node)) return
        if (event.type === 'mousedown') this.hide()
        else this.hideImmediately()
    }
    private onKeyDown = (event: KeyboardEvent) => {
        if (event.key !== 'Escape') return
        const anchor = this.anchorElement
        const returnFocus = this.element.current?.contains(document.activeElement)
        this.hide()
        this.dismissedAnchor = anchor
        if (returnFocus) anchor?.querySelector<HTMLElement>('.topology-object-node__type[role="button"]')?.focus({ preventScroll: true })
    }
    private inspect = () => {
        if (!this.visible) return
        const id = this.state.card?.id
        this.hide()
        if (id) this.props.onInspect?.(id)
    }
    render() {
        const { card, anchor, source, tokens, exiting, overview } = this.state
        if (!card || !anchor || (exiting && !this.props.motion)) return null
        const quickView = this.origin === 'selection' && card.model.infrastructure
        const groupQuickView = quickView && card.model.group
        const virtualRouter = card.model.kind === '가상 라우터'
        const vmQuickView = quickView && !card.model.group && card.model.resourceType === 'libvirt' && !virtualRouter
        const shortTargets = vmQuickView || quickView && virtualRouter
        const targets = vmQuickView ? overview?.targets.slice(0, 3) || [] : overview?.targets || []
        const canvasTop = overview || quickView || this.props.identity ? this.anchorElement?.closest('svg')?.getBoundingClientRect().top ?? 0 : 0
        const viewport = { ...(this.state.viewport || { width: window.innerWidth, height: window.innerHeight }), top: Math.max(0, canvasTop) }
        if (this.props.identity) {
            const width = Math.max(1, Math.min(224, viewport.width - 16))
            const position = this.state.previewHeight && topologyIdentityPreviewPosition(anchor,
                { width, height: this.state.previewHeight }, viewport, this.props.quickViewBounds?.())
            return createPortal(<div id={this.descriptionID} ref={this.element} role="tooltip"
                className="netdive-ant-theme topology-hover-preview topology-identity-preview"
                style={{ ...tokens, ...(position || { left: 0, top: 0, visibility: 'hidden' }), width }}>
                <TopologyIdentityPreviewContent model={card.model} />
            </div>, document.body)
        }
        const width = Math.max(1, Math.min(groupQuickView ? 320 : TOPOLOGY_HOVER_PREVIEW_WIDTH, viewport.width - 16))
        const height = Math.max(1, Math.min(this.state.previewHeight || 160, viewport.height - viewport.top - 16))
        // Keep the visible count and the lower connection port clear when a
        // collapsed group near the top of the viewport opens Quick View.
        const count = groupQuickView && this.anchorElement?.classList.contains('has-visible-aggregation')
            ? this.anchorElement.querySelector('[data-collapsed-aggregation] .topology-object-node__count-row')?.getBoundingClientRect() : undefined
        const placementAnchor = count ? { left: Math.min(anchor.left, count.left), right: Math.max(anchor.right, count.right),
            top: anchor.top, bottom: Math.max(anchor.bottom, count.bottom) } : anchor
        const position = topologyHoverPreviewPosition(placementAnchor, { width, height }, viewport,
            overview?.preferredSide || (count ? placementAnchor.right + width + 20 <= viewport.width ? 'right' : 'left' : undefined))
        const inspect = {
            role: 'button', tabIndex: exiting ? -1 : 0, 'aria-label': `${card.model.name} 상세 보기 미리보기`,
            onClick: (event: React.MouseEvent) => { event.stopPropagation(); this.inspect() },
            onKeyDown: (event: React.KeyboardEvent) => {
                if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); event.stopPropagation(); this.inspect() }
            }
        }
        const content = <TopologyHoverPreviewContent model={card.model} icon={card.icon} iconClass={card.iconClass} href={card.href}
            onInspectName={quickView ? this.inspect : undefined} groupRelations={groupQuickView ? overview : undefined}
            vmQuickView={vmQuickView} exiting={exiting} />
        return createPortal(<>
            {source && this.origin === 'pointer' && <div className="topology-hover-source-halo" aria-hidden="true" data-source-id={card.id}
                style={{ ...tokens, left: source.left - 1, top: source.top - 1, width: source.width + 2, height: source.height + 2,
                    // SVG cards use rx=14 scene units. Follow their projected
                    // corners, adding only the screen-space rim's outset.
                    borderRadius: card.compact ? this.state.sourceRadius ?? '50%' : 14 * source.width / (card.sourceWidth || card.model.width) + 1 }} />}
            <div id="topology-hover-preview" ref={this.element}
            className={`netdive-ant-theme topology-hover-preview${this.props.motion ? ' has-preview-motion' : ''}${overview ? ' has-relationship-overview' : ''}`}
            data-exiting={exiting || undefined} data-quick-view={quickView || undefined} data-vm-quick-view={vmQuickView || undefined}
            aria-hidden={exiting || undefined}
            {...(!overview && !quickView ? inspect : { role: 'group', 'aria-label': `${card.model.name} 미리보기` })}
            style={{ ...tokens, ...position, width, maxHeight: Math.max(1, window.innerHeight - position.top - 8) }}
            onMouseEnter={this.keepOpen} onMouseLeave={this.leave}>
            {overview || quickView ? <div className="topology-hover-preview-body">
                <div className="topology-hover-preview-details" {...(quickView ? { onClick: inspect.onClick } : inspect)}>{content}</div>
                {overview && <section className="topology-hover-relations"
                    aria-label={groupQuickView ? '원본 관계' : vmQuickView ? '하위 공유 관계' : '하위 경유 관계'}>
                    {!groupQuickView && <>
                        <h3>{vmQuickView ? '하위 공유 관계' : '하위 경유 관계'}</h3>
                        {vmQuickView
                            ? <p>대상 <strong>{overview.targetCount}개</strong> · 공유 객체 <strong>{overview.viaCount}개</strong></p>
                            : <>
                                <p>대상 {overview.targetCount}개 · 경유 객체 {overview.viaCount}개</p>
                                <p>{overview.kinds.map(kind => `${kind.label} ${kind.count}개`).join(' · ')}</p>
                                {overview.drawnCount > 0 && <p><i aria-hidden="true" /> 캔버스에 경유 관계 {overview.drawnCount}개 표시</p>}
                            </>}
                        <ul className={shortTargets ? 'topology-hover-relations__short-targets' : undefined}>
                            {targets.map(target => <li key={target.id}>
                                <strong>{target.name}</strong>
                                {shortTargets ? <span>{target.relationCount}건</span>
                                    : <span>{target.via.join(', ')}{target.viaCount > target.via.length && ` 외 ${target.viaCount - target.via.length}개`} 경유 · {target.relationCount}건</span>}
                            </li>)}
                        </ul>
                        {overview.targetCount > targets.length && <p>{vmQuickView ? `추가 ${overview.targetCount - targets.length}개`
                            : `대상 ${overview.targetCount - targets.length}개 더 있음`}</p>}
                    </>}
                    <button type="button" tabIndex={exiting ? -1 : undefined} onClick={event => {
                        event.stopPropagation()
                        if (this.visible) overview.onInspect()
                    }}>원본 관계 {overview.relationCount}개 보기</button>
                </section>}
            </div> : content}
        </div></>, document.body)
    }
}
