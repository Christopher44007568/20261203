export type Side = 'left' | 'right';

export type Priority = 'P0' | 'P1' | 'P2';

export interface Group {
  id: string;
  name: string;
  /** CSS color used for the group dot / accent. */
  color: string;
  order: number;
}

export interface Project {
  /** Globally unique stable id, e.g. PRJ-000001. */
  id: string;
  /** Human readable code, unique within a group. */
  code: string;
  name: string;
  groupId: string;
  owner: string;
  priority: Priority;
  /** ISO date string (yyyy-mm-dd). */
  updatedAt: string;
  /** Completion percentage 0-100. */
  progress: number;
  tags: string[];
}

export interface Dataset {
  groups: Group[];
  projects: Project[];
  seed: number;
  generatedAt: string;
}

export const SIDE_LABEL: Record<Side, string> = {
  left: '候选池',
  right: '已选项目',
};

export const OTHER_SIDE: Record<Side, Side> = {
  left: 'right',
  right: 'left',
};
