import type { ConfigType } from '@/package/index.d'
import {
  PackagesCategoryEnum,
  ChartFrameEnum,
  ChatCategoryEnum,
  ChatCategoryEnumName
} from '@/package/enums'

export const LegalAssessmentPanelConfig: ConfigType = {
  key: 'LegalAssessmentPanel',
  chartKey: 'VLegalAssessmentPanel',
  conKey: 'VCLegalAssessmentPanel',
  title: '法治效能考评晾晒',
  category: ChatCategoryEnum.MORE,
  categoryName: ChatCategoryEnumName.MORE,
  package: PackagesCategoryEnum.CHARTS,
  chartFrame: ChartFrameEnum.COMMON,
  version: '1.0.0'
}
