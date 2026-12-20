import * as config from './config'
import configVue from './config.vue'
import component from './index.vue'

const LegalGovernancePanel = {
  component,
  config,
  name: component.name,
  version: component.version,
  configVue
}

export { LegalGovernancePanel }
