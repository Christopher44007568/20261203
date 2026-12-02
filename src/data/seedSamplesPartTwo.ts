import type { ResearchSample } from '../types/domain'

export const seedSamplesPartTwo: ResearchSample[] = [
  {
    id: 'smp-007',
    code: 'SMP-2026-007',
    title: '重组人 IL-6 蛋白',
    categoryId: 'cat.protein',
    tags: ['蛋白', '重组表达', '纯化'],
    fields: {
      proteinName: '重组人 IL-6',
      uniprotId: 'P05231',
      concentrationMgMl: 12.5,
      purityPercent: 98.6,
      buffer: 'PBS pH 7.4',
      storageTempC: 4
    },
    attachments: [
      { attachmentId: 'att-protein-assay', name: 'protein_purity_assay.csv', mime: 'text/csv', size: 12_600 },
      { attachmentId: 'att-protein-coa', name: '重组蛋白_COA.pdf', mime: 'application/pdf', size: 326_000 }
    ],
    createdAt: '2026-11-23T13:00:00+08:00',
    updatedAt: '2026-11-23T13:13:00+08:00'
  },
  {
    id: 'smp-008',
    code: 'SMP-2026-008',
    title: '抗 CD20 单克隆抗体',
    categoryId: 'cat.protein',
    tags: ['蛋白', '抗体'],
    fields: {
      proteinName: '抗 CD20 单克隆抗体',
      uniprotId: 'P11809',
      concentrationMgMl: 4.2,
      purityPercent: 96.1,
      buffer: 'Tris-HCl pH 8.0',
      storageTempC: -20
    },
    attachments: [
      { attachmentId: 'att-antibody-label', name: 'antibody_label.jpg', mime: 'image/jpeg', size: 842_000 }
    ],
    createdAt: '2026-11-24T08:50:00+08:00',
    updatedAt: '2026-11-24T09:01:00+08:00'
  },
  {
    id: 'smp-009',
    code: 'SMP-2026-009',
    title: '无水乙醇试剂',
    categoryId: 'cat.reagent',
    tags: ['化学', '试剂', '易燃'],
    fields: {
      chemicalName: '无水乙醇',
      casNumber: '64-17-5',
      concentrationPercent: 99.7,
      purityPercent: 99.8,
      expiryDate: '2027-06-30',
      storageTempC: 25
    },
    attachments: [
      { attachmentId: 'att-ethanol-msds', name: '乙醇_MSDS.pdf', mime: 'application/pdf', size: 1_240_000 },
      { attachmentId: 'att-ethanol-label', name: '乙醇试剂标签.jpg', mime: 'image/jpeg', size: 690_000 }
    ],
    createdAt: '2026-11-25T10:10:00+08:00',
    updatedAt: '2026-11-25T10:23:00+08:00'
  },
  {
    id: 'smp-010',
    code: 'SMP-2026-010',
    title: '待复核化学试剂 X',
    categoryId: 'cat.reagent',
    tags: ['化学', '待复核'],
    fields: {
      chemicalName: '未知白色粉末',
      casNumber: '待确认',
      concentrationPercent: null,
      purityPercent: 90,
      expiryDate: '2026-02-01',
      storageTempC: 20
    },
    attachments: [
      { attachmentId: 'att-unknown-reagent', name: '未知试剂瓶标签.jpg', mime: 'image/jpeg', size: 910_000 }
    ],
    createdAt: '2026-11-26T14:50:00+08:00',
    updatedAt: '2026-11-26T15:01:00+08:00'
  },
  {
    id: 'smp-011',
    code: 'SMP-2026-011',
    title: '西湖断桥水质样本',
    categoryId: 'cat.environment',
    tags: ['环境', '水质', '西湖'],
    fields: {
      siteName: '西湖·断桥点位',
      coordinates: '30.2587,120.1487',
      sampledAt: '2026-11-27',
      ph: 7.2,
      temperatureC: 16.5,
      pollutant: '营养盐'
    },
    attachments: [
      { attachmentId: 'att-lake-map', name: '西湖采样点位图.png', mime: 'image/png', size: 4_820_000 },
      { attachmentId: 'att-water-quality', name: '西湖水质检测.xlsx', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', size: 86_400 }
    ],
    createdAt: '2026-11-27T09:30:00+08:00',
    updatedAt: '2026-11-27T10:03:00+08:00'
  },
  {
    id: 'smp-012',
    code: 'SMP-2026-012',
    title: '余杭农田土壤重金属样本',
    categoryId: 'cat.environment',
    tags: ['环境', '土壤', '重金属'],
    fields: {
      siteName: '余杭农田 S3',
      coordinates: '30.4123,119.9462',
      sampledAt: '2026-11-28',
      ph: 6.4,
      temperatureC: 12.1,
      pollutant: '重金属'
    },
    attachments: [
      { attachmentId: 'att-soil-heavy-metal', name: '土壤重金属检测.csv', mime: 'text/csv', size: 24_800 }
    ],
    createdAt: '2026-11-28T14:00:00+08:00',
    updatedAt: '2026-11-28T14:16:00+08:00'
  },
  {
    id: 'smp-013',
    code: 'SMP-2026-013',
    title: '跨层迁移残留样本',
    categoryId: 'cat.genomics',
    tags: ['迁移残留', '待处理', '历史数据'],
    fields: {
      sampleType: '组织',
      donorId: 'D-LEGACY-09',
      collectedAt: '2026-10-02',
      chemicalName: '丙酮',
      casNumber: '67-64-1',
      concentrationPercent: 99.5,
      purityPercent: 99.2
    },
    attachments: [
      { attachmentId: 'att-legacy-qc', name: '历史迁移质检报告.pdf', mime: 'application/pdf', size: 205_000 },
      { attachmentId: 'att-legacy-missing', name: '旧版实验记录.pdf', mime: 'application/pdf', size: 180_000 }
    ],
    createdAt: '2026-10-02T10:00:00+08:00',
    updatedAt: '2026-11-30T18:20:00+08:00'
  }
]
