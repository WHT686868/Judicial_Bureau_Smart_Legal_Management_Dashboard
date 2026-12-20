<template>
  <ConfigPanel :optionData="optionData" />
</template>

<script setup lang="ts">
import ConfigPanel from '../../../shared/ConfigPanel.vue'

defineProps({
  optionData: {
    type: Object,
    required: true
  },
  newAttr: {
    type: Object,
    default: () => ({})
  }
})
</script>
