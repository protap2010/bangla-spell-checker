/*
 * Paper তৈরি: একই লেখা থেকে HTML (→ PDF) আর DOCX।
 *   node paper/build.js            (দুই ভাষা)
 *   node paper/build.js en | bn
 *
 * লেখা আছে paper/content-en.js আর paper/content-bn.js-এ। সংখ্যাগুলো আসে
 * results/evaluation.json আর results/precision.json থেকে, তাই হাতে বসানো সংখ্যা নেই।
 * PDF বানাতে Microsoft Edge লাগে (Windows-এ থাকে); DOCX বানাতে npm-এর "docx" package।
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(__dirname, 'output');
const FIG = path.join(__dirname, 'figures');

function loadResults() {
  const ev = JSON.parse(fs.readFileSync(path.join(ROOT, 'results', 'evaluation.json'), 'utf8'));
  const pr = JSON.parse(fs.readFileSync(path.join(ROOT, 'results', 'precision.json'), 'utf8'));
  return { ev, pr };
}

// ---------- ইনলাইন markup: **bold**, *italic*, `code` ----------
function parseInline(text) {
  const parts = [];
  const re = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|_\{[^}]+\})/g;
  let last = 0;
  let m;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push({ t: text.slice(last, m.index) });
    const s = m[0];
    if (s.startsWith('**')) parts.push({ t: s.slice(2, -2), b: true });
    else if (s.startsWith('`')) parts.push({ t: s.slice(1, -1), code: true });
    else if (s.startsWith('_{')) parts.push({ t: s.slice(2, -1), sub: true });
    else parts.push({ t: s.slice(1, -1), i: true });
    last = m.index + s.length;
  }
  if (last < text.length) parts.push({ t: text.slice(last) });
  return parts;
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inlineHtml = (text) => parseInline(text).map((p) =>
  p.b ? `<b>${esc(p.t)}</b>` : p.i ? `<i>${esc(p.t)}</i>` : p.code ? `<code>${esc(p.t)}</code>` : p.sub ? `<sub>${esc(p.t)}</sub>` : esc(p.t)).join('');

// ---------- HTML ----------
function css(lang) {
  const twoCol = lang === 'en';
  const font = lang === 'en'
    ? '"Times New Roman", Times, "Nirmala UI", serif'
    : '"Nirmala UI", "Noto Sans Bengali", "Vrinda", serif';
  return `
  @page { size: ${twoCol ? 'Letter' : 'A4'}; margin: ${twoCol ? '0.75in 0.625in 1in 0.625in' : '20mm 20mm 20mm 20mm'}; }
  html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { font-family: ${font}; font-size: ${twoCol ? '10pt' : '11pt'}; line-height: ${twoCol ? 1.22 : 1.65}; color: #000; margin: 0; }
  h1.title { font-size: ${twoCol ? '22pt' : '19pt'}; text-align: center; font-weight: normal; margin: 0 0 8pt; line-height: 1.2; }
  .authors { text-align: center; font-size: ${twoCol ? '11pt' : '11pt'}; margin-bottom: 14pt; line-height: 1.35; }
  .authors .name { font-size: ${twoCol ? '11pt' : '12pt'}; }
  .authors .aff { font-style: italic; font-size: 10pt; }
  .body { ${twoCol ? 'column-count: 2; column-gap: 0.25in;' : ''} text-align: justify; }
  .abstract { font-weight: bold; font-size: ${twoCol ? '9pt' : '10.5pt'}; margin: 0 0 6pt; text-align: justify; }
  .abstract i { font-weight: bold; }
  .keywords { font-weight: bold; font-size: ${twoCol ? '9pt' : '10.5pt'}; margin: 0 0 10pt; text-align: justify; }
  h2 { font-size: 10pt; font-weight: normal; text-align: center; text-transform: ${twoCol ? 'uppercase' : 'none'}; font-variant: ${twoCol ? 'small-caps' : 'normal'}; margin: 10pt 0 5pt; ${twoCol ? '' : 'font-size: 13pt; font-weight: bold; text-align: left;'} break-after: avoid; }
  h3 { font-size: 10pt; font-style: italic; font-weight: normal; margin: 7pt 0 3pt; ${twoCol ? '' : 'font-size: 11.5pt; font-weight: bold; font-style: normal;'} break-after: avoid; }
  p { margin: 0 0 4pt; text-indent: ${twoCol ? '1em' : '0'}; }
  ul, ol { margin: 2pt 0 5pt; padding-left: 14pt; }
  li { margin-bottom: 1.5pt; }
  code { font-family: Consolas, "Courier New", monospace; font-size: 0.9em; }
  pre { font-family: Consolas, "Courier New", monospace; font-size: 8pt; background: #f4f4f4; padding: 4pt 6pt; white-space: pre-wrap; margin: 3pt 0 6pt; break-inside: avoid; }
  .eq { text-align: center; margin: 4pt 0 6pt; font-style: italic; }
  table { border-collapse: collapse; width: 100%; font-size: ${twoCol ? '8pt' : '9.5pt'}; margin: 2pt 0 8pt; break-inside: avoid; }
  th, td { border-top: 0.6pt solid #000; border-bottom: 0.6pt solid #000; padding: 1.5pt 3pt; text-align: center; }
  th { font-weight: bold; }
  td:first-child, th:first-child { text-align: left; }
  .tcap { text-align: center; font-size: ${twoCol ? '8pt' : '9.5pt'}; margin: 6pt 0 2pt; ${twoCol ? 'font-variant: small-caps;' : 'font-weight: bold;'} break-after: avoid; }
  figure { margin: 6pt 0 8pt; text-align: center; break-inside: avoid; }
  figure img { width: 100%; }
  figcaption { font-size: ${twoCol ? '8pt' : '9.5pt'}; text-align: ${twoCol ? 'left' : 'center'}; margin-top: 3pt; }
  .refs { font-size: ${twoCol ? '8pt' : '9.5pt'}; padding-left: 0; list-style: none; }
  .refs li { margin-bottom: 2pt; padding-left: 2.2em; text-indent: -2.2em; text-align: left; }
  .note { font-size: 8.5pt; border: 0.6pt solid #999; padding: 4pt 6pt; margin: 6pt 0; }
  `;
}

function blockHtml(b) {
  if (typeof b === 'string') return `<p>${inlineHtml(b)}</p>`;
  switch (b.type) {
    case 'h3': return `<h3>${inlineHtml(b.text)}</h3>`;
    case 'list': return `<${b.ordered ? 'ol' : 'ul'}>${b.items.map((i) => `<li>${inlineHtml(i)}</li>`).join('')}</${b.ordered ? 'ol' : 'ul'}>`;
    case 'eq': return `<div class="eq">${inlineHtml(b.text)}</div>`;
    case 'code': return `<pre>${esc(b.text)}</pre>`;
    case 'figure': return `<figure><img src="${path.join(FIG, b.src).replace(/\\/g, '/')}"><figcaption>${inlineHtml(b.caption)}</figcaption></figure>`;
    case 'table': return `<div class="tcap">${inlineHtml(b.caption)}</div><table><tr>${b.head.map((h) => `<th>${inlineHtml(h)}</th>`).join('')}</tr>${b.rows.map((r) => `<tr>${r.map((c) => `<td>${inlineHtml(String(c))}</td>`).join('')}</tr>`).join('')}</table>`;
    case 'note': return `<div class="note">${inlineHtml(b.text)}</div>`;
    default: throw new Error('Unknown block ' + b.type);
  }
}

function toHtml(doc, lang) {
  const sections = doc.sections.map((s) => `<h2>${inlineHtml(s.h)}</h2>${s.blocks.map(blockHtml).join('')}`).join('');
  const refs = `<h2>${lang === 'en' ? 'References' : 'তথ্যসূত্র'}</h2><ol class="refs">${doc.references.map((r, i) => `<li>[${i + 1}] ${inlineHtml(r)}</li>`).join('')}</ol>`;
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><title>${esc(doc.title)}</title><style>${css(lang)}</style></head><body>
  <h1 class="title">${esc(doc.title)}</h1>
  <div class="authors">${doc.authors.map((a) => `<div class="name">${esc(a.name)}</div><div class="aff">${esc(a.aff)}</div><div>${esc(a.email)}</div>`).join('')}</div>
  <div class="body">
  <p class="abstract"><i>${lang === 'en' ? 'Abstract' : 'সারসংক্ষেপ'}</i>—${inlineHtml(doc.abstract)}</p>
  <p class="keywords"><i>${lang === 'en' ? 'Index Terms' : 'মূল শব্দ'}</i>—${esc(doc.keywords)}</p>
  ${sections}${refs}
  </div></body></html>`;
}

function edgePath() {
  const candidates = [
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe'
  ];
  return candidates.find((p) => fs.existsSync(p));
}

function htmlToPdf(htmlFile, pdfFile) {
  const edge = edgePath();
  if (!edge) { console.warn('Edge not found; skipping PDF'); return; }
  const profile = path.join(require('os').tmpdir(), 'paper-edge-profile');
  execFileSync(edge, ['--headless=new', '--disable-gpu', '--no-pdf-header-footer', `--user-data-dir=${profile}`,
    `--print-to-pdf=${pdfFile}`, 'file:///' + htmlFile.replace(/\\/g, '/')], { stdio: 'ignore' });
}

// ---------- DOCX ----------
function toDocx(doc, lang) {
  let D;
  try { D = require('docx'); } catch (e) {
    console.warn('npm package "docx" not installed; skipping DOCX (run: npm install docx)');
    return null;
  }
  const twoCol = lang === 'en';
  const font = lang === 'en' ? 'Times New Roman' : 'Nirmala UI';
  const size = twoCol ? 20 : 22; // half-points
  const runs = (text, extra = {}) => parseInline(text).map((p) => new D.TextRun({
    text: p.t, bold: p.b || extra.bold, italics: p.i || extra.italics, subScript: p.sub,
    font: p.code ? 'Consolas' : font, size: extra.size || size
  }));
  const para = (text, opts = {}) => new D.Paragraph({
    children: runs(text, opts.run || {}),
    alignment: opts.align || D.AlignmentType.JUSTIFIED,
    spacing: { after: opts.after === undefined ? 80 : opts.after, line: twoCol ? 240 : 300 },
    indent: opts.indent,
    keepNext: opts.keepNext
  });

  // কলামের প্রস্থ (DXA): Letter 8.5in, margin 0.625in, gutter 0.25in → কলাম 3.5in
  const pageW = twoCol ? 12240 : 11906;
  const marginLR = twoCol ? 900 : 1134;
  const colW = twoCol ? Math.floor((pageW - 2 * marginLR - 360) / 2) : pageW - 2 * marginLR;

  function table(b) {
    const n = b.head.length;
    const first = Math.round(colW * (n > 4 ? 0.3 : 0.4));
    const other = Math.floor((colW - first) / (n - 1));
    const widths = [first].concat(Array(n - 1).fill(other));
    widths[n - 1] = colW - widths.slice(0, n - 1).reduce((a, c) => a + c, 0);
    const border = { style: D.BorderStyle.SINGLE, size: 4, color: '000000' };
    const none = { style: D.BorderStyle.NONE, size: 0, color: 'FFFFFF' };
    const cell = (text, i, bold) => new D.TableCell({
      width: { size: widths[i], type: D.WidthType.DXA },
      borders: { top: border, bottom: border, left: none, right: none },
      margins: { top: 30, bottom: 30, left: 60, right: 60 },
      children: [new D.Paragraph({ alignment: i === 0 ? D.AlignmentType.LEFT : D.AlignmentType.CENTER,
        children: runs(String(text), { bold, size: twoCol ? 16 : 19 }) })]
    });
    return [
      new D.Paragraph({ alignment: D.AlignmentType.CENTER, keepNext: true, spacing: { before: 120, after: 60 },
        children: runs(b.caption, { size: twoCol ? 16 : 19, bold: !twoCol }) }),
      new D.Table({
        width: { size: colW, type: D.WidthType.DXA }, columnWidths: widths,
        rows: [new D.TableRow({ tableHeader: true, children: b.head.map((h, i) => cell(h, i, true)) })]
          .concat(b.rows.map((r) => new D.TableRow({ children: r.map((c, i) => cell(c, i, false)) })))
      }),
      new D.Paragraph({ spacing: { after: 80 }, children: [] })
    ];
  }

  function figure(b) {
    const png = path.join(FIG, b.src.replace(/\.svg$/, '.png'));
    const img = fs.readFileSync(png);
    // PNG-এর আসল মাপ পড়ে অনুপাত ঠিক রাখা
    const w = img.readUInt32BE(16), h = img.readUInt32BE(20);
    const widthPx = Math.round(colW / 1440 * 96);
    return [
      new D.Paragraph({ alignment: D.AlignmentType.CENTER, keepNext: true, children: [new D.ImageRun({
        type: 'png', data: img, transformation: { width: widthPx, height: Math.round(widthPx * h / w) } })] }),
      new D.Paragraph({ alignment: twoCol ? D.AlignmentType.LEFT : D.AlignmentType.CENTER, spacing: { after: 140 },
        children: runs(b.caption, { size: twoCol ? 16 : 19 }) })
    ];
  }

  function blockDocx(b) {
    if (typeof b === 'string') return [para(b, { indent: twoCol ? { firstLine: 200 } : undefined })];
    switch (b.type) {
      case 'h3': return [para(b.text, { run: { italics: twoCol, bold: !twoCol }, align: D.AlignmentType.LEFT, keepNext: true, after: 40 })];
      case 'list': return b.items.map((it) => new D.Paragraph({
        children: runs(it), numbering: { reference: b.ordered ? 'num' : 'bul', level: 0 },
        alignment: D.AlignmentType.JUSTIFIED, spacing: { after: 40, line: twoCol ? 240 : 300 } }));
      case 'eq': return [para(b.text, { align: D.AlignmentType.CENTER, run: { italics: true } })];
      case 'code': return b.text.split('\n').map((line, i, arr) => new D.Paragraph({
        spacing: { after: i === arr.length - 1 ? 100 : 0 }, shading: { type: D.ShadingType.CLEAR, fill: 'F4F4F4', color: 'auto' },
        children: [new D.TextRun({ text: line || ' ', font: 'Consolas', size: twoCol ? 15 : 17 })] }));
      case 'figure': return figure(b);
      case 'table': return table(b);
      case 'note': return [para(b.text, { run: { size: twoCol ? 17 : 19 } })];
      default: throw new Error('Unknown block ' + b.type);
    }
  }

  const heading = (text) => new D.Paragraph({
    alignment: twoCol ? D.AlignmentType.CENTER : D.AlignmentType.LEFT, keepNext: true,
    spacing: { before: 200, after: 100 },
    children: runs(twoCol ? text.toUpperCase() : text, { size: twoCol ? 20 : 26, bold: !twoCol })
  });

  const front = [
    new D.Paragraph({ alignment: D.AlignmentType.CENTER, spacing: { after: 160 },
      children: [new D.TextRun({ text: doc.title, font, size: twoCol ? 44 : 38 })] })
  ];
  for (const a of doc.authors) {
    front.push(new D.Paragraph({ alignment: D.AlignmentType.CENTER, children: [new D.TextRun({ text: a.name, font, size: 22 })] }));
    front.push(new D.Paragraph({ alignment: D.AlignmentType.CENTER, children: [new D.TextRun({ text: a.aff, font, size: 20, italics: true })] }));
    front.push(new D.Paragraph({ alignment: D.AlignmentType.CENTER, spacing: { after: 240 }, children: [new D.TextRun({ text: a.email, font, size: 20 })] }));
  }

  const body = [];
  body.push(new D.Paragraph({ alignment: D.AlignmentType.JUSTIFIED, spacing: { after: 100 },
    children: [new D.TextRun({ text: (lang === 'en' ? 'Abstract' : 'সারসংক্ষেপ') + '—', bold: true, italics: true, font, size: twoCol ? 18 : 21 })]
      .concat(runs(doc.abstract, { bold: true, size: twoCol ? 18 : 21 })) }));
  body.push(new D.Paragraph({ alignment: D.AlignmentType.JUSTIFIED, spacing: { after: 160 },
    children: [new D.TextRun({ text: (lang === 'en' ? 'Index Terms' : 'মূল শব্দ') + '—', bold: true, italics: true, font, size: twoCol ? 18 : 21 }),
      new D.TextRun({ text: doc.keywords, bold: true, font, size: twoCol ? 18 : 21 })] }));
  for (const s of doc.sections) {
    body.push(heading(s.h));
    for (const b of s.blocks) body.push(...blockDocx(b));
  }
  body.push(heading(lang === 'en' ? 'References' : 'তথ্যসূত্র'));
  doc.references.forEach((r, i) => body.push(new D.Paragraph({
    spacing: { after: 40 }, indent: { left: 400, hanging: 400 },
    children: [new D.TextRun({ text: `[${i + 1}] `, font, size: twoCol ? 16 : 19 })].concat(runs(r, { size: twoCol ? 16 : 19 })) })));

  const pageProps = { page: { size: { width: pageW, height: twoCol ? 15840 : 16838 },
    margin: { top: twoCol ? 1080 : 1134, bottom: twoCol ? 1440 : 1134, left: marginLR, right: marginLR } } };
  return new D.Document({
    creator: doc.authors[0].name,
    title: doc.title,
    styles: { default: { document: { run: { font, size } } } },
    numbering: { config: [
      { reference: 'bul', levels: [{ level: 0, format: D.LevelFormat.BULLET, text: '•', alignment: D.AlignmentType.LEFT, style: { paragraph: { indent: { left: 360, hanging: 240 } } } }] },
      { reference: 'num', levels: [{ level: 0, format: D.LevelFormat.DECIMAL, text: '%1)', alignment: D.AlignmentType.LEFT, style: { paragraph: { indent: { left: 360, hanging: 300 } } } }] }
    ] },
    sections: [
      { properties: pageProps, children: front },
      { properties: { ...pageProps, type: D.SectionType.CONTINUOUS, column: twoCol ? { count: 2, space: 360 } : undefined }, children: body }
    ]
  });
}

async function build(lang) {
  const R = loadResults();
  const doc = require(path.join(__dirname, `content-${lang}.js`))(R);
  fs.mkdirSync(OUT, { recursive: true });
  const base = lang === 'en' ? 'Mollick_Bangla_Shatva_Natva_Spell_Checker_EN' : 'Mollick_Bangla_Shatva_Natva_Spell_Checker_BN';
  const html = path.join(OUT, base + '.html');
  fs.writeFileSync(html, toHtml(doc, lang), 'utf8');
  htmlToPdf(html, path.join(OUT, base + '.pdf'));
  const d = toDocx(doc, lang);
  if (d) {
    const D = require('docx');
    fs.writeFileSync(path.join(OUT, base + '.docx'), await D.Packer.toBuffer(d));
  }
  console.log('Built', lang, '→', path.join(OUT, base + '.{html,pdf,docx}'));
}

(async () => {
  const langs = process.argv[2] ? [process.argv[2]] : ['en', 'bn'];
  for (const l of langs) await build(l);
})().catch((e) => { console.error(e); process.exit(1); });
