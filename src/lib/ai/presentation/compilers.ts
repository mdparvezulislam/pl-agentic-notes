import JSZip from "jszip";
import type { LayoutSlotValues } from "@/lib/notebooks/insert-layouts";
import { getDeckTheme, type DeckTheme } from "@/lib/ai/presentation/themes";
import type { DeckIR, SlideBlock, SlideSpec } from "@/lib/ai/presentation/types";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function hexNoHash(hex: string): string {
  return hex.replace("#", "").toUpperCase();
}

/* ────────────────────────── 1. Native PPTX Compiler ────────────────────────── */

const SLIDE_W_EMU = 12192000; // 13.333 in (16:9 widescreen)
const SLIDE_H_EMU = 6858000; // 7.5 in
const INCH_EMU = 914400;

function ptToHundredths(pt: number): number {
  return Math.round(pt * 100);
}

function emu(inches: number): number {
  return Math.round(inches * INCH_EMU);
}

function buildTextShapeXml(params: {
  id: number;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  paragraphs: Array<{
    text: string;
    fontSizePt: number;
    bold?: boolean;
    colorHex: string;
    bullet?: boolean;
    align?: "l" | "ctr" | "r";
  }>;
  fillHex?: string;
  borderHex?: string;
}): string {
  const fillXml = params.fillHex
    ? `<a:solidFill><a:srgbClr val="${hexNoHash(params.fillHex)}"/></a:solidFill>`
    : `<a:noFill/>`;
  const lnXml = params.borderHex
    ? `<a:ln w="12700"><a:solidFill><a:srgbClr val="${hexNoHash(params.borderHex)}"/></a:solidFill></a:ln>`
    : `<a:ln><a:noFill/></a:ln>`;

  const pXml = params.paragraphs
    .map((p) => {
      const buXml = p.bullet ? `<a:buChar char="•"/>` : `<a:buNone/>`;
      const marL = p.bullet ? ` marL="228600" indent="-228600"` : "";
      return `<a:p>
        <a:pPr algn="${p.align ?? "l"}"${marL}>${buXml}</a:pPr>
        <a:r>
          <a:rPr lang="en-US" sz="${ptToHundredths(p.fontSizePt)}" b="${p.bold ? "1" : "0"}" dirty="0">
            <a:solidFill><a:srgbClr val="${hexNoHash(p.colorHex)}"/></a:solidFill>
          </a:rPr>
          <a:t>${escapeXml(p.text)}</a:t>
        </a:r>
      </a:p>`;
    })
    .join("");

  return `<p:sp>
    <p:nvSpPr>
      <p:cNvPr id="${params.id}" name="${escapeXml(params.name)}"/>
      <p:cNvSpPr/>
      <p:nvPr/>
    </p:nvSpPr>
    <p:spPr>
      <a:xfrm><a:off x="${emu(params.x)}" y="${emu(params.y)}"/><a:ext cx="${emu(params.w)}" cy="${emu(params.h)}"/></a:xfrm>
      <a:prstGeom prst="roundRect"><a:avLst/></a:prstGeom>
      ${fillXml}
      ${lnXml}
    </p:spPr>
    <p:txBody>
      <a:bodyPr wrap="square" lIns="91440" tIns="68580" rIns="91440" bIns="68580"/>
      <a:lstStyle/>
      ${pXml}
    </p:txBody>
  </p:sp>`;
}

