import * as React from 'react'
import { createPortal } from 'react-dom'
import { TopologyHoverPreviewContent } from './TopologyHoverPreviewContent'
import type { TopologyNodePresentation } from './TopologyNodePresentation'
import { TOPOLOGY_HOVER_PREVIEW_WIDTH, TOPOLOGY_HOVER_PREVIEW_DELAY, topologyHoverPreviewEnabled, topologyHoverPreviewPosition, topologyHoverPreviewViewport } from './TopologyHoverPreviewLayout'
import { TOPOLOGY_TOOLTIP_DISMISS_EVENT } from './TopologyTooltipAnchor'
import './TopologyHoverPreview.css'

export interface TopologyHoverPreviewCard {
    id: string; model: TopologyNodePresentation; icon: string; iconClass?: string; href?: string; compact?: boolean; sourceWidth?: number
}
interface Props { getZoom: () => number; onInspect: (id: string) => void }
interface State { card?: TopologyHoverPreviewCard; anchor?: DOMRect; source?: DOMRect; tokens?: React.CSSProperties; viewport?: { width: number; height: number }; previewHeight?: number }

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

    componentDidMount() {
        window.addEventListener('resize', this.hide)
        window.addEventListener('blur', this.hide)
        document.addEventListener('wheel', this.onOutsideMove, true)
        document.addEventListener('scroll', this.onOutsideMove, true)
        document.addEventListener('mousedown', this.onOutsideMove, true)
        document.addEventListener('keydown', this.onKeyDown)
        document.addEventListener('visibilitychange', this.hide)
    }
    componentDidUpdate() {
        const content = this.element.current?.querySelector<HTMLElement>('.topology-hover-content')
        if (!content) return
        this.measurePreview()
        if (!this.previewResize && typeof ResizeObserver !== 'undefined') {
            this.previewResize = new ResizeObserver(this.measurePreview)
            this.previewResize.observe(content)
        }
    }
    private measurePreview = () => {
        const content = this.element.current?.querySelector<HTMLElement>('.topology-hover-content')
        if (!content || !this.visible || this.disposed) return
        const previewHeight = Math.ceil(content.getBoundingClientRect().height + 2)
        if (previewHeight > 2 && previewHeight !== this.state.previewHeight) this.setState({ previewHeight })
    }
    componentWillUnmount() {
        this.disposed = true
        this.cancelTimers()
        this.stopPanelWatch()
        window.removeEventListener('resize', this.hide)
        window.removeEventListener('blur', this.hide)
        document.removeEventListener('wheel', this.onOutsideMove, true)
        document.removeEventListener('scroll', this.onOutsideMove, true)
        document.removeEventListener('mousedown', this.onOutsideMove, true)
        document.removeEventListener('keydown', this.onKeyDown)
        document.removeEventListener('visibilitychange', this.hide)
    }
    private cancelTimers() {
        if (this.opening !== undefined) window.clearTimeout(this.opening)
        if (this.closing !== undefined) window.clearTimeout(this.closing)
        this.opening = this.closing = undefined
    }
    hide = () => {
        this.cancelTimers()
        this.stopPanelWatch()
        this.pending = undefined
        this.anchorElement = undefined
        if (this.visible) {
            this.visible = false
            if (!this.disposed) this.setState({ card: undefined, anchor: undefined, source: undefined, previewHeight: undefined })
        }
    }
    show(card: TopologyHoverPreviewCard, anchor: Element) {
        if (this.suspended || (!card.compact && !topologyHoverPreviewEnabled(this.props.getZoom()))) { this.hide(); return }
        if (this.pending?.id === card.id && this.opening !== undefined) return
        this.cancelTimers()
        if (this.visible && this.state.card?.id === card.id) {
            this.anchorElement = anchor
            this.pending = card
            return
        }
        this.anchorElement = anchor
        this.pending = card
        // Let existing card tooltips settle, then dismiss them once. Drive-by
        // movement never mounts an overlay or scans/rebuilds the graph.
        this.opening = window.setTimeout(() => {
            this.opening = undefined
            const current = this.pending, target = this.anchorElement
            if (this.disposed || this.suspended || current?.id !== card.id || !target?.isConnected || !target.matches(':hover')
                || (!current?.compact && !topologyHoverPreviewEnabled(this.props.getZoom()))) return
            const rect = target.getBoundingClientRect()
            if (rect.width <= 0 || rect.height <= 0) return
            const computed = getComputedStyle(target), tokens = {} as React.CSSProperties
            for (let i = 0; i < computed.length; i++) {
                const key = computed[i]
                if (key.startsWith('--')) tokens[key] = computed.getPropertyValue(key)
            }
            window.dispatchEvent(new Event(TOPOLOGY_TOOLTIP_DISMISS_EVENT))
            this.visible = true
            this.watchPanels()
            this.setState({ card: current, anchor: rect, source: this.sourceBounds(target), tokens, viewport: this.readViewport() })
        }, TOPOLOGY_HOVER_PREVIEW_DELAY)
    }
    suspend() { if (this.suspended) return; this.suspended = true; this.hide() }
    resume() { this.suspended = false }
    private sourceBounds(anchor: Element) {
        // Use the card itself, excluding numeric badges and relation decorations.
        // The portal paints outside it without touching SVG geometry or styles.
        return (anchor.querySelector(':scope > .node-card-bg') || anchor).getBoundingClientRect()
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
            panel.firstElementChild?.matches('.MuiPaper-root') ? panel.firstElementChild : panel)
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
        if ((!this.visible && this.opening === undefined) || (this.pending || this.state.card)?.id !== card.id) return
        this.anchorElement = anchor
        this.pending = card
        if (this.visible && this.state.card?.id === card.id) {
            if (this.state.card !== card) this.setState({ card, anchor: anchor.getBoundingClientRect(), source: this.sourceBounds(anchor) })
        }
    }
    validate(exists: (id: string) => boolean) {
        const card = this.pending || this.state.card
        if (!card || (!this.visible && this.opening === undefined)) return
        if (!exists(card.id) || !this.anchorElement?.isConnected) this.hide()
    }
    leave = () => {
        if (this.isHovered()) return
        this.cancelTimers()
        this.pending = undefined
        if (this.visible) this.closing = window.setTimeout(() => { if (!this.isHovered()) this.hide() }, 280)
    }
    private isHovered = () => !!this.anchorElement?.matches(':hover') || !!this.element.current?.matches(':hover')
    private keepOpen = () => {
        if (this.closing !== undefined) window.clearTimeout(this.closing)
        this.closing = undefined
    }
    private onOutsideMove = (event: Event) => {
        if (!this.element.current?.contains(event.target as Node)) this.hide()
    }
    private onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') this.hide() }
    private inspect = () => {
        const id = this.state.card?.id
        this.hide()
        if (id) this.props.onInspect(id)
    }
    render() {
        const { card, anchor, source, tokens } = this.state
        if (!card || !anchor) return null
        const viewport = this.state.viewport || { width: window.innerWidth, height: window.innerHeight }
        const width = Math.max(1, Math.min(TOPOLOGY_HOVER_PREVIEW_WIDTH, viewport.width - 16))
        const height = Math.max(1, Math.min(this.state.previewHeight || 160, viewport.height - 16))
        const position = topologyHoverPreviewPosition(anchor, { width, height }, viewport)
        return createPortal(<>
            {source && <div className="topology-hover-source-halo" aria-hidden="true" data-source-id={card.id}
                style={{ ...tokens, left: source.left - 1, top: source.top - 1, width: source.width + 2, height: source.height + 2,
                    // SVG cards use rx=14 scene units. Follow their projected
                    // corners, adding only the screen-space rim's outset.
                    borderRadius: 14 * source.width / (card.sourceWidth || card.model.width) + 1 }} />}
            <div ref={this.element} className="netdive-ant-theme topology-hover-preview"
            role="button" tabIndex={0} aria-label={`${card.model.name} 상세 보기 미리보기`}
            style={{ ...tokens, ...position, width, maxHeight: Math.max(1, window.innerHeight - position.top - 8) }}
            onMouseEnter={this.keepOpen} onMouseLeave={this.leave}
            onClick={event => { event.stopPropagation(); this.inspect() }}
            onKeyDown={event => {
                if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); event.stopPropagation(); this.inspect() }
            }}>
            <TopologyHoverPreviewContent model={card.model} icon={card.icon} iconClass={card.iconClass} href={card.href} />
        </div></>, document.body)
    }
}
