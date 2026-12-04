"use client";

import { useEffect, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon, ImageUploadIcon, Loading03Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { toast } from "sonner";
import {
  COVER_PRESETS,
  PAGE_TEMPLATES,
  TEMPLATE_CATEGORIES,
  type NotebookCategory,
  type TemplateCategory,
} from "@/lib/notebooks/templates";
import { TemplatePreview } from "@/components/dashboard/template-preview";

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

interface CreateNotebookModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (notebook: NotebookSummary) => void;
}

export function CreateNotebookModal({ open, onClose, onCreated }: CreateNotebookModalProps) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<NotebookCategory>("study");
  const [selectedCover, setSelectedCover] = useState<string>(COVER_PRESETS[0].gradient);
  const [coverKind, setCoverKind] = useState<"preset" | "upload">("preset");
  const [activeTemplateCat, setActiveTemplateCat] = useState<TemplateCategory>("Basic");
  const [selectedTemplate, setSelectedTemplate] = useState<string>("lined");
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const filteredTemplates = PAGE_TEMPLATES.filter((t) => t.category === activeTemplateCat);

  async function handleUploadCover(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: form });
      const data = (await res.json()) as { url?: string; error?: { messageBn?: string } };
      if (!res.ok || !data.url) {
        toast.error(data.error?.messageBn ?? "কভার আপলোড করা যায়নি।");
        return;
      }
      setSelectedCover(data.url);
      setCoverKind("upload");
      toast.success("কভার ছবি আপলোড হয়েছে!");
    } catch {
      toast.error("কভার আপলোডে সমস্যা হয়েছে।");
    } finally {
      setUploading(false);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("অনুগ্রহ করে নোটবুকের একটি নাম লিখুন।");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/notebooks", {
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
      const data = (await res.json()) as { notebook?: NotebookSummary; error?: { messageBn?: string } };
      if (!res.ok || !data.notebook) {
        toast.error(data.error?.messageBn ?? "নোটবুক তৈরি করা যায়নি।");
        return;
      }
      toast.success("নতুন নোটবুক তৈরি হয়েছে!");
      setTitle("");
      onCreated(data.notebook);
    } catch {
      toast.error("নেটওয়ার্ক সমস্যা হয়েছে।");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-nb-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-[var(--radius-lg)] border border-line bg-surface shadow-lift">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div>
            <h2 id="create-nb-title" className="text-lg font-semibold text-ink">
              Create New Notebook
            </h2>
            <p lang="bn" className="text-xs text-muted">
              নাম, কভার এবং পেজ টেমপ্লেট বেছে নিন
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-sm)] text-ink-soft hover:bg-paper-deep"
          >
            <HugeiconsIcon icon={Cancel01Icon} size={20} />
          </button>
        </div>

        <form onSubmit={handleCreate} className="flex flex-1 flex-col overflow-y-auto px-5 py-4 space-y-5">
          {/* Name & Category */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label htmlFor="nb-name" className="block text-sm font-medium text-ink">
                Notebook Name
              </label>
              <input
                id="nb-name"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="যেমন: HSC Physics 1st Paper / SaaS Plan"
                className="mt-1.5 h-10 w-full rounded-[var(--radius-md)] border border-line-strong bg-paper px-3 text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="nb-cat" className="block text-sm font-medium text-ink">
                Category
              </label>
              <select
                id="nb-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as NotebookCategory)}
                className="mt-1.5 h-10 w-full rounded-[var(--radius-md)] border border-line-strong bg-paper px-3 text-sm text-ink focus:border-accent focus:outline-none"
              >
                <option value="study">Study (পড়াশোনা)</option>
                <option value="project">Project (প্রজেক্ট)</option>
                <option value="idea">Idea (আইডিয়া)</option>
                <option value="personal">Personal (ব্যক্তিগত)</option>
              </select>
            </div>
          </div>

          {/* Scrollable Cover Picker */}
          <div>
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-ink">Notebook Cover</span>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-sm)] border border-line bg-paper px-2.5 py-1 text-xs font-medium text-ink-soft hover:bg-paper-deep">
                <HugeiconsIcon icon={ImageUploadIcon} size={15} />
                <span>{uploading ? "Uploading..." : "Upload Cover"}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleUploadCover}
                  disabled={uploading}
                  className="sr-only"
                />
              </label>
            </div>
            <div className="mt-2 grid max-h-32 grid-cols-4 gap-2.5 overflow-y-auto rounded-[var(--radius-md)] border border-line bg-paper p-2.5 sm:grid-cols-8">
              {coverKind === "upload" && (
                <button
                  type="button"
                  onClick={() => setCoverKind("upload")}
                  className="relative h-14 w-full overflow-hidden rounded-[var(--radius-sm)] border-2 border-accent"
                  aria-label="Custom uploaded cover"
                >
                  <img src={selectedCover} alt="Custom cover" className="h-full w-full object-cover" />
                </button>
              )}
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
                    aria-label={preset.name}
                    className={`relative h-14 w-full rounded-[var(--radius-sm)] border-2 transition-transform ${
                      active ? "scale-105 border-accent" : "border-transparent hover:scale-105"
                    }`}
                    style={{ background: preset.gradient }}
                  >
                    {active && (
                      <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-white text-accent">
                        <HugeiconsIcon icon={Tick02Icon} size={12} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scrollable Categorized Template Picker */}
          <div>
            <span className="text-sm font-medium text-ink">Page Template</span>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {TEMPLATE_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveTemplateCat(cat)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                    activeTemplateCat === cat
                      ? "bg-accent text-white"
                      : "border border-line bg-paper text-ink-soft hover:bg-paper-deep"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="mt-2.5 grid max-h-48 grid-cols-2 gap-2.5 overflow-y-auto rounded-[var(--radius-md)] border border-line bg-paper p-2.5 sm:grid-cols-4">
              {filteredTemplates.map((tpl) => {
                const active = selectedTemplate === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setSelectedTemplate(tpl.id)}
                    className={`flex flex-col rounded-[var(--radius-md)] border p-2 text-left transition-all ${
                      active
                        ? "border-accent bg-accent-tint/50 ring-1 ring-accent"
                        : "border-line bg-surface hover:border-line-strong"
                    }`}
                  >
                    <TemplatePreview template={tpl} />
                    <span className="mt-2 text-xs font-semibold text-ink">{tpl.name}</span>
                    <span lang="bn" className="text-[11px] text-muted">
                      {tpl.nameBn}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-line pt-4">
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-[var(--radius-md)] border border-line px-4 text-sm font-medium text-ink-soft hover:bg-paper-deep"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-md)] bg-accent px-5 text-sm font-medium text-white hover:opacity-95 disabled:opacity-60"
            >
              {submitting && <HugeiconsIcon icon={Loading03Icon} size={16} className="animate-spin" />}
              <span>Create Notebook</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
