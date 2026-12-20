import type { ConfigType } from '@/package/index.d'
import {
  PackagesCategoryEnum,
  ChartFrameEnum,
  ChatCategoryEnum,
  ChatCategoryEnumName
} from '@/package/enums'

export const LegalEnforcementPanelConfig: ConfigType = {
  key: 'LegalEnforcementPanel',
  chartKey: 'VLegalEnforcementPanel',
  conKey: 'VCLegalEnforcementPanel',
  title: '行政执法办案监督',
  category: ChatCategoryEnum.MORE,
  categoryName: ChatCategoryEnumName.MORE,
  package: PackagesCategoryEnum.CHARTS,
  chartFrame: ChartFrameEnum.COMMON,
  version: '1.0.0'
}
