import type { ConfigType } from '@/package/index.d'
import {
  PackagesCategoryEnum,
  ChartFrameEnum,
  ChatCategoryEnum,
  ChatCategoryEnumName
} from '@/package/enums'

export const LegalGovernancePanelConfig: ConfigType = {
  key: 'LegalGovernancePanel',
  chartKey: 'VLegalGovernancePanel',
  conKey: 'VCLegalGovernancePanel',
  title: '依法行政决策制度管理',
  category: ChatCategoryEnum.MORE,
  categoryName: ChatCategoryEnumName.MORE,
  package: PackagesCategoryEnum.CHARTS,
  chartFrame: ChartFrameEnum.COMMON,
  version: '1.0.0'
}
