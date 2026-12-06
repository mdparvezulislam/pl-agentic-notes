"use client";

import { useRef, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Add01Icon, Cancel01Icon } from "@hugeicons/core-free-icons";
import type { ElementContent } from "@/lib/notebooks/elements";
import type { CanvasElement } from "@/store/use-notebook-doc";

interface DiagramBlockProps {
  el: CanvasElement;
  selected: boolean;
  onPatchContent: (content: ElementContent, recordHistory?: boolean) => void;
  onBeginEdit: () => void;
  onEndEdit: () => void;
  onResize?: (width: number, height: number) => void;
}

interface DiagramNode {
  id: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color?: string;
}

interface DiagramEdge {
  from: string;
  to: string;
  label?: string;
}

function hasBangla(value: string): boolean {
  return /[\u0980-\u09FF]/.test(value);
}

/** Computes a clean perimeter point on `from` facing `to` center. */
function edgeEndpoints(from: DiagramNode, to: DiagramNode) {
  const cx1 = from.x + from.width / 2;
  const cy1 = from.y + from.height / 2;
  const cx2 = to.x + to.width / 2;
  const cy2 = to.y + to.height / 2;
  const dx = cx2 - cx1;
  const dy = cy2 - cy1;

  if (Math.abs(dx) < 1 && Math.abs(dy) < 1) {
    return { x1: cx1, y1: cy1, x2: cx2, y2: cy2 };
  }

  const scaleFrom =
    Math.abs(dx) * from.height > Math.abs(dy) * from.width
      ? (from.width / 2) / Math.max(1, Math.abs(dx))
      : (from.height / 2) / Math.max(1, Math.abs(dy));

  const scaleTo =
    Math.abs(dx) * to.height > Math.abs(dy) * to.width
      ? (to.width / 2) / Math.max(1, Math.abs(dx))
      : (to.height / 2) / Math.max(1, Math.abs(dy));

  return {
    x1: cx1 + dx * scaleFrom,
    y1: cy1 + dy * scaleFrom,
    x2: cx2 - dx * scaleTo,
    y2: cy2 - dy * scaleTo,
  };
}