function buildTableShapeXml(params: {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  headers: string[];
  rows: string[][];
  theme: DeckTheme;
}): string {
  const colCount = Math.max(1, params.headers.length);
  const colW = Math.floor(emu(params.w) / colCount);
  const allRows = [params.headers, ...params.rows.slice(0, 8)];
  const rowH = Math.max(emu(0.38), Math.floor(emu(params.h) / allRows.length));

  const gridCols = Array.from({ length: colCount }, () => `<a:gridCol w="${colW}"/>`).join("");

  const trXml = allRows
    .map((row, rowIdx) => {
      const isHeader = rowIdx === 0;
      const cellFill = isHeader ? params.theme.primary : rowIdx % 2 === 1 ? params.theme.surface : params.theme.bg;
      const cellTextColor = isHeader ? "#FFFFFF" : params.theme.text;
      const tcXml = Array.from({ length: colCount }, (_, cIdx) => {
        const val = row[cIdx] ?? "";
        return `<a:tc>
          <a:txBody>
            <a:bodyPr/>
            <a:lstStyle/>
            <a:p><a:r><a:rPr lang="en-US" sz="${isHeader ? 1200 : 1100}" b="${isHeader ? "1" : "0"}"><a:solidFill><a:srgbClr val="${hexNoHash(cellTextColor)}"/></a:solidFill></a:rPr><a:t>${escapeXml(String(val))}</a:t></a:r></a:p>
          </a:txBody>
          <a:tcPr><a:solidFill><a:srgbClr val="${hexNoHash(cellFill)}"/></a:solidFill></a:tcPr>
        </a:tc>`;
      }).join("");
      return `<a:tr h="${rowH}">${tcXml}</a:tr>`;
    })
    .join("");

  return `<p:graphicFrame>
    <p:nvGraphicFramePr>
      <p:cNvPr id="${params.id}" name="Table ${params.id}"/>
      <p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr>
      <p:nvPr/>
    </p:nvGraphicFramePr>
    <p:xfrm><a:off x="${emu(params.x)}" y="${emu(params.y)}"/><a:ext cx="${emu(params.w)}" cy="${emu(params.h)}"/></p:xfrm>
    <a:graphic>
      <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table">
        <a:tbl>
          <a:tblPr firstRow="1" bandRow="1"/>
          <a:tblGrid>${gridCols}</a:tblGrid>
          ${trXml}
        </a:tbl>
      </a:graphicData>
    </a:graphic>
  </p:graphicFrame>`;
}

