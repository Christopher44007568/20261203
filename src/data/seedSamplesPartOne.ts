import type { ResearchSample } from '../types/domain'

export const seedSamplesPartOne: ResearchSample[] = [
  {
    id: 'smp-001',
    code: 'SMP-2026-001',
    title: '全血基因组样本 A',
    categoryId: 'cat.genomics',
    tags: ['基因组', '全血', '优先处理'],
    fields: {
      sampleType: '全血',
      donorId: 'D-2026-014',
      collectedAt: '2026-11-18',
      concentrationNgUl: 86.4,
      sequencingPlatform: 'NovaSeq X',
      batchNo: 'B20261118-01',
      notes: 'EDTA 抗凝管，冷链到达。'
    },
    attachments: [
      { attachmentId: 'att-wgs-qc', name: 'SMP-001_WGS质检报告.pdf', mime: 'application/pdf', size: 248_320 },
      { attachmentId: 'att-smp001-fastq', name: 'SMP-2026-001_R1.fastq', mime: 'text/plain', size: 12_840_000 },
      { attachmentId: 'att-consent-d014', name: '供体知情同意书_D-2026-014.pdf', mime: 'application/pdf', size: 412_900 }
    ],
    createdAt: '2026-11-18T09:00:00+08:00',
    updatedAt: '2026-11-18T09:16:00+08:00'
  },
  {
    id: 'smp-002',
    code: 'SMP-2026-002',
    title: '组织基因组样本 B',
    categoryId: 'cat.genomics',
    tags: ['基因组', '组织'],
    fields: {
      sampleType: '组织',
      donorId: 'D-2026-021',
      collectedAt: '2026-11-19',
      concentrationNgUl: 122.8,
      sequencingPlatform: 'PacBio Revio',
      batchNo: 'B20261119-02',
      notes: '冷冻组织，干冰运输。'
    },
    attachments: [
      { attachmentId: 'att-tissue-qc', name: '组织样本测序 QC.pdf', mime: 'application/pdf', size: 186_400 }
    ],
    createdAt: '2026-11-19T10:00:00+08:00',
    updatedAt: '2026-11-19T10:06:00+08:00'
  },
  {
    id: 'smp-003',
    code: 'SMP-2026-003',
    title: '口腔拭子基因组样本 C',
    categoryId: 'cat.genomics',
    tags: ['基因组', '口腔拭子'],
    fields: {
      sampleType: '口腔拭子',
      donorId: 'D-2026-033',
      collectedAt: '2026-11-20',
      concentrationNgUl: 18.2,
      sequencingPlatform: 'Oxford Nanopore',
      batchNo: 'B20261120-03',
      notes: '浓度偏低，建议复测。'
    },
    attachments: [],
    createdAt: '2026-11-20T11:00:00+08:00',
    updatedAt: '2026-11-20T11:20:00+08:00'
  },
  {
    id: 'smp-004',
    code: 'SMP-2026-004',
    title: 'HeLa 细胞共聚焦影像',
    categoryId: 'cat.imaging',
    tags: ['影像', '共聚焦', '细胞'],
    fields: {
      modality: '共聚焦',
      acquiredAt: '2026-11-20',
      resolution: '2048×2048',
      durationSec: 420,
      stain: 'DAPI / FITC',
      annotationLevel: '精标注'
    },
    attachments: [
      { attachmentId: 'att-confocal-cell', name: 'cell_confocal_01.png', mime: 'image/png', size: 3_210_000 },
      { attachmentId: 'att-confocal-channel', name: 'channel_merge.tif', mime: 'image/tiff', size: 28_400_000 }
    ],
    createdAt: '2026-11-20T16:30:00+08:00',
    updatedAt: '2026-11-20T16:43:00+08:00'
  },
  {
    id: 'smp-005',
    code: 'SMP-2026-005',
    title: '肾脏切片电镜影像',
    categoryId: 'cat.imaging',
    tags: ['影像', '电镜', '病理'],
    fields: {
      modality: '电镜',
      acquiredAt: '2026-11-21',
      resolution: '4096×4096',
      durationSec: 95,
      stain: '醋酸铀染色',
      annotationLevel: '粗标注'
    },
    attachments: [
      { attachmentId: 'att-em-slice', name: 'em_slice_001.dcm', mime: 'application/dicom', size: 18_720_000 }
    ],
    createdAt: '2026-11-21T11:00:00+08:00',
    updatedAt: '2026-11-21T11:09:00+08:00'
  },
  {
    id: 'smp-006',
    code: 'SMP-2026-006',
    title: 'GFP 荧光时间序列',
    categoryId: 'cat.imaging',
    tags: ['影像', '荧光', '待标注'],
    fields: {
      modality: '荧光成像',
      acquiredAt: '2026-11-22',
      resolution: '1024×1024',
      durationSec: 600,
      stain: 'GFP',
      annotationLevel: '未标注'
    },
    attachments: [
      { attachmentId: 'att-fluoro-frame-1', name: 'fluoro_frame_001.png', mime: 'image/png', size: 2_140_000 },
      { attachmentId: 'att-fluoro-frame-2', name: 'fluoro_frame_002.png', mime: 'image/png', size: 2_080_000 }
    ],
    createdAt: '2026-11-22T08:20:00+08:00',
    updatedAt: '2026-11-22T08:32:00+08:00'
  }
]
