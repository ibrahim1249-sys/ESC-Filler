/* ESC Filler v2: builds the Word report from scratch and the Excel log. Runs in browser and node. */
(function (root) {
  const P = (typeof module !== 'undefined' && module.exports) ? require('./packs.js') : root.ESCPacks;

  const PAGE_W = 15840, PAGE_H = 12240, MARGIN = 720;      // US Letter landscape, 0.5" margins
  const TEXT_W = PAGE_W - 2 * MARGIN;                      // 14400 twips
  const EMU_PER_TWIP = 635;
  const TEAL = '4F8A12', SHADE = 'E3EFD2', GREY = 'F2F2F2', RED = 'FBE3D3';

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

  // ---------- the report ----------
  // r = { company, inspector, site, visit, previous:[...], items:[...] }  (see app for shapes)
  async function buildReport(JSZip, r) {
    const pk = P.pack(r.site.pack);
    const ck = P.CHECKLISTS[pk.checklist] || P.CHECKLISTS.core;
    const media = [];       // {rid, path, bytes}
    let imgId = 100;
    function addImage(photo, maxW, maxH) {
      if (!photo || !photo.bytes) return '';
      const n = media.length + 1;
      const rid = `rIdImg${n}`, path = `media/photo_${n}.jpg`;
      media.push({ rid, path, bytes: photo.bytes });
      const [cx, cy] = fitPhoto(photo.w, photo.h, maxW, maxH);
      return drawing(rid, cx, cy, ++imgId);
    }

    const v = r.visit, s = r.site, ins = r.inspector, co = r.company || {};
    let L = 0; const sec = t => sectionHead(`${'ABCDEFGHIJ'[L++]}. ${t}`);
    const body = [];

    // Title block
    body.push(table([9600, 4800], [row([
      cell(9600, P_(co.name || 'Erosion and Sediment Control', { bold: true, size: 22, color: TEAL }) + P_('Erosion & Sediment Control Inspection Report', { bold: true, size: 30 }), { valign: 'center' }),
      cell(4800, P_([co.address, co.phone].filter(Boolean).join('\n'), { size: 16, color: '444444' }, { align: 'right' }) +
        P_(`Report no. ${s.jobNo || ''}-${(v.date || '').replace(/-/g, '')}`, { size: 16, color: '444444' }), { valign: 'center' })
    ])]));

    // A + B: project and inspector
    const half = TEXT_W / 2;
    body.push(sec('PROJECT AND INSPECTOR'));
    const ab = [
      ['Project name', [s.jobNo, s.name].filter(Boolean).join(' '), 'Inspection date', fmtDate(v.date)],
      ['Site address / location', s.address, 'Time on site', [v.timeIn, v.timeOut].filter(Boolean).join(' to ')],
      ['Municipality', pk.id === 'core' ? (s.municipalityName || '') : pk.name, 'Municipal file no.', s.fileNo],
      ['Owner / developer', s.owner, 'Contractor responsible for ESC', s.contractor],
      ['ESC consultant', s.escConsultant, 'ESC drawing(s) followed', s.drawings],
      ['Project start date', fmtDate(s.projectStart), 'Estimated end date', fmtDate(s.projectEnd)],
      ['ESC inspector', ins.name, 'Title and credentials', [ins.title, ins.credentials].filter(Boolean).join(', ')],
      ['Inspection company', ins.company || co.name, pk.requireProfessional ? 'Responsible ESC professional (P.Eng / CPESC)' : 'Responsible ESC professional', s.professional]
    ];
    body.push(table([half / 2, half / 2 + 0, half / 2, half / 2], ab.map(x => row([
      tcText(half / 2, x[0], { bold: true, fill: GREY }), tcText(half / 2, x[1]),
      tcText(half / 2, x[2], { bold: true, fill: GREY }), tcText(half / 2, x[3])]))));

    // C: inspection details
    body.push(sec('INSPECTION DETAILS'));
    const rainNote = (v.rain24 != null || v.rain48 != null) ? `${v.rain24 != null ? v.rain24.toFixed(1) + ' mm in last 24 h' : ''}${v.rain24 != null && v.rain48 != null ? ', ' : ''}${v.rain48 != null ? v.rain48.toFixed(1) + ' mm in last 48 h' : ''}` : '';
    const cd = [
      ['Reason for inspection', v.reason, 'Previous inspection', fmtDate(v.prevDate) || 'None on record'],
      ['Weather', v.weather, 'Rainfall', rainNote + (v.rainSource ? ` (${v.rainSource})` : '')],
      ['Ground condition', v.ground, 'Site status', v.status],
      ['Stage of construction', (v.stage || []).join(', '), 'Attendees', v.attendees],
    ];
    if (pk.recordNotified) cd.push(['Notified of deficiencies', v.notifiedWho, 'Notified when / how', v.notifiedWhen]);
    body.push(table([half / 2, half / 2, half / 2, half / 2], cd.map(x => row([
      tcText(half / 2, x[0], { bold: true, fill: GREY }), tcText(half / 2, x[1]),
      tcText(half / 2, x[2], { bold: true, fill: GREY }), tcText(half / 2, x[3])]))));

    // D: checklist
    body.push(sec(`INSPECTION CHECKLIST (${ck.name})`));
    const cw = [500, 7600, 700, 700, 700, 4200];
    const crow = [row(['#', 'Question', 'Yes', 'No', 'N/A', 'Notes'].map((t, i) => tcText(cw[i], t, { bold: true, fill: SHADE, align: i >= 2 && i <= 4 ? 'center' : undefined })), { header: true })];
    ck.items.forEach((it, i) => {
      const a = (v.checklist && v.checklist[i]) || {};
      const flagged = a.a && a.a === it.flagOn;
      const mark = (x, k) => tcText(cw[k], a.a === x ? 'X' : '', { bold: true, align: 'center', fill: a.a === x && flagged ? RED : undefined });
      crow.push(row([tcText(cw[0], String(i + 1), { align: 'center' }), tcText(cw[1], it.q),
        mark('Yes', 2), mark('No', 3), mark('N/A', 4), tcText(cw[5], a.note || '', { fill: flagged && !a.note ? RED : undefined })]));
    });
    body.push(table(cw, crow));

    // Water quality monitoring (optional)
    const samples = (v.water || []).filter(x => x && (x.ntu !== '' || x.ph !== '' || x.tss !== ''));
    if (pk.water || samples.length) {
      body.push(sec('WATER QUALITY MONITORING'));
      if (pk.water) body.push(P_('Limits (' + pk.short + '): ' + pk.water.text + '.', { italic: true, size: 16, color: '555555' }, { after: 60 }));
      if (!samples.length) body.push(table([TEXT_W], [row([tcText(TEXT_W, v.noDischarge ? 'No discharge from the site at the time of inspection; no samples taken.' : 'No samples recorded at this inspection.', { italic: true })])]));
      else {
        const ww = [3000, 1100, 1500, 1200, 1400, 2600, 3600];
        const wr = [row(['Sample point', 'Time', 'Turbidity (NTU)', 'pH', 'TSS (mg/L)', 'Result', 'Notes'].map((t, i) => tcText(ww[i], t, { bold: true, fill: SHADE })), { header: true })];
        for (const x of samples) {
          const flags = x.flags || [];
          wr.push(row([tcText(ww[0], x.point), tcText(ww[1], x.time), tcText(ww[2], x.ntu), tcText(ww[3], x.ph), tcText(ww[4], x.tss),
            tcText(ww[5], flags.length ? 'Exceeds: ' + flags.join('; ') : (pk.water ? 'Within limits' : 'Recorded'), { bold: true, fill: flags.length ? RED : undefined }), tcText(ww[6], x.note)]));
        }
        body.push(table(ww, wr));
      }
    }

    // E: previous deficiencies follow-up
    body.push(sec('FOLLOW-UP OF DEFICIENCIES FROM PREVIOUS INSPECTIONS'));
    if (!r.previous || !r.previous.length) {
      body.push(table([TEXT_W], [row([tcText(TEXT_W, r.previousNote || 'No open deficiencies carried forward.', { italic: true })])]));
    } else {
      const ew = [900, 2300, 2300, 1100, 1300, 1100, 2400, 3000];
      const er = [row(['Item', 'Control', 'Location', 'Found', 'Status', 'Date corrected', 'Notes', 'Current photo'].map((t, i) => tcText(ew[i], t, { bold: true, fill: SHADE })), { header: true })];
      for (const pdef of r.previous) {
        const img = pdef.afterPhoto ? addImage(pdef.afterPhoto, ew[7] - 200, 2200) : '';
        er.push(row([tcText(ew[0], pdef.ref), tcText(ew[1], pdef.controlName), tcText(ew[2], pdef.location), tcText(ew[3], fmtDate(pdef.found)),
          tcText(ew[4], pdef.status, { bold: true, fill: /open|partly/i.test(pdef.status) ? RED : undefined }),
          tcText(ew[5], fmtDate(pdef.corrected) + (pdef.verifiedBy ? `\n(${pdef.verifiedBy})` : '')), tcText(ew[6], pdef.note),
          cell(ew[7], img ? para(img, { align: 'center' }) : P_(pdef.status === 'Fixed' ? '' : 'Not re-photographed', { italic: true, color: '777777' }))]));
      }
      body.push(table(ew, er));
    }

    // F: control and practice assessment
    body.push(sec('CONTROL AND PRACTICE ASSESSMENT'));
    if (pk.allControls) body.push(P_('All controls and practices on the ESC drawing(s) being followed are listed below, including those found working.', { italic: true, size: 16, color: '555555' }, { after: 60 }));
    const fw = [700, 2000, 3100, 3700, 2600, 2300];
    const fr = [row(['Item', 'Control / location', 'Photo', 'Observations', 'Requirement', 'Priority / due / responsible'].map((t, i) => tcText(fw[i], t, { bold: true, fill: SHADE })), { header: true })];
    if (!r.items || !r.items.length) {
      fr.push(row([cell(TEXT_W, P_('No controls recorded at this inspection.', { italic: true }), { span: 6 })]));
    }
    for (const it of r.items || []) {
      const c = P.control(it.control);
      const cond = P.condition(it.condition);
      const imgs = (it.photos || []).map(ph => para(addImage(ph, fw[2] - 200, 2600), { align: 'center', after: 40 })).join('');
      const pri = (P.PRIORITIES.find(x => x.id === it.priority) || {}).label || '';
      const isDef = it.condition !== 'ok';
      fr.push(row([
        tcText(fw[0], it.ref, { bold: true }),
        cell(fw[1], P_(it.control === 'other' ? (it.otherName || 'Other') : c.name, { bold: true }) + P_(it.location || '')),
        cell(fw[2], imgs || P_('No photo', { italic: true, color: '777777' })),
        cell(fw[3], P_(it.description || '') + (it.note ? P_(it.note, { italic: true }, { before: 60 }) : '')),
        cell(fw[4], P_(cond.req, { bold: true }) + (isDef ? P_(it.action || '', {}, { before: 40 }) : ''), { fill: isDef ? RED : undefined }),
        cell(fw[5], isDef ? (P_(pri, { bold: true }) + P_(it.due ? 'Due ' + fmtDate(it.due) : '') + P_(it.responsible ? 'By: ' + it.responsible : '')) : P_('—'))
      ]));
    }
    body.push(table(fw, fr));

    // G: closing and sign-off
    body.push(sec('SUMMARY AND SIGN-OFF'));
    const defs = (r.items || []).filter(i => i.condition !== 'ok').length;
    const openPrev = (r.previous || []).filter(x => x.status !== 'Fixed' && x.status !== 'No longer applicable').length;
    const g = [
      ['Overall assessment', v.closing || ''],
      ['Summary', `${(r.items || []).length} control(s) assessed, ${defs} new deficienc${defs === 1 ? 'y' : 'ies'}, ${openPrev} carried-forward item(s) still open.` + (v.closingNote ? '\n' + v.closingNote : '')],
      ['Corrective action timeline', pk.dueRule || 'Corrective actions to be completed by the due dates listed in section F.'],
      ['Inspection requirements (' + pk.short + ')', `Frequency: ${pk.frequency}.\nEvent trigger: ${pk.rain.text}. ${pk.melt ? 'Melt: ' + pk.melt + '.' : ''}`],
    ];
    if (pk.notes && pk.notes.length) g.push(['Local notes', pk.notes.join('\n')]);
    const gw = [3200, TEXT_W - 3200];
    body.push(table(gw, g.map(x => row([tcText(gw[0], x[0], { bold: true, fill: GREY }), tcText(gw[1], x[1], x[0] === 'Overall assessment' ? { bold: true } : {})]))));

    const sw = [3600, 3600, 3600, 3600];
    const sig = [row([
      cell(sw[0], P_('Inspected by', { bold: true }) + P_(ins.name) + P_([ins.title, ins.credentials].filter(Boolean).join(', '), { size: 16 })),
      cell(sw[1], P_('Signature', { bold: true }) + P_('\n\n')),
      cell(sw[2], P_(pk.requireProfessional ? 'Reviewed by (P.Eng / CPESC)' : 'Reviewed by', { bold: true }) + P_(s.professional || '')),
      cell(sw[3], P_('Signature / stamp', { bold: true }) + P_('\n\n'))
    ])];
    body.push(table(sw, sig));

    body.push(P_('ESC Filler is a reporting tool. This report records the inspector\'s observations; it does not replace the inspector\'s judgment or the requirements of the approved ESC plan, permit or municipality. The inspector named above is responsible for its content. ' + (pk.retention || ''), { size: 14, color: '666666' }, { before: 60 }));

    // ---------- assemble ----------
    const sect = `<w:sectPr><w:footerReference w:type="default" r:id="rIdFooter1"/><w:pgSz w:w="${PAGE_W}" w:h="${PAGE_H}" w:orient="landscape"/><w:pgMar w:top="${MARGIN}" w:right="${MARGIN}" w:bottom="${MARGIN}" w:left="${MARGIN}" w:header="360" w:footer="360" w:gutter="0"/></w:sectPr>`;
    const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>${body.join('')}${sect}</w:body></w:document>`;

    const footerXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:pPr><w:tabs><w:tab w:val="right" w:pos="${TEXT_W}"/></w:tabs></w:pPr>${run(`${s.jobNo || ''} ${s.name || ''}  |  ESC inspection ${fmtDate(v.date)}  |  ${pk.short} rules`, { size: 14, color: '666666' })}<w:r><w:rPr><w:sz w:val="14"/><w:color w:val="666666"/></w:rPr><w:tab/><w:t xml:space="preserve">Page </w:t></w:r><w:r><w:rPr><w:sz w:val="14"/><w:color w:val="666666"/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:rPr><w:sz w:val="14"/><w:color w:val="666666"/></w:rPr><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:rPr><w:sz w:val="14"/><w:color w:val="666666"/></w:rPr><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:rPr><w:sz w:val="14"/><w:color w:val="666666"/></w:rPr><w:t>1</w:t></w:r><w:r><w:rPr><w:sz w:val="14"/><w:color w:val="666666"/></w:rPr><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>`;

    const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="Arial" w:cs="Arial"/><w:sz w:val="18"/><w:szCs w:val="18"/><w:lang w:val="en-CA"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style><w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style></w:styles>`;

    const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rIdFooter1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>${media.map(m => `<Relationship Id="${m.rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="${m.path}"/>`).join('')}</Relationships>`;

    const types = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`;

    const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    const core = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${esc('ESC Inspection ' + (s.jobNo || '') + ' ' + fmtDate(v.date))}</dc:title><dc:creator>${esc(ins.name || 'ESC Filler')}</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created></cp:coreProperties>`;

    const zip = new JSZip();
    zip.file('[Content_Types].xml', types);
    zip.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`);
    zip.file('docProps/core.xml', core);
    zip.file('word/document.xml', documentXml);
    zip.file('word/styles.xml', stylesXml);
    zip.file('word/footer1.xml', footerXml);
    zip.file('word/_rels/document.xml.rels', rels);
    for (const m of media) zip.file('word/' + m.path, m.bytes);
    return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  }

  // ---------- Excel log ----------
  function colName(i) { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
  // sheets: [{name, rows:[[...]], widths:[...]}]; first row is header
  async function buildXlsx(JSZip, sheets) {
    const zip = new JSZip();
    zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`);
    zip.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
    zip.file('xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name.slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`);
    zip.file('xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rIdS" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
    zip.file('xl/styles.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF4F8A12"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFBFBFBF"/></left><right style="thin"><color rgb="FFBFBFBF"/></right><top style="thin"><color rgb="FFBFBFBF"/></top><bottom style="thin"><color rgb="FFBFBFBF"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`);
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

  const api = { buildReport, buildXlsx, weatherURL, parseWeather, rainTrigger, fmtDate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ESCReport = api;
})(this);
