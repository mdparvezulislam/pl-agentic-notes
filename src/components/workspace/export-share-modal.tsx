"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Alert02Icon,
  Cancel01Icon,
  Copy01Icon,
  Download04Icon,
  File02Icon,
  Link01Icon,
  Loading03Icon,
  Mail01Icon,
  Share08Icon,
  Tick02Icon,
  UserAdd01Icon,
} from "@hugeicons/core-free-icons";
import { toast } from "sonner";
import { useNotebookDoc } from "@/store/use-notebook-doc";
import { PrintableNotebook } from "@/components/workspace/printable-notebook";
import {
  EXPORT_KIND_LABEL,
  exportProgressPercent,
  formatFileSize,
  getExportProfile,
  pageImageFileName,
  pagesZipFileName,
  pdfFileName,
  singlePageJpgFileName,
  singlePagePngFileName,
  type ExportKind,
  type ExportPreset,
} from "@/lib/notebooks/export-utils";
import type {
  CollaboratorRole,
  SharePermission,
} from "@/lib/notebooks/share-access";

const INVITE_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateInviteEmail(raw: string): { ok: true; value: string } | { ok: false; error: string } {
  const value = raw.trim();
  if (value.length < 3 || !INVITE_EMAIL_RE.test(value)) {
    return { ok: false, error: "Enter a valid email address." };
  }
  if (value.length > 254) return { ok: false, error: "Email address is too long." };
  return { ok: true, value };
}

export interface ExportShareModalProps {
  open: boolean;
  onClose: () => void;
}

interface Collaborator {
  id: string;
  email: string;
  role: CollaboratorRole;
  acceptedAt: string | null;
  invitedAt: string;
}

interface ShareSettingsResponse {
  shareToken: string | null;
  sharePermission: SharePermission;
  shareUrl: string | null;
  collaborators: Collaborator[];
  emailConfigured: boolean;
  emailSent?: boolean;
  emailError?: string | null;
  copyInviteLink?: boolean;
  inviteUrl?: string;
}

type ShareStatus = "loading" | "ready" | "forbidden" | "error";

interface ExportProgressState {
  kind: ExportKind;
  page: number;
  total: number;
  percent: number;
  label: string;
}

function isAbortError(err: unknown): boolean {
  return err instanceof DOMException && err.name === "AbortError";
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => window.requestAnimationFrame(() => resolve()));
}

async function waitForFrames(count: number): Promise<void> {
  for (let i = 0; i < count; i++) await nextFrame();
}

async function waitForImages(root: HTMLElement, timeoutMs = 2000): Promise<void> {
  const imgs = Array.from(root.querySelectorAll<HTMLImageElement>("img"));
  const pending = imgs.filter((img) => !img.complete);
  if (pending.length === 0) return;
  await Promise.race([
    Promise.all(
      pending.map(
        (img) =>
          new Promise<void>((resolve) => {
            const done = () => resolve();
            img.addEventListener("load", done, { once: true });
            img.addEventListener("error", done, { once: true });
          }),
      ),
    ),
    delay(timeoutMs),
  ]);
}

function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(",");
  if (commaIdx === -1) return 0;
  const base64 = dataUrl.slice(commaIdx + 1);
  return Math.round((base64.length * 3) / 4);
}

function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/** Works with today's single stage node and the canvas team's zoom layer. */
function findPageSurface(): HTMLElement | null {
  const marked = document.querySelector<HTMLElement>("[data-page-surface]");
  if (marked) return marked;
  return document.getElementById("canvas-page-stage");
}

function findZoomLayer(node: HTMLElement): HTMLElement | null {
  // The canvas team renders the scale on a dedicated wrapper so the page
  // surface itself stays at its natural 794×1123 size.
  const marked = node.closest<HTMLElement>("[data-zoom-layer]");
  if (marked) return marked;
  let current = node.parentElement;
  while (current && current !== document.body) {
    if (current.style.transform && current.style.transform !== "none") return current;
    current = current.parentElement;
  }
  return null;
}

async function copyToClipboard(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // fall through
  }
  try {
    const input = document.createElement("textarea");
    input.value = value;
    input.setAttribute("readonly", "");
    input.style.position = "fixed";
    input.style.opacity = "0";
    document.body.appendChild(input);
    input.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(input);
    return ok;
  } catch {
    return false;
  }
}

function triggerDownload(href: string, fileName: string, revoke = false) {
  const anchor = document.createElement("a");
  anchor.href = href;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  if (revoke) window.setTimeout(() => URL.revokeObjectURL(href), 1000);
}

