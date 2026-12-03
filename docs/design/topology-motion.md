# Netdive topology motion

| Interaction | Timing | Geometry |
| --- | --- | --- |
| Group expansion | 380ms, quadratic ease-out | The group frame grows from its visible bounds. Member icons enter from the group position. Existing nodes travel to the final layout. |
| Group collapse | 320ms, quadratic ease-out | Member icons recede toward the group. Exiting edges fade on the same clock. |
| Desktop detail open | 280ms, Netdive ease-out | The sheet takes a 360–420px grid column. The SVG width tracks the available space. |
| Desktop detail close | 220ms, Netdive ease-out | The grid column closes. The graph reclaims the width and releases any automatic camera offset. |

Group timings live in `src/design-system/TopologyMotion.ts`. Panel timings and the shared easing live in `src/Topology.css`. Use motion for spatial changes the user initiates. Background updates, routine selection and hover use their established feedback paths.

Compute the graph layout and routes once per group change. A single animation clock moves the SVG nodes, frames and relationship paths. Endpoint offsets come from the same node positions and the original route takes over at rest. A second group action begins from the currently painted positions. Live graph updates accumulate during the transition and render once afterward. Preserve world coordinates for selection, routing and subsequent input.

Use the existing camera scale when a sheet opens. Apply only the horizontal translation needed to keep the selected object's right edge visible. Closing reverses that automatic offset. Manual Pan, Zoom or Fit takes ownership of the camera. Below 1050px, the detail view uses a responsive overlay so the graph retains a usable width. Honor `prefers-reduced-motion` by committing the final layout without a spatial tween.
