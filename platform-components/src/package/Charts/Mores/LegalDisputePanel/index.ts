import type { ConfigType } from '@/package/index.d'
import {
  PackagesCategoryEnum,
  ChartFrameEnum,
  ChatCategoryEnum,
  ChatCategoryEnumName
} from '@/package/enums'

export const LegalDisputePanelConfig: ConfigType = {
  key: 'LegalDisputePanel',
  chartKey: 'VLegalDisputePanel',
  conKey: 'VCLegalDisputePanel',
  title: '矛盾纠纷多元化解',
  category: ChatCategoryEnum.MORE,
  categoryName: ChatCategoryEnumName.MORE,
  package: PackagesCategoryEnum.CHARTS,
  chartFrame: ChartFrameEnum.COMMON,
  version: '1.0.0'
}
