import type { ConfigType } from '@/package/index.d'
import {
  PackagesCategoryEnum,
  ChartFrameEnum,
  ChatCategoryEnum,
  ChatCategoryEnumName
} from '@/package/enums'

export const LegalKpiBoardConfig: ConfigType = {
  key: 'LegalKpiBoard',
  chartKey: 'VLegalKpiBoard',
  conKey: 'VCLegalKpiBoard',
  title: '法治核心KPI指标',
  category: ChatCategoryEnum.MORE,
  categoryName: ChatCategoryEnumName.MORE,
  package: PackagesCategoryEnum.CHARTS,
  chartFrame: ChartFrameEnum.COMMON,
  version: '1.0.0'
}
