/*
 * 预览页「数据配置」抽屉：
 * 直接在前端页面按面板配置数据来源（API 地址 / Token 鉴权 / 子模块接口）与面板数据（JSON），即改即生效。
 * 配置保存在浏览器 localStorage，可在刷新后保留，支持导出 / 导入 / 恢复默认。
 */
(function () {
  'use strict'

  var STORAGE_KEY = 'legal-cockpit-data-config-v1'
  var FIELDS = ['apiBase', 'token', 'tokenParamKey', 'authHeader', 'authPrefix', 'timeout', 'apiPaths', 'dataOverride']
  var DEFAULTS = {
    apiBase: '',
    token: '',
    tokenParamKey: 'token',
    authHeader: 'Authorization',
    authPrefix: 'Bearer',
    timeout: 12000,
    apiPaths: '',
    dataOverride: ''
  }
  var COMPONENT_LABELS = {
    LegalKpiBoard: 'KPI 指标带',
    LegalGovernancePanel: '依法行政决策',
    LegalEnforcementPanel: '行政执法监督',
    LegalDisputePanel: '矛盾纠纷化解',
    LegalAssessmentPanel: '法治效能考评',
    LegalEventList: '事件列表',
    LegalMapPanel: '全区态势地图'
  }

  var runtime = {
    components: [],
    getState: null,
    configs: {},
    activeCode: '',
    defaultData: {}, // code -> { text, parsed }
    dataLoadToken: 0
  }

  function byId(id) {
    return document.getElementById(id)
  }

  function isPlainObject(value) {
    return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
  }

  function loadConfigs() {
    var result = {}
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY)
      if (!raw) return result
      var parsed = JSON.parse(raw)
      if (!isPlainObject(parsed)) return result
      Object.keys(parsed).forEach(function (code) {
        var cfg = parsed[code]
        if (!isPlainObject(cfg)) return
        var clean = {}
        FIELDS.forEach(function (key) {
          if (Object.prototype.hasOwnProperty.call(cfg, key)) clean[key] = cfg[key]
        })
        result[code] = clean
      })
    } catch (error) {
      console.warn('[data-config] 读取本地配置失败：', error)
    }
    return result
  }

  function persistConfigs() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(runtime.configs))
    } catch (error) {
      console.warn('[data-config] 保存本地配置失败：', error)
    }
  }

  function getComponentRecord(code) {
    var state = runtime.getState ? runtime.getState() : null
    return state && state.components ? state.components[code] : null
  }

  function getOption(code) {
    var record = getComponentRecord(code)
    return record && record.instance && record.instance.option ? record.instance.option : null
  }

  function hasSaved(code) {
    return Object.prototype.hasOwnProperty.call(runtime.configs, code)
  }

  function isCustomized(code) {
    var cfg = runtime.configs[code]
    if (!cfg) return false
    return Boolean(
      (cfg.apiBase && String(cfg.apiBase).trim()) ||
      (cfg.apiPaths && String(cfg.apiPaths).trim()) ||
      (cfg.dataOverride && String(cfg.dataOverride).trim()) ||
      (cfg.token && String(cfg.token).trim()) ||
      (cfg.tokenParamKey && cfg.tokenParamKey !== DEFAULTS.tokenParamKey) ||
      (cfg.authHeader && cfg.authHeader !== DEFAULTS.authHeader) ||
      (cfg.authPrefix !== undefined && cfg.authPrefix !== DEFAULTS.authPrefix) ||
      (cfg.timeout !== undefined && Number(cfg.timeout) !== DEFAULTS.timeout)
    )
  }

  // 组件挂载前应用本地保存的配置（与平台状态库回填配置一致）
  function applySavedConfig(code, instance) {
    var saved = runtime.configs[code]
    if (!saved || !instance || !instance.option) return
    FIELDS.forEach(function (key) {
      if (Object.prototype.hasOwnProperty.call(saved, key)) instance.option[key] = saved[key]
    })
  }

  function applyConfigToInstance(code, cfg) {
    var option = getOption(code)
    if (!option) return false
    FIELDS.forEach(function (key) {
      if (Object.prototype.hasOwnProperty.call(cfg, key)) option[key] = cfg[key]
    })
    return true
  }

  /* ---------------- 消息与状态提示 ---------------- */

  function setMessage(text, type) {
    var el = byId('dcMessage')
    if (!el) return
    el.textContent = text || ''
    el.className = 'dc-message' + (type === 'ok' ? ' ok' : type === 'error' ? ' error' : '')
  }

  function setDataStatus(extra) {
    var el = byId('dcDataStatus')
    if (!el) return
    var code = runtime.activeCode
    var saved = runtime.configs[code]
    var hasOverride = Boolean(saved && saved.dataOverride && String(saved.dataOverride).trim())
    var modeText = hasOverride ? '当前：自定义覆盖数据（已保存）' : '当前：组件内置演示数据'
    el.textContent = modeText + '。可直接编辑下方 JSON，点击「应用配置」后立即重绘面板。' + (extra ? ' ' + extra : '')
  }

  /* ---------------- 表单与标签 ---------------- */

  function renderTabs() {
    var container = byId('dcTabs')
    if (!container) return
    container.innerHTML = ''
    runtime.components.forEach(function (item) {
      var code = item.code
      var btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'dc-tab' + (runtime.activeCode === code ? ' active' : '') + (isCustomized(code) ? ' configured' : '')
      btn.setAttribute('data-code', code)
      btn.title = code
      var dot = document.createElement('span')
      dot.className = 'dc-tab-dot'
      btn.appendChild(dot)
      btn.appendChild(document.createTextNode(COMPONENT_LABELS[code] || code))
      btn.addEventListener('click', function () {
        selectComponent(code)
      })
      container.appendChild(btn)
    })
  }

  function fillForm(code) {
    var saved = runtime.configs[code] || {}
    var option = getOption(code) || {}
    function valueOf(key) {
      if (Object.prototype.hasOwnProperty.call(saved, key)) return saved[key]
      if (Object.prototype.hasOwnProperty.call(option, key) && option[key] !== undefined && option[key] !== null) return option[key]
      return DEFAULTS[key]
    }
    byId('dcApiBase').value = String(valueOf('apiBase') || '')
    byId('dcToken').value = String(valueOf('token') || '')
    byId('dcTokenParamKey').value = String(valueOf('tokenParamKey') || '')
    byId('dcAuthHeader').value = String(valueOf('authHeader') || '')
    byId('dcAuthPrefix').value = String(valueOf('authPrefix') === undefined ? '' : valueOf('authPrefix'))
    byId('dcTimeout').value = String(valueOf('timeout') || '')
    byId('dcApiPaths').value = typeof valueOf('apiPaths') === 'string' ? valueOf('apiPaths') : JSON.stringify(valueOf('apiPaths') || {})
  }

  function prettyJson(text) {
    try {
      return JSON.stringify(JSON.parse(text), null, 2)
    } catch (error) {
      return text
    }
  }

  function loadDefaultData(code, callback) {
    if (runtime.defaultData[code]) {
      callback(runtime.defaultData[code], null)
      return
    }
    var token = ++runtime.dataLoadToken
    fetch('./component-data/' + encodeURIComponent(code), { cache: 'no-store' })
      .then(function (response) {
        if (!response.ok) throw new Error('HTTP ' + response.status)
        return response.json()
      })
      .then(function (json) {
        var record = { text: JSON.stringify(json, null, 2), parsed: json }
        runtime.defaultData[code] = record
        if (token !== runtime.dataLoadToken) return
        callback(record, null)
      })
      .catch(function (error) {
        if (token !== runtime.dataLoadToken) return
        callback(null, error)
      })
  }

  function fillDataEditor(code) {
    var textarea = byId('dcDataJson')
    if (!textarea) return
    var saved = runtime.configs[code]
    var override = saved && saved.dataOverride ? String(saved.dataOverride).trim() : ''
    var status = byId('dcDataStatus')

    if (override) {
      textarea.value = prettyJson(override)
      setDataStatus()
      return
    }

    textarea.value = ''
    if (status) status.textContent = '正在载入组件默认演示数据…'
    loadDefaultData(code, function (record, error) {
      if (runtime.activeCode !== code) return
      if (error || !record) {
        if (status) status.textContent = '默认数据载入失败（' + (error && error.message ? error.message : '未知错误') + '），可直接粘贴 JSON 后应用。'
        return
      }
      // 用户若已开始输入则不覆盖
      if (textarea.value.trim()) return
      textarea.value = record.text
      setDataStatus()
    })
  }

  function selectComponent(code) {
    runtime.activeCode = code
    runtime.dataLoadToken += 1
    renderTabs()
    fillForm(code)
    fillDataEditor(code)
    setMessage('')
  }

  /* ---------------- 操作：应用 / 恢复默认 / 导入导出 ---------------- */

  function handleApply() {
    var code = runtime.activeCode
    if (!code) return
    var cfg = {}

    cfg.apiBase = byId('dcApiBase').value.trim()
    cfg.token = byId('dcToken').value.trim()
    cfg.tokenParamKey = byId('dcTokenParamKey').value.trim() || DEFAULTS.tokenParamKey
    cfg.authHeader = byId('dcAuthHeader').value.trim() || DEFAULTS.authHeader
    cfg.authPrefix = byId('dcAuthPrefix').value.trim()

    var timeoutText = byId('dcTimeout').value.trim()
    var timeout = Number(timeoutText)
    if (!timeoutText || !isFinite(timeout) || timeout < 1000) {
      setMessage('请求超时必须为不小于 1000 的数字（毫秒）。', 'error')
      return
    }
    cfg.timeout = timeout

    var apiPathsText = byId('dcApiPaths').value.trim()
    if (apiPathsText) {
      try {
        var parsedPaths = JSON.parse(apiPathsText)
        if (!isPlainObject(parsedPaths)) throw new Error('必须为 JSON 对象')
        cfg.apiPaths = JSON.stringify(parsedPaths)
      } catch (error) {
        setMessage('子模块接口 JSON 格式错误：' + error.message, 'error')
        return
      }
    } else {
      cfg.apiPaths = ''
    }

    var dataText = byId('dcDataJson').value.trim()
    var override = ''
    if (dataText) {
      var parsedData
      try {
        parsedData = JSON.parse(dataText)
      } catch (error) {
        setMessage('面板数据 JSON 格式错误：' + error.message, 'error')
        return
      }
      if (!isPlainObject(parsedData)) {
        setMessage('面板数据必须为 JSON 对象（最外层为 { }）。', 'error')
        return
      }
      var def = runtime.defaultData[code]
      var canonical = JSON.stringify(parsedData)
      if (def && def.parsed && JSON.stringify(def.parsed) === canonical) {
        override = ''
      } else {
        override = canonical
      }
      if (override) byId('dcDataJson').value = JSON.stringify(parsedData, null, 2)
    }
    cfg.dataOverride = override

    runtime.configs[code] = cfg
    persistConfigs()

    var applied = applyConfigToInstance(code, cfg)
    renderTabs()
    setDataStatus()

    if (cfg.apiBase || cfg.apiPaths) {
      setMessage('已应用并保存：组件将从接口取数（请求失败时自动回退到' + (override ? '自定义数据' : '内置演示数据') + '）。', 'ok')
    } else if (override) {
      setMessage('已应用并保存：面板已改用自定义数据并重新渲染。', 'ok')
    } else {
      setMessage('已应用并保存：面板使用组件内置演示数据。', 'ok')
    }
    if (!applied) setMessage('已保存配置，但组件尚未加载完成，刷新页面后将自动生效。', 'ok')
  }

  function handleReset() {
    var code = runtime.activeCode
    if (!code) return
    delete runtime.configs[code]
    persistConfigs()
    var option = getOption(code)
    if (option) {
      FIELDS.forEach(function (key) {
        option[key] = DEFAULTS[key]
      })
    }
    renderTabs()
    selectComponent(code)
    setMessage('已恢复默认配置与内置演示数据。', 'ok')
  }

  function handleLoadDefaultData() {
    var code = runtime.activeCode
    if (!code) return
    loadDefaultData(code, function (record, error) {
      if (runtime.activeCode !== code) return
      if (error || !record) {
        setMessage('默认数据载入失败：' + (error && error.message ? error.message : '未知错误'), 'error')
        return
      }
      byId('dcDataJson').value = record.text
      setMessage('已载入组件默认演示数据，如需清除自定义覆盖请点击「应用配置」。', 'ok')
    })
  }

  function handleFormat() {
    var textarea = byId('dcDataJson')
    var text = textarea.value.trim()
    if (!text) return
    try {
      var parsed = JSON.parse(text)
      textarea.value = JSON.stringify(parsed, null, 2)
      setMessage('JSON 格式化完成。', 'ok')
    } catch (error) {
      setMessage('JSON 格式错误：' + error.message, 'error')
    }
  }

  function handleExport() {
    var payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      configs: runtime.configs
    }
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' })
    var url = URL.createObjectURL(blob)
    var link = document.createElement('a')
    link.href = url
    link.download = 'legal-cockpit-data-config.json'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    window.setTimeout(function () { URL.revokeObjectURL(url) }, 1000)
    setMessage('配置已导出为 JSON 文件。', 'ok')
  }

  function handleImportFile(file) {
    if (!file) return
    var reader = new FileReader()
    reader.onload = function () {
      try {
        var parsed = JSON.parse(String(reader.result || ''))
        var incoming = parsed && isPlainObject(parsed.configs) ? parsed.configs : parsed
        if (!isPlainObject(incoming)) throw new Error('文件内容必须为配置 JSON 对象')
        var importedCount = 0
        Object.keys(incoming).forEach(function (code) {
          var cfg = incoming[code]
          if (!isPlainObject(cfg)) return
          var clean = {}
          FIELDS.forEach(function (key) {
            if (Object.prototype.hasOwnProperty.call(cfg, key)) clean[key] = cfg[key]
          })
          runtime.configs[code] = clean
          applyConfigToInstance(code, clean)
          importedCount += 1
        })
        persistConfigs()
        renderTabs()
        selectComponent(runtime.activeCode)
        setMessage('已导入 ' + importedCount + ' 个组件的配置并应用。', 'ok')
      } catch (error) {
        setMessage('导入失败：' + error.message, 'error')
      }
    }
    reader.onerror = function () {
      setMessage('导入失败：无法读取所选文件。', 'error')
    }
    reader.readAsText(file, 'utf-8')
  }

  /* ---------------- 抽屉开关与事件绑定 ---------------- */

  function openDrawer() {
    var drawer = byId('dcDrawer')
    var mask = byId('dcMask')
    if (!drawer || !mask) return
    if (!runtime.activeCode && runtime.components.length) {
      runtime.activeCode = runtime.components[0].code
    }
    renderTabs()
    if (runtime.activeCode) selectComponent(runtime.activeCode)
    drawer.classList.add('open')
    mask.classList.add('open')
    drawer.setAttribute('aria-hidden', 'false')
  }

  function closeDrawer() {
    var drawer = byId('dcDrawer')
    var mask = byId('dcMask')
    if (!drawer || !mask) return
    drawer.classList.remove('open')
    mask.classList.remove('open')
    drawer.setAttribute('aria-hidden', 'true')
  }

  function bindEvents() {
    var openBtn = byId('openDataConfigBtn')
    if (openBtn) openBtn.addEventListener('click', openDrawer)
    var closeBtn = byId('dcCloseBtn')
    if (closeBtn) closeBtn.addEventListener('click', closeDrawer)
    var mask = byId('dcMask')
    if (mask) mask.addEventListener('click', closeDrawer)
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') closeDrawer()
    })

    var bindClick = function (id, handler) {
      var el = byId(id)
      if (el) el.addEventListener('click', handler)
    }
    bindClick('dcApplyBtn', handleApply)
    bindClick('dcResetBtn', handleReset)
    bindClick('dcLoadDefaultBtn', handleLoadDefaultData)
    bindClick('dcFormatBtn', handleFormat)
    bindClick('dcExportBtn', handleExport)

    var importBtn = byId('dcImportBtn')
    var importFile = byId('dcImportFile')
    if (importBtn && importFile) {
      importBtn.addEventListener('click', function () { importFile.click() })
      importFile.addEventListener('change', function () {
        var file = importFile.files && importFile.files[0]
        handleImportFile(file)
        importFile.value = ''
      })
    }
  }

  function init(options) {
    runtime.components = (options && options.components) || []
    runtime.getState = options && options.getState ? options.getState : null
    runtime.configs = loadConfigs()
    bindEvents()
  }

  window.LegalDataConfig = {
    init: init,
    applySavedConfig: applySavedConfig,
    open: openDrawer,
    close: closeDrawer,
    STORAGE_KEY: STORAGE_KEY
  }
})()
