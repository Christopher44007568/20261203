export interface ResourceSummary {
  id: string
  number: string
  title: string
  englishTitle: string
  category: string
  excerpt: string
  accent: string
  glyph: string
  key: string
}

export const resources: readonly ResourceSummary[] = [
  {
    id: 'mist',
    number: '01',
    title: '雾线',
    englishTitle: 'The Mist Line',
    category: '海岸气象',
    excerpt: '追踪冷流与暖岸相遇时，一条每天重新绘制的白色边界。',
    accent: '#d95d39',
    glyph: '≈',
    key: '/resources/mist.json',
  },
  {
    id: 'basalt',
    number: '02',
    title: '玄武岩柱',
    englishTitle: 'Basalt Columns',
    category: '地质切片',
    excerpt: '六边形的冷却记忆，记录一次岩浆收缩留下的几何秩序。',
    accent: '#335c4a',
    glyph: '▥',
    key: '/resources/basalt.json',
  },
  {
    id: 'salt',
    number: '03',
    title: '盐湖星图',
    englishTitle: 'Salt Flat Atlas',
    category: '夜间地理',
    excerpt: '干涸湖床上，盐壳把星光折射成一张可步行的星图。',
    accent: '#b48a2c',
    glyph: '✦',
    key: '/resources/salt.json',
  },
  {
    id: 'tide',
    number: '04',
    title: '潮间计时器',
    englishTitle: 'Intertidal Clock',
    category: '潮汐生态',
    excerpt: '一天两次被海水改写的时间表，以及岩石缝里的居民。',
    accent: '#367a8a',
    glyph: '◒',
    key: '/resources/tide.json',
  },
  {
    id: 'moss',
    number: '05',
    title: '苔原微气候',
    englishTitle: 'Tundra Microclimate',
    category: '极地植物',
    excerpt: '一厘米高的森林，用自己的颜色调节脚下几度的温差。',
    accent: '#66733b',
    glyph: '❦',
    key: '/resources/moss.json',
  },
  {
    id: 'dune',
    number: '06',
    title: '沙丘迁移',
    englishTitle: 'Migrating Dunes',
    category: '风与地形',
    excerpt: '没有固定地址的丘陵，在季节风里缓慢地换一个经纬度。',
    accent: '#c0783e',
    glyph: '◢',
    key: '/resources/dune.json',
  },
  {
    id: 'glacier',
    number: '07',
    title: '冰川蓝',
    englishTitle: 'Glacier Blue',
    category: '冷冻档案',
    excerpt: '被压紧的每一层雪，都是一段可以读取的气候日志。',
    accent: '#4b6d85',
    glyph: '◈',
    key: '/resources/glacier.json',
  },
  {
    id: 'fern',
    number: '08',
    title: '蕨类延时',
    englishTitle: 'Fern Time-lapse',
    category: '森林微观',
    excerpt: '卷曲的幼叶在湿度合适时展开，像一场按需播放的慢镜。',
    accent: '#4e6a43',
    glyph: '⌁',
    key: '/resources/fern.json',
  },
  {
    id: 'aurora',
    number: '09',
    title: '极光低语',
    englishTitle: 'Aurora Whisper',
    category: '空间天气',
    excerpt: '太阳风撞击高层大气时，磁场把粒子翻译成可见的光。',
    accent: '#5c4d8a',
    glyph: '⌇',
    key: '/resources/aurora.json',
  },
]
