export type EditorSurface = 'rich-text' | 'code';

export type ClipboardSource =
  | 'clipboard-api'
  | 'paste-event'
  | 'text-fallback'
  | 'empty';

export interface ImageReference {
  src: string;
  alt: string;
  title?: string;
}

export interface TableData {
  caption?: string;
  headers: string[];
  rows: string[][];
  hasHeader: boolean;
}

export interface ClipboardContent {
  /** The original text/plain representation, when one was supplied. */
  rawText: string;
  /** Sanitized HTML. Never contains executable markup. */
  html: string;
  /** Human-readable text derived from the supplied content. */
  text: string;
  table?: TableData;
  images: ImageReference[];
  source: ClipboardSource;
  removed: string[];
  warnings: string[];
}

export interface ClipboardCapabilities {
  supported: boolean;
  read: boolean;
  write: boolean;
  imageRead: boolean;
  permission: 'granted' | 'denied' | 'prompt' | 'unavailable';
  reason?: string;
}

export interface PasteTarget {
  surface: EditorSurface;
  element: HTMLElement;
}

export interface FormattedPaste {
  surface: EditorSurface;
  html?: string;
  text: string;
  summary: string;
}

export interface PasteOutcome {
  formatted: FormattedPaste;
  source: ClipboardSource;
  degraded: boolean;
  message: string;
}

export interface ClipboardPayload {
  text: string;
  html?: string;
}

export interface ClipboardReadOptions {
  /** Allows the host application to account for an explicit permission UI. */
  permissionGranted?: boolean;
}

export interface AdapterOptions {
  document?: Document;
  navigator?: Navigator;
  permissionGranted?: () => boolean;
  createImageUrl?: (blob: Blob) => string;
}
