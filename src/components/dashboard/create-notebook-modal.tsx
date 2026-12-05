"use client";

import { useEffect, useRef, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ImageUploadIcon,
  Loading03Icon,
  Tick02Icon,
} from "@hugeicons/core-free-icons";
import { toast } from "sonner";
import {
  COVER_PRESETS,
  PAGE_TEMPLATES,
  TEMPLATE_CATEGORIES,
  type NotebookCategory,
  type TemplateCategory,
} from "@/lib/notebooks/templates";
import { TemplatePreview } from "@/components/dashboard/template-preview";
import { ModalShell, ModalHeader } from "@/components/dashboard/modal-shell";

export interface NotebookSummary {
  id: string;
  title: string;
  description: string | null;
  category: string;
  coverUrl: string | null;
  coverKind: string;
  defaultTemplate: string;
  pageCount: number;
  updatedAt: string | Date;
}

interface NotebookQuota {
  used: number;
  /** null = unlimited (Pro or BYO backend). */
  limit: number | null;
}

interface CreateNotebookModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (notebook: NotebookSummary) => void;
  /** Opens the UpgradeDialog when the API returns a 402 limit error. */
  onLimitReached: (code: string) => void;
  quota?: NotebookQuota;
}

interface ErrorPayload {
  code: string | null;
  messageBn: string;
}

async function parseApiError(response: Response): Promise<ErrorPayload> {
  try {
    const data: unknown = await response.json();
    if (typeof data === "object" && data !== null && "error" in data) {
      const error = (data as { error?: unknown }).error;
      if (typeof error === "object" && error !== null) {
        const record = error as Record<string, unknown>;
        return {
          code: typeof record.code === "string" ? record.code : null,
          messageBn:
            typeof record.messageBn === "string"
              ? record.messageBn
              : typeof record.message === "string"
                ? record.message
                : "অনুরোধটি ব্যর্থ হয়েছে।",
        };
      }
    }
  } catch {
    // fall through
  }
  return { code: null, messageBn: "অনুরোধটি ব্যর্থ হয়েছে।" };
}

