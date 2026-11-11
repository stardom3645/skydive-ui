import { computeInfrastructureGeometry, InfrastructureGeometryRequest, InfrastructureGeometryResponse } from './InfrastructureGeometry'

const scope = self as unknown as {
    onmessage: (event: MessageEvent<InfrastructureGeometryRequest>) => void
    postMessage: (response: InfrastructureGeometryResponse) => void
}
scope.onmessage = ({ data }) => {
    try { scope.postMessage({ id: data.id, result: computeInfrastructureGeometry(data.job) }) }
    catch (error) { scope.postMessage({ id: data.id, error: String(error) }) }
}
