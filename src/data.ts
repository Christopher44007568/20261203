export type NoteTone = 'ochre' | 'coral' | 'sage' | 'slate' | 'rose' | 'sand';

export interface NoteItem {
  id: string;
  number: number;
  kind: string;
  kindEn: string;
  author: string;
  title: string;
  excerpt: string;
  date: string;
  tone: NoteTone;
  coverHeight: number;
  estimateHeight: number;
  expanded?: boolean;
}

const KINDS = [
  ['FIELD NOTE', 'FIELD NOTE'],
  ['TYPOGRAPHY', 'TYPOGRAPHY'],
  ['MATERIAL', 'MATERIAL'],
  ['MOVEMENT', 'MOVEMENT'],
  ['ARCHIVE', 'ARCHIVE'],
  ['OBSERVATION', 'OBSERVATION'],
  ['INTERVIEW', 'INTERVIEW'],
  ['COLOR STUDY', 'COLOR STUDY'],
] as const;

const AUTHORS = [
  '林见川', '许知远', '苏遥', '陈青', '顾南枝', '沈昀',
  '周野', '唐栖', '陆原', '夏回', '宋岚', '叶迟',
];

const TITLES = [
  '潮汐线以下', '旧城的风向', '光线折页', '无人知晓的花园',
  '午夜印刷间', '沿江慢行', '一页空白', '雨后的屋檐',
  '纸上的褶皱', '南方来信', '低饱和清晨', '退潮之后',
  '窗框里的海', '缓慢的蓝色', '街道的背面', '风经过走廊',
  '被记住的轮廓', '午后四点', '另一种尺度', '石头与回声',
  '空白处的重量', '漫游者手记', '未寄出的明信片', '北岸植物志',
];

const EXCERPTS = [
  '退潮之后，礁石留下一圈圈细密的纹路。我们沿着水线走，把那些短暂出现的形状记进本子里。',
  '老城区的窗框被海风磨得发亮。午后四点，光线从街角折进来，所有颜色都像被轻轻调低了一格。',
  '这组练习从一张空白纸开始：只保留必要的结构，让阴影、纸纹与空气自己完成剩下的画面。',
  '雨停以后，屋檐还在滴水。声音很慢，像一台旧机器在重新校准时间。',
  '沿着公路向北，风景逐渐失去名字。加油站、芦苇、远处的白色房子，构成一段没有注释的旅程。',
  '每一页都压着上一次留下的痕迹。重复不是回到原处，而是从更深的层次重新开始。',
  '这座花园没有入口牌。穿过低矮的砖墙，才发现所有的路径都绕着一棵老树生长。',
  '印刷机的滚筒每转一圈，纸张就多一层不均匀的墨色。那种误差后来成了工作里最迷人的部分。',
];

const TONES: NoteTone[] = ['ochre', 'coral', 'sage', 'slate', 'rose', 'sand'];

function mulberry32(seed: number): () => number {
  let value = seed;
  return () => {
    value += 0x6d2b79f5;
    let result = value;
    result = Math.imul(result ^ (result >>> 15), result | 1);
    result ^= result + Math.imul(result ^ (result >>> 7), result | 61);
    return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
  };
}

function makeNote(number: number, random: () => number, idPrefix = 'note'): NoteItem {
  const kind = KINDS[Math.floor(random() * KINDS.length)];
  const coverHeight = [152, 184, 216, 252][Math.floor(random() * 4)];
  const title = TITLES[(number - 1) % TITLES.length];
  const author = AUTHORS[(number * 3) % AUTHORS.length];
  const excerpt = EXCERPTS[(number * 5) % EXCERPTS.length];
  const month = ((number * 7) % 12) + 1;
  const day = ((number * 11) % 27) + 1;

  return {
    id: `${idPrefix}-${number}`,
    number,
    kind: kind[0],
    kindEn: kind[1],
    author,
    title,
    excerpt,
    date: `${month}.${day}`,
    tone: TONES[number % TONES.length],
    coverHeight,
    estimateHeight: coverHeight + 190,
  };
}

export function createNotes(count: number, offset = 0): NoteItem[] {
  const random = mulberry32(0x0f1e2d3c + offset);
  return Array.from({ length: count }, (_, index) =>
    makeNote(offset + index + 1, random),
  );
}

export function createInsertedNotes(
  serial: number,
  count: number,
  firstNumber: number,
): NoteItem[] {
  const seed = serial * 104729 + 9127;
  const random = mulberry32(seed);

  return Array.from({ length: count }, (_, index) => {
    const note = makeNote(firstNumber + index, random, `insert-${serial}`);
    return note;
  });
}

export const ALL_NOTES = createNotes(240);
