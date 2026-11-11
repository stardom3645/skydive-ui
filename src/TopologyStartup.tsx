import * as React from 'react'
import { Spin, Typography } from 'antd'
import './TopologyStartup.css'

/** Independent of the graph: changing startup state never rebuilds its cards. */
export class TopologyStartup extends React.PureComponent<{ onReady: () => void }, { phase: 'loading' | 'revealing' | 'ready' }> {
    state = { phase: 'loading' as 'loading' | 'revealing' | 'ready' }
    private root = React.createRef<HTMLDivElement>()
    private epoch = 0
    private timer = 0
    private frame = 0
    private disposed = false
    private active = true
    get loading() { return this.active }
    componentDidMount() { this.mark('loading') }
    componentWillUnmount() { this.disposed = true; this.invalidate() }
    private mark(phase: string) { this.root.current?.parentElement?.setAttribute('data-topology-startup', phase) }
    invalidate() {
        this.epoch++
        window.clearTimeout(this.timer); window.cancelAnimationFrame(this.frame)
    }
    begin() {
        this.invalidate(); this.active = true; this.mark('loading')
        if (this.state.phase !== 'loading') this.setState({ phase: 'loading' })
    }
    settle(committed: () => Promise<void>, stable: () => boolean) {
        if (!this.loading || this.disposed) return
        this.invalidate()
        const epoch = this.epoch
        const current = () => !this.disposed && epoch === this.epoch
        const check = async () => {
            await committed()
            if (!current()) return
            if (!stable()) { this.timer = window.setTimeout(check, 32); return }
            // Let React commits, SVG zero-duration transitions and final Fit
            // paint while hidden; reveal only the complete scene.
            this.frame = window.requestAnimationFrame(() => {
                this.frame = window.requestAnimationFrame(() => {
                    if (!current()) return
                    if (!stable()) { this.timer = window.setTimeout(check, 32); return }
                    this.active = false
                    this.setState({ phase: 'revealing' }, () => {
                        if (!current()) return
                        this.mark('revealing'); this.props.onReady()
                        this.timer = window.setTimeout(() => {
                            if (current()) { this.mark('ready'); this.setState({ phase: 'ready' }) }
                        }, 180)
                    })
                })
            })
        }
        this.timer = window.setTimeout(check, 0)
    }
    render() {
        return <div ref={this.root} className="topology-startup netdive-ant-theme" data-phase={this.state.phase}
            role="status" aria-live="polite" aria-busy={this.loading} hidden={this.state.phase === 'ready'}>
            <Spin size="large" /><Typography.Text type="secondary">토폴로지 구성 중</Typography.Text>
        </div>
    }
}
