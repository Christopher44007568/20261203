/**
 * 深拷贝纯数据。
 * 不使用 structuredClone：Svelte 5 的 $state 代理在部分环境
 * （含 jsdom）下不是可克隆的结构化克隆对象，JSON 序列化对本领域
 * 的纯数据（无函数 / 无循环引用）完全够用。
 */
export function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}
