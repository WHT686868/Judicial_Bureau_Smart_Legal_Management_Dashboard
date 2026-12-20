/*
 * 从法治智管演示后端抓取数据，裁剪生成各组件内置 data.json（组件默认演示数据）
 * 运行前请先启动后端服务（默认 http://127.0.0.1:3000）：node server/index.js
 * 用法：node scripts/generate-mock-data.js [apiBase]
 */
const fs = require('fs')
const path = require('path')
const http = require('http')
const https = require('https')

const projectRoot = path.resolve(__dirname, '..')
const BASE = (process.argv[2] || process.env.COCKPIT_API || 'http://127.0.0.1:3000').replace(/\/+$/, '')

const COMPONENT_DIRS = {
  LegalKpiBoard: 'src/package/Charts/Mores/LegalKpiBoard',
  LegalGovernancePanel: 'src/package/Charts/Mores/LegalGovernancePanel',
  LegalEnforcementPanel: 'src/package/Charts/Mores/LegalEnforcementPanel',
  LegalDisputePanel: 'src/package/Charts/Mores/LegalDisputePanel',
  LegalAssessmentPanel: 'src/package/Charts/Mores/LegalAssessmentPanel',
  LegalEventList: 'src/package/Charts/Mores/LegalEventList',
  LegalMapPanel: 'src/package/Charts/Mores/LegalMapPanel'
}

function request(pathname) {
  return new Promise((resolve, reject) => {
    const url = new URL(BASE + pathname)
    const client = url.protocol === 'https:' ? https : http
    const req = client.get(url, (res) => {
      let body = ''
      res.setEncoding('utf8')
      res.on('data', (chunk) => { body += chunk })
      res.on('end', () => {
        if (res.statusCode !== 200) {
          reject(new Error(`GET ${pathname} -> HTTP ${res.statusCode}: ${body.slice(0, 120)}`))
          return
        }
        try {
          const payload = JSON.parse(body)
          if (!payload.success) throw new Error(payload.message || '接口返回异常')
          resolve(payload.data)
        } catch (error) {
          reject(error)
        }
      })
    })
    req.on('error', reject)
    req.setTimeout(15000, () => req.destroy(new Error(`GET ${pathname} 超时`)))
  })
}

function writeDataJson(componentName, data) {
  const target = path.join(projectRoot, COMPONENT_DIRS[componentName], 'data.json')
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.writeFileSync(target, `${JSON.stringify(data, null, 2)}\n`, 'utf8')
  const size = (fs.statSync(target).size / 1024).toFixed(1)
  console.log(`[gen:data] ${componentName}/data.json  ${size} KB`)
}

async function main() {
  console.log(`[gen:data] 数据源：${BASE}`)
  const overview = await request('/api/overview')

  // 1. 制度管理二级模块
  const governance = {}
  for (const moduleName of ['doc', 'decision', 'contract', 'affair']) {
    governance[moduleName] = await request(`/api/governance?module=${encodeURIComponent(moduleName)}`)
  }

  // 2. 执法监督二级板块
  const enforcement = {}
  for (const section of ['personnel', 'inspection', 'punishment', 'supervision']) {
    enforcement[section] = await request(`/api/enforcement?section=${encodeURIComponent(section)}`)
  }

  // 3. 矛盾化解二级板块
  const dispute = {}
  for (const section of ['civil', 'admin']) {
    dispute[section] = await request(`/api/dispute?section=${encodeURIComponent(section)}`)
  }

  // 4. 考评晾晒：9 组榜单 + 单位列表 + 全部单位档案 + 公示/风险/整改
  const rankings = {}
  for (const unitType of ['dept', 'town', 'platform']) {
    for (const period of ['month', 'quarter', 'year']) {
      rankings[`${unitType}:${period}`] = await request(
        `/api/assessment/ranking?unitType=${encodeURIComponent(unitType)}&period=${encodeURIComponent(period)}`
      )
    }
  }
  const units = await request('/api/assessment/units')
  const profiles = {}
  for (const unit of units) {
    profiles[unit.name] = await request(`/api/assessment/unit?name=${encodeURIComponent(unit.name)}`)
  }
  const publicity = await request('/api/assessment/publicity')
  const risk = await request('/api/assessment/risk')
  const rectification = await request('/api/assessment/rectification')

  // 5. 写入各组件 data.json
  writeDataJson('LegalKpiBoard', {
    overview: { kpi: overview.kpi }
  })

  writeDataJson('LegalGovernancePanel', {
    overview: { governance: overview.governance, events: overview.events },
    governance
  })

  writeDataJson('LegalEnforcementPanel', {
    overview: { enforcement: overview.enforcement },
    enforcement
  })

  writeDataJson('LegalDisputePanel', {
    overview: { dispute: overview.dispute },
    dispute
  })

  writeDataJson('LegalAssessmentPanel', {
    overview: { assessment: overview.assessment },
    assessment: { rankings, units, profiles, publicity, risk, rectification }
  })

  writeDataJson('LegalEventList', {
    overview: { events: overview.events }
  })

  writeDataJson('LegalMapPanel', {
    overview: { map: overview.map }
  })

  console.log(`[gen:data] 完成：共生成 ${Object.keys(COMPONENT_DIRS).length} 个组件的内置演示数据，其中考评组件含 ${Object.keys(profiles).length} 份单位档案。`)
}

main().catch((error) => {
  console.error('[gen:data] 生成失败：', error.message || error)
  process.exit(1)
})
