/*
 * 组件打包配置（对应平台模板 build/webpack.prod.conf.js）
 * - 入口：src/package 下对应组件目录的 export.ts
 * - 输出：dist/<组件编码>@<版本号>.js（AMD 模块，library 名称 `<组件编码>@<版本号>`）+ 同名 .css
 * - externals：vue -> 'vue'，echarts -> 'echarts'（由基座 requirejs 统一提供）
 */
'use strict'
const path = require('path')
const webpack = require('webpack')
const { merge } = require('webpack-merge')
const MiniCssExtractPlugin = require('mini-css-extract-plugin')
const WebpackBaseConfig = require('./webpack.base.conf')
const WebpackRulesConfig = require('./webpack.rules.conf')

function createComponentConfig(compName, version, entry) {
  return merge(WebpackBaseConfig, {
    mode: 'production',
    entry: {
      [compName]: {
        import: entry,
        library: {
          name: `${compName}@${version}`,
          type: 'amd'
        }
      }
    },
    output: {
      path: path.resolve(__dirname, '../dist'),
      publicPath: `../component/${compName}/${version}/`,
      filename: `[name]@${version}.js`,
      libraryTarget: 'amd',
      globalObject: "typeof self !== 'undefined' ? self : this"
    },
    externals: {
      vue: 'vue',
      echarts: 'echarts'
    },
    module: WebpackRulesConfig.module,
    plugins: [
      new MiniCssExtractPlugin({
        filename: `[name]@${version}.css`,
        chunkFilename: `[id]@${version}.css`
      })
    ],
    optimization: {
      minimize: true,
      splitChunks: false,
      runtimeChunk: false
    },
    stats: 'errors-warnings'
  })
}

module.exports = createComponentConfig
