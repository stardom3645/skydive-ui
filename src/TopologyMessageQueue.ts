/** Keep WebSocket ordering while yielding for the shell's first paint and
 * between live-update batches. Never replay an event ahead of its snapshot. */
export class TopologyMessageQueue {
    private messages: string[] = []
    private scheduled = false
    private disposed = false
    private needsPaint = true
    private frame = 0
    private timer = 0
    constructor(private consume: (message: string) => void) {}
    beforeNextPaint() { this.needsPaint = true }
    push(message: string) {
        if (this.disposed) return
        this.messages.push(message)
        if (!this.scheduled) { this.scheduled = true; this.schedule() }
    }
    private schedule() {
        if (this.needsPaint) {
            this.needsPaint = false
            this.frame = window.requestAnimationFrame(() => {
                this.frame = window.requestAnimationFrame(() => { this.timer = window.setTimeout(() => this.drain(), 0) })
            })
        } else this.timer = window.setTimeout(() => this.drain(), 0)
    }
    private drain() {
        if (this.disposed) return
        if (this.needsPaint) { this.schedule(); return }
        const start = performance.now()
        try {
            while (this.messages.length && !this.disposed) {
                this.consume(this.messages.shift()!)
                if (performance.now() - start >= 4) break
            }
        } finally {
            if (this.messages.length && !this.disposed) this.schedule()
            else this.scheduled = false
        }
    }
    dispose() {
        this.disposed = true; this.messages = []
        window.clearTimeout(this.timer); window.cancelAnimationFrame(this.frame)
    }
}