export function DiagramBlock({
  el,
  selected,
  onPatchContent,
  onBeginEdit,
  onEndEdit,
  onResize,
}: DiagramBlockProps) {
  const [connectingFromId, setConnectingFromId] = useState<string | null>(null);
  const nodeDragRef = useRef<{
    nodeId: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  if (el.content.kind !== "diagram") return null;
  const { title, nodes, edges } = el.content;

  function patchDiagram(
    next: { title?: string; nodes?: DiagramNode[]; edges?: DiagramEdge[] },
    recordHistory = true,
  ) {
    onPatchContent(
      {
        kind: "diagram",
        title: next.title !== undefined ? next.title : title,
        nodes: next.nodes ?? nodes,
        edges: next.edges ?? edges,
      },
      recordHistory,
    );
  }

  function handleAddNode() {
    const idx = nodes.length;
    const cols = 3;
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const nodeW = 156;
    const nodeH = 54;
    const gapX = 32;
    const gapY = 32;
    const x = 16 + col * (nodeW + gapX);
    const y = 16 + row * (nodeH + gapY);
    const newId = `node-${crypto.randomUUID().slice(0, 6)}`;
    const nextNodes = [
      ...nodes,
      { id: newId, label: `Node ${idx + 1}`, x, y, width: nodeW, height: nodeH },
    ];
    patchDiagram({ nodes: nextNodes }, true);

    const neededH = Math.max(el.height, y + nodeH + 64);
    const neededW = Math.max(el.width, x + nodeW + 32);
    if ((neededH > el.height || neededW > el.width) && onResize) {
      onResize(neededW, neededH);
    }
  }

  function handleAutoLayout() {
    const cols = 3;
    const nodeW = 156;
    const nodeH = 54;
    const gapX = 32;
    const gapY = 32;
    const nextNodes = nodes.map((n, idx) => ({
      ...n,
      x: 16 + (idx % cols) * (nodeW + gapX),
      y: 16 + Math.floor(idx / cols) * (nodeH + gapY),
      width: nodeW,
      height: nodeH,
    }));
    patchDiagram({ nodes: nextNodes }, true);
  }

  function handleNodeClickForConnect(targetId: string) {
    if (!connectingFromId) return;
    if (connectingFromId !== targetId) {
      const exists = edges.some((e) => e.from === connectingFromId && e.to === targetId);
      if (!exists) {
        patchDiagram({ edges: [...edges, { from: connectingFromId, to: targetId }] }, true);
      }
    }
    setConnectingFromId(null);
  }

  function handleNodePointerDown(event: React.PointerEvent, node: DiagramNode) {
    if (connectingFromId) {
      event.stopPropagation();
      handleNodeClickForConnect(node.id);
      return;
    }
    const target = event.target as HTMLElement;
    if (target.tagName === "TEXTAREA" || target.tagName === "BUTTON") return;
    event.stopPropagation();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    onBeginEdit();
    nodeDragRef.current = {
      nodeId: node.id,
      startClientX: event.clientX,
      startClientY: event.clientY,
      origX: node.x,
      origY: node.y,
      moved: false,
    };
  }

  function handleNodePointerMove(event: React.PointerEvent) {
    const drag = nodeDragRef.current;
    if (!drag) return;
    event.stopPropagation();
    const dx = event.clientX - drag.startClientX;
    const dy = event.clientY - drag.startClientY;
    if (!drag.moved && Math.hypot(dx, dy) < 3) return;
    drag.moved = true;
    const nextNodes = nodes.map((n) =>
      n.id === drag.nodeId
        ? {
            ...n,
            x: Math.max(4, Math.round(drag.origX + dx)),
            y: Math.max(4, Math.round(drag.origY + dy)),
          }
        : n,
    );
    patchDiagram({ nodes: nextNodes }, false);
  }

  function handleNodePointerUp(event: React.PointerEvent) {
    const drag = nodeDragRef.current;
    if (!drag) return;
    event.stopPropagation();
    nodeDragRef.current = null;
    onEndEdit();
  }

  return (
    <div className="flex h-full w-full flex-col overflow-hidden rounded-[var(--radius-md)] border border-ai/40 bg-surface p-2 shadow-sm">
      <div className="mb-1.5 flex items-center justify-between gap-2 border-b border-line/60 pb-1">
        <input
          data-no-drag="1"
          type="text"
          lang={hasBangla(title ?? "") ? "bn" : "en"}
          value={title ?? ""}
          onChange={(e) => patchDiagram({ title: e.target.value }, false)}
          onFocus={onBeginEdit}
          onBlur={onEndEdit}
          placeholder="ডায়াগ্রামের শিরোনাম…"
          aria-label="Diagram title"
          style={{
            fontFamily: hasBangla(title ?? "") ? "var(--font-bn)" : "var(--font-sans)",
          }}
          className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-ai placeholder:text-ai/50 focus:outline-none"
        />

        {selected && (
          <div data-editor-chrome="1" className="flex shrink-0 items-center gap-1">
            {connectingFromId ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setConnectingFromId(null);
                }}
                className="rounded bg-danger/10 px-1.5 py-0.5 text-[11px] font-medium text-danger"
              >
                Cancel connect
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleAddNode();
                  }}
                  className="inline-flex items-center gap-0.5 rounded bg-ai-tint px-1.5 py-0.5 text-[11px] font-semibold text-ai hover:opacity-90"
                >
                  <HugeiconsIcon icon={Add01Icon} size={11} />
                  Node
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleAutoLayout();
                  }}
                  className="rounded border border-line px-1.5 py-0.5 text-[11px] font-medium text-ink-soft hover:bg-paper-deep"
                >
                  Auto
                </button>
              </>
            )}
          </div>
        )}
      </div>

      <div className="relative min-h-0 flex-1 overflow-hidden">
        <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
          <defs>
            <marker
              id={`diag-arrow-${el.id}`}
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="var(--ai)" />
            </marker>
          </defs>
          {edges.map((edge, idx) => {
            const from = nodes.find((n) => n.id === edge.from);
            const to = nodes.find((n) => n.id === edge.to);
            if (!from || !to) return null;
            const { x1, y1, x2, y2 } = edgeEndpoints(from, to);
            const mx = (x1 + x2) / 2;
            const my = (y1 + y2) / 2;
            return (
              <g key={`${edge.from}-${edge.to}-${idx}`}>
                <line
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke="var(--ai)"
                  strokeWidth={1.8}
                  markerEnd={`url(#diag-arrow-${el.id})`}
                />
                {selected && (
                  <g
                    className="pointer-events-auto cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      patchDiagram({ edges: edges.filter((_, i) => i !== idx) }, true);
                    }}
                  >
                    <circle cx={mx} cy={my} r={8} fill="var(--surface)" stroke="var(--danger)" strokeWidth={1} />
                    <text x={mx} y={my + 3} textAnchor="middle" fontSize="10" fill="var(--danger)">
                      ×
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>

        {nodes.map((node) => {
          const isConnectingSource = connectingFromId === node.id;
          const isBn = hasBangla(node.label);
          return (
            <div
              key={node.id}
              data-no-drag="1"
              onPointerDown={(e) => handleNodePointerDown(e, node)}
              onPointerMove={handleNodePointerMove}
              onPointerUp={handleNodePointerUp}
              style={{
                left: node.x,
                top: node.y,
                width: node.width,
                height: node.height,
              }}
              className={`group absolute flex items-center justify-center rounded-[var(--radius-md)] border bg-ai-tint px-2 py-1 shadow-xs transition ${
                isConnectingSource
                  ? "border-accent ring-2 ring-accent/40"
                  : connectingFromId
                    ? "cursor-pointer border-ai hover:ring-2 hover:ring-ai/40"
                    : "cursor-grab border-ai active:cursor-grabbing"
              }`}
            >
              <textarea
                data-no-drag="1"
                rows={2}
                lang={isBn ? "bn" : "en"}
                value={node.label}
                onChange={(e) =>
                  patchDiagram(
                    {
                      nodes: nodes.map((n) =>
                        n.id === node.id ? { ...n, label: e.target.value } : n,
                      ),
                    },
                    false,
                  )
                }
                onFocus={onBeginEdit}
                onBlur={onEndEdit}
                aria-label={`Diagram node ${node.label}`}
                style={{
                  fontFamily: isBn ? "var(--font-bn)" : "var(--font-sans)",
                }}
                className="h-full w-full resize-none bg-transparent text-center text-[11px] font-semibold leading-snug text-ink focus:outline-none"
              />

              {selected && !connectingFromId && (
                <div
                  data-editor-chrome="1"
                  className="absolute -right-1 -top-2.5 hidden items-center gap-0.5 rounded-full border border-line bg-surface px-1 py-0.5 shadow-sm group-hover:flex"
                >
                  <button
                    type="button"
                    title="Connect to another node"
                    aria-label="Connect node"
                    onClick={(e) => {
                      e.stopPropagation();
                      setConnectingFromId(node.id);
                    }}
                    className="rounded px-1 text-[11px] font-bold text-ai hover:bg-ai-tint"
                  >
                    →
                  </button>
                  <button
                    type="button"
                    title="Delete node"
                    aria-label="Delete node"
                    onClick={(e) => {
                      e.stopPropagation();
                      patchDiagram(
                        {
                          nodes: nodes.filter((n) => n.id !== node.id),
                          edges: edges.filter((ed) => ed.from !== node.id && ed.to !== node.id),
                        },
                        true,
                      );
                    }}
                    className="rounded p-0.5 text-danger hover:bg-danger/10"
                  >
                    <HugeiconsIcon icon={Cancel01Icon} size={10} />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
