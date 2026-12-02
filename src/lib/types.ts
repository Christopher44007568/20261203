export interface CommentNode {
  id: string;
  parentId: string | null;
  author: string;
  content: string;
  createdAt: number;
  unread: boolean;
  children: CommentNode[];
}

export interface CommentDraft {
  text: string;
  selectionStart: number;
  selectionEnd: number;
  selectionDirection: 'forward' | 'backward' | 'none';
}

export interface FlatComment {
  node: CommentNode;
  depth: number;
  parentId: string | null;
}

export type DraftMap = Record<string, CommentDraft>;
