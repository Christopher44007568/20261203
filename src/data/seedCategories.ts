import type { CategoryNode } from '../types/domain'

export const seedCategories: CategoryNode[] = [
  {
    id: 'cat.bio',
    name: '生物研究',
    parentId: null,
    nodeType: 'group',
    description: '生命科学相关样本的总分类层。',
    fieldSchema: [],
    attachmentPolicy: { maxCount: 12, allowedExtensions: ['pdf', 'png', 'jpg', 'jpeg', 'csv', 'xlsx'], maxSizeMb: 200 }
  },
  {
    id: 'cat.genomics',
    name: '基因组层',
    parentId: 'cat.bio',
    nodeType: 'layer',
    description: '测序、核酸和供体相关样本。',
    fieldSchema: [
      { key: 'sampleType', label: '样本类型', type: 'select', required: true, options: ['全血', '组织', '细胞悬液', '口腔拭子'] },
      { key: 'donorId', label: '供体编号', type: 'text', required: true, placeholder: 'D-2026-001' },
      { key: 'collectedAt', label: '采集日期', type: 'date', required: true },
      { key: 'concentrationNgUl', label: '浓度 (ng/µL)', type: 'number', required: true, min: 0, max: 10000 },
      { key: 'sequencingPlatform', label: '测序平台', type: 'select', options: ['NovaSeq X', 'PacBio Revio', 'Oxford Nanopore'] },
      { key: 'batchNo', label: '批次号', type: 'text' },
      { key: 'notes', label: '备注', type: 'textarea' }
    ],
    attachmentPolicy: {
      minCount: 0,
      maxCount: 4,
      allowedExtensions: ['pdf', 'fastq', 'fq', 'png', 'jpg', 'jpeg'],
      allowedMimePrefixes: ['application/pdf', 'text/', 'image/'],
      maxSizeMb: 500
    }
  },
  {
    id: 'cat.imaging',
    name: '影像层',
    parentId: 'cat.bio',
    nodeType: 'layer',
    description: '显微、电镜和医学影像样本。',
    fieldSchema: [
      { key: 'modality', label: '成像方式', type: 'select', required: true, options: ['显微成像', '共聚焦', '电镜', '荧光成像'] },
      { key: 'acquiredAt', label: '采集日期', type: 'date', required: true },
      { key: 'resolution', label: '分辨率', type: 'text', required: true, placeholder: '2048×2048' },
      { key: 'durationSec', label: '拍摄时长 (秒)', type: 'number', min: 0, max: 100000 },
      { key: 'stain', label: '染色剂', type: 'text' },
      { key: 'annotationLevel', label: '标注状态', type: 'select', options: ['未标注', '粗标注', '精标注'] }
    ],
    attachmentPolicy: {
      minCount: 1,
      maxCount: 8,
      allowedExtensions: ['png', 'jpg', 'jpeg', 'tif', 'tiff', 'dcm', 'pdf'],
      allowedMimePrefixes: ['image/', 'application/dicom', 'application/pdf'],
      maxSizeMb: 200
    }
  },
  {
    id: 'cat.protein',
    name: '蛋白层',
    parentId: 'cat.bio',
    nodeType: 'layer',
    description: '重组蛋白、抗体和纯化产物。',
    fieldSchema: [
      { key: 'proteinName', label: '蛋白名称', type: 'text', required: true },
      { key: 'uniprotId', label: 'UniProt 编号', type: 'text', pattern: '^[A-Z0-9]{6,10}$', placeholder: 'P12345' },
      { key: 'concentrationMgMl', label: '浓度 (mg/mL)', type: 'number', min: 0, max: 200 },
      { key: 'purityPercent', label: '纯度 (%)', type: 'number', required: true, min: 0, max: 100 },
      { key: 'buffer', label: '缓冲液', type: 'text' },
      { key: 'storageTempC', label: '保存温度 (°C)', type: 'number', min: -80, max: 4 }
    ],
    attachmentPolicy: {
      minCount: 0,
      maxCount: 3,
      allowedExtensions: ['pdf', 'csv', 'xlsx', 'png', 'jpg'],
      allowedMimePrefixes: ['application/pdf', 'text/csv', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'image/'],
      maxSizeMb: 100
    }
  },
  {
    id: 'cat.chem',
    name: '化学研究',
    parentId: null,
    nodeType: 'group',
    description: '化学试剂与环境监测样本。',
    fieldSchema: [],
    attachmentPolicy: { maxCount: 10, allowedExtensions: ['pdf', 'png', 'jpg', 'csv', 'xlsx'], maxSizeMb: 100 }
  },
  {
    id: 'cat.reagent',
    name: '试剂层',
    parentId: 'cat.chem',
    nodeType: 'layer',
    description: '化学品、标准品和实验试剂。',
    fieldSchema: [
      { key: 'chemicalName', label: '化学品名称', type: 'text', required: true },
      { key: 'casNumber', label: 'CAS 号', type: 'text', required: true, pattern: '^\\d{2,7}-\\d{2}-\\d$', placeholder: '67-64-1' },
      { key: 'concentrationPercent', label: '浓度 (%)', type: 'number', required: true, min: 0, max: 100 },
      { key: 'purityPercent', label: '纯度 (%)', type: 'number', min: 0, max: 100 },
      { key: 'expiryDate', label: '有效期至', type: 'date', required: true },
      { key: 'storageTempC', label: '储存温度 (°C)', type: 'number', min: -30, max: 30 }
    ],
    attachmentPolicy: {
      minCount: 1,
      maxCount: 2,
      allowedExtensions: ['pdf', 'png', 'jpg', 'jpeg'],
      allowedMimePrefixes: ['application/pdf', 'image/'],
      maxSizeMb: 20
    }
  },
  {
    id: 'cat.environment',
    name: '环境层',
    parentId: 'cat.chem',
    nodeType: 'layer',
    description: '水体、土壤和大气环境样本。',
    fieldSchema: [
      { key: 'siteName', label: '采样点位', type: 'text', required: true },
      { key: 'coordinates', label: '经纬度', type: 'text', required: true, pattern: '^-?\\d+(\\.\\d+)?,-?\\d+(\\.\\d+)?$', placeholder: '30.2741,120.1551' },
      { key: 'sampledAt', label: '采样日期', type: 'date', required: true },
      { key: 'ph', label: 'pH', type: 'number', min: 0, max: 14 },
      { key: 'temperatureC', label: '水温 (°C)', type: 'number', min: -20, max: 60 },
      { key: 'pollutant', label: '污染物类别', type: 'select', options: ['重金属', '有机物', '微塑料', '营养盐'] }
    ],
    attachmentPolicy: {
      minCount: 0,
      maxCount: 5,
      allowedExtensions: ['pdf', 'csv', 'xlsx', 'png', 'jpg'],
      allowedMimePrefixes: ['application/pdf', 'text/csv', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'image/'],
      maxSizeMb: 100
    }
  }
]
