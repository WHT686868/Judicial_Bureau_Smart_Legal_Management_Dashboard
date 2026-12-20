/*
 * 打包 src/package 下全部自定义组件：node scripts/build-all.js
 * 每个组件输出 AMD 模块 js + 同名 css，并压缩为 release/<组件编码>@<版本号>.zip
 */
const path = require('path')
const fs = require('fs')
const { getComponents } = require('../build/resolve-file')
const { buildComponent } = require('./build-one')

const projectRoot = path.resolve(__dirname, '..')

async function main() {
  const components = getComponents()
  if (!components.length) {
    console.error('[build] 未找到任何自定义组件（需包含 export.ts）')
    process.exit(1)
  }
  console.log(`[build] 共发现 ${components.length} 个自定义组件：${components.map((item) => item.name).join('、')}`)

  const distDir = path.join(projectRoot, 'dist')
  if (fs.existsSync(distDir)) {
    for (const fileName of fs.readdirSync(distDir)) {
      fs.unlinkSync(path.join(distDir, fileName))
    }
  }

  const results = []
  for (const component of components) {
    const start = Date.now()
    try {
      const result = await buildComponent(component.name)
      results.push(result)
      console.log(`[build] ✓ ${result.name}@${result.version}  ${((Date.now() - start) / 1000).toFixed(1)}s  ->  dist/${result.js}${result.css ? ' + ' + result.css : ''}  |  ${result.zip}（${(result.zipSize / 1024).toFixed(1)} KB）`)
    } catch (error) {
      console.error(`[build] ✗ ${component.name} 打包失败：\n${error.message || error}`)
      process.exit(1)
    }
  }

  console.log('\n[build] 打包汇总：')
  results.forEach((item) => {
    console.log(`  - ${item.name}@${item.version}: ${item.js}${item.css ? ', ' + item.css : ''} -> ${item.zip}`)
  })
  console.log('\n[build] 全部组件打包完成，可将 release/*.zip 上传至驾驶舱组件管理后台。')
}

main()
