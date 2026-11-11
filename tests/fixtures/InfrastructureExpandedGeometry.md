# Expanded Infrastructure geometry fixture

Captured on 2026-11-11 from the existing frontend's Compact worker input at
`969521a`: 740 visible object/group cards, 113 hidden alignment wrappers,
3 hosts, 128 user VMs, and 1,641 routing inputs (traffic and hierarchy).
The live SVG contains 847 structural guides and 790 traffic paths. These counts
are presentation counts, not the backend's 1,787 collected Infrastructure relations.

Only cloneable geometry and endpoint references are included. Resource metadata,
metrics, names, IP/MAC addresses, UUIDs and backend credentials are excluded.
Node and edge identifiers are replaced with ordered anonymous IDs; their original
lexical order, graph incidence, dimensions and coordinates are retained. No
relations are generated or corrected by this fixture.

`InfrastructureStabilization.test.ts` checks that every user VM folds into rows,
all cards stay disjoint, every preferred traffic path avoids foreign cards and
VM ownership regions, and the input remains unchanged. It also checks that a
large sparse scene can use local corridors without raising the existing 50,000
vertex grid budget, while an occupied endpoint still fails safely.

```sh
TS_NODE_COMPILER_OPTIONS='{"module":"commonjs"}' npx mocha -r ts-node/register tests/InfrastructureStabilization.test.ts
```
