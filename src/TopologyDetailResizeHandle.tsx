import * as React from 'react'

const widthSetting = 'netdive-detail-dock-width'
const minimumWidth = 320
const maximumWidth = 720

export function TopologyDetailResizeHandle() {
    const ref = React.useRef<HTMLDivElement>(null)

    React.useLayoutEffect(() => {
        const handle = ref.current!
        const workspace = handle.closest<HTMLElement>('.netdive-topology-workspace')!
        const desktop = window.matchMedia('(min-width: 1050px)')
        let preferred: number | undefined
        try {
            const saved = Number(window.localStorage.getItem(widthSetting))
            if (saved >= minimumWidth && saved <= maximumWidth) preferred = saved
        } catch { /* The panel remains adjustable if storage is unavailable. */ }

        let width = 0, limit = maximumWidth, frame = 0
        let drag: { id: number; startX: number; startWidth: number; nextWidth?: number } | undefined
        const applyWidth = (requested = preferred) => {
            const defaultWidth = Math.min(480, Math.max(400, window.innerWidth * .29))
            width = Math.round(Math.max(minimumWidth, Math.min(limit, requested ?? defaultWidth)))
            workspace.style.setProperty('--netdive-detail-dock-width', `${width}px`)
            handle.setAttribute('aria-valuemax', String(limit))
            handle.setAttribute('aria-valuenow', String(width))
        }
        const measure = () => {
            const sceneSpace = desktop.matches ? 480 : 120
            limit = Math.max(minimumWidth, Math.min(maximumWidth, workspace.clientWidth - sceneSpace))
            applyWidth(drag?.nextWidth)
        }
        const saveWidth = (value?: number) => {
            preferred = value
            try {
                if (value === undefined) window.localStorage.removeItem(widthSetting)
                else window.localStorage.setItem(widthSetting, String(value))
            } catch { /* Keep the current preference in memory. */ }
        }
        const finishDrag = (commit: boolean) => {
            if (!drag) return
            const { id, nextWidth } = drag
            drag = undefined
            window.cancelAnimationFrame(frame)
            frame = 0
            if (commit && nextWidth !== undefined && workspace.dataset.detailState === 'open') {
                applyWidth(nextWidth)
                saveWidth(width)
            } else applyWidth()
            // Commit the grid before restoring its open/close transition.
            void workspace.offsetWidth
            workspace.removeAttribute('data-detail-resizing')
            if (handle.hasPointerCapture(id)) handle.releasePointerCapture(id)
        }

        const startDrag = (event: PointerEvent) => {
            if (!event.isPrimary || event.button !== 0 || drag) return
            event.preventDefault()
            handle.focus({ preventScroll: true })
            handle.setPointerCapture(event.pointerId)
            drag = { id: event.pointerId, startX: event.clientX, startWidth: width }
            workspace.setAttribute('data-detail-resizing', '')
        }
        const moveDrag = (event: PointerEvent) => {
            if (!drag || drag.id !== event.pointerId) return
            drag.nextWidth = drag.startWidth + drag.startX - event.clientX
            if (!frame) frame = window.requestAnimationFrame(() => {
                frame = 0
                applyWidth(drag?.nextWidth)
            })
        }
        const endDrag = (event: PointerEvent) => {
            if (drag?.id === event.pointerId) finishDrag(event.type === 'pointerup')
        }
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && drag) {
                event.preventDefault()
                event.stopPropagation()
                finishDrag(false)
                return
            }
            const steps: Record<string, number> = { ArrowLeft: width + 16, ArrowRight: width - 16, Home: minimumWidth, End: limit }
            if (!Object.prototype.hasOwnProperty.call(steps, event.key) || drag) return
            event.preventDefault()
            applyWidth(steps[event.key])
            saveWidth(width)
        }
        const restoreDefault = () => {
            saveWidth()
            applyWidth()
        }

        measure()
        const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : undefined
        observer?.observe(workspace)
        window.addEventListener('resize', measure)
        handle.addEventListener('pointerdown', startDrag)
        handle.addEventListener('pointermove', moveDrag)
        handle.addEventListener('pointerup', endDrag)
        handle.addEventListener('pointercancel', endDrag)
        handle.addEventListener('lostpointercapture', endDrag)
        handle.addEventListener('keydown', onKeyDown)
        handle.addEventListener('dblclick', restoreDefault)
        return () => {
            finishDrag(false)
            observer?.disconnect()
            window.removeEventListener('resize', measure)
            handle.removeEventListener('pointerdown', startDrag)
            handle.removeEventListener('pointermove', moveDrag)
            handle.removeEventListener('pointerup', endDrag)
            handle.removeEventListener('pointercancel', endDrag)
            handle.removeEventListener('lostpointercapture', endDrag)
            handle.removeEventListener('keydown', onKeyDown)
            handle.removeEventListener('dblclick', restoreDefault)
        }
    }, [])

    return <div ref={ref} className="netdive-topology-workspace__detail-resizer" tabIndex={0}
        role="separator" aria-orientation="vertical" aria-controls="netdive-object-panel-content"
        aria-label="상세 패널 너비 조절" aria-valuemin={minimumWidth} title="드래그하여 너비 조절 · 더블클릭으로 기본 너비 복원" />
}
