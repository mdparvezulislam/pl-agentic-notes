import { z } from "zod";

export const ElementTypeSchema = z.enum([
  "stroke",
  "text",
  "sticky",
  "shape",
  "image",
  "file",
  "table",
  "code",
  "equation",
  "link",
  "list",
  "divider",
  "diagram",
]);

export type ElementType = z.infer<typeof ElementTypeSchema>;

export const StickyColorSchema = z.enum([
  "yellow",
  "pink",
  "blue",
  "green",
  "purple",
  "orange",
]);

export const StrokeStyleSchema = z.enum(["solid", "dashed", "dotted"]);

export type StrokeStyle = z.infer<typeof StrokeStyleSchema>;

export const FillStyleSchema = z.enum(["solid", "hachure", "cross-hatch"]);
export type FillStyle = z.infer<typeof FillStyleSchema>;

export const EdgeStyleSchema = z.enum(["sharp", "round"]);
export type EdgeStyle = z.infer<typeof EdgeStyleSchema>;

export const ArrowheadSchema = z.enum(["none", "arrow", "triangle", "dot", "bar"]);
export type Arrowhead = z.infer<typeof ArrowheadSchema>;

export const ElementStyleSchema = z.object({
  color: z.string().optional(),
  backgroundColor: z.string().optional(),
  fillColor: z.string().optional(),
  fillStyle: FillStyleSchema.optional(),
  edgeStyle: EdgeStyleSchema.optional(),
  strokeWidth: z.number().min(0.5).max(64).optional(),
  strokeStyle: StrokeStyleSchema.optional(),
  roughness: z.number().min(0).max(2).optional(),
  locked: z.boolean().optional(),
  opacity: z.number().min(0).max(1).optional(),
  fontFamily: z.enum(["sans", "bn", "hand-bn", "hand-en", "serif-bn", "mono"]).optional(),
  fontSize: z.number().min(10).max(96).optional(),
  textAlign: z.enum(["left", "center", "right"]).optional(),
  stickyColor: StickyColorSchema.optional(),
  tool: z.enum(["pen", "pencil", "highlighter"]).optional(),
});

export type ElementStyle = z.infer<typeof ElementStyleSchema>;

export const StrokePointSchema = z.tuple([z.number(), z.number(), z.number().optional()]);

export const TextRunSchema = z.object({
  text: z.string(),
  color: z.string().max(32).optional(),
  fontSize: z.number().min(10).max(96).optional(),
  fontWeight: z.enum(["normal", "bold"]).optional(),
  backgroundColor: z.string().max(32).optional(),
});

export type TextRun = z.infer<typeof TextRunSchema>;

export const ElementContentSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("stroke"),
    points: z.array(StrokePointSchema),
  }),
  z.object({
    kind: z.literal("text"),
    text: z.string(),
    lang: z.enum(["bn", "en"]).optional(),
    runs: z.array(TextRunSchema).optional(),
  }),
  z.object({
    kind: z.literal("sticky"),
    text: z.string(),
    lang: z.enum(["bn", "en"]).optional(),
    runs: z.array(TextRunSchema).optional(),
  }),
  z.object({
    kind: z.literal("shape"),
    shape: z.enum(["rectangle", "ellipse", "diamond", "line", "arrow"]),
    label: z.string().optional(),
    fromId: z.string().optional(),
    toId: z.string().optional(),
    fromAnchor: z.enum(["top", "right", "bottom", "left", "auto"]).optional(),
    toAnchor: z.enum(["top", "right", "bottom", "left", "auto"]).optional(),
    curve: z.enum(["straight", "curved", "elbow"]).optional(),
    startArrowhead: ArrowheadSchema.optional(),
    endArrowhead: ArrowheadSchema.optional(),
  }),
  z.object({
    kind: z.literal("image"),
    assetId: z.string(),
    url: z.string(),
    alt: z.string().optional(),
  }),
  z.object({
    kind: z.literal("file"),
    assetId: z.string(),
    url: z.string(),
    fileName: z.string(),
    mimeType: z.string(),
    sizeBytes: z.number(),
  }),
  z.object({
    kind: z.literal("table"),
    rows: z.array(z.array(z.string())),
    hasHeader: z.boolean().default(true),
  }),
  z.object({
    kind: z.literal("code"),
    code: z.string(),
    language: z.string().default("typescript"),
  }),
  z.object({
    kind: z.literal("equation"),
    latex: z.string(),
    displayMode: z.boolean().default(true),
  }),
  z.object({
    kind: z.literal("link"),
    url: z.string().url(),
    title: z.string().optional(),
    description: z.string().optional(),
    thumbnailUrl: z.string().optional(),
    provider: z.enum(["youtube", "vimeo", "web"]).optional(),
  }),
  z.object({
    kind: z.literal("list"),
    variant: z.enum(["bullet", "ordered", "checklist"]),
    items: z.array(
      z.object({
        text: z.string(),
        checked: z.boolean().optional(),
      }),
    ),
  }),
  z.object({
    kind: z.literal("divider"),
  }),
  z.object({
    kind: z.literal("diagram"),
    title: z.string().optional(),
    nodes: z.array(
      z.object({
        id: z.string(),
        label: z.string(),
        x: z.number(),
        y: z.number(),
        width: z.number(),
        height: z.number(),
        color: z.string().optional(),
      }),
    ),
    edges: z.array(
      z.object({
        from: z.string(),
        to: z.string(),
        label: z.string().optional(),
      }),
    ),
  }),
]);

export type ElementContent = z.infer<typeof ElementContentSchema>;
