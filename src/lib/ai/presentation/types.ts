import { z } from "zod";

export const DeckArcSchema = z.enum([
  "scqa",
  "minto",
  "investor_pitch",
  "qbr",
  "training",
  "case_study",
]);
export type DeckArc = z.infer<typeof DeckArcSchema>;

export const SlideLayoutArchetypeSchema = z.enum([
  "title_hero",
  "section_divider",
  "bullets",
  "three_column",
  "kpi_row",
  "chart_left_text_right",
  "chart_full",
  "comparison",
  "timeline",
  "quote",
  "closing_cta",
]);
export type SlideLayoutArchetype = z.infer<typeof SlideLayoutArchetypeSchema>;

export const ChartTypeSchema = z.enum(["bar", "line", "area", "donut"]);
export type ChartType = z.infer<typeof ChartTypeSchema>;

export const ThemeIdSchema = z.enum([
  "corporate_clean",
  "startup_pitch",
  "consulting_scqa",
  "data_report",
  "minimal_editorial",
  "bangla_editorial",
]);
export type ThemeId = z.infer<typeof ThemeIdSchema>;

export const DeckMetaSchema = z.object({
  title: z.string().min(1).max(160),
  subtitle: z.string().max(240).optional(),
  audience: z.string().min(1).max(120),
  goal: z.string().min(1).max(160),
  durationMin: z.number().int().min(3).max(90).default(15),
  tone: z.string().min(1).max(80).default("executive"),
  language: z.enum(["bn", "en"]).default("en"),
  arc: DeckArcSchema.default("scqa"),
  themeId: ThemeIdSchema.default("corporate_clean"),
  aspectRatio: z.enum(["16:9", "4:3"]).default("16:9"),
  governingThought: z.string().min(1).max(320),
  supportingPillars: z.array(z.string().max(200)).max(5).default([]),
});
export type DeckMeta = z.infer<typeof DeckMetaSchema>;

export const DatasetEntrySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(120),
  columns: z.array(z.string().max(80)).min(1).max(16),
  rows: z.array(z.array(z.union([z.string(), z.number()]))).max(60),
  provenance: z.string().max(200).default("user_input"),
});
export type DatasetEntry = z.infer<typeof DatasetEntrySchema>;

export const DerivedMetricSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1).max(100),
  value: z.string().min(1).max(80),
  formula: z.string().max(160),
  sourceRef: z.string().min(1).max(80),
});
export type DerivedMetric = z.infer<typeof DerivedMetricSchema>;

export const SlideBlockSchema = z.discriminatedUnion("type", [
  z.object({
    id: z.string().min(1),
    type: z.literal("bullets"),
    items: z.array(z.string().min(1).max(200)).min(1).max(8),
  }),
  z.object({
    id: z.string().min(1),
    type: z.literal("kpi_row"),
    kpis: z
      .array(
        z.object({
          label: z.string().min(1).max(80),
          value: z.string().min(1).max(40),
          delta: z.string().max(40).optional(),
        }),
      )
      .min(1)
      .max(4),
  }),
  z.object({
    id: z.string().min(1),
    type: z.literal("chart"),
    chartType: ChartTypeSchema,
    title: z.string().max(120).optional(),
    labels: z.array(z.string().max(60)).min(1).max(16),
    series: z
      .array(
        z.object({
          name: z.string().min(1).max(60),
          values: z.array(z.number()).min(1).max(16),
        }),
      )
      .min(1)
      .max(6),
    highlight: z.string().max(80).optional(),
    annotation: z.string().max(120).optional(),
    dataRef: z.string().min(1).max(80),
  }),
  z.object({
    id: z.string().min(1),
    type: z.literal("table"),
    headers: z.array(z.string().max(60)).min(1).max(8),
    rows: z.array(z.array(z.string().max(120))).min(1).max(12),
  }),
  z.object({
    id: z.string().min(1),
    type: z.literal("quote"),
    quote: z.string().min(1).max(400),
    attribution: z.string().max(120).optional(),
  }),
  z.object({
    id: z.string().min(1),
    type: z.literal("callout"),
    heading: z.string().max(100).optional(),
    body: z.string().min(1).max(360),
  }),
  z.object({
    id: z.string().min(1),
    type: z.literal("image"),
    dataUrl: z.string().min(1),
    alt: z.string().min(1).max(200),
    caption: z.string().max(160).optional(),
  }),
]);
export type SlideBlock = z.infer<typeof SlideBlockSchema>;

export const SlideSpecSchema = z.object({
  id: z.string().min(1),
  slideNumber: z.number().int().min(1).max(30),
  layout: SlideLayoutArchetypeSchema,
  title: z.string().min(1).max(140),
  blocks: z.array(SlideBlockSchema).min(1).max(5),
  sourceRefs: z.array(z.string().max(80)).default([]),
  speakerNotes: z.string().min(1).max(1500),
  estimatedMinutes: z.number().min(0.5).max(10).default(1.5),
  a11y: z.object({
    altText: z.string().max(240).default("Presentation slide visual"),
    contrastOk: z.boolean().default(true),
  }),
});
export type SlideSpec = z.infer<typeof SlideSpecSchema>;

export const QAReportSchema = z.object({
  passed: z.boolean(),
  warnings: z.array(z.string().max(240)).default([]),
  overflowSlides: z.array(z.number().int()).default([]),
  monotonyDetected: z.boolean().default(false),
  unverifiedNumbers: z.array(z.string().max(120)).default([]),
});
export type QAReport = z.infer<typeof QAReportSchema>;

export const DeckIRSchema = z.object({
  deckId: z.string().min(1),
  meta: DeckMetaSchema,
  datasets: z.array(DatasetEntrySchema).default([]),
  metrics: z.array(DerivedMetricSchema).default([]),
  slides: z.array(SlideSpecSchema).min(1).max(30),
  qa: QAReportSchema,
});
export type DeckIR = z.infer<typeof DeckIRSchema>;

export type PresentationStage =
  | "ingress"
  | "brief"
  | "insights"
  | "arc_planner"
  | "slide_writer"
  | "visuals"
  | "qa"
  | "compiler";

export interface PresentationProgressEvent {
  stage: PresentationStage;
  messageBn: string;
  messageEn: string;
}
