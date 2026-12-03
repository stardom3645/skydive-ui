// These two topology reads are cancelled frequently. Own the request lifecycle:
// browser fetch observers can create a second, unhandled promise on cancellation.
export function topologyJSONRequest(path: string, options: RequestInit = {}): Promise<Response> {
    return new Promise((resolve, reject) => {
        const { signal } = options
        const aborted = () => signal?.reason ?? new DOMException('Request cancelled', 'AbortError')
        if (signal?.aborted) { reject(aborted()); return }
        const request = new XMLHttpRequest()
        const cancel = () => request.abort()
        request.open('GET', path)
        const headers = new Headers(options.headers)
        if (options.cache === 'no-store') headers.set('Cache-Control', 'no-cache, no-store')
        headers.forEach((value, name) => request.setRequestHeader(name, value))
        request.onload = () => {
            // Match fetch's empty-body handling for No Content / Not Modified.
            const empty = [204, 205, 304].includes(request.status)
            resolve(new Response(empty ? null : request.responseText, { status: request.status }))
        }
        request.onerror = () => reject(new TypeError('Network error loading topology JSON'))
        request.onabort = () => reject(aborted())
        request.onloadend = () => signal?.removeEventListener('abort', cancel)
        request.send()
        signal?.addEventListener('abort', cancel, { once: true })
    })
}
