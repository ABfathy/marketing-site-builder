"use client";

import type { ReactNode } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Maximize2, Minus, Monitor, Smartphone, Tablet, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import styles from "./desktop-preview-canvas.module.css";

export type PreviewViewport = "desktop" | "tablet" | "mobile";

const VIEWPORTS: Record<PreviewViewport, { label: string; width: number }> = {
  desktop: { label: "Desktop", width: 1280 },
  tablet: { label: "Tablet", width: 768 },
  mobile: { label: "Mobile", width: 390 },
};

type DesktopPreviewCanvasProps = {
  children: ReactNode;
  viewport: PreviewViewport;
  onViewportChange: (viewport: PreviewViewport) => void;
};

export function DesktopPreviewCanvas({ children, viewport, onViewportChange }: DesktopPreviewCanvasProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [fitScale, setFitScale] = useState(0.72);
  const [zoom, setZoom] = useState<number | null>(null);
  const [height, setHeight] = useState(720);
  const frameWidth = VIEWPORTS[viewport].width;
  const scale = zoom ?? fitScale;

  useEffect(() => {
    const viewportElement = viewportRef.current;
    const contentElement = contentRef.current;
    if (!viewportElement || !contentElement) return;

    const update = () => {
      const availableWidth = Math.max(240, viewportElement.clientWidth - 48);
      const nextFitScale = Math.min(1, Math.max(0.56, availableWidth / frameWidth));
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
    const next = Math.min(100, Math.max(56, current + delta));
    setZoom(next / 100);
  }

  function fitToCanvas() {
    setZoom(null);
  }

  return (
    <div className={styles.shell} data-testid="editor-canvas">
      <div className={styles.toolbar} data-testid="canvas-toolbar">
        <div className={styles.viewportGroup} aria-label="Preview viewport">
          {(Object.keys(VIEWPORTS) as PreviewViewport[]).map((option) => {
            const Icon = { desktop: Monitor, tablet: Tablet, mobile: Smartphone }[option];
            return (
              <button key={option} type="button" className={`${styles.viewportButton} ${viewport === option ? styles.viewportButtonActive : ""}`} aria-pressed={viewport === option} onClick={() => onViewportChange(option)}>
                <Icon size={14} aria-hidden="true" />
                <span>{VIEWPORTS[option].label}</span>
              </button>
            );
          })}
        </div>
        <div className={styles.zoomGroup}>
          <button type="button" className={styles.iconButton} aria-label="Zoom out" onClick={() => changeZoom(-10)}><Minus size={14} /></button>
          <span className={styles.zoomValue} aria-live="polite">{percentage}</span>
          <button type="button" className={styles.iconButton} aria-label="Zoom in" onClick={() => changeZoom(10)}><Plus size={14} /></button>
          <Button type="button" variant="ghost" size="sm" onClick={fitToCanvas} className={styles.fitButton}><Maximize2 size={13} />Fit</Button>
          <span className={styles.viewportLabel}><ViewportIcon size={13} aria-hidden="true" />{frameWidth}px</span>
        </div>
      </div>
      <div ref={viewportRef} className={styles.viewport}>
        <div className={styles.canvasCaption}>Live draft canvas <span>Click a section to edit it</span></div>
        <div className={styles.frameSizer} style={{ width: frameWidth * scale, height }}>
          <div ref={contentRef} className={styles.frame} style={{ width: frameWidth, transform: `scale(${scale})` }}>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
