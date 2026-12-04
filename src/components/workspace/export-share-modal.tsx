"use client";

import { useEffect, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon, Copy01Icon, Download04Icon, Loading03Icon } from "@hugeicons/core-free-icons";
import { toPng } from "html-to-image";
import { jsPDF } from "jspdf";
import JSZip from "jszip";
import { toast } from "sonner";
import { useNotebookDoc } from "@/store/use-notebook-doc";

interface ExportShareModalProps {
  open: boolean;
  onClose: () => void;
}

export function ExportShareModal({ open, onClose }: ExportShareModalProps) {
  const { notebookId, notebookTitle, pages, activePageId, setActivePage } = useNotebookDoc();
  const [tab, setTab] = useState<"share" | "export">("share");
  const [shareToken, setShareToken] = useState<string | null>(null);
  const [permission, setPermission] = useState<"private" | "view" | "edit">("private");
  const [inviteEmail, setInviteEmail] = useState("");
  const [invites, setInvites] = useState<{ id: string; invitedEmail: string; role: string }[]>([]);
  const [exportProgress, setExportProgress] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !notebookId) return;
    void fetch(`/api/notebooks/${notebookId}/share`)
      .then((r) => r.json())
      .then((d: { shareToken?: string | null; sharePermission?: "private" | "view" | "edit"; invites?: { id: string; invitedEmail: string; role: string }[] }) => {
        setShareToken(d.shareToken ?? null);
        setPermission(d.sharePermission ?? "private");
        setInvites(d.invites ?? []);
      })
      .catch(() => null);
  }, [open, notebookId]);

  if (!open) return null;

  const shareUrl =
    typeof window !== "undefined" && shareToken
      ? `${window.location.origin}/share/${shareToken}`
      : "";

  async function updatePermission(nextPerm: "private" | "view" | "edit") {
    setPermission(nextPerm);
    const res = await fetch(`/api/notebooks/${notebookId}/share`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sharePermission: nextPerm }),
    });
    const data = (await res.json()) as { shareToken?: string | null };
    if (res.ok) {
      setShareToken(data.shareToken ?? null);
      toast.success("শেয়ার সেটিংস আপডেট হয়েছে।");
    }
  }

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    const res = await fetch(`/api/notebooks/${notebookId}/share`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        inviteEmail: inviteEmail.trim(),
        inviteRole: permission === "edit" ? "edit" : "view",
      }),
    });
    const data = (await res.json()) as { invites?: { id: string; invitedEmail: string; role: string }[] };
    if (res.ok) {
      setInvites(data.invites ?? []);
      setInviteEmail("");
      toast.success("ইনভাইট পাঠানো হয়েছে!");
    }
  }

  async function captureActivePagePng(): Promise<string> {
    const el = document.getElementById("canvas-page-stage");
    if (!el) throw new Error("Canvas page element not found");
    return toPng(el, { pixelRatio: 2, cacheBust: true });
  }

  async function handleExportCurrentPng() {
    setExportProgress("Rendering PNG...");
    try {
      const dataUrl = await captureActivePagePng();
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = `${notebookTitle}-page.png`;
      a.click();
      toast.success("PNG ডাউনলোড হয়েছে!");
    } catch {
      toast.error("PNG এক্সপোর্ট করা যায়নি।");
    } finally {
      setExportProgress(null);
    }
  }

  async function handleExportPdf(allPages: boolean) {
    const originalPage = activePageId;
    try {
      const targetPages = allPages ? pages : pages.filter((p) => p.id === activePageId);
      const pdf = new jsPDF({ orientation: "portrait", unit: "px", format: [794, 1123] });

      for (let i = 0; i < targetPages.length; i++) {
        setExportProgress(`Exporting page ${i + 1} of ${targetPages.length}...`);
        if (allPages) {
          setActivePage(targetPages[i].id);
          await new Promise((r) => setTimeout(r, 120));
        }
        const img = await captureActivePagePng();
        if (i > 0) pdf.addPage([794, 1123], "portrait");
        pdf.addImage(img, "PNG", 0, 0, 794, 1123);
      }

      pdf.save(`${notebookTitle}${allPages ? "" : "-page"}.pdf`);
      toast.success("PDF এক্সপোর্ট সম্পন্ন হয়েছে!");
    } catch {
      toast.error("PDF এক্সপোর্ট করা যায়নি।");
    } finally {
      if (allPages && originalPage) setActivePage(originalPage);
      setExportProgress(null);
    }
  }

  async function handleExportZip() {
    const originalPage = activePageId;
    try {
      const zip = new JSZip();
      for (let i = 0; i < pages.length; i++) {
        setExportProgress(`Packaging page ${i + 1} of ${pages.length}...`);
        setActivePage(pages[i].id);
        await new Promise((r) => setTimeout(r, 120));
        const dataUrl = await captureActivePagePng();
        const base64 = dataUrl.split(",")[1];
        const num = String(i + 1).padStart(3, "0");
        zip.file(`page-${num}.png`, base64, { base64: true });
      }
      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${notebookTitle}-pages.zip`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("ZIP ফাইল ডাউনলোড হয়েছে!");
    } catch {
      toast.error("ZIP এক্সপোর্ট করা যায়নি।");
    } finally {
      if (originalPage) setActivePage(originalPage);
      setExportProgress(null);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Share and Export Notebook"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-[var(--radius-lg)] border border-line bg-surface shadow-lift">
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTab("share")}
              className={`rounded-[var(--radius-sm)] px-3 py-1.5 text-xs font-semibold ${
                tab === "share" ? "bg-accent text-white" : "text-ink-soft hover:bg-paper-deep"
              }`}
            >
              Share
            </button>
            <button
              type="button"
              onClick={() => setTab("export")}
              className={`rounded-[var(--radius-sm)] px-3 py-1.5 text-xs font-semibold ${
                tab === "export" ? "bg-accent text-white" : "text-ink-soft hover:bg-paper-deep"
              }`}
            >
              Export
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] text-ink-soft hover:bg-paper-deep"
          >
            <HugeiconsIcon icon={Cancel01Icon} size={18} />
          </button>
        </div>

        <div className="p-5">
          {tab === "share" ? (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-ink">Link Access</label>
                <div className="mt-1.5 grid grid-cols-3 gap-2">
                  {(
                    [
                      ["private", "Private"],
                      ["view", "Read Only"],
                      ["edit", "Editable"],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => void updatePermission(val)}
                      className={`rounded-[var(--radius-sm)] border py-2 text-xs font-medium ${
                        permission === val
                          ? "border-accent bg-accent-tint text-accent-ink"
                          : "border-line bg-paper text-ink-soft"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {permission !== "private" && shareUrl && (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={shareUrl}
                    aria-label="Shareable URL"
                    className="h-9 flex-1 rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-xs text-ink"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(shareUrl);
                      toast.success("লিংক কপি হয়েছে!");
                    }}
                    className="inline-flex h-9 items-center gap-1 rounded-[var(--radius-sm)] bg-accent px-3 text-xs font-medium text-white"
                  >
                    <HugeiconsIcon icon={Copy01Icon} size={14} />
                    <span>Copy</span>
                  </button>
                </div>
              )}

              <form onSubmit={handleInvite} className="flex gap-2 border-t border-line pt-4">
                <input
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="Invite by email..."
                  className="h-9 flex-1 rounded-[var(--radius-sm)] border border-line-strong bg-paper px-3 text-xs text-ink"
                />
                <button
                  type="submit"
                  className="h-9 rounded-[var(--radius-sm)] border border-line bg-surface px-3 text-xs font-medium text-ink hover:bg-paper-deep"
                >
                  Invite
                </button>
              </form>

              {invites.length > 0 && (
                <ul className="space-y-1 text-xs text-ink-soft">
                  {invites.map((inv) => (
                    <li key={inv.id} className="flex justify-between rounded bg-paper px-2.5 py-1.5">
                      <span>{inv.invitedEmail}</span>
                      <span className="capitalize text-muted">{inv.role}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {exportProgress ? (
                <div className="flex items-center justify-center gap-2 rounded-[var(--radius-md)] border border-line bg-paper py-8 text-sm text-ink">
                  <HugeiconsIcon icon={Loading03Icon} size={18} className="animate-spin text-accent" />
                  <span>{exportProgress}</span>
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => void handleExportPdf(true)}
                    className="flex w-full items-center justify-between rounded-[var(--radius-md)] border border-line bg-paper px-4 py-3 text-left text-sm font-medium text-ink hover:border-accent"
                  >
                    <span>Export Entire Notebook (PDF)</span>
                    <HugeiconsIcon icon={Download04Icon} size={17} />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleExportZip()}
                    className="flex w-full items-center justify-between rounded-[var(--radius-md)] border border-line bg-paper px-4 py-3 text-left text-sm font-medium text-ink hover:border-accent"
                  >
                    <span>Export All Pages as Images (ZIP)</span>
                    <HugeiconsIcon icon={Download04Icon} size={17} />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleExportPdf(false)}
                    className="flex w-full items-center justify-between rounded-[var(--radius-md)] border border-line bg-paper px-4 py-3 text-left text-sm font-medium text-ink hover:border-accent"
                  >
                    <span>Export Current Page (PDF)</span>
                    <HugeiconsIcon icon={Download04Icon} size={17} />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleExportCurrentPng()}
                    className="flex w-full items-center justify-between rounded-[var(--radius-md)] border border-line bg-paper px-4 py-3 text-left text-sm font-medium text-ink hover:border-accent"
                  >
                    <span>Export Current Page (PNG)</span>
                    <HugeiconsIcon icon={Download04Icon} size={17} />
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
