<template>
  <div class="legal-config-panel">
    <div class="cfg-section">基础信息</div>
    <div class="cfg-row">
      <label>组件标题</label>
      <input v-model="optionData.title" type="text" placeholder="留空使用默认标题" />
    </div>
    <div class="cfg-row">
      <label>右上角标签</label>
      <input v-model="optionData.tag" type="text" placeholder="留空使用默认标签" />
    </div>

    <div class="cfg-section">数据来源</div>
    <div class="cfg-row">
      <label>数据接口地址</label>
      <input v-model="optionData.apiBase" type="text" placeholder="留空使用内置演示数据，如 http://127.0.0.1:3000" />
    </div>
    <div class="cfg-row">
      <label>鉴权 Token</label>
      <input v-model="optionData.token" type="password" autocomplete="new-password" placeholder="留空则从平台全局参数读取 Token" />
    </div>
    <div class="cfg-row">
      <label>Token 参数名</label>
      <input v-model="optionData.tokenParamKey" type="text" placeholder="默认 token（全局参数 globalParams 中的键名）" />
    </div>
    <div class="cfg-row">
      <label>鉴权请求头</label>
      <input v-model="optionData.authHeader" type="text" placeholder="默认 Authorization" />
    </div>
    <div class="cfg-row">
      <label>鉴权前缀</label>
      <input v-model="optionData.authPrefix" type="text" placeholder="默认 Bearer，留空表示直接携带 Token" />
    </div>
    <div class="cfg-row">
      <label>请求超时(ms)</label>
      <input v-model.number="optionData.timeout" type="number" min="1000" step="1000" placeholder="默认 12000" />
    </div>
    <div class="cfg-row cfg-row-top">
      <label>子模块接口</label>
      <textarea
        v-model="optionData.apiPaths"
        rows="3"
        spellcheck="false"
        placeholder='可选 JSON，覆盖各子模块接口地址，如 {"overview":"/api/overview","governance":"/api/governance","assessment.unit":"/api/assessment/unit"}'
      ></textarea>
    </div>

    <div class="cfg-section">布局</div>
    <div class="cfg-row">
      <label>容器最小高度</label>
      <input v-model.number="optionData.minHeight" type="number" min="80" step="10" />
    </div>

    <div class="cfg-tip">
      <p>1. 未填写「数据接口地址」和「子模块接口」时，组件使用内置 data.json 演示数据；请求失败也会自动回退演示数据。</p>
      <p>2. 鉴权规则：填写 Token 时按「鉴权请求头: 鉴权前缀 + Token」携带，例如 <b>Authorization: Bearer xxx</b>；未填写时从平台全局参数读取「Token 参数名」对应的值（可由基座或父页面注入）。</p>
      <p>3. 子模块接口支持占位符（如 <b>/api/governance?module={module}</b>）与完整绝对地址；未写占位符时自动追加 module / section / name / unitType / period 查询参数。</p>
      <p>4. 可覆盖的接口键：overview、governance、dispute、enforcement、assessment.ranking、assessment.unit、assessment.units、assessment.publicity、assessment.risk、assessment.rectification。</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'

const props = defineProps({
  optionData: {
    type: Object,
    required: true
  }
})

const DEFAULTS: Record<string, any> = {
  title: '',
  tag: '',
  apiBase: '',
  token: '',
  tokenParamKey: 'token',
  authHeader: 'Authorization',
  authPrefix: 'Bearer',
  timeout: 12000,
  apiPaths: '',
  dataOverride: '',
  minHeight: 0
}

onMounted(() => {
  // 兼容历史版本配置项：确保新增配置字段存在
  const option = props.optionData
  if (!option) return
  Object.keys(DEFAULTS).forEach((key) => {
    if (option[key] === undefined || option[key] === null) option[key] = DEFAULTS[key]
  })
})
</script>

<style scoped>
.legal-config-panel {
  padding: 12px 16px;
  color: #dcecff;
  font-size: 12px;
  font-family: "Microsoft YaHei", sans-serif;
}
.cfg-section {
  margin: 4px 0 10px;
  padding-left: 8px;
  border-left: 3px solid #46dcff;
  color: #9fdcff;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.5px;
}
.cfg-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
}
.cfg-row-top {
  align-items: flex-start;
}
.cfg-row label {
  flex: none;
  width: 86px;
  color: #9db9d6;
  font-size: 12px;
}
.cfg-row input,
.cfg-row textarea {
  flex: 1;
  min-width: 0;
  padding: 0 8px;
  border: 1px solid rgba(90, 160, 240, 0.35);
  border-radius: 3px;
  background: rgba(10, 34, 66, 0.65);
  color: #e6f5ff;
  font-size: 12px;
  outline: none;
  font-family: inherit;
}
.cfg-row input {
  height: 28px;
}
.cfg-row textarea {
  padding: 6px 8px;
  line-height: 1.55;
  resize: vertical;
  font-family: Consolas, "Microsoft YaHei", monospace;
}
.cfg-row input:focus,
.cfg-row textarea:focus {
  border-color: #4fd8ff;
}
.cfg-row input::placeholder,
.cfg-row textarea::placeholder {
  color: #567a9c;
}
.cfg-tip {
  margin-top: 12px;
  padding: 8px 10px;
  border: 1px solid rgba(70, 160, 255, 0.25);
  border-radius: 3px;
  background: rgba(40, 120, 220, 0.1);
  color: #8fb6d8;
  font-size: 11px;
  line-height: 1.7;
}
.cfg-tip p {
  margin: 0 0 4px;
}
.cfg-tip p:last-child {
  margin-bottom: 0;
}
.cfg-tip b {
  color: #bfe6ff;
  font-weight: 600;
}
</style>
