"use client";

import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode } from "react";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Maximize2, Minus, Monitor, Ruler, Smartphone, Tablet, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PreviewViewport } from "@/lib/dashboard/editor/types";
import styles from "./desktop-preview-canvas.module.css";

const VIEWPORTS: Record<PreviewViewport, { label: string; width: number; height: number }> = {
  desktop: { label: "Desktop", width: 1280, height: 900 },
  tablet: { label: "Tablet", width: 768, height: 1024 },
  mobile: { label: "Mobile", width: 390, height: 844 },
};

type DesktopPreviewCanvasProps = {
  children: ReactNode;
  viewport: PreviewViewport;
  onViewportChange: (viewport: PreviewViewport) => void;
};

export const DesktopPreviewCanvas = memo(function DesktopPreviewCanvas({ children, viewport, onViewportChange }: DesktopPreviewCanvasProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [fitScale, setFitScale] = useState(0.72);
  const [zoom, setZoom] = useState<number | null>(null);
  const [height, setHeight] = useState(720);
  const [customWidth, setCustomWidth] = useState<number | null>(null);
  const frameWidth = customWidth ?? VIEWPORTS[viewport].width;
  const scale = zoom ?? fitScale;

  useEffect(() => {
    const viewportElement = viewportRef.current;
    const contentElement = contentRef.current;
    if (!viewportElement || !contentElement) return;

    const update = () => {
      const availableWidth = Math.max(240, viewportElement.clientWidth - 48);
      const nextFitScale = Math.min(1, Math.max(0.34, availableWidth / frameWidth));
      setFitScale(nextFitScale);
      setHeight(Math.max(620, contentElement.offsetHeight * (zoom ?? nextFitScale)));
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(viewportElement);
    observer.observe(contentElement);
    return () => observer.disconnect();
  }, [frameWidth, zoom]);

  const percentage = `${Math.round(scale * 100)}%`;
  const viewportIcon = useMemo(() => ({ desktop: Monitor, tablet: Tablet, mobile: Smartphone })[viewport], [viewport]);
  const ViewportIcon = viewportIcon;

  function changeZoom(delta: number) {
    const current = Math.round(scale * 100);
    const next = Math.min(100, Math.max(34, current + delta));
    setZoom(next / 100);
  }

  function fitToCanvas() {
    setZoom(null);
  }

  function selectViewport(option: PreviewViewport) {
    setCustomWidth(null);
    onViewportChange(option);
  }

  function resizeFromKeyboard(delta: number) {
    setCustomWidth(Math.min(1280, Math.max(320, Math.round((frameWidth + delta) / 8) * 8)));
  }

  function resizeFromPointer(event: ReactPointerEvent<HTMLButtonElement>) {
    const handle = event.currentTarget;
    handle.setPointerCapture(event.pointerId);
    const startWidth = frameWidth;
    const startX = event.clientX;
    const move = (moveEvent: globalThis.PointerEvent) => {
      setCustomWidth(Math.min(1280, Math.max(320, Math.round((startWidth + (moveEvent.clientX - startX) / scale) / 8) * 8)));
    };
    const end = () => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", end);
      handle.removeEventListener("pointercancel", end);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", end);
    handle.addEventListener("pointercancel", end);
  }

  return (
    <div className={styles.shell} data-testid="editor-canvas">
      <div className={styles.toolbar} data-testid="canvas-toolbar">
        <div className={styles.viewportGroup} aria-label="Preview viewport">
          {(Object.keys(VIEWPORTS) as PreviewViewport[]).map((option) => {
            const Icon = { desktop: Monitor, tablet: Tablet, mobile: Smartphone }[option];
            return (
              <button key={option} type="button" className={`${styles.viewportButton} ${!customWidth && viewport === option ? styles.viewportButtonActive : ""}`} aria-pressed={!customWidth && viewport === option} onClick={() => selectViewport(option)}>
                <Icon size={14} aria-hidden="true" />
                <span>{VIEWPORTS[option].label}</span>
              </button>
            );
          })}
          <button type="button" className={`${styles.viewportButton} ${customWidth ? styles.viewportButtonActive : ""}`} aria-pressed={Boolean(customWidth)} onClick={() => setCustomWidth(frameWidth)}>
            <Ruler size={14} aria-hidden="true" />
            <span>Custom</span>
          </button>
        </div>
        <div className={styles.zoomGroup}>
          <button type="button" className={styles.iconButton} aria-label="Zoom out" onClick={() => changeZoom(-10)}><Minus size={14} aria-hidden="true" /></button>
          <span className={styles.zoomValue} aria-live="polite">{percentage}</span>
          <button type="button" className={styles.iconButton} aria-label="Zoom in" onClick={() => changeZoom(10)}><Plus size={14} aria-hidden="true" /></button>
          <Button type="button" variant="ghost" size="sm" onClick={fitToCanvas} className={styles.fitButton}><Maximize2 size={13} aria-hidden="true" />Fit</Button>
          {customWidth ? <label className={styles.widthControl}><span>Width</span><input type="range" min="320" max="1280" step="8" value={customWidth} onChange={(event) => setCustomWidth(Number(event.target.value))} aria-label="Custom preview width" /></label> : null}
          <span className={styles.viewportLabel}><ViewportIcon size={13} aria-hidden="true" />{frameWidth}px</span>
        </div>
      </div>
      <div ref={viewportRef} className={styles.viewport}>
        <div className={styles.canvasCaption}>Live draft canvas <span>Click a section to edit it</span></div>
        <div className={styles.frameSizer} style={{ width: frameWidth * scale, height }}>
          <div
            ref={contentRef}
            className={styles.frame}
            data-editor-frame-width={frameWidth}
            data-editor-frame-height={VIEWPORTS[viewport].height}
            data-editor-frame-viewport={customWidth ? "custom" : viewport}
            style={{ width: frameWidth, transform: `scale(${scale})`, "--site-viewport-height": `${VIEWPORTS[viewport].height}px` } as CSSProperties}
          >
            {children}
          </div>
          <button
            type="button"
            data-editor-control="true"
            className={styles.resizeHandle}
            aria-label="Resize preview width"
            onPointerDown={resizeFromPointer}
            onKeyDown={(event) => {
              if (event.key === "ArrowLeft") resizeFromKeyboard(-16);
              if (event.key === "ArrowRight") resizeFromKeyboard(16);
            }}
          />
        </div>
      </div>
    </div>
  );
});