export function CreateNotebookModal({
  open,
  onClose,
  onCreated,
  onLimitReached,
  quota,
}: CreateNotebookModalProps) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<NotebookCategory>("study");
  const [selectedCover, setSelectedCover] = useState<string>(COVER_PRESETS[0].gradient);
  const [coverKind, setCoverKind] = useState<"preset" | "upload">("preset");
  const [activeTemplateCat, setActiveTemplateCat] = useState<TemplateCategory>("Basic");
  const [selectedTemplate, setSelectedTemplate] = useState<string>("lined");
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setFormError(null);
  }, [open]);

  const filteredTemplates = PAGE_TEMPLATES.filter((template) => template.category === activeTemplateCat);
  const selectedTemplateDef = PAGE_TEMPLATES.find((template) => template.id === selectedTemplate);
  const quotaLabel = quota
    ? quota.limit === null
      ? "Unlimited notebooks on your plan"
      : `${quota.used}/${quota.limit} notebooks used`
    : null;

  async function handleUploadCover(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setUploading(true);
    setUploadProgress(0);

    const form = new FormData();
    form.append("file", file);
    form.append("kind", "cover");

    try {
      const result = await new Promise<{ ok: boolean; url?: string; message?: string }>(
        (resolve) => {
          const request = new XMLHttpRequest();
          request.open("POST", "/api/upload?kind=cover");
          request.upload.addEventListener("progress", (progressEvent) => {
            if (progressEvent.lengthComputable) {
              setUploadProgress(Math.round((progressEvent.loaded / progressEvent.total) * 100));
            }
          });
          request.addEventListener("load", () => {
            let payload: unknown = null;
            try {
              payload = JSON.parse(request.responseText);
            } catch {
              payload = null;
            }
            if (request.status >= 200 && request.status < 300) {
              const record =
                typeof payload === "object" && payload !== null
                  ? (payload as Record<string, unknown>)
                  : {};
              resolve({
                ok: true,
                url: typeof record.url === "string" ? record.url : undefined,
              });
              return;
            }
            const record =
              typeof payload === "object" && payload !== null
                ? (payload as { error?: Record<string, unknown> }).error
                : undefined;
            resolve({
              ok: false,
              message:
                typeof record?.messageBn === "string"
                  ? record.messageBn
                  : "কভার আপলোড করা যায়নি।",
            });
          });
          request.addEventListener("error", () => resolve({ ok: false }));
          request.send(form);
        },
      );

      if (!result.ok || !result.url) {
        if (result.message) toast.error(result.message);
        else toast.error("কভার আপলোডে সমস্যা হয়েছে।");
        return;
      }
      setSelectedCover(result.url);
      setCoverKind("upload");
      toast.success("কভার ছবি আপলোড হয়েছে!");
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  }

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    if (!title.trim()) {
      setFormError("অনুগ্রহ করে নোটবুকের একটি নাম লিখুন।");
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      const response = await fetch("/api/notebooks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          category,
          coverUrl: selectedCover,
          coverKind,
          defaultTemplate: selectedTemplate,
        }),
      });

      if (!response.ok) {
        const error = await parseApiError(response);
        if (
          response.status === 402 &&
          (error.code === "NOTEBOOK_LIMIT" ||
            error.code === "QUOTA_EXCEEDED" ||
            error.code === "AI_PAGE_LIMIT")
        ) {
          onClose();
          onLimitReached(error.code);
          return;
        }
        setFormError(error.messageBn);
        return;
      }

      const data: unknown = await response.json();
      const notebook =
        typeof data === "object" && data !== null && "notebook" in data
          ? (data as { notebook?: NotebookSummary }).notebook
          : undefined;
      if (!notebook) {
        setFormError("সার্ভার থেকে অপ্রত্যাশিত উত্তর এসেছে।");
        return;
      }

      toast.success("নতুন নোটবুক তৈরি হয়েছে!");
      setTitle("");
      onCreated(notebook);
    } catch {
      setFormError("নেটওয়ার্ক সমস্যা হয়েছে।");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ModalShell open={open} onClose={onClose} labelledBy="create-nb-title" widthClass="max-w-2xl">
      <ModalHeader
        id="create-nb-title"
        title="Create new notebook"
        titleBn="নাম, কভার এবং পেজ টেমপ্লেট বেছে নিন"
      />

      <form onSubmit={handleCreate} className="flex min-h-0 flex-1 flex-col">
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label htmlFor="nb-name" className="block text-sm font-medium text-ink">
                Notebook name
              </label>
              <input
                id="nb-name"
                data-autofocus
                type="text"
                required
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={120}
                placeholder="যেমন: HSC Physics 1st Paper / SaaS Plan"
                className="mt-1.5 h-11 w-full rounded-[var(--radius-md)] border border-line-strong bg-paper px-3 text-base text-ink placeholder:text-muted focus:border-accent focus:outline-none sm:h-10 sm:text-sm"
              />
            </div>
            <div>
              <label htmlFor="nb-cat" className="block text-sm font-medium text-ink">
                Category
              </label>
              <select
                id="nb-cat"
                value={category}
                onChange={(event) => setCategory(event.target.value as NotebookCategory)}
                className="mt-1.5 h-11 w-full rounded-[var(--radius-md)] border border-line-strong bg-paper px-3 text-base text-ink focus:border-accent focus:outline-none sm:h-10 sm:text-sm"
              >
                <option value="study">Study (পড়াশোনা)</option>
                <option value="project">Project (প্রজেক্ট)</option>
                <option value="idea">Idea (আইডিয়া)</option>
                <option value="personal">Personal (ব্যক্তিগত)</option>
              </select>
            </div>
          </div>

          {quotaLabel ? (
            <p
              className={`flex items-center gap-1.5 text-xs ${
                quota?.limit !== null && quota && quota.used >= quota.limit
                  ? "text-warning"
                  : "text-muted"
              }`}
            >
              <HugeiconsIcon icon={Tick02Icon} size={13} />
              <span>{quotaLabel}</span>
              {quota && quota.limit !== null && quota.used >= quota.limit ? (
                <span lang="bn" className="text-muted">
                  · আরও নোটবুকের জন্য আপগ্রেড করুন
                </span>
              ) : null}
            </p>
          ) : null}

          {/* Cover picker: its own scroll container so the form stays short. */}
          <section aria-label="Notebook cover">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-ink">Notebook cover</span>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-sm)] border border-line bg-paper px-2.5 py-1 text-xs font-medium text-ink-soft hover:bg-paper-deep focus-within:outline-2 focus-within:outline-accent">
                <HugeiconsIcon icon={ImageUploadIcon} size={15} />
                <span>{uploading ? `Uploading ${uploadProgress}%` : "Upload cover"}</span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
                  onChange={handleUploadCover}
                  disabled={uploading}
                  aria-label="Upload a custom cover image"
                  className="sr-only"
                />
              </label>
            </div>

            {uploading ? (
              <div
                role="progressbar"
                aria-valuenow={uploadProgress}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Cover upload progress"
                className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-paper-deep"
              >
                <div
                  className="h-full bg-accent transition-[width]"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            ) : null}

            <div className="mt-2 grid max-h-32 grid-cols-4 gap-2.5 overflow-y-auto rounded-[var(--radius-md)] border border-line bg-paper p-2.5 sm:grid-cols-8">
              {coverKind === "upload" ? (
                <button
                  type="button"
                  onClick={() => setCoverKind("upload")}
                  aria-label="Use the uploaded cover"
                  aria-pressed
                  className="relative h-14 w-full overflow-hidden rounded-[var(--radius-sm)] border-2 border-accent"
                >
                  <img src={selectedCover} alt="" className="h-full w-full object-cover" />
                </button>
              ) : null}
              {COVER_PRESETS.map((preset) => {
                const active = coverKind === "preset" && selectedCover === preset.gradient;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setSelectedCover(preset.gradient);
                      setCoverKind("preset");
                    }}
                    title={preset.name}
                    aria-label={`Cover preset: ${preset.name}`}
                    aria-pressed={active}
                    className={`relative h-14 w-full rounded-[var(--radius-sm)] border-2 transition-transform motion-safe:hover:scale-105 ${
                      active ? "scale-105 border-accent" : "border-transparent"
                    }`}
                    style={{ background: preset.gradient }}
                  >
                    {active ? (
                      <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-white text-accent">
                        <HugeiconsIcon icon={Tick02Icon} size={12} />
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Template picker with paper-tint swatches. */}
          <section aria-label="Page template">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-medium text-ink">Page template</span>
              {selectedTemplateDef ? (
                <span className="inline-flex items-center gap-1.5 text-xs text-muted">
                  <span
                    aria-hidden="true"
                    className="h-3 w-3 rounded-full border border-line"
                    style={{ background: selectedTemplateDef.paperTint }}
                  />
                  <span>
                    {selectedTemplateDef.name} ·{" "}
                    <span lang="bn">{selectedTemplateDef.nameBn}</span>
                  </span>
                </span>
              ) : null}
            </div>

            <div className="mt-2 flex flex-wrap gap-1.5">
              {TEMPLATE_CATEGORIES.map((templateCategory) => (
                <button
                  key={templateCategory}
                  type="button"
                  onClick={() => setActiveTemplateCat(templateCategory)}
                  aria-pressed={activeTemplateCat === templateCategory}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                    activeTemplateCat === templateCategory
                      ? "bg-accent text-white"
                      : "border border-line bg-paper text-ink-soft hover:bg-paper-deep"
                  }`}
                >
                  {templateCategory}
                </button>
              ))}
            </div>

            <div className="mt-2.5 grid max-h-56 grid-cols-2 gap-2.5 overflow-y-auto rounded-[var(--radius-md)] border border-line bg-paper p-2.5 sm:grid-cols-4">
              {filteredTemplates.map((template) => {
                const active = selectedTemplate === template.id;
                return (
                  <button
                    key={template.id}
                    type="button"
                    onClick={() => setSelectedTemplate(template.id)}
                    aria-pressed={active}
                    className={`flex flex-col rounded-[var(--radius-md)] border p-2 text-left transition-colors ${
                      active
                        ? "border-accent bg-accent-tint/50 ring-1 ring-accent"
                        : "border-line bg-surface hover:border-line-strong"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="mb-1 block h-1.5 w-full rounded-full"
                      style={{ background: template.paperTint }}
                    />
                    <TemplatePreview template={template} />
                    <span className="mt-2 text-xs font-semibold text-ink">{template.name}</span>
                    <span lang="bn" className="text-xs text-muted">
                      {template.nameBn}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {formError ? (
            <p
              role="alert"
              className="rounded-[var(--radius-md)] border border-danger/30 bg-danger/10 p-3 text-xs text-danger"
            >
              {formError}
            </p>
          ) : null}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-line px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-[var(--radius-md)] border border-line px-4 text-sm font-medium text-ink-soft hover:bg-paper-deep"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || uploading}
            className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-md)] bg-accent px-5 text-sm font-medium text-white transition-opacity hover:opacity-95 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {submitting ? (
              <HugeiconsIcon icon={Loading03Icon} size={16} className="animate-spin" />
            ) : null}
            <span>Create notebook</span>
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