function buildSlideXml(params: {
  slide: SlideSpec;
  theme: DeckTheme;
  imageRelId?: string;
}): string {
  const { slide, theme } = params;
  let shapeId = 2;
  const shapes: string[] = [];

  // Accent top bar
  shapes.push(
    buildTextShapeXml({
      id: shapeId++,
      name: "TopAccent",
      x: 0.6,
      y: 0.35,
      w: 1.2,
      h: 0.08,
      paragraphs: [{ text: "", fontSizePt: 8, colorHex: theme.primary }],
      fillHex: theme.primary,
    }),
  );

  // Action Title
  shapes.push(
    buildTextShapeXml({
      id: shapeId++,
      name: "SlideTitle",
      x: 0.6,
      y: 0.5,
      w: 12.1,
      h: 0.95,
      paragraphs: [
        {
          text: slide.title,
          fontSizePt: slide.layout === "title_hero" ? 32 : 24,
          bold: true,
          colorHex: theme.text,
        },
      ],
    }),
  );

  // Render blocks sequentially in clean native zones
  let cursorY = 1.6;
  const hasTwoCols = slide.blocks.length >= 2 && slide.layout === "chart_left_text_right";

  slide.blocks.forEach((block, idx) => {
    const colX = hasTwoCols ? (idx === 0 ? 0.6 : 6.9) : 0.6;
    const colW = hasTwoCols ? 5.8 : 12.1;
    const blockY = hasTwoCols ? 1.65 : cursorY;

    if (block.type === "bullets") {
      const h = Math.min(4.6, Math.max(1.4, block.items.length * 0.52 + 0.4));
      shapes.push(
        buildTextShapeXml({
          id: shapeId++,
          name: `Bullets ${idx}`,
          x: colX,
          y: blockY,
          w: colW,
          h,
          paragraphs: block.items.map((item) => ({
            text: item,
            fontSizePt: 16,
            colorHex: theme.text,
            bullet: true,
          })),
        }),
      );
      if (!hasTwoCols) cursorY += h + 0.2;
    } else if (block.type === "kpi_row") {
      const count = block.kpis.length;
      const gap = 0.25;
      const cardW = (colW - gap * (count - 1)) / count;
      block.kpis.forEach((kpi, kIdx) => {
        shapes.push(
          buildTextShapeXml({
            id: shapeId++,
            name: `KPI ${kIdx}`,
            x: colX + kIdx * (cardW + gap),
            y: blockY,
            w: cardW,
            h: 1.55,
            fillHex: theme.surface,
            borderHex: theme.border,
            paragraphs: [
              { text: kpi.value, fontSizePt: 26, bold: true, colorHex: theme.primary, align: "ctr" },
              { text: kpi.label, fontSizePt: 13, bold: true, colorHex: theme.text, align: "ctr" },
              ...(kpi.delta
                ? [{ text: kpi.delta, fontSizePt: 12, colorHex: theme.accent, align: "ctr" as const }]
                : []),
            ],
          }),
        );
      });
      if (!hasTwoCols) cursorY += 1.8;
    } else if (block.type === "table") {
      const h = Math.min(4.2, Math.max(1.8, (block.rows.length + 1) * 0.44));
      shapes.push(
        buildTableShapeXml({
          id: shapeId++,
          x: colX,
          y: blockY,
          w: colW,
          h,
          headers: block.headers,
          rows: block.rows,
          theme,
        }),
      );
      if (!hasTwoCols) cursorY += h + 0.25;
    } else if (block.type === "chart") {
      // Native editable bar representation + data callout
      const values = block.series[0]?.values ?? [];
      const maxVal = Math.max(1, ...values.map((v) => Math.abs(v)));
      const chartH = 3.6;
      shapes.push(
        buildTextShapeXml({
          id: shapeId++,
          name: `ChartFrame ${idx}`,
          x: colX,
          y: blockY,
          w: colW,
          h: chartH,
          fillHex: theme.surface,
          borderHex: theme.border,
          paragraphs: [
            {
              text: `${block.title || block.series[0]?.name || "Data Chart"}${block.annotation ? ` — ${block.annotation}` : ""}`,
              fontSizePt: 13,
              bold: true,
              colorHex: theme.primary,
            },
          ],
        }),
      );
      const barAreaY = blockY + 0.65;
      const barRowH = Math.min(0.42, (chartH - 0.9) / Math.max(1, block.labels.length));
      block.labels.slice(0, 7).forEach((label, bIdx) => {
        const val = values[bIdx] ?? 0;
        const barW = Math.max(0.35, ((colW - 2.4) * Math.abs(val)) / maxVal);
        const isHero =
          block.highlight && label.toLowerCase().includes(block.highlight.toLowerCase());
        shapes.push(
          buildTextShapeXml({
            id: shapeId++,
            name: `Bar ${bIdx}`,
            x: colX + 1.8,
            y: barAreaY + bIdx * barRowH,
            w: barW,
            h: barRowH * 0.72,
            fillHex: isHero ? theme.accent : theme.primary,
            paragraphs: [
              { text: `${label}: ${val.toLocaleString("en-US")}`, fontSizePt: 10, bold: true, colorHex: "#FFFFFF" },
            ],
          }),
        );
      });
      if (!hasTwoCols) cursorY += chartH + 0.2;
    } else if (block.type === "quote") {
      shapes.push(
        buildTextShapeXml({
          id: shapeId++,
          name: `Quote ${idx}`,
          x: colX,
          y: blockY,
          w: colW,
          h: 2.1,
          fillHex: theme.surface,
          borderHex: theme.primary,
          paragraphs: [
            { text: `“${block.quote}”`, fontSizePt: 18, bold: true, colorHex: theme.text },
            ...(block.attribution
              ? [{ text: `— ${block.attribution}`, fontSizePt: 13, colorHex: theme.muted }]
              : []),
          ],
        }),
      );
      if (!hasTwoCols) cursorY += 2.3;
    } else if (block.type === "callout") {
      shapes.push(
        buildTextShapeXml({
          id: shapeId++,
          name: `Callout ${idx}`,
          x: colX,
          y: blockY,
          w: colW,
          h: 1.5,
          fillHex: theme.surface,
          borderHex: theme.accent,
          paragraphs: [
            ...(block.heading
              ? [{ text: block.heading, fontSizePt: 14, bold: true, colorHex: theme.primary }]
              : []),
            { text: block.body, fontSizePt: 14, colorHex: theme.text },
          ],
        }),
      );
      if (!hasTwoCols) cursorY += 1.7;
    } else if (block.type === "image" && params.imageRelId) {
      shapes.push(`<p:pic>
        <p:nvPicPr>
          <p:cNvPr id="${shapeId++}" name="SlideVisual" descr="${escapeXml(block.alt)}"/>
          <p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr>
          <p:nvPr/>
        </p:nvPicPr>
        <p:blipFill>
          <a:blip r:embed="${params.imageRelId}"/>
          <a:stretch><a:fillRect/></a:stretch>
        </p:blipFill>
        <p:spPr>
          <a:xfrm><a:off x="${emu(colX)}" y="${emu(blockY)}"/><a:ext cx="${emu(Math.min(colW, 6.2))}" cy="${emu(3.4)}"/></a:xfrm>
          <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
        </p:spPr>
      </p:pic>`);
      if (!hasTwoCols) cursorY += 3.6;
    }
  });

  // Source & Slide Number Footer
  const sourceText =
    slide.sourceRefs.length > 0
      ? `Source: ${slide.sourceRefs.join(", ")}   |   Slide ${slide.slideNumber}`
      : `Slide ${slide.slideNumber}`;
  shapes.push(
    buildTextShapeXml({
      id: shapeId++,
      name: "Footer",
      x: 0.6,
      y: 6.9,
      w: 12.1,
      h: 0.4,
      paragraphs: [{ text: sourceText, fontSizePt: 10, colorHex: theme.muted, align: "r" }],
    }),
  );

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
       xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
       xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:bg><p:bgPr><a:solidFill><a:srgbClr val="${hexNoHash(theme.bg)}"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
      ${shapes.join("\n")}
    </p:spTree>
  </p:cSld>
</p:sld>`;
}

/**
 * Compiles DeckIR into a native, fully editable OpenXML `.pptx` file (Base64).
 * Uses `jszip` with zero native binary dependencies (Workers & Node compatible).
 */
export async function compileDeckToPptxBase64(deck: DeckIR): Promise<string> {
  const zip = new JSZip();
  const theme = getDeckTheme(deck.meta.themeId);

  const slideCount = deck.slides.length;
  const mediaFiles: Array<{ path: string; base64: string; ext: string }> = [];
  const slideOverrideTypes: string[] = [];

  for (let i = 0; i < slideCount; i++) {
    const slide = deck.slides[i];
    const slideNum = i + 1;
    slideOverrideTypes.push(
      `<Override PartName="/ppt/slides/slide${slideNum}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`,
    );
    slideOverrideTypes.push(
      `<Override PartName="/ppt/notesSlides/notesSlide${slideNum}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.notesSlide+xml"/>`,
    );

    const imgBlock = slide.blocks.find((b) => b.type === "image");
    let imageRelId: string | undefined;
    const extraRels: string[] = [];

    if (imgBlock && imgBlock.type === "image" && imgBlock.dataUrl.startsWith("data:image/")) {
      const match = imgBlock.dataUrl.match(/^data:image\/(\w+);base64,(.+)$/);
      if (match) {
        const ext = match[1] === "jpeg" ? "jpg" : match[1];
        const mediaName = `image${mediaFiles.length + 1}.${ext}`;
        mediaFiles.push({ path: `ppt/media/${mediaName}`, base64: match[2], ext });
        imageRelId = "rId3";
        extraRels.push(
          `<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/${mediaName}"/>`,
        );
      }
    }

    zip.file(
      `ppt/slides/slide${slideNum}.xml`,
      buildSlideXml({ slide, theme, imageRelId }),
    );
    zip.file(
      `ppt/slides/_rels/slide${slideNum}.xml.rels`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/notesSlide" Target="../notesSlides/notesSlide${slideNum}.xml"/>
  ${extraRels.join("\n  ")}
</Relationships>`,
    );

    zip.file(
      `ppt/notesSlides/notesSlide${slideNum}.xml`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:notes xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
         xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
         xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld><p:spTree>
    <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
    <p:grpSpPr/>
    ${buildTextShapeXml({
      id: 2,
      name: "NotesPlaceholder",
      x: 0.75,
      y: 1.0,
      w: 6.0,
      h: 4.5,
      paragraphs: [{ text: slide.speakerNotes, fontSizePt: 12, colorHex: "#111827" }],
    })}
  </p:spTree></p:cSld>
</p:notes>`,
    );
    zip.file(
      `ppt/notesSlides/_rels/notesSlide${slideNum}.xml.rels`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="../slides/slide${slideNum}.xml"/>
</Relationships>`,
    );
  }

  for (const m of mediaFiles) {
    zip.file(m.path, m.base64, { base64: true });
  }

  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
  <Default Extension="jpg" ContentType="image/jpeg"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  <Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
  <Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
  <Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>
  ${slideOverrideTypes.join("\n  ")}
</Types>`,
  );

  zip.file(
    "_rels/.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>`,
  );

  const sldIds = Array.from(
    { length: slideCount },
    (_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 3}"/>`,
  ).join("");
  const slideRels = Array.from(
    { length: slideCount },
    (_, i) =>
      `<Relationship Id="rId${i + 3}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i + 1}.xml"/>`,
  ).join("\n  ");

  zip.file(
    "ppt/presentation.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
                xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
                xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>
  <p:sldIdLst>${sldIds}</p:sldIdLst>
  <p:sldSz cx="${SLIDE_W_EMU}" cy="${SLIDE_H_EMU}" type="screen16x9"/>
  <p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>`,
  );

  zip.file(
    "ppt/_rels/presentation.xml.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/>
  ${slideRels}
</Relationships>`,
  );

  zip.file(
    "ppt/theme/theme1.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="${escapeXml(theme.name)}">
  <a:themeElements>
    <a:clrScheme name="${escapeXml(theme.name)}">
      <a:dk1><a:srgbClr val="${hexNoHash(theme.text)}"/></a:dk1>
      <a:lt1><a:srgbClr val="${hexNoHash(theme.bg)}"/></a:lt1>
      <a:dk2><a:srgbClr val="${hexNoHash(theme.muted)}"/></a:dk2>
      <a:lt2><a:srgbClr val="${hexNoHash(theme.surface)}"/></a:lt2>
      <a:accent1><a:srgbClr val="${hexNoHash(theme.primary)}"/></a:accent1>
      <a:accent2><a:srgbClr val="${hexNoHash(theme.accent)}"/></a:accent2>
      <a:accent3><a:srgbClr val="3B82F6"/></a:accent3>
      <a:accent4><a:srgbClr val="10B981"/></a:accent4>
      <a:accent5><a:srgbClr val="F59E0B"/></a:accent5>
      <a:accent6><a:srgbClr val="64748B"/></a:accent6>
      <a:hlink><a:srgbClr val="${hexNoHash(theme.primary)}"/></a:hlink>
      <a:folHlink><a:srgbClr val="${hexNoHash(theme.accent)}"/></a:folHlink>
    </a:clrScheme>
    <a:fontScheme name="${escapeXml(theme.name)}">
      <a:majorFont><a:latin typeface="${escapeXml(theme.headingFont)}"/></a:majorFont>
      <a:minorFont><a:latin typeface="${escapeXml(theme.bodyFont)}"/></a:minorFont>
    </a:fontScheme>
    <a:fmtScheme name="Default"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme>
  </a:themeElements>
</a:theme>`,
  );

  zip.file(
    "ppt/slideMasters/slideMaster1.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
             xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
             xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
  <p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>
  <p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst>
</p:sldMaster>`,
  );

  zip.file(
    "ppt/slideMasters/_rels/slideMaster1.xml.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/>
</Relationships>`,
  );

  zip.file(
    "ppt/slideLayouts/slideLayout1.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
             xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
             xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank">
  <p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
</p:sldLayout>`,
  );

  zip.file(
    "ppt/slideLayouts/_rels/slideLayout1.xml.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>
</Relationships>`,
  );

  return zip.generateAsync({ type: "base64" });
}

/* ────────────────────────── 2. HTML Slide Deck Compiler ────────────────────────── */

function renderHtmlBlock(block: SlideBlock, theme: DeckTheme): string {
  if (block.type === "bullets") {
    return `<ul class="bullets">${block.items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`;
  }
  if (block.type === "kpi_row") {
    return `<div class="kpi-grid">${block.kpis
      .map(
        (k) => `<div class="kpi-card">
          <div class="kpi-val">${escapeHtml(k.value)}</div>
          <div class="kpi-lbl">${escapeHtml(k.label)}</div>
          ${k.delta ? `<div class="kpi-delta">${escapeHtml(k.delta)}</div>` : ""}
        </div>`,
      )
      .join("")}</div>`;
  }
  if (block.type === "table") {
    const ths = block.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("");
    const trs = block.rows
      .map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(c)}</td>`).join("")}</tr>`)
      .join("");
    return `<table class="data-table"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>`;
  }
  if (block.type === "quote") {
    return `<blockquote class="quote">“${escapeHtml(block.quote)}”${
      block.attribution ? `<footer>— ${escapeHtml(block.attribution)}</footer>` : ""
    }</blockquote>`;
  }
  if (block.type === "callout") {
    return `<div class="callout">${
      block.heading ? `<strong>${escapeHtml(block.heading)}</strong>` : ""
    }<p>${escapeHtml(block.body)}</p></div>`;
  }
  if (block.type === "image") {
    return `<figure class="slide-img"><img src="${escapeHtml(block.dataUrl)}" alt="${escapeHtml(block.alt)}" />${
      block.caption ? `<figcaption>${escapeHtml(block.caption)}</figcaption>` : ""
    }</figure>`;
  }
  // Inline SVG Bar Chart
  const vals = block.series[0]?.values ?? [];
  const maxVal = Math.max(1, ...vals.map((v) => Math.abs(v)));
  const rows = block.labels
    .slice(0, 8)
    .map((label, idx) => {
      const val = vals[idx] ?? 0;
      const pct = Math.round((Math.abs(val) / maxVal) * 100);
      const isHero = block.highlight && label.toLowerCase().includes(block.highlight.toLowerCase());
      return `<div class="bar-row">
        <span class="bar-lbl">${escapeHtml(label)}</span>
        <div class="bar-track"><div class="bar-fill" style="width:${pct}%;background:${
          isHero ? theme.accent : theme.primary
        }"></div></div>
        <span class="bar-num">${val.toLocaleString("en-US")}</span>
      </div>`;
    })
    .join("");
  return `<div class="chart-box">
    <div class="chart-head"><span>${escapeHtml(block.title || block.series[0]?.name || "Chart")}</span>${
      block.annotation ? `<span class="chart-ann">${escapeHtml(block.annotation)}</span>` : ""
    }</div>
    ${rows}
  </div>`;
}

export function compileDeckToHtml(deck: DeckIR): string {
  const theme = getDeckTheme(deck.meta.themeId);
  const slidesHtml = deck.slides
    .map(
      (slide, i) => `<section class="slide${i === 0 ? " active" : ""}" data-index="${i}">
        <div class="accent-bar"></div>
        <h2>${escapeHtml(slide.title)}</h2>
        <div class="slide-body ${slide.layout === "chart_left_text_right" ? "two-col" : ""}">
          ${slide.blocks.map((b) => renderHtmlBlock(b, theme)).join("\n")}
        </div>
        <div class="slide-footer">
          <span>${slide.sourceRefs.length ? `Source: ${escapeHtml(slide.sourceRefs.join(", "))}` : ""}</span>
          <span>Slide ${slide.slideNumber} / ${deck.slides.length}</span>
        </div>
        <aside class="notes" hidden>${escapeHtml(slide.speakerNotes)}</aside>
      </section>`,
    )
    .join("\n");

  return `<!DOCTYPE html>
