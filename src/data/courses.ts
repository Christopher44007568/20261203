export interface Course {
  id: string;
  code: string;
  name: string;
  credits: number;
  department: string;
  prereqIds: string[];
}

export const COURSES: Course[] = [
  { id: "cs101", code: "CS101", name: "程序设计基础", credits: 4, department: "计算机", prereqIds: [] },
  { id: "cs102", code: "CS102", name: "数据结构", credits: 4, department: "计算机", prereqIds: ["cs101"] },
  { id: "ma101", code: "MA101", name: "微积分 I", credits: 5, department: "数学", prereqIds: [] },
  { id: "ma102", code: "MA102", name: "微积分 II", credits: 5, department: "数学", prereqIds: ["ma101"] },
  { id: "ma201", code: "MA201", name: "线性代数", credits: 3, department: "数学", prereqIds: ["ma101"] },
  { id: "ma210", code: "MA210", name: "概率论", credits: 3, department: "数学", prereqIds: ["ma102"] },
  { id: "cs201", code: "CS201", name: "离散数学", credits: 3, department: "计算机", prereqIds: ["cs101", "ma101"] },
  { id: "cs210", code: "CS210", name: "算法设计与分析", credits: 4, department: "计算机", prereqIds: ["cs102", "cs201"] },
  { id: "cs220", code: "CS220", name: "计算机组成原理", credits: 4, department: "计算机", prereqIds: ["cs101"] },
  { id: "cs230", code: "CS230", name: "操作系统", credits: 4, department: "计算机", prereqIds: ["cs102", "cs220"] },
  { id: "cs240", code: "CS240", name: "数据库系统", credits: 3, department: "计算机", prereqIds: ["cs102"] },
  { id: "cs310", code: "CS310", name: "编译原理", credits: 4, department: "计算机", prereqIds: ["cs210", "cs220"] },
  { id: "cs320", code: "CS320", name: "计算机网络", credits: 3, department: "计算机", prereqIds: ["cs230"] },
  { id: "cs330", code: "CS330", name: "分布式系统", credits: 4, department: "计算机", prereqIds: ["cs230", "cs320"] },
  { id: "ai201", code: "AI201", name: "机器学习导论", credits: 4, department: "人工智能", prereqIds: ["cs102", "ma201", "ma210"] },
  { id: "ai301", code: "AI301", name: "深度学习", credits: 4, department: "人工智能", prereqIds: ["ai201", "cs210"] },
  { id: "ai310", code: "AI310", name: "自然语言处理", credits: 3, department: "人工智能", prereqIds: ["ai301"] },
  { id: "ai320", code: "AI320", name: "计算机视觉", credits: 3, department: "人工智能", prereqIds: ["ai301"] },
  { id: "ds201", code: "DS201", name: "数据挖掘", credits: 3, department: "数据科学", prereqIds: ["cs240", "ma210"] },
  { id: "ds301", code: "DS301", name: "大数据系统", credits: 4, department: "数据科学", prereqIds: ["cs330", "ds201"] },
  { id: "se301", code: "SE301", name: "软件工程", credits: 3, department: "计算机", prereqIds: ["cs210", "cs240"] },
  { id: "cs401", code: "CS401", name: "毕业设计", credits: 6, department: "计算机", prereqIds: ["cs310", "se301", "ai301"] },
];

export const courseById = new Map<string, Course>(COURSES.map((c) => [c.id, c]));

const dependentsCache = new Map<string, string[]>();

export function dependentsOf(id: string): string[] {
  if (dependentsCache.size === 0) {
    for (const c of COURSES) {
      for (const p of c.prereqIds) {
        const list = dependentsCache.get(p) ?? [];
        list.push(c.id);
        dependentsCache.set(p, list);
      }
    }
  }
  return dependentsCache.get(id) ?? [];
}
