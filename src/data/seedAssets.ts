import type { AttachmentAsset } from '../types/domain'

export const seedAssets: AttachmentAsset[] = [
  { id: 'att-wgs-qc', name: 'SMP-001_WGS质检报告.pdf', mime: 'application/pdf', size: 248_320, createdAt: '2026-11-18T09:12:00+08:00' },
  { id: 'att-smp001-fastq', name: 'SMP-2026-001_R1.fastq', mime: 'text/plain', size: 12_840_000, createdAt: '2026-11-18T09:15:00+08:00' },
  { id: 'att-consent-d014', name: '供体知情同意书_D-2026-014.pdf', mime: 'application/pdf', size: 412_900, createdAt: '2026-11-17T14:20:00+08:00' },
  { id: 'att-tissue-qc', name: '组织样本测序 QC.pdf', mime: 'application/pdf', size: 186_400, createdAt: '2026-11-19T10:05:00+08:00' },
  { id: 'att-confocal-cell', name: 'cell_confocal_01.png', mime: 'image/png', size: 3_210_000, createdAt: '2026-11-20T16:40:00+08:00' },
  { id: 'att-confocal-channel', name: 'channel_merge.tif', mime: 'image/tiff', size: 28_400_000, createdAt: '2026-11-20T16:42:00+08:00' },
  { id: 'att-em-slice', name: 'em_slice_001.dcm', mime: 'application/dicom', size: 18_720_000, createdAt: '2026-11-21T11:08:00+08:00' },
  { id: 'att-fluoro-frame-1', name: 'fluoro_frame_001.png', mime: 'image/png', size: 2_140_000, createdAt: '2026-11-22T08:30:00+08:00' },
  { id: 'att-fluoro-frame-2', name: 'fluoro_frame_002.png', mime: 'image/png', size: 2_080_000, createdAt: '2026-11-22T08:31:00+08:00' },
  { id: 'att-fluoro-meta', name: '时间序列元数据.csv', mime: 'text/csv', size: 18_400, createdAt: '2026-11-22T08:35:00+08:00' },
  { id: 'att-protein-assay', name: 'protein_purity_assay.csv', mime: 'text/csv', size: 12_600, createdAt: '2026-11-23T13:10:00+08:00' },
  { id: 'att-protein-coa', name: '重组蛋白_COA.pdf', mime: 'application/pdf', size: 326_000, createdAt: '2026-11-23T13:12:00+08:00' },
  { id: 'att-antibody-label', name: 'antibody_label.jpg', mime: 'image/jpeg', size: 842_000, createdAt: '2026-11-24T09:00:00+08:00' },
  { id: 'att-ethanol-msds', name: '乙醇_MSDS.pdf', mime: 'application/pdf', size: 1_240_000, createdAt: '2026-11-25T10:20:00+08:00' },
  { id: 'att-ethanol-label', name: '乙醇试剂标签.jpg', mime: 'image/jpeg', size: 690_000, createdAt: '2026-11-25T10:22:00+08:00' },
  { id: 'att-unknown-reagent', name: '未知试剂瓶标签.jpg', mime: 'image/jpeg', size: 910_000, createdAt: '2026-11-26T15:00:00+08:00' },
  { id: 'att-lake-map', name: '西湖采样点位图.png', mime: 'image/png', size: 4_820_000, createdAt: '2026-11-27T09:40:00+08:00' },
  { id: 'att-water-quality', name: '西湖水质检测.xlsx', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', size: 86_400, createdAt: '2026-11-27T10:02:00+08:00' },
  { id: 'att-soil-heavy-metal', name: '土壤重金属检测.csv', mime: 'text/csv', size: 24_800, createdAt: '2026-11-28T14:15:00+08:00' },
  { id: 'att-legacy-qc', name: '历史迁移质检报告.pdf', mime: 'application/pdf', size: 205_000, createdAt: '2026-10-02T10:00:00+08:00' }
]