<html lang="${deck.meta.language}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escapeHtml(deck.meta.title)}</title>
<style>
  :root { --bg:${theme.bg}; --surface:${theme.surface}; --text:${theme.text}; --muted:${theme.muted}; --primary:${theme.primary}; --accent:${theme.accent}; --border:${theme.border}; }
  * { box-sizing:border-box; }
  body { margin:0; font-family:system-ui,-apple-system,"Noto Sans Bengali",sans-serif; background:#0b1120; color:var(--text); display:flex; flex-direction:column; align-items:center; justify-content:center; min-height:100vh; padding:16px; }
  .deck { width:min(1120px,100%); aspect-ratio:16/9; background:var(--bg); border-radius:14px; box-shadow:0 24px 60px rgba(0,0,0,.35); overflow:hidden; position:relative; }
  .slide { display:none; height:100%; padding:40px 52px 54px; flex-direction:column; }
  .slide.active { display:flex; }
  .accent-bar { width:72px; height:5px; background:var(--primary); border-radius:3px; margin-bottom:14px; }
  h2 { margin:0 0 22px; font-size:clamp(20px,2.5vw,32px); line-height:1.25; }
  .slide-body { flex:1; display:flex; flex-direction:column; gap:16px; overflow:auto; }
  .slide-body.two-col { display:grid; grid-template-columns:1fr 1fr; gap:24px; align-items:start; }
  .bullets { margin:0; padding-left:22px; font-size:18px; line-height:1.65; }
  .kpi-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(160px,1fr)); gap:14px; }
  .kpi-card { background:var(--surface); border:1px solid var(--border); border-radius:10px; padding:18px; text-align:center; }
  .kpi-val { font-size:28px; font-weight:700; color:var(--primary); }
  .kpi-lbl { font-size:13px; font-weight:600; margin-top:4px; }
  .kpi-delta { font-size:12px; color:var(--accent); margin-top:4px; }
  .data-table { width:100%; border-collapse:collapse; font-size:14px; }
  .data-table th { background:var(--primary); color:#fff; text-align:left; padding:10px; }
  .data-table td { border-bottom:1px solid var(--border); padding:9px 10px; }
  .chart-box { background:var(--surface); border:1px solid var(--border); border-radius:10px; padding:16px; }
  .chart-head { display:flex; justify-content:space-between; font-weight:600; margin-bottom:12px; }
  .chart-ann { color:var(--accent); font-size:13px; }
  .bar-row { display:grid; grid-template-columns:130px 1fr 70px; gap:10px; align-items:center; margin:8px 0; font-size:13px; }
  .bar-track { background:var(--border); height:14px; border-radius:7px; overflow:hidden; }
  .bar-fill { height:100%; border-radius:7px; }
  .quote { background:var(--surface); border-left:4px solid var(--primary); margin:0; padding:20px; border-radius:8px; font-size:20px; }
  .quote footer { margin-top:10px; font-size:14px; color:var(--muted); }
  .callout { background:var(--surface); border:1px solid var(--accent); border-radius:10px; padding:16px; }
  .slide-img img { max-height:300px; max-width:100%; border-radius:10px; object-fit:cover; }
  .slide-footer { position:absolute; bottom:14px; left:52px; right:52px; display:flex; justify-content:space-between; font-size:12px; color:var(--muted); }
  .controls { margin-top:14px; display:flex; gap:10px; align-items:center; color:#e2e8f0; font-size:13px; }
  .controls button { background:#1e293b; color:#fff; border:1px solid #334155; padding:7px 14px; border-radius:8px; cursor:pointer; }
  .notes-panel { width:min(1120px,100%); margin-top:10px; background:#1e293b; color:#e2e8f0; padding:12px 16px; border-radius:10px; font-size:13px; display:none; }
  .notes-panel.open { display:block; }
  @media print { body{background:#fff;padding:0;} .controls,.notes-panel{display:none!important;} .deck{box-shadow:none;aspect-ratio:auto;} .slide{display:flex!important;page-break-after:always;min-height:92vh;} }
</style>
</head>
<body>
  <div class="deck">${slidesHtml}</div>
  <div class="controls">
    <button onclick="go(-1)">← Prev</button>
    <span id="counter">1 / ${deck.slides.length}</span>
    <button onclick="go(1)">Next →</button>
    <button onclick="toggleNotes()">Notes (N)</button>
  </div>
  <div class="notes-panel" id="notesBox"></div>
  <script>
    let idx = 0; const slides = [...document.querySelectorAll('.slide')];
    const counter = document.getElementById('counter'); const notesBox = document.getElementById('notesBox');
    function show(n){ idx = Math.max(0, Math.min(slides.length - 1, n)); slides.forEach((s,i)=>s.classList.toggle('active', i===idx)); counter.textContent = (idx+1)+' / '+slides.length; notesBox.textContent = slides[idx].querySelector('.notes').textContent; }
    function go(d){ show(idx + d); }
    function toggleNotes(){ notesBox.classList.toggle('open'); }
    document.addEventListener('keydown', e => { if(e.key==='ArrowRight'||e.key===' ') go(1); if(e.key==='ArrowLeft') go(-1); if(e.key.toLowerCase()==='n') toggleNotes(); });
    show(0);
  </script>
</body>
</html>`;
}

/* ────────────────────────── 3. Speaker Notes Markdown ────────────────────────── */

export function compileDeckNotesMarkdown(deck: DeckIR): string {
  const header = [
    `# Presenter Script: ${deck.meta.title}`,
    "",
    `**Audience:** ${deck.meta.audience} | **Goal:** ${deck.meta.goal} | **Duration:** ~${deck.meta.durationMin} min | **Arc:** ${deck.meta.arc.toUpperCase()}`,
    `**Governing Thought:** ${deck.meta.governingThought}`,
    "",
  ];

  const slidesMd = deck.slides.map(
    (s) =>
      `## Slide ${s.slideNumber}: ${s.title} (~${s.estimatedMinutes} min)\n- **Layout:** \`${s.layout}\`\n- **Sources:** ${s.sourceRefs.length ? s.sourceRefs.join(", ") : "Qualitative / brief"}\n\n${s.speakerNotes}\n`,
  );

  return [...header, ...slidesMd].join("\n");
}

/* ────────────────────────── 4. A4 Canvas Blueprint Slots ────────────────────────── */

export function buildPresentationSlotValues(deck: DeckIR): LayoutSlotValues {
  const theme = getDeckTheme(deck.meta.themeId);
  const flowNodes = deck.slides.slice(0, 5).map((s, idx) => ({
    id: `s${idx + 1}`,
    label: `${s.slideNumber}. ${s.title.slice(0, 34)}`,
  }));

  const tableRows: string[][] = [
    ["Slide", "Action Title (Claim)", "Layout & Visual", "Source Ref"],
    ...deck.slides.slice(0, 7).map((s) => [
      String(s.slideNumber).padStart(2, "0"),
      s.title.slice(0, 78),
      s.layout,
      s.sourceRefs.slice(0, 2).join(", ") || "brief",
    ]),
  ];

  const metricsLines =
    deck.metrics.length > 0
      ? deck.metrics.slice(0, 4).map((m) => `• ${m.label}: ${m.value} [${m.sourceRef}]`).join("\n")
      : "• Qualitative & brief-grounded deck (no external tabular dataset provided)";

  return {
    heading: `Presentation: ${deck.meta.title}`.slice(0, 155),
    texts: [
      `DECK BRIEF & THEME\n• Audience: ${deck.meta.audience}\n• Goal: ${deck.meta.goal}\n• Duration: ${deck.meta.durationMin} min (${deck.slides.length} slides)  |  Arc: ${deck.meta.arc.toUpperCase()}  |  Theme: ${theme.name}`.slice(
        0,
        3900,
      ),
      `GOVERNING THOUGHT (MINTO PYRAMID)\n• Main Claim: ${deck.meta.governingThought}\n• Pillars: ${deck.meta.supportingPillars.join(" · ") || "Structured narrative arc"}`.slice(
        0,
        3900,
      ),
      `VERIFIED METRICS & QA STATUS\n${metricsLines}\n• QA: ${deck.qa.passed ? "Passed all overflow, density & contrast checks" : deck.qa.warnings.slice(0, 2).join(" | ")}`.slice(
        0,
        3900,
      ),
    ],
    diagrams: [
      {
        title: "Presentation Narrative Flow",
        nodes: flowNodes,
      },
    ],
    tables: [{ rows: tableRows }],
    lists: [
      {
        items: deck.slides.slice(0, 6).map((s) => ({
          text: `Slide ${s.slideNumber}: ${s.speakerNotes.slice(0, 160)}`,
          checked: false,
        })),
      },
    ],
  };
}
