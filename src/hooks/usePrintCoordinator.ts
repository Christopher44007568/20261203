import { useCallback, useEffect, useRef, useState } from "react";
import {
  captureBrowserState,
  lockBodyScroll,
  restoreBrowserState,
  type BrowserSnapshot,
} from "../lib/browserState";

export function usePrintCoordinator() {
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [printNotice, setPrintNotice] = useState<string | null>(null);
  const previewSnapshot = useRef<BrowserSnapshot | null>(null);
  const printSnapshot = useRef<BrowserSnapshot | null>(null);
  const previewTrigger = useRef<HTMLElement | null>(null);
  const printInFlight = useRef(false);

  const openPreview = useCallback((trigger?: HTMLElement | null) => {
    if (document.body.classList.contains("preview-open")) return;

    previewSnapshot.current = captureBrowserState();
    previewTrigger.current = trigger ?? null;
    lockBodyScroll();
    document.body.classList.add("preview-open");
    setIsPreviewOpen(true);
  }, []);

  const closePreview = useCallback(() => {
    document.body.classList.remove("preview-open");
    setIsPreviewOpen(false);

    const snapshot = previewSnapshot.current ?? captureBrowserState();
    if (previewTrigger.current?.isConnected) {
      snapshot.activeElement = previewTrigger.current;
    }
    window.setTimeout(() => restoreBrowserState(snapshot), 0);
    previewSnapshot.current = null;
  }, []);

  const printNow = useCallback(() => {
    if (printInFlight.current) return;

    printSnapshot.current = captureBrowserState();
    printInFlight.current = true;
    document.documentElement.classList.add("is-printing");
    setPrintNotice("打印任务已打开；取消后将恢复当前视图。");

    window.setTimeout(() => {
      window.print();
    }, 30);
  }, []);

  useEffect(() => {
    const handleBeforePrint = () => {
      if (!printInFlight.current) {
        printSnapshot.current = captureBrowserState();
        printInFlight.current = true;
      }
      document.documentElement.classList.add("is-printing");
    };

    const handleAfterPrint = () => {
      document.documentElement.classList.remove("is-printing");
      printInFlight.current = false;
      const snapshot = printSnapshot.current;
      printSnapshot.current = null;
      window.setTimeout(() => restoreBrowserState(snapshot), 0);
      setPrintNotice("打印会话已结束，屏幕样式、滚动位置与焦点已恢复。");
    };

    window.addEventListener("beforeprint", handleBeforePrint);
    window.addEventListener("afterprint", handleAfterPrint);
    return () => {
      window.removeEventListener("beforeprint", handleBeforePrint);
      window.removeEventListener("afterprint", handleAfterPrint);
    };
  }, []);

  useEffect(() => {
    if (!printNotice) return;
    const timeout = window.setTimeout(() => setPrintNotice(null), 4200);
    return () => window.clearTimeout(timeout);
  }, [printNotice]);

  return {
    isPreviewOpen,
    printNotice,
    openPreview,
    closePreview,
    printNow,
  };
}
