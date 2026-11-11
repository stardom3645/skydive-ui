// Keep the webpack URL expression in JavaScript: the application's legacy
// TypeScript module target predates import.meta, while webpack supports it.
export function createInfrastructureGeometryWorker() {
    return new Worker(new URL('./InfrastructureGeometry.worker.ts', import.meta.url))
}
