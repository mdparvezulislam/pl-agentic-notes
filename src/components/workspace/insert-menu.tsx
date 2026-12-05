"use client";

import { useState } from "react";
import {
  CheckListIcon,
  CodeIcon,
  FlowConnectionIcon,
  Link01Icon,
  ListIcon,
  ListViewIcon,
  MathIcon,
  Table01Icon,
} from "@hugeicons/core-free-icons";
import { MenuItem, MenuLabel, MenuPanel } from "@/components/workspace/menu-panel";

export type InsertKind =
  | "table"
  | "link"
  | "code"
  | "equation"
  | "diagram"
  | "bullet"
  | "ordered"
  | "checklist";

interface InsertMenuProps {
  open: boolean;
  onClose: () => void;
  onInsert: (kind: InsertKind, url?: string) => void;
  align?: "left" | "right";
}

const INSERT_ITEMS: {
  kind: InsertKind;
  label: string;
  labelBn: string;
  icon: typeof Table01Icon;
}[] = [
  { kind: "table", label: "Table", labelBn: "সারি ও কলামের টেবিল", icon: Table01Icon },
  { kind: "link", label: "Link / Video", labelBn: "লিংক কার্ড বা ভিডিও", icon: Link01Icon },
  { kind: "code", label: "Code Block", labelBn: "কোড ব্লক", icon: CodeIcon },
  { kind: "equation", label: "Equation (KaTeX)", labelBn: "গণিতের সমীকরণ", icon: MathIcon },
  { kind: "diagram", label: "Diagram / Flowchart", labelBn: "ডায়াগ্রাম ও ফ্লোচার্ট", icon: FlowConnectionIcon },
  { kind: "bullet", label: "Bullet List", labelBn: "বুলেট তালিকা", icon: ListViewIcon },
  { kind: "ordered", label: "Ordered List", labelBn: "ক্রমিক তালিকা", icon: ListIcon },
  { kind: "checklist", label: "Checklist", labelBn: "চেকলিস্ট", icon: CheckListIcon },
];

export function InsertMenu({ open, onClose, onInsert, align = "right" }: InsertMenuProps) {
  const [linkMode, setLinkMode] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [error, setError] = useState<string | null>(null);

  function reset() {
    setLinkMode(false);
    setLinkUrl("");
    setError(null);
  }

  function handleClose() {
    reset();
    onClose();
  }

  function submitLink() {
    const value = linkUrl.trim();
    if (!value) {
      setError("একটি লিংক দিন।");
      return;
    }
    try {
      new URL(value);
    } catch {
      setError("লিংকটি সঠিক নয় (https:// দিয়ে শুরু করুন)।");
      return;
    }
    onInsert("link", value);
    handleClose();
  }

  return (
    <MenuPanel open={open} onClose={handleClose} align={align} label="Insert block" className="w-64">
      {linkMode ? (
        <form
          className="space-y-2 p-1"
          onSubmit={(event) => {
            event.preventDefault();
            submitLink();
          }}
        >
          <label htmlFor="insert-link-url" className="block text-xs font-medium text-ink">
            Link / YouTube / Vimeo
          </label>
          <input
            id="insert-link-url"
            type="url"
            autoFocus
            value={linkUrl}
            onChange={(event) => {
              setLinkUrl(event.target.value);
              setError(null);
            }}
            placeholder="https://youtube.com/watch?v=..."
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "insert-link-error" : undefined}
            className="h-9 w-full rounded-[var(--radius-sm)] border border-line-strong bg-paper px-2 text-xs text-ink focus:border-accent focus:outline-none"
          />
          <p className="text-[11px] leading-relaxed text-muted" lang="bn">
            লিংক সেভ হবে এবং সাথে সাথেই প্রিভিউ কার্ড তৈরি হবে।
          </p>
          {error && (
            <p id="insert-link-error" className="text-[11px] text-danger" role="alert">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => {
                setLinkMode(false);
                setError(null);
              }}
              className="h-8 rounded-[var(--radius-sm)] border border-line px-2.5 text-xs font-medium text-ink-soft hover:bg-paper-deep"
            >
              Back
            </button>
            <button
              type="submit"
              className="h-8 rounded-[var(--radius-sm)] bg-accent px-3 text-xs font-medium text-white hover:opacity-95"
            >
              Add card
            </button>
          </div>
        </form>
      ) : (
        <>
          <MenuLabel>Insert block</MenuLabel>
          {INSERT_ITEMS.map((item) => (
            <MenuItem
              key={item.kind}
              icon={item.icon}
              onSelect={() => {
                if (item.kind === "link") {
                  setLinkMode(true);
                  return;
                }
                onInsert(item.kind);
                handleClose();
              }}
            >
              <span className="flex flex-col">
                <span>{item.label}</span>
                <span lang="bn" className="text-[10px] leading-snug text-muted">
                  {item.labelBn}
                </span>
              </span>
            </MenuItem>
          ))}
        </>
      )}
    </MenuPanel>
  );
}
