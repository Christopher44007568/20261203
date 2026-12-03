import { useCallback, useLayoutEffect, useRef, useState } from "react";

export function useClippingAudit<T extends HTMLElement>(content: string) {
  const ref = useRef<T>(null);
  const [isClipped, setIsClipped] = useState(false);

  const measure = useCallback(() => {
    const element = ref.current;
    if (!element) return;

    const next =
      element.scrollWidth > element.clientWidth + 1 ||
      element.scrollHeight > element.clientHeight + 1;
    setIsClipped(next);
  }, []);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [content, measure]);

  return { ref, isClipped };
}
