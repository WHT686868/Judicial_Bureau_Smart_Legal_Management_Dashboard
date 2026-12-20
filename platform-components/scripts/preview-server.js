/*
 * 组件预览静态服务：node scripts/preview-server.js [port]
 * 默认 http://127.0.0.1:4173/preview/
 * 路由映射：
 *   /preview/*       -> platform-components/preview/*
 *   /web/*           -> 演示工程 web/*（预览页复用驾驶舱主样式与 echarts 资源）
 *   /dist/*          -> platform-components/dist/*（AMD 组件产物）
 *   /node_modules/*  -> platform-components/node_modules/*
 */
const fs = require('fs')
const path = require('path')
const http = require('http')

const projectRoot = path.resolve(__dirname, '..')
const workspaceRoot = path.resolve(projectRoot, '..')
const PORT = Number(process.argv[2] || process.env.PORT || 4173)
const HOST = process.env.HOST || '127.0.0.1'

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
}

function resolveTarget(pathname) {
  let decoded
  try {
    decoded = decodeURIComponent(pathname)
  } catch (error) {
    return null
  }
  if (decoded === '/' || decoded === '/preview' || decoded === '/preview/') {
    return path.join(projectRoot, 'preview', 'index.html')
  }
  if (decoded.startsWith('/web/')) {
    return path.join(workspaceRoot, decoded)
  }
  if (decoded.startsWith('/preview/') || decoded.startsWith('/dist/') || decoded.startsWith('/node_modules/')) {
    return path.join(projectRoot, decoded)
  }
  return null
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || '127.0.0.1'}`)

  // 返回组件默认演示数据（供预览页「数据配置」抽屉加载/恢复默认数据）
  if (url.pathname.startsWith('/preview/component-data/')) {
    let code = ''
    try {
      code = decodeURIComponent(url.pathname.slice('/preview/component-data/'.length))
    } catch (error) {
      code = ''
    }
    if (!/^[A-Za-z0-9]+$/.test(code)) {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' })
      res.end('Bad Request')
      return
    }
    const dataFile = path.join(projectRoot, 'src', 'package', 'Charts', 'Mores', code, 'data.json')
    fs.readFile(dataFile, (error, data) => {
      if (error) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
        res.end('Not Found: ' + code)
        return
      }
      res.writeHead(200, { 'Content-Type': MIME['.json'], 'Cache-Control': 'no-store' })
      res.end(data)
    })
    return
  }

  const target = resolveTarget(url.pathname)
  if (!target) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end('Not Found')
    return
  }
  const normalized = path.normalize(target)
  const allowedRoots = [projectRoot, workspaceRoot]
  if (!allowedRoots.some((root) => normalized.startsWith(root))) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end('Forbidden')
    return
  }
  fs.readFile(normalized, (error, data) => {
    if (error) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
      res.end('Not Found: ' + url.pathname)
      return
    }
    const ext = path.extname(normalized).toLowerCase()
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': 'no-store'
    })
    res.end(data)
  })
})

server.listen(PORT, HOST, () => {
  console.log(`[preview] 组件预览地址：http://${HOST}:${PORT}/preview/`)
})
