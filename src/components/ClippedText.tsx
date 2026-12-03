import type { ReactNode } from "react";
import { useClippingAudit } from "../hooks/useClippingAudit";

interface ClippedTextProps {
  children: ReactNode;
  text: string;
  className?: string;
  markClipping: boolean;
  singleLine?: boolean;
}

export function ClippedText({
  children,
  text,
  className = "",
  markClipping,
  singleLine = true,
}: ClippedTextProps) {
  const { ref, isClipped } = useClippingAudit<HTMLSpanElement>(text);
  const marked = markClipping && isClipped;

  return (
    <span
      ref={ref}
      className={`clipped-text ${singleLine ? "single-line" : ""} ${
        marked ? "is-clipped" : ""
      } ${className}`}
      title={marked ? `${text}（可能被截断）` : text}
      data-clipped={marked ? "true" : undefined}
    >
      {children}
      {marked && (
        <span className="clip-marker" aria-label="内容可能被截断" role="img">
          !
        </span>
      )}
    </span>
  );
}
