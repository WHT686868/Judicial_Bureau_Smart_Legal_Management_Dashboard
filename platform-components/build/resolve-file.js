/*
 * 解析组件目录信息：根据组件编码找到对应组件目录、入口 export.ts 以及 index.vue 中声明的版本号
 * 规范：src/package/<分类>/<子分类>/<组件编码>/{config.ts,config.vue,index.ts,index.vue,export.ts,data.json}
 */
const fs = require('fs')
const path = require('path')
const defaultVersion = require('./defaultVersion')

const projectRoot = path.resolve(__dirname, '..')

function findComponents(dir, result = []) {
  if (!fs.existsSync(dir)) return result
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue
    const full = path.join(dir, entry.name)
    if (fs.existsSync(path.join(full, 'export.ts'))) {
      result.push({ name: entry.name, dir: full, entry: path.join(full, 'export.ts') })
    }
    findComponents(full, result)
  }
  return result
}

function toPosix(p) {
  return p.split(path.sep).join('/')
}

function getComponents() {
  return findComponents(path.join(projectRoot, 'src/package'))
}

function compareVersion(a, b) {
  const pa = String(a || '0').split('.').map((n) => parseInt(n, 10) || 0)
  const pb = String(b || '0').split('.').map((n) => parseInt(n, 10) || 0)
  const len = Math.max(pa.length, pb.length)
  for (let i = 0; i < len; i += 1) {
    const diff = (pa[i] || 0) - (pb[i] || 0)
    if (diff !== 0) return diff > 0 ? 1 : -1
  }
  return 0
}

// 从 index.vue 的 <script lang="ts"> 块中匹配 version
function getVersionNum(content) {
  const match = /<script\s+lang="ts">([\s\S]*?)<\/script>/.exec(content)
  if (!match || !match[1]) return null
  const versionMatch = /version:\s*["']([\d.]+)["']/.exec(match[1])
  return versionMatch ? versionMatch[1] : null
}

function parseComponent(compName) {
  const component = getComponents().find((it) => it.name === compName)
  if (!component) {
    throw new Error(`找不到对应的组件：组件名【${compName}】`)
  }
  const indexVue = path.join(component.dir, 'index.vue')
  const version = getVersionNum(fs.readFileSync(indexVue, 'utf8'))
  if (!version) {
    throw new Error(`组件【${compName}】的 index.vue 缺少版本号声明（<script lang="ts">export default { name, version }</script>）`)
  }
  if (compareVersion(version, defaultVersion) < 0) {
    throw new Error(
      `请检查组件的版本号，当前版本：${version}，要求组件版本不得小于【${defaultVersion}】，文件：${toPosix(path.relative(projectRoot, indexVue))}`
    )
  }
  return {
    name: compName,
    dir: component.dir,
    entry: component.entry,
    version
  }
}

module.exports = {
  getComponents,
  parseComponent,
  getVersionNum,
  compareVersion,
  defaultVersion,
  toPosix
}
