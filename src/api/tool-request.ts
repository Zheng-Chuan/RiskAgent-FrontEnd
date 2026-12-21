// Both specialist pages use the same origins and credential rules as the main UI.
export function requestTool(path: string, init: RequestInit = {}) {
  const url = new URL(path, window.location.origin)
  if (
    url.origin !== window.location.origin ||
    !/^\/(?:rag|graph)\/(?:v1\/|healthz$|readyz$)/.test(url.pathname)
  ) {
    throw Error('工具请求必须使用本项目的同源服务路径。')
  }
  if (new Headers(init.headers).has('X-API-Key') && !window.isSecureContext) {
    throw Error('请使用 HTTPS 或本机地址后再填写服务密钥。')
  }
  return fetch(url.pathname + url.search, { ...init, redirect: 'error', credentials: 'omit' })
}
