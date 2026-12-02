import type { RawComment } from './thread';

const minute = 60_000;
const base = Date.now() - 120 * minute;

export const seedComments: RawComment[] = [
  { id: 'c1', parentId: null, author: '林晚', content: '新版本的线程树在千条评论下滚动还流畅吗？想了解下虚拟化方案。', createdAt: base, unread: false },
  { id: 'c1-1', parentId: 'c1', author: '陈默', content: '超过 500 条会启用窗口渲染，折叠状态下只渲染节点头。', createdAt: base + 4 * minute, unread: true },
  { id: 'c1-1-1', parentId: 'c1-1', author: '苏晓', content: '那折叠后新来的回复怎么通知用户？', createdAt: base + 8 * minute, unread: true },
  { id: 'c1-1-1-1', parentId: 'c1-1-1', author: '陈默', content: '折叠节点头部会出现“N 条新回复”的徽标，展开后清除。', createdAt: base + 12 * minute, unread: true },
  { id: 'c1-1-1-2', parentId: 'c1-1-1', author: '赵一帆', content: '补充一下，未读筛选开启时这些节点也会保留在视图里。', createdAt: base + 15 * minute, unread: false },
  { id: 'c1-1-2', parentId: 'c1-1', author: '林晚', content: '明白了，草稿在折叠再展开后还在吗？', createdAt: base + 18 * minute, unread: false },
  { id: 'c1-1-2-1', parentId: 'c1-1-2', author: '苏晓', content: '在的，连光标位置和文本选区都会恢复。', createdAt: base + 22 * minute, unread: true },
  { id: 'c1-2', parentId: 'c1', author: '何舟', content: '我们这边更关心跳转父评论后的滚动定位是否准确。', createdAt: base + 26 * minute, unread: false },
  { id: 'c1-2-1', parentId: 'c1-2', author: '陈默', content: '会自动展开祖先链，再用 scrollIntoView 定位并高亮。', createdAt: base + 30 * minute, unread: false },
  { id: 'c2', parentId: null, author: '高宁', content: '建议未读筛选支持一键全部已读，评审场景用得很多。', createdAt: base + 35 * minute, unread: true },
  { id: 'c2-1', parentId: 'c2', author: '林晚', content: '+1，最好能记住每个线程的已读位置。', createdAt: base + 40 * minute, unread: false },
  { id: 'c2-1-1', parentId: 'c2-1', author: '高宁', content: '对，刷新页面之后状态能保留就更好了。', createdAt: base + 44 * minute, unread: true },
  { id: 'c3', parentId: null, author: '许诺', content: '移动端折叠按钮的热区建议不小于 32px，单手操作更舒服。', createdAt: base + 50 * minute, unread: false },
  { id: 'c3-1', parentId: 'c3', author: '何舟', content: '同意，另外层级缩进在小屏上最多保留 4 层，再深就压扁。', createdAt: base + 55 * minute, unread: true },
  { id: 'c3-1-1', parentId: 'c3-1', author: '许诺', content: '压扁后通过“跳转父评论”仍然能回到上下文。', createdAt: base + 60 * minute, unread: false },
  { id: 'c4', parentId: null, author: '孟琪', content: '这条是已经读完的旧讨论，用来验证未读筛选会把它隐藏。', createdAt: base + 70 * minute, unread: false },
  { id: 'c4-1', parentId: 'c4', author: '孟琪', content: '它的子评论也全部是已读状态。', createdAt: base + 72 * minute, unread: false },
];
