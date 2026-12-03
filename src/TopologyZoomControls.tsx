import * as React from 'react'
import IconButton from '@material-ui/core/IconButton'
import { Tooltip } from 'antd'
import { translate } from './Config'

/** D3 emits per-frame zoom updates. Keep its readout outside the App render
 * path so updating a percentage does not rebuild summaries or resource panels. */
export default class TopologyZoomControls extends React.PureComponent<{
    classes: any; initialZoom: number; onZoom: (delta: number) => void; onReset: () => void
}, { zoom: number }> {
    state = { zoom: this.props.initialZoom }

    setZoom(zoom: number) {
        const normalized = Math.max(0.02, Math.min(1.5, zoom || 1))
        if (Math.round(this.state.zoom * 100) === Math.round(normalized * 100)
            && (this.state.zoom > 0.025) === (normalized > 0.025)
            && (this.state.zoom < 1.495) === (normalized < 1.495)) return
        this.setState({ zoom: normalized })
    }

    render() {
        const { classes } = this.props
        const zoom = this.state.zoom || 1
        const zoomPercent = `${Math.round(zoom * 100)}%`
        const canZoomOut = zoom > 0.025
        const canZoomIn = zoom < 1.495
        return (
          <div className={classes.toolbarZoomGroup}>
            <Tooltip title={translate("topologyZoomOut")}>
              <span>
                <IconButton
                  color="inherit"
                  disabled={!canZoomOut}
                  aria-label={translate('topologyZoomOut')}
                  onClick={() => this.props.onZoom(-0.1)}
                  className={classes.topologyIconButton}
                >
                  <span className={classes.topologyZoomButtonText}>-</span>
                </IconButton>
              </span>
            </Tooltip>
            <Tooltip title={translate("topologyZoomReset")}>
              <button
                type="button"
                aria-label={`${translate('topologyZoomReset')} · ${zoomPercent}`}
                className={classes.topologyZoomPercent}
                onClick={this.props.onReset}
              >
                {zoomPercent}
              </button>
            </Tooltip>
            <Tooltip title={translate("topologyZoomIn")}>
              <span>
                <IconButton
                  color="inherit"
                  disabled={!canZoomIn}
                  aria-label={translate('topologyZoomIn')}
                  onClick={() => this.props.onZoom(0.1)}
                  className={classes.topologyIconButton}
                >
                  <span className={classes.topologyZoomButtonText}>+</span>
                </IconButton>
              </span>
            </Tooltip>
          </div>
        )
    }
}
