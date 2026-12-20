/*
 * 打包单个自定义组件：node scripts/build-one.js <组件编码>
 * 产物：dist/<组件编码>@<版本号>.js、dist/<组件编码>@<版本号>.css、release/<组件编码>@<版本号>.zip
 */
const fs = require('fs')
const path = require('path')
const webpack = require('webpack')
const { parseComponent } = require('../build/resolve-file')
const createComponentConfig = require('../build/webpack.prod.conf')
const { createZip } = require('./zip')

const projectRoot = path.resolve(__dirname, '..')

function runWebpack(config) {
  return new Promise((resolve, reject) => {
    webpack(config, (err, stats) => {
      if (err) {
        reject(err)
        return
      }
      if (stats.hasErrors()) {
        const info = stats.toString({ all: false, errors: true, errorDetails: true })
        reject(new Error(info))
        return
      }
      const text = stats.toString({ colors: false, all: false, assets: true, modules: false, chunks: false })
      resolve(text)
    })
  })
}

async function buildComponent(name) {
  const info = parseComponent(name)
  const distDir = path.join(projectRoot, 'dist')
  const releaseDir = path.join(projectRoot, 'release')
  fs.mkdirSync(distDir, { recursive: true })
  fs.mkdirSync(releaseDir, { recursive: true })

  const config = createComponentConfig(info.name, info.version, info.entry)
  const statsText = await runWebpack(config)
  if (statsText.trim()) console.log(statsText)

  const jsName = `${name}@${info.version}.js`
  const cssName = `${name}@${info.version}.css`
  const files = []
  for (const fileName of [jsName, cssName]) {
    const filePath = path.join(distDir, fileName)
    if (fs.existsSync(filePath)) {
      files.push({ name: fileName, data: fs.readFileSync(filePath) })
    }
  }
  if (!files.some((item) => item.name === jsName)) {
    throw new Error(`组件【${name}】打包失败：未找到产物 ${jsName}`)
  }
  const zipPath = path.join(releaseDir, `${name}@${info.version}.zip`)
  createZip(files, zipPath)

  return {
    name,
    version: info.version,
    js: jsName,
    css: files.some((item) => item.name === cssName) ? cssName : null,
    zip: path.relative(projectRoot, zipPath).split(path.sep).join('/'),
    zipSize: fs.statSync(zipPath).size
  }
}

if (require.main === module) {
  const target = process.argv[2]
  if (!target) {
    console.error('用法：node scripts/build-one.js <组件编码>')
    process.exit(1)
  }
  buildComponent(target)
    .then((result) => {
      console.log(`[build] 组件 ${result.name}@${result.version} 打包完成 -> dist/${result.js}${result.css ? ' + dist/' + result.css : ''}，压缩包：${result.zip}`)
    })
    .catch((error) => {
      console.error(`[build] 组件 ${target} 打包失败：\n${error.message || error}`)
      process.exit(1)
    })
}

module.exports = { buildComponent }
