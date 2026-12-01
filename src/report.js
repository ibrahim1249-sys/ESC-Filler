/* ESC Filler v2: builds the Word report from scratch and the Excel log. Runs in browser and node. */
(function (root) {
  const P = (typeof module !== 'undefined' && module.exports) ? require('./packs.js') : root.ESCPacks;

  const PAGE_W = 15840, PAGE_H = 12240, MARGIN = 720;      // US Letter landscape, 0.5" margins
  const TEXT_W = PAGE_W - 2 * MARGIN;                      // 14400 twips
  const EMU_PER_TWIP = 635;
  const APP_NAME = 'ESC Filler';
  const DEFAULT_COLOR = '4F8A12', GREY = 'F2F2F2', RED = 'FBE3D3';
  let TEAL = DEFAULT_COLOR, SHADE = 'E3EFD2';
  // light tint of a hex colour for table header rows
  function tint(hex, k) { const n = parseInt(hex, 16); const c = [16, 8, 0].map(b => (n >> b) & 255).map(v => Math.round(v + (255 - v) * k)); return c.map(v => v.toString(16).padStart(2, '0')).join('').toUpperCase(); }
  function setColor(hex) { const h = String(hex || '').replace('#', '').toUpperCase(); TEAL = /^[0-9A-F]{6}$/.test(h) ? h : DEFAULT_COLOR; SHADE = tint(TEAL, 0.85); }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  }
  const p2 = n => String(n).padStart(2, '0');
  function fmtDate(iso) { return iso ? String(iso).replace(/-/g, '/') : ''; }

  // ---------- run / paragraph / table helpers ----------
  function run(text, o = {}) {
    if (text == null || text === '') return '';
    const rpr = `<w:rPr>${o.bold ? '<w:b/>' : ''}${o.italic ? '<w:i/>' : ''}${o.color ? `<w:color w:val="${o.color}"/>` : ''}<w:sz w:val="${o.size || 18}"/><w:szCs w:val="${o.size || 18}"/></w:rPr>`;
    return String(text).split(/\r?\n/).map((line, i) =>
      (i ? `<w:r>${rpr}<w:br/></w:r>` : '') + `<w:r>${rpr}<w:t xml:space="preserve">${esc(line)}</w:t></w:r>`).join('');
  }
  function para(content, o = {}) {
    const ppr = `<w:pPr>${o.keepNext ? '<w:keepNext/>' : ''}<w:spacing w:before="${o.before || 0}" w:after="${o.after == null ? 0 : o.after}"/>${o.align ? `<w:jc w:val="${o.align}"/>` : ''}</w:pPr>`;
    return `<w:p>${ppr}${content}</w:p>`;
  }
  const P_ = (text, o, po) => para(run(text, o || {}), po || o || {});

  function cell(width, inner, o = {}) {
    const shade = o.fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${o.fill}"/>` : '';
    const span = o.span ? `<w:gridSpan w:val="${o.span}"/>` : '';
    const body = inner || para('');
    return `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/>${span}${shade}<w:vAlign w:val="${o.valign || 'top'}"/></w:tcPr>${body}</w:tc>`;
  }
  function tcText(width, text, o = {}) { return cell(width, P_(text, o), o); }
  function labelValue(width, label, value, o = {}) {
    return cell(width, para(run(label + ' ', { bold: true, color: '444444' }) + run(value || '', o.value)), o);
  }
  function table(widths, rowsXml, o = {}) {
    const borders = `<w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(b => `<w:${b} w:val="single" w:sz="4" w:space="0" w:color="9AA5A1"/>`).join('')}</w:tblBorders>`;
    return `<w:tbl><w:tblPr><w:tblW w:w="${widths.reduce((a, b) => a + b, 0)}" w:type="dxa"/>${borders}<w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="40" w:type="dxa"/><w:left w:w="80" w:type="dxa"/><w:bottom w:w="40" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${widths.map(w => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${rowsXml.join('')}</w:tbl>` + (o.noGap ? '' : para('', { after: 60 }));
  }
  function row(cells, o = {}) {
    return `<w:tr><w:trPr>${o.header ? '<w:tblHeader/>' : ''}${o.cantSplit !== false ? '<w:cantSplit/>' : ''}</w:trPr>${cells.join('')}</w:tr>`;
  }
  function sectionHead(text) {
    return table([TEXT_W], [row([cell(TEXT_W, P_(text, { bold: true, size: 20, color: 'FFFFFF', keepNext: true }), { fill: TEAL })])], { noGap: true });
  }

  // ---------- images ----------
  function fitPhoto(w, h, maxWtw, maxHtw) {
    const s = Math.min(maxWtw * EMU_PER_TWIP / w, maxHtw * EMU_PER_TWIP / h);
    return [Math.round(w * s), Math.round(h * s)];
  }
  function drawing(rid, cx, cy, id) {
    return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><wp:extent cx="${cx}" cy="${cy}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:docPr id="${id}" name="Photo ${id}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${id}" name="photo_${id}.jpg"/><pic:cNvPicPr><a:picLocks noChangeAspect="1"/></pic:cNvPicPr></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
  }

  // ---------- the report: one content model, rendered to Word and to PDF ----------
  // A block is a section bar, a note, a paragraph or a table. A table cell holds paragraphs;
  // a paragraph is either text {runs:[{text,bold,italic,color,size}], align, before, after}
  // or a picture {img:{bytes,w,h,ext}, maxW, maxH, align, after}. Sizes are in twips / half-points like Word.
  const RUN = (text, o = {}) => ({ text: text == null ? '' : String(text), bold: !!o.bold, italic: !!o.italic, color: o.color, size: o.size });
  const PP = (text, o = {}, po = {}) => ({ runs: [RUN(text, o)], align: po.align || o.align, before: po.before, after: po.after });
  const IMG = (photo, maxW, maxH, o = {}) => (photo && photo.bytes ? { img: photo, maxW, maxH, align: o.align || 'center', after: o.after } : null);
  const stamp = t => { const d = new Date(t); return `${d.getFullYear()}/${p2(d.getMonth() + 1)}/${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}`; };
  // photo plus a small "Taken ..." caption when the time is known
  const PHOTO = (photo, maxW, maxH) => photo && photo.bytes ? [IMG(photo, maxW, maxH, { after: photo.taken ? 0 : 40 }), photo.taken ? PP('Taken ' + stamp(photo.taken), { size: 13, color: '666666' }, { align: 'center', after: 60 }) : null] : [];
  const C = (text, o = {}) => ({ paras: [PP(text, o)], fill: o.fill, span: o.span, valign: o.valign });
  const CP = (paras, o = {}) => ({ paras: paras.filter(Boolean), fill: o.fill, span: o.span, valign: o.valign });

  function buildModel(r) {
    const pk = P.pack(r.site.pack);
    const ck = P.CHECKLISTS[pk.checklist] || P.CHECKLISTS.core;
    const v = r.visit, s = r.site, ins = r.inspector, co = r.company || {};
    setColor(co.reportColor);
    const blocks = [];
    let L = 0;
    const sec = t => blocks.push({ t: 'section', text: `${'ABCDEFGHIJ'[L++]}. ${t}` });
    const note = t => blocks.push({ t: 'note', text: t });
    const tbl = (widths, rows, header) => blocks.push({ t: 'table', widths, rows, header });
    const full = t => tbl([TEXT_W], [[C(t, { italic: true })]]);

    // Title block
    blocks.push({ t: 'table', widths: [9600, 4800], rows: [[
      CP([co.logo && co.logo.bytes ? IMG(co.logo, 4320, 1080, { align: 'left', after: 60 }) : null,
        PP(co.name || 'Erosion and Sediment Control', { bold: true, size: 22, color: TEAL }),
        PP('Erosion & Sediment Control Inspection Report', { bold: true, size: 30 })], { valign: 'center' }),
      CP([PP([co.address, co.phone].filter(Boolean).join('\n'), { size: 16, color: '444444' }, { align: 'right' }),
        PP(`Report no. ${s.jobNo || ''}-${(v.date || '').replace(/-/g, '')}`, { size: 16, color: '444444' }, { align: 'right', before: 40 })], { valign: 'center' })
    ]] });

    const half = TEXT_W / 2, q = half / 2;
    const kv = rows => tbl([q, q, q, q], rows.map(x => [C(x[0], { bold: true, fill: GREY }), C(x[1]), C(x[2], { bold: true, fill: GREY }), C(x[3])]));

    sec('PROJECT AND INSPECTOR');
    kv([
      ['Project name', [s.jobNo, s.name].filter(Boolean).join(' '), 'Inspection date', fmtDate(v.date)],
      ['Site address / location', s.address, 'Time on site', [v.timeIn, v.timeOut].filter(Boolean).join(' to ')],
      ['Municipality', pk.id === 'core' ? (s.municipalityName || '') : pk.name, 'Municipal file no.', s.fileNo],
      ['Owner / developer', s.owner, 'Contractor responsible for ESC', s.contractor],
      ['ESC consultant', s.escConsultant, 'ESC drawing(s) followed', s.drawings],
      ['Project start date', fmtDate(s.projectStart), 'Estimated end date', fmtDate(s.projectEnd)],
      ['ESC inspector', ins.name, 'Title and credentials', [ins.title, ins.credentials].filter(Boolean).join(', ')],
      ['Inspection company', ins.company || co.name, pk.requireProfessional ? 'Responsible ESC professional (P.Eng / CPESC)' : 'Responsible ESC professional', s.professional]
    ]);

    sec('INSPECTION DETAILS');
    const rainNote = (v.rain24 != null || v.rain48 != null) ? `${v.rain24 != null ? v.rain24.toFixed(1) + ' mm in last 24 h' : ''}${v.rain24 != null && v.rain48 != null ? ', ' : ''}${v.rain48 != null ? v.rain48.toFixed(1) + ' mm in last 48 h' : ''}` : '';
    const cd = [
      ['Reason for inspection', v.reason, 'Previous inspection', fmtDate(v.prevDate) || 'None on record'],
      ['Weather', v.weather, 'Rainfall', rainNote + (v.rainSource ? ` (${v.rainSource})` : '')],
      ['Ground condition', v.ground, 'Site status', v.status],
      ['Stage of construction', (v.stage || []).join(', '), 'Attendees', v.attendees],
    ];
    if (pk.recordNotified) cd.push(['Notified of deficiencies', v.notifiedWho, 'Notified when / how', v.notifiedWhen]);
    const nDef = (r.items || []).filter(i => i.condition !== 'ok').length, nUrg = (r.items || []).filter(i => i.condition !== 'ok' && i.priority === 'urgent').length;
    const nOpen = (r.previous || []).filter(x => x.status !== 'Fixed' && x.status !== 'No longer applicable').length;
    cd.unshift(['Overall assessment', v.closing || '', 'Deficiencies', `${nDef} new${nUrg ? ` (${nUrg} urgent)` : ''}, ${nOpen} carried forward open`]);
    kv(cd);

    sec(`INSPECTION CHECKLIST (${ck.name})`);
    const cw = [500, 7600, 700, 700, 700, 4200];
    const crows = ck.items.map((it, i) => {
      const a = (v.checklist && v.checklist[i]) || {};
      const flagged = a.a && a.a === it.flagOn;
      const mark = x => C(a.a === x ? 'X' : '', { bold: true, align: 'center', fill: a.a === x && flagged ? RED : undefined });
      return [C(String(i + 1), { align: 'center' }), C(it.q), mark('Yes'), mark('No'), mark('N/A'), C(a.note || '', { fill: flagged && !a.note ? RED : undefined })];
    });
    tbl(cw, crows, ['#', 'Question', 'Yes', 'No', 'N/A', 'Notes'].map((t, i) => C(t, { bold: true, fill: SHADE, align: i >= 2 && i <= 4 ? 'center' : undefined })));

    const samples = (v.water || []).filter(x => x && (x.ntu !== '' || x.ph !== '' || x.tss !== ''));
    if (pk.water || samples.length) {
      sec('WATER QUALITY MONITORING');
      if (pk.water) note('Limits (' + pk.short + '): ' + pk.water.text + '.');
      if (!samples.length) full(v.noDischarge ? 'No discharge from the site at the time of inspection; no samples taken.' : 'No samples recorded at this inspection.');
      else {
        const ww = [3000, 1100, 1500, 1200, 1400, 2600, 3600];
        tbl(ww, samples.map(x => {
          const flags = x.flags || [];
          return [C(x.point), C(x.time), C(x.ntu), C(x.ph), C(x.tss),
            C(flags.length ? 'Exceeds: ' + flags.join('; ') : (pk.water ? 'Within limits' : 'Recorded'), { bold: true, fill: flags.length ? RED : undefined }), C(x.note)];
        }), ['Sample point', 'Time', 'Turbidity (NTU)', 'pH', 'TSS (mg/L)', 'Result', 'Notes'].map(t => C(t, { bold: true, fill: SHADE })));
      }
    }

    sec('FOLLOW-UP OF DEFICIENCIES FROM PREVIOUS INSPECTIONS');
    if (!r.previous || !r.previous.length) full(r.previousNote || 'No open deficiencies carried forward.');
    else {
      const ew = [1400, 2100, 2100, 1100, 1300, 1100, 2300, 3000];
      tbl(ew, r.previous.map(pd => [C(pd.ref), C(pd.controlName), C(pd.location), C(fmtDate(pd.found)),
        C(pd.status, { bold: true, fill: /open|partly|not checked/i.test(pd.status) ? RED : undefined }),
        C(fmtDate(pd.corrected) + (pd.verifiedBy ? `\n(${pd.verifiedBy})` : '')), C(pd.note),
        pd.afterPhoto ? CP(PHOTO(pd.afterPhoto, ew[7] - 200, 2200)) : C(pd.status === 'Fixed' ? '' : 'Not re-photographed', { italic: true, color: '777777' })
      ]), ['Item', 'Control', 'Location', 'Found', 'Status', 'Date corrected', 'Notes', 'Current photo'].map(t => C(t, { bold: true, fill: SHADE })));
    }

    sec('CONTROL AND PRACTICE ASSESSMENT');
    if (pk.allControls) note('All controls and practices on the ESC drawing(s) being followed are listed below, including those found working.');
    const fw = [700, 2000, 3100, 3700, 2600, 2300];
    const frows = [];
    if (!r.items || !r.items.length) frows.push([C('No controls recorded at this inspection.', { italic: true, span: 6 })]);
    for (const it of r.items || []) {
      const c = P.control(it.control), cond = P.condition(it.condition);
      const pri = (P.PRIORITIES.find(x => x.id === it.priority) || {}).label || '';
      const isDef = it.condition !== 'ok';
      const photos = (it.photos || []).flatMap(ph => PHOTO(ph, fw[2] - 200, 2600)).filter(Boolean);
      frows.push([
        C(it.ref, { bold: true }),
        CP([PP(it.control === 'other' ? (it.otherName || 'Other') : c.name, { bold: true }), PP(it.location || '')]),
        photos.length ? CP(photos) : C('No photo', { italic: true, color: '777777' }),
        CP([PP(it.description || ''), it.note ? PP(it.note, { italic: true }, { before: 60 }) : null]),
        CP([PP(cond.req, { bold: true }), isDef && it.action ? PP(it.action, {}, { before: 40 }) : null], { fill: isDef ? RED : undefined }),
        isDef ? CP([PP(pri, { bold: true }), it.due ? PP('Due ' + fmtDate(it.due)) : null, it.responsible ? PP('By: ' + it.responsible) : null]) : C('-', { align: 'center' })
      ]);
    }
    tbl(fw, frows, ['Item', 'Control / location', 'Photo', 'Observations', 'Requirement', 'Priority / due / responsible'].map(t => C(t, { bold: true, fill: SHADE })));

    sec('SUMMARY AND SIGN-OFF');
    const defs = (r.items || []).filter(i => i.condition !== 'ok').length;
    const openPrev = (r.previous || []).filter(x => x.status !== 'Fixed' && x.status !== 'No longer applicable').length;
    const n = (r.items || []).length;
    const g = [
      ['Overall assessment', v.closing || ''],
      ['Summary', `${n} control${n === 1 ? '' : 's'} assessed, ${defs} new deficienc${defs === 1 ? 'y' : 'ies'}, ${openPrev} carried-forward item${openPrev === 1 ? '' : 's'} still open.` + (v.closingNote ? '\n' + v.closingNote : '')],
      ['Corrective action timeline', pk.dueRule || 'Corrective actions to be completed by the due dates listed in the control assessment above.'],
      ['Inspection requirements (' + pk.short + ')', `Frequency: ${pk.frequency}.\nEvent trigger: ${pk.rain.text}.${pk.melt ? ' Melt: ' + pk.melt + '.' : ''}`],
    ];
    if (pk.notes && pk.notes.length) g.push(['Local notes', pk.notes.join('\n')]);
    const gw = [3200, TEXT_W - 3200];
    tbl(gw, g.map(x => [C(x[0], { bold: true, fill: GREY }), C(x[1], x[0] === 'Overall assessment' ? { bold: true } : {})]));

    const sw = [3600, 3600, 3600, 3600];
    tbl(sw, [[
      CP([PP('Inspected by', { bold: true }), PP(ins.name), PP([ins.title, ins.credentials].filter(Boolean).join(', '), { size: 16 })]),
      CP([PP('Signature', { bold: true }), ins.signature && ins.signature.bytes ? IMG(ins.signature, 3000, 640, { align: 'left' }) : PP('\n\n')]),
      CP([PP(pk.requireProfessional ? 'Reviewed by (P.Eng / CPESC)' : 'Reviewed by', { bold: true }), PP(s.professional || '')]),
      CP([PP('Signature / stamp', { bold: true }), PP('\n\n')])
    ]]);

    blocks.push({ t: 'para', para: PP(`${APP_NAME} is a reporting tool. This report records the inspector's observations; it does not replace the inspector's judgment or the requirements of the approved ESC plan, permit or municipality. The inspector named above is responsible for its content. ` + (pk.retention || ''), { size: 14, color: '666666' }, { before: 60 }) });

    return {
      blocks,
      footer: `${s.jobNo || ''} ${s.name || ''}  |  ESC inspection ${fmtDate(v.date)}  |  ${pk.short} rules`,
      title: 'ESC Inspection ' + (s.jobNo || '') + ' ' + fmtDate(v.date),
      author: ins.name || APP_NAME
    };
  }

  // ---------- Word renderer ----------
  async function buildReport(JSZip, r) {
    const m = buildModel(r);
    const media = [];
    let imgId = 100;
    function addImage(photo, maxW, maxH) {
      const k = media.length + 1;
      const rid = `rIdImg${k}`, path = `media/photo_${k}.${photo.ext === 'png' ? 'png' : 'jpg'}`;
      media.push({ rid, path, bytes: photo.bytes });
      const [cx, cy] = fitPhoto(photo.w, photo.h, maxW, maxH);
      return drawing(rid, cx, cy, ++imgId);
    }
    const paraX = p => p.img ? para(addImage(p.img, p.maxW, p.maxH), { align: p.align, after: p.after })
      : para(p.runs.map(ru => run(ru.text, ru)).join(''), { align: p.align, before: p.before, after: p.after });
    const rowX = (widths, cells, o) => {
      let col = 0;
      return row(cells.map(c => {
        const w = widths.slice(col, col + (c.span || 1)).reduce((a, b) => a + b, 0); col += c.span || 1;
        return cell(w, c.paras.map(paraX).join('') || para(''), { fill: c.fill, span: c.span, valign: c.valign });
      }), o);
    };
    const body = m.blocks.map(b => {
      if (b.t === 'section') return sectionHead(b.text);
      if (b.t === 'note') return P_(b.text, { italic: true, size: 16, color: '555555' }, { after: 60 });
      if (b.t === 'para') return paraX(b.para);
      const rows = [];
      if (b.header) rows.push(rowX(b.widths, b.header, { header: true }));
      for (const rr of b.rows) rows.push(rowX(b.widths, rr));
      return table(b.widths, rows);
    });

    const sect = `<w:sectPr><w:footerReference w:type="default" r:id="rIdFooter1"/><w:pgSz w:w="${PAGE_W}" w:h="${PAGE_H}" w:orient="landscape"/><w:pgMar w:top="${MARGIN}" w:right="${MARGIN}" w:bottom="${MARGIN}" w:left="${MARGIN}" w:header="360" w:footer="360" w:gutter="0"/></w:sectPr>`;
    const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>${body.join('')}${sect}</w:body></w:document>`;
    const fr = `<w:rPr><w:sz w:val="14"/><w:color w:val="666666"/></w:rPr>`;
    const fld = (t) => `<w:r>${fr}<w:fldChar w:fldCharType="begin"/></w:r><w:r>${fr}<w:instrText xml:space="preserve"> ${t} </w:instrText></w:r><w:r>${fr}<w:fldChar w:fldCharType="separate"/></w:r><w:r>${fr}<w:t>1</w:t></w:r><w:r>${fr}<w:fldChar w:fldCharType="end"/></w:r>`;
    const footerXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:pPr><w:tabs><w:tab w:val="right" w:pos="${TEXT_W}"/></w:tabs></w:pPr>${run(m.footer, { size: 14, color: '666666' })}<w:r>${fr}<w:tab/><w:t xml:space="preserve">Page </w:t></w:r>${fld('PAGE')}<w:r>${fr}<w:t xml:space="preserve"> of </w:t></w:r>${fld('NUMPAGES')}</w:p></w:ftr>`;
    const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="Arial" w:cs="Arial"/><w:sz w:val="18"/><w:szCs w:val="18"/><w:lang w:val="en-CA"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style><w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style></w:styles>`;
    const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rIdFooter1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>${media.map(x => `<Relationship Id="${x.rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="${x.path}"/>`).join('')}</Relationships>`;
    const types = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`;
    const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    const core = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${esc(m.title)}</dc:title><dc:creator>${esc(m.author)}</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created></cp:coreProperties>`;

    const zip = new JSZip();
    zip.file('[Content_Types].xml', types);
    zip.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`);
    zip.file('docProps/core.xml', core);
    zip.file('word/document.xml', documentXml);
    zip.file('word/styles.xml', stylesXml);
    zip.file('word/footer1.xml', footerXml);
    zip.file('word/_rels/document.xml.rels', rels);
    for (const x of media) zip.file('word/' + x.path, x.bytes);
    return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  }

  // ---------- PDF renderer (same model, drawn with jsPDF; works offline) ----------
  function buildPdf(jsPDF, r) {
    const m = buildModel(r);
    const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'letter', compress: true });
    const PW = PAGE_W / 20, PH = PAGE_H / 20, MG = MARGIN / 20, BOTTOM = PH - MG - 6;
    const PAD = { t: 2.5, b: 2.5, l: 4, r: 4 };
    const pt = tw => tw / 20;
    const rgb = h => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    const clean = t => String(t == null ? '' : t)
      .replace(/[‘’′]/g, "'").replace(/[“”″]/g, '"').replace(/[–−]/g, '-').replace(/—/g, '-')
      .replace(/…/g, '...').replace(/≥/g, '>=').replace(/≤/g, '<=').replace(/ /g, ' ').replace(/[^\x09\x0A\x0D\x20-\x7E -ÿ]/g, '');
    const setFont = ru => { doc.setFont('helvetica', ru.bold && ru.italic ? 'bolditalic' : ru.bold ? 'bold' : ru.italic ? 'italic' : 'normal'); doc.setFontSize((ru.size || 18) / 2); };
    const lh = ru => (ru.size || 18) / 2 * 1.16;
    let y = MG;
    const newPage = () => { doc.addPage(); y = MG; };

    // measure / draw one paragraph inside width w; returns height
    function measurePara(p, w) {
      if (p.img) { const [cw, ch] = imgSize(p, w); return ch + pt(p.after || 0); }
      const ru = p.runs[0] || RUN('');
      setFont(ru);
      const lines = clean(ru.text) === '' ? [''] : doc.splitTextToSize(clean(ru.text), w);
      return pt(p.before || 0) + lines.length * lh(ru) + pt(p.after || 0);
    }
    function imgSize(p, w) {
      const maxW = Math.min(pt(p.maxW), w), maxH = pt(p.maxH);
      const s = Math.min(maxW / p.img.w, maxH / p.img.h);
      return [p.img.w * s, p.img.h * s];
    }
    function drawPara(p, x, yy, w) {
      if (p.img) {
        const [iw, ih] = imgSize(p, w);
        const ix = p.align === 'left' ? x : p.align === 'right' ? x + w - iw : x + (w - iw) / 2;
        try { doc.addImage(p.img.bytes, p.img.ext === 'png' ? 'PNG' : 'JPEG', ix, yy, iw, ih, undefined, 'FAST'); } catch (e) { /* unreadable image: leave the space blank */ }
        return ih + pt(p.after || 0);
      }
      const ru = p.runs[0] || RUN('');
      setFont(ru); doc.setTextColor(...rgb(ru.color || '1A1A1A'));
      const lines = clean(ru.text) === '' ? [''] : doc.splitTextToSize(clean(ru.text), w);
      let cy = yy + pt(p.before || 0);
      for (const ln of lines) {
        const base = cy + lh(ru) * 0.8;
        if (p.align === 'center') doc.text(ln, x + w / 2, base, { align: 'center' });
        else if (p.align === 'right') doc.text(ln, x + w, base, { align: 'right' });
        else doc.text(ln, x, base);
        cy += lh(ru);
      }
      return cy - yy + pt(p.after || 0);
    }
    const cellH = (c, w) => PAD.t + c.paras.reduce((a, p) => a + measurePara(p, w - PAD.l - PAD.r), 0) + PAD.b;
    function layoutRow(widths, cells) {
      let col = 0;
      const out = cells.map(c => { const w = pt(widths.slice(col, col + (c.span || 1)).reduce((a, b) => a + b, 0)); const x = MG + pt(widths.slice(0, col).reduce((a, b) => a + b, 0)); col += c.span || 1; return { c, x, w }; });
      return { cells: out, h: Math.max(...out.map(o => cellH(o.c, o.w)), 10) };
    }
    function drawRow(lr) {
      doc.setDrawColor(154, 165, 161); doc.setLineWidth(0.5);
      for (const { c, x, w } of lr.cells) {
        if (c.fill) { doc.setFillColor(...rgb(c.fill)); doc.rect(x, y, w, lr.h, 'F'); }
        doc.rect(x, y, w, lr.h, 'S');
        const contentH = cellH(c, w);
        let cy = y + PAD.t + (c.valign === 'center' ? (lr.h - contentH) / 2 : 0);
        for (const p of c.paras) cy += drawPara(p, x + PAD.l, cy, w - PAD.l - PAD.r);
      }
      y += lr.h;
    }
    for (let bi = 0; bi < m.blocks.length; bi++) {
      const b = m.blocks[bi];
      if (b.t === 'section') {
        const h = 16;
        if (y + h + 60 > BOTTOM) newPage();          // keep the bar with what follows
        doc.setFillColor(...rgb(TEAL)); doc.rect(MG, y, PW - 2 * MG, h, 'F');
        doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(255, 255, 255);
        doc.text(clean(b.text), MG + PAD.l, y + 11.2);
        y += h;
      } else if (b.t === 'note' || b.t === 'para') {
        const p = b.t === 'note' ? PP(b.text, { italic: true, size: 16, color: '555555' }, { after: 60 }) : b.para;
        const h = measurePara(p, PW - 2 * MG);
        if (y + h > BOTTOM) newPage();
        y += drawPara(p, MG, y + 2, PW - 2 * MG) + 2;
      } else {
        const head = b.header ? layoutRow(b.widths, b.header) : null;
        const rows = b.rows.map(rr => layoutRow(b.widths, rr));
        rows.forEach((lr, i) => {
          const need = lr.h + (i === 0 && head ? head.h : 0);
          if (y + need > BOTTOM && y > MG + 1) { newPage(); if (head) drawRow(head); }
          else if (i === 0 && head) drawRow(head);
          drawRow(lr);
        });
        y += 7;
      }
    }
    const pages = doc.getNumberOfPages();
    for (let i = 1; i <= pages; i++) {
      doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor(102, 102, 102);
      doc.text(clean(m.footer), MG, PH - MG / 2);
      doc.text(`Page ${i} of ${pages}`, PW - MG, PH - MG / 2, { align: 'right' });
    }
    doc.setProperties({ title: m.title, author: m.author, creator: APP_NAME });
    return new Uint8Array(doc.output('arraybuffer'));
  }

  // ---------- Excel log ----------
  function colName(i) { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
  // sheets: [{name, rows:[[...]], widths:[...]}]; first row is header
  async function buildXlsx(JSZip, sheets, color) {
    const zip = new JSZip();
    zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`);
    zip.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
    zip.file('xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name.slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`);
    zip.file('xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rIdS" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
    zip.file('xl/styles.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF${/^[0-9A-Fa-f]{6}$/.test(String(color || '')) ? String(color).toUpperCase() : DEFAULT_COLOR}"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFBFBFBF"/></left><right style="thin"><color rgb="FFBFBFBF"/></right><top style="thin"><color rgb="FFBFBFBF"/></top><bottom style="thin"><color rgb="FFBFBFBF"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`);
    sheets.forEach((sh, si) => {
      const cols = '<cols>' + sh.widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('') + '</cols>';
      const rowsXml = sh.rows.map((r, ri) => `<row r="${ri + 1}">` + r.map((val, ci) => {
        const ref = `${colName(ci)}${ri + 1}`, st = ri === 0 ? 1 : 2;
        if (typeof val === 'number' && isFinite(val)) return `<c r="${ref}" s="${st}"><v>${val}</v></c>`;
        return `<c r="${ref}" t="inlineStr" s="${st}"><is><t xml:space="preserve">${esc(val)}</t></is></c>`;
      }).join('') + '</row>').join('');
      const last = colName(sh.rows[0].length - 1) + sh.rows.length;
      zip.file(`xl/worksheets/sheet${si + 1}.xml`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>${cols}<sheetData>${rowsXml}</sheetData>${sh.rows.length > 1 ? `<autoFilter ref="A1:${last}"/>` : ''}</worksheet>`);
    });
    return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  // ---------- weather ----------
  const WMO = { 0: 'Clear', 1: 'Mainly clear', 2: 'Partly cloudy', 3: 'Overcast', 45: 'Fog', 48: 'Fog', 51: 'Light drizzle', 53: 'Drizzle', 55: 'Heavy drizzle', 56: 'Freezing drizzle', 57: 'Freezing drizzle', 61: 'Light rain', 63: 'Rain', 65: 'Heavy rain', 66: 'Freezing rain', 67: 'Freezing rain', 71: 'Light snow', 73: 'Snow', 75: 'Heavy snow', 77: 'Snow grains', 80: 'Rain showers', 81: 'Rain showers', 82: 'Heavy rain showers', 85: 'Snow showers', 86: 'Heavy snow showers', 95: 'Thunderstorms', 96: 'Thunderstorms with hail', 99: 'Thunderstorms with hail' };
  function weatherURL(lat, lon) {
    return `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code&hourly=precipitation,rain,showers,snowfall,temperature_2m&past_days=3&forecast_days=1&timezone=auto`;
  }
  // -> {text, temp, rain24, rain48, snow48, thaw}
  function parseWeather(j) {
    const cur = j.current;
    const sky = WMO[cur.weather_code] || 'Cloudy';
    const key = cur.time.slice(0, 13) + ':00';
    let idx = j.hourly.time.indexOf(key); if (idx < 0) idx = j.hourly.time.length - 1;
    const sum = (arr, hrs) => { let t = 0; for (let k = Math.max(0, idx - hrs + 1); k <= idx; k++) t += arr[k] || 0; return t; };
    const liquid = j.hourly.rain.map((r, k) => (r || 0) + (j.hourly.showers[k] || 0));
    const rain24 = sum(liquid, 24), rain48 = sum(liquid, 48), snow48 = sum(j.hourly.snowfall, 48);
    let hoursAbove = 0; for (let k = Math.max(0, idx - 47); k <= idx; k++) if ((j.hourly.temperature_2m[k] || 0) > 0) hoursAbove++;
    const temp = Math.round(cur.temperature_2m);
    let precip = rain48 < 0.2 && snow48 < 0.2 ? 'no precipitation in the past 48 hours' :
      [rain48 >= 0.2 ? `${rain48.toFixed(1)} mm rain` : '', snow48 >= 0.2 ? `${snow48.toFixed(1)} cm snow` : ''].filter(Boolean).join(' and ') + ' in the past 48 hours';
    return { text: `${temp}°C, ${sky}; ${precip}.`, temp, rain24, rain48, snow48, thawHours48: hoursAbove };
  }
  // Is an event inspection due under this pack?
  function rainTrigger(w, packId) {
    if (!w) return null;
    const pk = P.pack(packId);
    const amt = pk.rain.hours >= 48 ? w.rain48 : w.rain24;
    if (amt >= pk.rain.mm) return `${amt.toFixed(1)} mm in ${pk.rain.hours} h (trigger ${pk.rain.mm} mm)`;
    return null;
  }

  const api = { buildReport, buildPdf, buildModel, buildXlsx, weatherURL, parseWeather, rainTrigger, fmtDate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ESCReport = api;
})(this);