export function ExportShareModal({ open, onClose }: ExportShareModalProps) {
  const { notebookId, notebookTitle, pages, elementsByPage, setActivePage } = useNotebookDoc();

  const [tab, setTab] = useState<"share" | "export">("share");

  // ── Share state ─────────────────────────────────────────────────────────
  const [shareStatus, setShareStatus] = useState<ShareStatus>("loading");
  const [shareError, setShareError] = useState<string | null>(null);
  const [shareToken, setShareToken] = useState<string | null>(null);
  const [permission, setPermission] = useState<SharePermission>("private");
  const [collaborators, setCollaborators] = useState<Collaborator[]>([]);
  const [emailConfigured, setEmailConfigured] = useState(false);
  const [permissionPending, setPermissionPending] = useState(false);
  const [lastPublicPermission, setLastPublicPermission] = useState<"view" | "edit">("view");
  const [copied, setCopied] = useState<"link" | "invite" | null>(null);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<CollaboratorRole>("view");
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [invitePending, setInvitePending] = useState(false);
  const [inviteNotice, setInviteNotice] = useState<{ url: string; emailSent: boolean } | null>(null);
  const [removingEmail, setRemovingEmail] = useState<string | null>(null);

  // ── Export state ────────────────────────────────────────────────────────
  const [exporting, setExporting] = useState<ExportProgressState | null>(null);
  const [exportPreset, setExportPreset] = useState<ExportPreset>("compact");
  const [lightPaperForPrint, setLightPaperForPrint] = useState(true);
  const [printingActive, setPrintingActive] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const shareUrl =
    shareToken !== null
      ? `${typeof window !== "undefined" ? window.location.origin : ""}/share/${shareToken}`
      : null;

  const applyShareResponse = useCallback((data: ShareSettingsResponse) => {
    setShareToken(data.shareToken);
    setPermission(data.sharePermission);
    setCollaborators(data.collaborators ?? []);
    setEmailConfigured(data.emailConfigured);
    if (data.sharePermission === "view" || data.sharePermission === "edit") {
      setLastPublicPermission(data.sharePermission);
    }
    setShareStatus("ready");
    setShareError(null);
  }, []);

  const loadShare = useCallback(async () => {
    if (!notebookId) return;
    setShareStatus("loading");
    setShareError(null);
    try {
      const response = await fetch(`/api/notebooks/${notebookId}/share`, {
        headers: { accept: "application/json" },
      });
      if (response.status === 401) {
        setShareStatus("error");
        setShareError("Please sign in again to manage sharing.");
        return;
      }
      if (response.status === 403 || response.status === 404) {
        setShareStatus("forbidden");
        return;
      }
      if (!response.ok) throw new Error(`Share settings failed (${response.status})`);
      applyShareResponse((await response.json()) as ShareSettingsResponse);
    } catch {
      setShareStatus("error");
      setShareError("Could not load sharing settings. Check your connection and retry.");
    }
  }, [applyShareResponse, notebookId]);

  useEffect(() => {
    if (!open) {
      setPrintingActive(false);
      return;
    }
    setTab("share");
    setInviteError(null);
    setInviteNotice(null);
    setCopied(null);
    void loadShare();
  }, [open, loadShare]);

  // Focus + Escape + focus trap.
  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    closeButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        if (abortRef.current) {
          abortRef.current.abort();
        } else {
          onCloseRef.current();
        }
        return;
      }
      if (event.key !== "Tab") return;
      const root = dialogRef.current;
      if (!root) return;
      const focusable = Array.from(
        root.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.offsetParent !== null);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      previouslyFocused?.focus?.();
    };
  }, [open]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  async function updatePermission(next: SharePermission) {
    if (!notebookId || permissionPending) return;
    setPermissionPending(true);
    const previous = permission;
    setPermission(next);
    if (next === "view" || next === "edit") setLastPublicPermission(next);
    try {
      const response = await fetch(`/api/notebooks/${notebookId}/share`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ permission: next }),
      });
      if (!response.ok) throw new Error("Failed to update link permission");
      applyShareResponse((await response.json()) as ShareSettingsResponse);
      if (next === "private") {
        toast.success("Public link turned off. / পাবলিক লিংক বন্ধ হয়েছে");
      } else {
        toast.success("Link permission updated. / লিংকের অনুমতি আপডেট হয়েছে");
      }
    } catch {
      setPermission(previous);
      toast.error("Could not update the link permission.");
    } finally {
      setPermissionPending(false);
    }
  }

  async function handleInvite(event: React.FormEvent) {
    event.preventDefault();
    if (!notebookId || invitePending) return;
    const parsed = validateInviteEmail(inviteEmail);
    if (!parsed.ok) {
      setInviteError(parsed.error);
      return;
    }
    setInviteError(null);
    setInvitePending(true);
    setInviteNotice(null);
    try {
      const response = await fetch(`/api/notebooks/${notebookId}/share`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emails: [parsed.value], role: inviteRole }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
        throw new Error(data?.error?.message ?? "Invite failed");
      }
      const data = (await response.json()) as ShareSettingsResponse;
      applyShareResponse(data);
      setInviteEmail("");
      const inviteUrl = data.inviteUrl ?? shareUrl ?? "";
      setInviteNotice({ url: inviteUrl, emailSent: Boolean(data.emailSent) });
      if (data.emailSent) {
        toast.success("Invite email sent. / ইনভাইট ইমেইল পাঠানো হয়েছে");
      } else {
        // No email provider configured (or the provider failed) — be honest and
        // let the owner copy the link instead of faking a delivery.
        toast("Invitation saved. Copy the invite link to share it.");
      }
    } catch (err) {
      setInviteError(err instanceof Error ? err.message : "Invite failed. Try again.");
    } finally {
      setInvitePending(false);
    }
  }

  async function removeCollaborator(email: string) {
    if (!notebookId || removingEmail) return;
    setRemovingEmail(email);
    try {
      const response = await fetch(
        `/api/notebooks/${notebookId}/share?email=${encodeURIComponent(email)}`,
        { method: "DELETE" },
      );
      if (!response.ok) throw new Error("Remove failed");
      applyShareResponse((await response.json()) as ShareSettingsResponse);
      toast.success("Collaborator removed. / সহযোগী সরানো হয়েছে");
    } catch {
      toast.error("Could not remove this collaborator.");
    } finally {
      setRemovingEmail(null);
    }
  }

  async function copy(tag: "link" | "invite", value: string | null) {
    if (!value) return;
    const ok = await copyToClipboard(value);
    if (!ok) {
      toast.error("Could not copy. Select the link and copy it manually.");
      return;
    }
    setCopied(tag);
    window.setTimeout(() => setCopied(null), 2000);
    toast.success(tag === "invite" ? "Invite link copied. / ইনভাইট লিংক কপি হয়েছে" : "Link copied. / লিংক কপি হয়েছে");
  }

  // ── Export ──────────────────────────────────────────────────────────────
  function captureScrollSnapshot() {
    const surface = findPageSurface();
    const scroller =
      surface?.closest<HTMLElement>("[data-canvas-scroller]") ?? surface?.parentElement ?? null;
    return {
      scrollX: window.scrollX,
      scrollY: window.scrollY,
      scroller,
      scrollerTop: scroller?.scrollTop ?? 0,
      scrollerLeft: scroller?.scrollLeft ?? 0,
    };
  }

  function restoreScrollSnapshot(snapshot: ReturnType<typeof captureScrollSnapshot>) {
    window.scrollTo(snapshot.scrollX, snapshot.scrollY);
    if (snapshot.scroller) {
      snapshot.scroller.scrollTop = snapshot.scrollerTop;
      snapshot.scroller.scrollLeft = snapshot.scrollerLeft;
    }
  }

  async function switchToPageAndSettle(
    targetPageId: string,
    signal: AbortSignal,
  ): Promise<HTMLElement> {
    if (useNotebookDoc.getState().activePageId !== targetPageId) {
      setActivePage(targetPageId);
    }
    const deadline = performance.now() + 3000;
    let node = findPageSurface();
    while (node?.dataset.pageId !== targetPageId && performance.now() < deadline) {
      if (signal.aborted) throw new DOMException("Export cancelled", "AbortError");
      await delay(25);
      node = findPageSurface();
    }
    if (!node || node.dataset.pageId !== targetPageId) {
      throw new Error("The page took too long to render. Try again.");
    }
    await waitForFrames(3);
    await waitForImages(node);
    await waitForFrames(1);
    return node;
  }

  /**
   * Capture a settled page surface at its natural 794×1123 size, independent
   * of workspace zoom, outputting an opaque JPEG (tiny A4 print PDF / JPG)
   * or lossless PNG depending on `outputFormat`.
   */
  async function capturePageDataUrl(
    node: HTMLElement,
    outputFormat: "jpeg" | "png",
    pixelRatio: number,
    quality: number,
    forceLightPaper: boolean,
    signal: AbortSignal,
  ): Promise<string> {
    const zoomLayer = findZoomLayer(node);
    const previousNodeTransform = node.style.transform;
    const previousNodeOrigin = node.style.transformOrigin;
    const previousZoomTransform = zoomLayer?.style.transform ?? null;

    if (zoomLayer) zoomLayer.style.transform = "none";
    node.style.transform = "none";
    document.body.classList.add("is-exporting");
    if (forceLightPaper) {
      document.body.dataset.lightPaper = "1";
    } else {
      delete document.body.dataset.lightPaper;
    }

    try {
      if (document.fonts && typeof document.fonts.ready?.then === "function") {
        await document.fonts.ready;
      }
      await waitForFrames(2);
      if (signal.aborted) throw new DOMException("Export cancelled", "AbortError");

      const computed = getComputedStyle(node);
      const rawBg =
        forceLightPaper
          ? "#ffffff"
          : computed.backgroundColor && computed.backgroundColor !== "rgba(0, 0, 0, 0)"
            ? computed.backgroundColor
            : cssVar("--surface") || cssVar("--canvas-paper") || "#fffdf8";

      const { toCanvas } = await import("html-to-image");
      const captured = await toCanvas(node, {
        pixelRatio,
        cacheBust: true,
        backgroundColor: rawBg,
        style: { transform: "none", transformOrigin: "top left", boxShadow: "none" },
        filter: (domNode: HTMLElement) => {
          if (!domNode?.hasAttribute) return true;
          if (domNode.hasAttribute("data-editor-chrome")) return false;
          if (domNode.hasAttribute("data-export-skip")) return false;
          return true;
        },
      });

      if (outputFormat === "png") {
        return captured.toDataURL("image/png");
      }

      // Composite onto an opaque paper canvas before JPEG encoding so semi-transparent
      // grid/borders never darken against an uninitialized alpha buffer.
      const opaque = document.createElement("canvas");
      opaque.width = captured.width;
      opaque.height = captured.height;
      const ctx = opaque.getContext("2d");
      if (!ctx) return captured.toDataURL("image/jpeg", quality);
      ctx.fillStyle = rawBg;
      ctx.fillRect(0, 0, opaque.width, opaque.height);
      ctx.drawImage(captured, 0, 0);
      return opaque.toDataURL("image/jpeg", quality);
    } finally {
      document.body.classList.remove("is-exporting");
      delete document.body.dataset.lightPaper;
      node.style.transform = previousNodeTransform;
      node.style.transformOrigin = previousNodeOrigin;
      if (zoomLayer) zoomLayer.style.transform = previousZoomTransform ?? "";
    }
  }

  async function buildPdf(images: string[], fileName: string): Promise<number> {
    const { jsPDF } = await import("jspdf");
    const pdf = new jsPDF({
      orientation: "portrait",
      unit: "pt",
      format: "a4",
      compress: true,
    });
    pdf.setProperties({
      title: notebookTitle || "Porjukti Agentic Notes",
      creator: "Porjukti Agentic Notes by Projukti Labs",
    });
    const width = pdf.internal.pageSize.getWidth();
    const height = pdf.internal.pageSize.getHeight();
    images.forEach((dataUrl, index) => {
      if (index > 0) pdf.addPage("a4", "portrait");
      const imgType = dataUrl.startsWith("data:image/png") ? "PNG" : "JPEG";
      pdf.addImage(dataUrl, imgType, 0, 0, width, height, undefined, "FAST");
    });
    const blob = pdf.output("blob");
    const objectUrl = URL.createObjectURL(blob);
    triggerDownload(objectUrl, fileName, true);
    return blob.size;
  }

  async function handlePrintA4() {
    if (exporting || pages.length === 0) return;
    setPrintingActive(true);
    try {
      if (document.fonts && typeof document.fonts.ready?.then === "function") {
        await document.fonts.ready;
      }
      await waitForFrames(3);
      const printRoot = document.getElementById("print-notebook-root");
      if (printRoot) await waitForImages(printRoot, 2500);
      await waitForFrames(1);

      const cleanup = () => {
        setPrintingActive(false);
      };
      // Wait for the browser's actual `afterprint` lifecycle rather than a
      // timer so Save-as-PDF and OS print previews keep the DOM intact until saved.
      window.addEventListener("afterprint", cleanup, { once: true });
      window.print();
    } catch {
      setPrintingActive(false);
      toast.error("Could not open A4 print preview.");
    }
  }

  async function runExport(kind: ExportKind) {
    if (exporting) return;
    if (pages.length === 0) {
      toast.error("This notebook has no pages to export.");
      return;
    }

    const orderedPages = [...pages].sort((a, b) => a.pageNumber - b.pageNumber);
    const isWholeNotebook = kind === "zip-png" || kind === "notebook-pdf";
    const originalPageId = useNotebookDoc.getState().activePageId;
    const currentPage =
      orderedPages.find((page) => page.id === originalPageId) ?? orderedPages[0];
    const targets = isWholeNotebook ? orderedPages : [currentPage];

    const profile = getExportProfile(exportPreset);
    const isPdfKind = kind === "current-pdf" || kind === "notebook-pdf";
    const captureFormat: "jpeg" | "png" =
      isPdfKind || profile.imageExt === "jpg" ? "jpeg" : "png";
    const captureQuality = isPdfKind ? profile.pdfJpegQuality : profile.imageQuality;

    const controller = new AbortController();
    abortRef.current = controller;
    const scrollSnapshot = captureScrollSnapshot();

    setExporting({
      kind,
      page: 0,
      total: targets.length,
      percent: 0,
      label: "Preparing A4 export… / এক্সপোর্ট প্রস্তুত হচ্ছে…",
    });

    const images: Array<{ pageNumber: number; dataUrl: string }> = [];
    const failedPages: number[] = [];

    try {
      for (let index = 0; index < targets.length; index++) {
        if (controller.signal.aborted) throw new DOMException("Export cancelled", "AbortError");
        const page = targets[index];
        setExporting({
          kind,
          page: index + 1,
          total: targets.length,
          percent: exportProgressPercent(index, targets.length),
          label: `Rendering page ${index + 1} of ${targets.length}…`,
        });

        try {
          const settledSurface = await switchToPageAndSettle(page.id, controller.signal);
          const dataUrl = await capturePageDataUrl(
            settledSurface,
            captureFormat,
            profile.pixelRatio,
            captureQuality,
            lightPaperForPrint,
            controller.signal,
          );
          images.push({ pageNumber: index + 1, dataUrl });
        } catch (err) {
          if (isAbortError(err)) throw err;
          failedPages.push(index + 1);
        }

        setExporting({
          kind,
          page: index + 1,
          total: targets.length,
          percent: exportProgressPercent(index + 1, targets.length),
          label: `Page ${index + 1} of ${targets.length} ready`,
        });
      }

      if (controller.signal.aborted) throw new DOMException("Export cancelled", "AbortError");
      if (images.length === 0) throw new Error("No page could be captured. Try again.");

      let fileName: string;
      let exportedBytes = 0;
      if (kind === "current-png") {
        fileName =
          captureFormat === "png"
            ? singlePagePngFileName(notebookTitle)
            : singlePageJpgFileName(notebookTitle);
        exportedBytes = estimateDataUrlBytes(images[0].dataUrl);
        triggerDownload(images[0].dataUrl, fileName);
      } else if (kind === "current-pdf") {
        fileName = pdfFileName(notebookTitle, "page");
        exportedBytes = await buildPdf([images[0].dataUrl], fileName);
      } else if (kind === "zip-png") {
        fileName = pagesZipFileName(notebookTitle);
        const JSZip = (await import("jszip")).default;
        const zip = new JSZip();
        images.forEach((image) => {
          const base64 = image.dataUrl.split(",")[1] ?? "";
          zip.file(pageImageFileName(image.pageNumber - 1, profile.imageExt), base64, {
            base64: true,
          });
        });
        const blob = await zip.generateAsync({
          type: "blob",
          compression: "DEFLATE",
          compressionOptions: { level: 9 },
        });
        exportedBytes = blob.size;
        const objectUrl = URL.createObjectURL(blob);
        triggerDownload(objectUrl, fileName, true);
      } else {
        fileName = pdfFileName(notebookTitle, "notebook");
        exportedBytes = await buildPdf(
          images.map((image) => image.dataUrl),
          fileName,
        );
      }

      const sizeNote = exportedBytes > 0 ? ` (${formatFileSize(exportedBytes)})` : "";
      if (failedPages.length > 0) {
        toast(
          `Saved ${fileName}${sizeNote}. Skipped page${failedPages.length > 1 ? "s" : ""} ${failedPages.join(", ")}.`,
        );
      } else {
        toast.success(`Saved ${fileName}${sizeNote}`);
      }
    } catch (err) {
      if (isAbortError(err)) {
        toast("Export cancelled. / এক্সপোর্ট বাতিল হয়েছে");
      } else {
        toast.error(err instanceof Error ? err.message : "Export failed. Try again.");
      }
    } finally {
      document.body.classList.remove("is-exporting");
      delete document.body.dataset.lightPaper;
      abortRef.current = null;
      setExporting(null);
      if (isWholeNotebook && originalPageId && useNotebookDoc.getState().activePageId !== originalPageId) {
        setActivePage(originalPageId);
      }
      restoreScrollSnapshot(scrollSnapshot);
      window.requestAnimationFrame(() => restoreScrollSnapshot(scrollSnapshot));
    }
  }

  if (!open) return null;

  const publicLinkOn = permission !== "private";
  const exportDisabled = exporting !== null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/45 p-0 sm:items-center sm:p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !exporting) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-share-title"
        className="sheet-up flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-[var(--radius-xl)] border border-line bg-surface pb-safe shadow-lift sm:rounded-[var(--radius-lg)] sm:pb-0"
      >
        <span
          aria-hidden="true"
          className="mx-auto mt-2.5 h-1 w-9 shrink-0 rounded-full bg-line-strong sm:hidden"
        />
        <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <h2 id="export-share-title" className="truncate text-sm font-semibold text-ink">
              Share &amp; export
            </h2>
            <p lang="bn" className="truncate text-xs text-muted">
              নোটবুক শেয়ার করুন বা এক্সপোর্ট করুন
            </p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={() => {
              if (exporting) abortRef.current?.abort();
              if (!exporting) onClose();
            }}
            aria-label="Close share and export dialog"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-ink-soft hover:bg-paper-deep focus-visible:outline-2 focus-visible:outline-accent sm:h-9 sm:w-9"
          >
            <HugeiconsIcon icon={Cancel01Icon} size={18} strokeWidth={1.8} />
          </button>
        </div>

        <div role="tablist" aria-label="Share or export" className="flex gap-1 border-b border-line px-3 py-2">
          {(
            [
              ["share", "Share", Share08Icon],
              ["export", "Export", Download04Icon],
            ] as const
          ).map(([value, label, icon]) => (
            <button
              key={value}
              type="button"
              role="tab"
              id={`share-export-tab-${value}`}
              aria-selected={tab === value}
              aria-controls={`share-export-panel-${value}`}
              disabled={exporting !== null && value !== "export"}
              onClick={() => setTab(value)}
              className={`inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50 ${
                tab === value ? "bg-accent text-white" : "text-ink-soft hover:bg-paper-deep"
              }`}
            >
              <HugeiconsIcon icon={icon} size={15} strokeWidth={1.8} />
              {label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-5">
          {tab === "share" ? (
            <div
              role="tabpanel"
              id="share-export-panel-share"
              aria-labelledby="share-export-tab-share"
              className="space-y-5"
            >
              {shareStatus === "loading" && (
                <div className="flex items-center justify-center gap-2 rounded-[var(--radius-md)] border border-line bg-paper py-10 text-sm text-ink-soft">
                  <HugeiconsIcon icon={Loading03Icon} size={18} className="animate-spin text-accent" />
                  <span>Loading sharing settings…</span>
                </div>
              )}

              {shareStatus === "forbidden" && (
                <div className="rounded-[var(--radius-md)] border border-line bg-paper p-4">
                  <p className="text-sm font-medium text-ink">Only the owner can change permissions.</p>
                  <p lang="bn" className="mt-1 text-xs text-ink-soft">
                    শুধুমাত্র নোটবুকের মালিক শেয়ার সেটিংস পরিবর্তন করতে পারবেন।
                  </p>
                </div>
              )}

              {shareStatus === "error" && (
                <div className="rounded-[var(--radius-md)] border border-danger/30 bg-danger/10 p-4">
                  <p className="text-sm font-medium text-danger">{shareError}</p>
                  <button
                    type="button"
                    onClick={() => void loadShare()}
                    className="mt-3 rounded-[var(--radius-sm)] border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-paper-deep"
                  >
                    Retry
                  </button>
                </div>
              )}

              {shareStatus === "ready" && (
                <>
                  <section aria-labelledby="share-link-heading" className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 id="share-link-heading" className="text-sm font-semibold text-ink">
                          Public link
                        </h3>
                        <p lang="bn" className="mt-0.5 text-xs text-ink-soft">
                          লিংক চালু করলে যে কেউ নোটবুকটি পড়তে পারবে।
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={publicLinkOn}
                        aria-label="Enable public share link"
                        disabled={permissionPending}
                        onClick={() => void updatePermission(publicLinkOn ? "private" : lastPublicPermission)}
                        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-60 ${
                          publicLinkOn ? "bg-accent" : "bg-line-strong"
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`inline-block transform rounded-full bg-surface shadow-sm transition-transform ${
                            publicLinkOn ? "translate-x-6" : "translate-x-1"
                          }`}
                          style={{ width: 18, height: 18 }}
                        />
                      </button>
                    </div>

                    <div>
                      <p className="text-xs font-medium text-ink">Link permission</p>
                      <div className="mt-1.5 grid grid-cols-2 gap-2" role="group" aria-label="Link permission">
                        {(
                          [
                            ["view", "Read only", "শুধু পড়া যাবে"],
                            ["edit", "Can edit", "সম্পাদনা করা যাবে"],
                          ] as const
                        ).map(([value, label, helper]) => (
                          <button
                            key={value}
                            type="button"
                            aria-pressed={permission === value}
                            disabled={!publicLinkOn || permissionPending}
                            onClick={() => void updatePermission(value)}
                            className={`rounded-[var(--radius-sm)] border px-3 py-2 text-left transition-colors disabled:opacity-50 ${
                              permission === value
                                ? "border-accent bg-accent-tint text-accent-ink"
                                : "border-line bg-paper text-ink-soft hover:bg-paper-deep"
                            }`}
                          >
                            <span className="block text-xs font-semibold">{label}</span>
                            <span lang="bn" className="mt-0.5 block text-[11px] opacity-80">
                              {helper}
                            </span>
                          </button>
                        ))}
                      </div>
                      {!publicLinkOn && (
                        <p className="mt-2 text-[11px] text-muted">
                          Turn the public link on to choose a permission.
                        </p>
                      )}
                    </div>

                    {publicLinkOn && shareUrl && (
                      <div className="flex items-center gap-2">
                        <input
                          type="url"
                          readOnly
                          value={shareUrl}
                          aria-label="Public share link"
                          onFocus={(event) => event.currentTarget.select()}
                          className="h-9 min-w-0 flex-1 rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-xs text-ink"
                        />
                        <button
                          type="button"
                          onClick={() => void copy("link", shareUrl)}
                          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[var(--radius-sm)] bg-accent px-3 text-xs font-semibold text-white hover:opacity-95"
                        >
                          <HugeiconsIcon icon={copied === "link" ? Tick02Icon : Copy01Icon} size={15} strokeWidth={1.8} />
                          {copied === "link" ? "Copied" : "Copy"}
                        </button>
                      </div>
                    )}
                    <span role="status" aria-live="polite" className="sr-only">
                      {copied === "link" ? "Share link copied" : ""}
                    </span>
                  </section>

                  <section aria-labelledby="invite-heading" className="space-y-3 border-t border-line pt-4">
                    <div>
                      <h3 id="invite-heading" className="text-sm font-semibold text-ink">
                        Invite by email
                      </h3>
                      <p lang="bn" className="mt-0.5 text-xs text-ink-soft">
                        ইমেইল দিয়ে সহযোগী যোগ করুন — তারা লগইন করলে সরাসরি অ্যাক্সেস পাবেন।
                      </p>
                    </div>

                    <form onSubmit={(event) => void handleInvite(event)} className="space-y-2" noValidate>
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <label htmlFor="invite-email" className="sr-only">
                          Email address
                        </label>
                        <input
                          id="invite-email"
                          type="email"
                          autoComplete="email"
                          value={inviteEmail}
                          onChange={(event) => {
                            setInviteEmail(event.target.value);
                            if (inviteError) setInviteError(null);
                          }}
                          placeholder="name@example.com"
                          aria-invalid={Boolean(inviteError)}
                          aria-describedby={inviteError ? "invite-email-error" : undefined}
                          className="h-11 min-w-0 flex-1 rounded-[var(--radius-sm)] border border-line-strong bg-paper px-3 text-base text-ink placeholder:text-muted focus:border-accent focus:outline-none sm:h-9 sm:text-xs"
                        />
                        <label htmlFor="invite-role" className="sr-only">
                          Invite role
                        </label>
                        <select
                          id="invite-role"
                          value={inviteRole}
                          onChange={(event) => setInviteRole(event.target.value as CollaboratorRole)}
                          className="h-11 rounded-[var(--radius-sm)] border border-line-strong bg-paper px-2.5 text-base text-ink focus:border-accent focus:outline-none sm:h-9 sm:px-2 sm:text-xs"
                        >
                          <option value="view">Can view</option>
                          <option value="edit">Can edit</option>
                        </select>
                        <button
                          type="submit"
                          disabled={invitePending || !inviteEmail.trim()}
                          className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-[var(--radius-sm)] bg-accent px-3 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60 sm:h-9"
                        >
                          <HugeiconsIcon
                            icon={invitePending ? Loading03Icon : UserAdd01Icon}
                            size={15}
                            strokeWidth={1.8}
                            className={invitePending ? "animate-spin" : undefined}
                          />
                          {invitePending ? "Inviting…" : "Invite"}
                        </button>
                      </div>
                      {inviteError && (
                        <p id="invite-email-error" role="alert" className="text-xs text-danger">
                          {inviteError}
                        </p>
                      )}
                    </form>

                    {inviteNotice && (
                      <div className="rounded-[var(--radius-sm)] border border-line bg-paper p-3">
                        <p className="text-xs font-medium text-ink">
                          {inviteNotice.emailSent
                            ? "Invite email sent."
                            : "Invite saved — email is not configured, so share this link manually."}
                        </p>
                        {!inviteNotice.emailSent && (
                          <div className="mt-2 flex items-center gap-2">
                            <input
                              type="url"
                              readOnly
                              value={inviteNotice.url}
                              aria-label="Invite link"
                              onFocus={(event) => event.currentTarget.select()}
                              className="h-8 min-w-0 flex-1 rounded-[var(--radius-sm)] border border-line bg-surface px-2 text-[11px] text-ink"
                            />
                            <button
                              type="button"
                              onClick={() => void copy("invite", inviteNotice.url)}
                              className="inline-flex h-8 items-center gap-1 rounded-[var(--radius-sm)] border border-line bg-surface px-2.5 text-[11px] font-medium text-ink hover:bg-paper-deep"
                            >
                              <HugeiconsIcon
                                icon={copied === "invite" ? Tick02Icon : Link01Icon}
                                size={14}
                                strokeWidth={1.8}
                              />
                              {copied === "invite" ? "Copied" : "Copy invite link"}
                            </button>
                          </div>
                        )}
                        {!emailConfigured && (
                          <p lang="bn" className="mt-2 text-[11px] text-muted">
                            ইমেইল সার্ভিস কনফিগার করা নেই — লিংকটি কপি করে নিজে পাঠান।
                          </p>
                        )}
                      </div>
                    )}
                  </section>

                  <section aria-labelledby="collaborators-heading" className="space-y-2 border-t border-line pt-4">
                    <h3 id="collaborators-heading" className="text-sm font-semibold text-ink">
                      People with access
                    </h3>
                    {collaborators.length === 0 ? (
                      <p lang="bn" className="rounded-[var(--radius-sm)] border border-dashed border-line bg-paper/60 px-3 py-4 text-center text-xs text-muted">
                        এখনো কাউকে আমন্ত্রণ জানানো হয়নি।
                      </p>
                    ) : (
                      <ul className="divide-y divide-line rounded-[var(--radius-sm)] border border-line">
                        {collaborators.map((collaborator) => (
                          <li
                            key={collaborator.id}
                            className="flex items-center justify-between gap-2 px-3 py-2"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-xs font-medium text-ink">{collaborator.email}</p>
                              <p className="text-[11px] text-muted">
                                {collaborator.role === "edit" ? "Can edit" : "Can view"} ·{" "}
                                {collaborator.acceptedAt ? "Accepted" : "Invited"}
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-1">
                              {shareUrl && (
                                <button
                                  type="button"
                                  aria-label={`Copy invite link for ${collaborator.email}`}
                                  onClick={() => void copy("invite", shareUrl)}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] text-ink-soft hover:bg-paper-deep"
                                >
                                  <HugeiconsIcon icon={Copy01Icon} size={15} strokeWidth={1.8} />
                                </button>
                              )}
                              <button
                                type="button"
                                aria-label={`Remove ${collaborator.email}`}
                                disabled={removingEmail === collaborator.email}
                                onClick={() => void removeCollaborator(collaborator.email)}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] text-danger hover:bg-danger/10 disabled:opacity-60"
                              >
                                <HugeiconsIcon icon={Cancel01Icon} size={15} strokeWidth={1.8} />
                              </button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>

                  <p className="flex items-start gap-2 rounded-[var(--radius-sm)] bg-paper-deep/60 px-3 py-2 text-[11px] text-muted">
                    <HugeiconsIcon icon={Alert02Icon} size={14} strokeWidth={1.8} className="mt-0.5 shrink-0" />
                    <span>
                      Only the owner can change permissions.
                      <span lang="bn" className="block">
                        শুধুমাত্র মালিক অনুমতি পরিবর্তন করতে পারবেন। লিংক নিষ্ক্রিয় করলে পুরনো লিংক আর কাজ করবে না।
                      </span>
                    </span>
                  </p>
                </>
              )}
            </div>
          ) : (
            <div
              role="tabpanel"
              id="share-export-panel-export"
              aria-labelledby="share-export-tab-export"
              className="space-y-3"
            >
              {/* Compact single-row quality + paper strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-line bg-paper px-3 py-2">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-ink">
                  <input
                    type="checkbox"
                    checked={lightPaperForPrint}
                    disabled={exportDisabled}
                    onChange={(event) => setLightPaperForPrint(event.target.checked)}
                    className="h-4 w-4 rounded accent-[var(--accent)]"
                  />
                  <span>White A4 paper</span>
                </label>
                <div
                  role="group"
                  aria-label="Export quality preset"
                  className="flex gap-0.5 rounded-[var(--radius-sm)] border border-line bg-surface p-0.5"
                >
                  {(
                    [
                      ["compact", "Compact"],
                      ["hd", "HD Print"],
                    ] as const
                  ).map(([presetKey, presetLabel]) => (
                    <button
                      key={presetKey}
                      type="button"
                      aria-pressed={exportPreset === presetKey}
                      disabled={exportDisabled}
                      onClick={() => setExportPreset(presetKey)}
                      className={`rounded-[calc(var(--radius-sm)-2px)] px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                        exportPreset === presetKey
                          ? "bg-accent text-white"
                          : "text-ink-soft hover:bg-paper-deep"
                      }`}
                    >
                      {presetLabel}
                    </button>
                  ))}
                </div>
              </div>

              {exporting ? (
                <div className="space-y-3 rounded-[var(--radius-md)] border border-line bg-paper p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="inline-flex items-center gap-2 text-xs font-medium text-ink">
                      <HugeiconsIcon icon={Loading03Icon} size={16} className="animate-spin text-accent" />
                      {exporting.label}
                    </p>
                    <span className="text-xs font-semibold text-accent">{exporting.percent}%</span>
                  </div>
                  <div
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={exporting.percent}
                    aria-label={`${EXPORT_KIND_LABEL[exporting.kind]} progress`}
                    className="h-2 w-full overflow-hidden rounded-full bg-line"
                  >
                    <div
                      className="h-full rounded-full bg-accent transition-[width] duration-200"
                      style={{ width: `${exporting.percent}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] text-muted">
                      Page {exporting.page} of {exporting.total}
                    </p>
                    <button
                      type="button"
                      onClick={() => abortRef.current?.abort()}
                      className="rounded-[var(--radius-sm)] border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-paper-deep"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  {/* Row 1: Direct A4 PDF download (whole notebook + current page pill) */}
                  <div className="flex items-stretch gap-1.5 rounded-[var(--radius-md)] border border-line bg-paper p-1.5">
                    <button
                      type="button"
                      disabled={exportDisabled}
                      onClick={() => void runExport(pages.length > 1 ? "notebook-pdf" : "current-pdf")}
                      className="flex min-w-0 flex-1 items-center gap-2.5 rounded-[var(--radius-sm)] px-2.5 py-2 text-left transition-colors hover:bg-surface disabled:opacity-50"
                    >
                      <HugeiconsIcon icon={Download04Icon} size={17} strokeWidth={1.8} className="shrink-0 text-accent" />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-ink">
                          Download A4 PDF
                        </span>
                        <span className="block truncate text-[11px] text-muted">
                          {pages.length > 1
                            ? `All ${pages.length} pages · ${exportPreset === "compact" ? "~150 KB/page" : "Print HD"}`
                            : `Current page · ${exportPreset === "compact" ? "~150 KB" : "Print HD"}`}
                        </span>
                      </span>
                    </button>
                    {pages.length > 1 && (
                      <button
                        type="button"
                        disabled={exportDisabled}
                        onClick={() => void runExport("current-pdf")}
                        title="Download current page only as PDF"
                        className="shrink-0 self-center rounded-[var(--radius-sm)] border border-line bg-surface px-2.5 py-1.5 text-[11px] font-semibold text-ink-soft hover:border-accent hover:text-ink disabled:opacity-50"
                      >
                        This page
                      </button>
                    )}
                  </div>

                  {/* Row 2: Compact images (Current page + ZIP all pages) */}
                  <div className="flex items-stretch gap-1.5 rounded-[var(--radius-md)] border border-line bg-paper p-1.5">
                    <button
                      type="button"
                      disabled={exportDisabled}
                      onClick={() => void runExport(pages.length > 1 ? "zip-png" : "current-png")}
                      className="flex min-w-0 flex-1 items-center gap-2.5 rounded-[var(--radius-sm)] px-2.5 py-2 text-left transition-colors hover:bg-surface disabled:opacity-50"
                    >
                      <HugeiconsIcon icon={Download04Icon} size={17} strokeWidth={1.8} className="shrink-0 text-accent" />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-ink">
                          {pages.length > 1 ? "Download Images (ZIP)" : "Download Image"}
                        </span>
                        <span className="block truncate text-[11px] text-muted">
                          {exportPreset === "compact" ? "Compact JPG" : "Lossless PNG"}
                          {pages.length > 1 ? ` · ${pages.length} pages` : ""}
                        </span>
                      </span>
                    </button>
                    {pages.length > 1 && (
                      <button
                        type="button"
                        disabled={exportDisabled}
                        onClick={() => void runExport("current-png")}
                        title="Download current page only as an image"
                        className="shrink-0 self-center rounded-[var(--radius-sm)] border border-line bg-surface px-2.5 py-1.5 text-[11px] font-semibold text-ink-soft hover:border-accent hover:text-ink disabled:opacity-50"
                      >
                        This page
                      </button>
                    )}
                  </div>

                  {/* Row 3: Direct OS A4 Print / System Save-as-PDF (Vector) */}
                  <button
                    type="button"
                    disabled={exportDisabled}
                    onClick={() => void handlePrintA4()}
                    className="flex w-full items-center justify-between gap-3 rounded-[var(--radius-md)] border border-ai/35 bg-ai-tint/35 px-4 py-2.5 text-left transition-colors hover:border-ai disabled:opacity-50"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <HugeiconsIcon icon={File02Icon} size={17} strokeWidth={1.8} className="shrink-0 text-ai" />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-ink">
                          Print A4 Paper
                        </span>
                        <span lang="bn" className="block truncate text-[11px] text-ink-soft">
                          প্রিন্টার বা ব্রাউজার Print → Save as PDF (সব পেজ · ভেক্টর)
                        </span>
                      </span>
                    </span>
                    <span className="shrink-0 rounded bg-surface px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-ai">
                      Print
                    </span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="border-t border-line bg-paper/60 px-4 py-2.5 sm:px-5">
          <p className="flex items-center gap-1.5 text-[11px] text-muted">
            <HugeiconsIcon icon={Mail01Icon} size={13} strokeWidth={1.8} />
            {emailConfigured
              ? "Invite emails are delivered from your configured sender."
              : "Email is not configured — invites share a copyable link instead."}
          </p>
        </div>
      </div>
      {printingActive && (
        <PrintableNotebook
          pages={pages}
          elementsByPage={elementsByPage}
          lightPaper={lightPaperForPrint}
        />
      )}
    </div>
  );
}
