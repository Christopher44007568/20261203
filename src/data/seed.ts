import type { AttachmentAsset, CategoryNode, ResearchSample } from '../types/domain'
import { seedAssets } from './seedAssets'
import { seedCategories } from './seedCategories'
import { seedSamplesPartOne } from './seedSamplesPartOne'
import { seedSamplesPartTwo } from './seedSamplesPartTwo'

export interface SeedData {
  categories: CategoryNode[]
  assets: AttachmentAsset[]
  samples: ResearchSample[]
}

export function createSeedData(): SeedData {
  return {
    categories: structuredClone(seedCategories),
    assets: structuredClone(seedAssets),
    samples: structuredClone([...seedSamplesPartOne, ...seedSamplesPartTwo])
  }
}

export const allTagSuggestions = [
  '基因组',
  '全血',
  '组织',
  '影像',
  '共聚焦',
  '电镜',
  '荧光',
  '蛋白',
  '化学',
  '试剂',
  '环境',
  '水质',
  '土壤',
  '重金属',
  '优先处理',
  '待复核',
  '待标注',
  '迁移残留'
]
