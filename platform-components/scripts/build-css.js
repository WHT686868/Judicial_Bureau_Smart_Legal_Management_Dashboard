/*
 * 将驾驶舱演示工程的 web/css/main.css 转为组件作用域样式：
 * 所有选择器统一加上 .legal-cockpit-scope 前缀，避免污染基座页面；
 * 同时输出弹窗 / 轻提示 / 组件容器的基础样式。
 * 运行：node scripts/build-css.js
 */
const fs = require('fs')
const path = require('path')

const rootDir = path.resolve(__dirname, '..')
const srcCss = path.resolve(rootDir, '../web/css/main.css')
const outCss = path.resolve(rootDir, 'src/package/shared/cockpit.css')
const SCOPE = '.legal-cockpit-scope'

function transformSelector(raw) {
  const selector = raw.trim()
  if (!selector) return null
  if (selector === ':root') return SCOPE
  if (selector === 'html' || selector === 'body' || selector === 'html, body') return null
  if (selector === 'body::before' || selector === 'body::after') return null
  if (selector === '*') return `${SCOPE}, ${SCOPE} *`
  if (selector === '*::before' || selector === '*::after') {
    const pseudo = selector.endsWith('before') ? '::before' : '::after'
    return `${SCOPE}${pseudo}, ${SCOPE} *${pseudo}`
  }
  if (selector.startsWith(SCOPE)) return selector
  return `${SCOPE} ${selector}`
}

function transformSelectorList(prelude) {
  const parts = prelude.split(',').map(transformSelector).filter(Boolean)
  return parts.join(',\n')
}

function buildScopedCss(css) {
  let i = 0

  function readUntilMatchingBrace() {
    // 当前位置在 '{' 之后，读取到与之匹配的 '}'
    let depth = 1
    let out = ''
    while (i < css.length && depth > 0) {
      const ch = css[i]
      if (ch === '{') depth += 1
      else if (ch === '}') depth -= 1
      if (depth === 0) {
        i += 1
        break
      }
      out += ch
      i += 1
    }
    return out
  }

  function parse(insideBlock) {
    let out = ''
    let buf = ''
    while (i < css.length) {
      const ch = css[i]
      if (ch === '{') {
        const prelude = buf.trim()
        buf = ''
        i += 1
        if (prelude.startsWith('@media') || prelude.startsWith('@supports')) {
          out += `${prelude} {\n${parse(true)}}\n`
        } else if (prelude.startsWith('@')) {
          // @keyframes / @font-face 等原样输出
          out += `${prelude} {${readUntilMatchingBrace()}}\n`
        } else {
          const body = readUntilMatchingBrace()
          const selectors = transformSelectorList(prelude)
          if (selectors) out += `${selectors} {${body}}\n`
        }
      } else if (ch === '}') {
        i += 1
        if (insideBlock) {
          if (buf.trim()) out += buf.trim()
          return out
        }
        out += buf
        buf = ''
      } else {
        buf += ch
        i += 1
      }
    }
    out += buf
    return out
  }

  return parse(false)
}

const baseCss = `
/* ===== 平台自定义组件基础样式（自动追加） ===== */
${SCOPE} {
  position: relative;
  box-sizing: border-box;
  font-family: var(--font);
  font-size: 12px;
  line-height: 1.4;
  color: var(--text);
  -webkit-font-smoothing: antialiased;
}
${SCOPE}.legal-component {
  width: 100%;
  height: 100%;
  min-height: 140px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
${SCOPE}.legal-component > .legal-panel {
  flex: 1 1 auto;
  width: 100%;
  height: 100%;
  min-height: 0;
}
${SCOPE}.legal-cockpit-portal {
  position: fixed;
  inset: 0;
  z-index: 3000;
  pointer-events: none;
}
${SCOPE}.legal-cockpit-portal .modal-backdrop {
  pointer-events: auto;
  z-index: 3000;
}
${SCOPE}.legal-cockpit-portal .toast-root {
  z-index: 3001;
}
`

const raw = fs.readFileSync(srcCss, 'utf8').replace(/\r\n/g, '\n')
const scoped = buildScopedCss(raw)
const banner = '/* 由 scripts/build-css.js 自动生成，源文件：web/css/main.css，请勿手工修改 */\n'
fs.writeFileSync(outCss, `${banner}${scoped}${baseCss}`, 'utf8')
console.log(`[gen:css] 已生成 ${path.relative(rootDir, outCss)}（${(scoped.length + baseCss.length)} 字符）`)
