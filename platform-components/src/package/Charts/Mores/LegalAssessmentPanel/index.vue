<template>
  <div class="legal-cockpit-scope legal-component" ref="rootRef" :style="rootStyle"></div>
</template>

<script lang="ts">
export default {
  name: 'LegalAssessmentPanel',
  version: '1.0.0'
}
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import mockData from './data.json'
import '../../../shared/cockpit.css'
import { configureData, getOverview } from '../../../shared/api'
import { applyPanelOverrides, createCockpitContext } from '../../../shared/bridge'
import { disposeChartsInRoot } from '../../../shared/charts'
import { renderAssessment, openUnitProfile } from '../../../shared/assessment'

const props = defineProps({
  themeColor: {
    type: Object,
    default: () => ({})
  },
  chartConfig: {
    type: Object,
    default: () => ({})
  },
  useChartDataFetch: {
    type: Function,
    default: () => {}
  },
  globalParams: {
    type: Object,
    default: null
  },
  bus: {
    type: Object,
    default: null
  }
})

const emit = defineEmits(['finishedFn', 'clickUnit', 'clickAction', 'changeFilter'])

const rootRef = ref<HTMLElement | null>(null)
let ctx: any = null
let cleanup: any = null
let renderToken = 0
let prevOpenUnit: any = null

const option = computed(() => ((props.chartConfig as any) && (props.chartConfig as any).option) || {})
const rootStyle = computed(() => {
  const minHeight = Number(option.value.minHeight || 0)
  return minHeight > 0 ? { minHeight: `${minHeight}px` } : {}
})

async function renderPanel() {
  if (!rootRef.value) return
  const token = ++renderToken
  const opt = option.value
  ctx = createCockpitContext(props, emit as any)
  configureData(mockData as any, opt, ctx)

  if (typeof cleanup === 'function') {
    try { cleanup() } catch (error) { /* ignore */ }
    cleanup = null
  }

  rootRef.value.innerHTML = ''
  const section = document.createElement('section')
  section.className = 'panel legal-panel'
  rootRef.value.appendChild(section)

  try {
    const overview = await getOverview()
    if (token !== renderToken || !rootRef.value) return
    renderAssessment(section, overview, ctx)
    applyPanelOverrides(rootRef.value, opt)
  } catch (error) {
    console.error('[LegalAssessmentPanel] 渲染失败:', error)
    section.innerHTML = '<div class="empty-state">数据加载失败，请检查数据接口配置</div>'
  }
  emit('finishedFn')
}

onMounted(() => {
  prevOpenUnit = (window as any).__LEGAL_OPEN_UNIT__
  ;(window as any).__LEGAL_OPEN_UNIT__ = (name: string) => {
    if (ctx) openUnitProfile(name, ctx)
  }
  renderPanel()
})

onBeforeUnmount(() => {
  renderToken += 1
  if (typeof cleanup === 'function') {
    try { cleanup() } catch (error) { /* ignore */ }
    cleanup = null
  }
  if (rootRef.value) disposeChartsInRoot(rootRef.value)
  if ((window as any).__LEGAL_OPEN_UNIT__ && prevOpenUnit !== (window as any).__LEGAL_OPEN_UNIT__) {
    ;(window as any).__LEGAL_OPEN_UNIT__ = prevOpenUnit
  }
})

// 配置项监听：标题 / 标签实时生效
watch(
  () => [option.value.title, option.value.tag],
  () => applyPanelOverrides(rootRef.value, option.value)
)

// 数据源配置变化后重新渲染（接口地址 / Token 鉴权 / 子模块接口覆盖 / 面板数据覆盖 / 最小高度）
watch(
  () => [
    option.value.apiBase,
    option.value.token,
    option.value.tokenParamKey,
    option.value.authHeader,
    option.value.authPrefix,
    option.value.timeout,
    option.value.apiPaths,
    option.value.dataOverride,
    option.value.minHeight
  ],
  () => renderPanel()
)
</script>
