import type { ConfigType } from '@/package/index.d'
import {
  PackagesCategoryEnum,
  ChartFrameEnum,
  ChatCategoryEnum,
  ChatCategoryEnumName
} from '@/package/enums'

export const LegalMapPanelConfig: ConfigType = {
  key: 'LegalMapPanel',
  chartKey: 'VLegalMapPanel',
  conKey: 'VCLegalMapPanel',
  title: '全区法治运行态势',
  category: ChatCategoryEnum.MORE,
  categoryName: ChatCategoryEnumName.MORE,
  package: PackagesCategoryEnum.CHARTS,
  chartFrame: ChartFrameEnum.COMMON,
  version: '1.0.0'
}
