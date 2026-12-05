import {
  BusinessVertical,
  CustomerPOLineItem,
  CustomerRecord,
  Quotation,
  QuotationLineItem,
} from '../types';

export interface RfqExtractionResult {
  sourceFileName: string;
  sourceFormat: string;
  rawTextPreview: string;
  customerMatchedId?: string;
  customerName: string;
  contactPerson: string;
  email: string;
  phone: string;
  address: string;
  gstin: string;
  rfqNumber: string;
  projectTitle: string;
  vertical: BusinessVertical;
  technicalScope: string;
  targetDeliveryDate: string;
  paymentTerms: string;
  estimatedValue: number;
  lineItems: QuotationLineItem[];
  extractedFields: string[];
  missingFields: string[];
  notes: string;
}

export interface PoExtractionResult {
  sourceFileName: string;
  sourceFormat: string;
  rawTextPreview: string;
  poNumber: string;
  poDate: string;
  deliveryDeadline: string;
  customerName: string;
  contactPerson: string;
  customerGstin: string;
  customerAddress: string;
  paymentTerms: string;
  items: CustomerPOLineItem[];
  subtotal: number;
  taxAmount: number;
  orderValue: number;
  differenceFlags: string[];
  extractedFields: string[];
  missingFields: string[];
  extractedSummary: string;
}

function cleanCell(val: unknown): string {
  return String(val ?? '').replace(/\s+/g, ' ').trim();
}

function parseNumber(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  const str = String(val ?? '').replace(/[₹,\s]/g, '').replace(/[^\d.-]/g, '');
  const n = parseFloat(str);
  return Number.isFinite(n) ? n : 0;
}

function inferVertical(text: string): BusinessVertical {
  const lower = text.toLowerCase();
  if (/(foundation|rcc|concrete|excavat|grout|bilz|civil|rebar|tmt|footing|pit)/.test(lower)) {
    return 'Civil Construction';
  }
  if (/(cnc|vmc|5-axis|milling|turning|boring|lathe|impeller|cmm|edm|tolerance|spindle)/.test(lower)) {
    return 'Machine Shop';
  }
  if (/(overhaul|repair|rebuilt|retrofit|gearbox|balancing|dynamo|dyno|hydraulic|bearing|spindle rebuild)/.test(lower)) {
    return 'Machine Repair & Selling';
  }
  return 'Fabrication';
}

function detectUom(text: string): string {
  const m = text.match(/\b(nos?|pcs?|units?|sets?|kg|mt|tons?|tonnes?|meters?|mtrs?|cum|sqm|hours?|hrs?|job|lot|package|plates?|bags?|liters?|ltr)\b/i);
  if (!m) return 'Nos';
  const raw = m[1].toLowerCase();
  if (raw.startsWith('no') || raw.startsWith('pc') || raw.startsWith('unit')) return 'Nos';
  if (raw.startsWith('set')) return 'Sets';
  if (raw === 'mt' || raw.startsWith('ton')) return 'MT';
  if (raw.startsWith('meter') || raw.startsWith('mtr')) return 'Meters';
  if (raw.startsWith('hour') || raw === 'hrs' || raw === 'hr') return 'Hours';
  if (raw === 'job') return 'Job';
  if (raw === 'lot') return 'Lot';
  return m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase();
}

function normalizeDateCandidate(raw: string): string {
  const trimmed = raw.trim();
  const iso = trimmed.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (iso) {
    return `${iso[1]}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`;
  }
  const dmy = trimmed.match(/(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})/);
  if (dmy) {
    const year = dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3];
    const month = Number(dmy[2]) > 12 ? dmy[1] : dmy[2];
    const day = Number(dmy[2]) > 12 ? dmy[2] : dmy[1];
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().split('T')[0];
  }
  return '';
}

function matchCustomerFromText(text: string, customers: CustomerRecord[], emailHint: string, gstinHint: string): CustomerRecord | undefined {
  const lower = text.toLowerCase();
  if (gstinHint) {
    const byGstin = customers.find(c => c.gstin && c.gstin.toLowerCase() === gstinHint.toLowerCase());
    if (byGstin) return byGstin;
  }
  if (emailHint) {
    const domain = emailHint.split('@')[1]?.toLowerCase();
    const byEmail = customers.find(
      c => c.email.toLowerCase() === emailHint.toLowerCase() || (domain && c.email.toLowerCase().endsWith(`@${domain}`))
    );
    if (byEmail) return byEmail;
  }
  for (const c of customers) {
    const tokens = c.companyName
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(t => t.length >= 3 && !['ltd', 'limited', 'pvt', 'private', 'india', 'division', 'heavy', 'engineering'].includes(t));
    if (lower.includes(c.companyName.toLowerCase())) return c;
    if (tokens.length > 0 && tokens.some(tok => lower.includes(tok))) {
      return c;
    }
  }
  return undefined;
}

function extractLinesFromTabularRows(rows: string[][]): {
  items: { description: string; specifications?: string; hsnSac?: string; uom: string; qty: number; rate: number; taxRate: number }[];
  metadataPairs: Record<string, string>;
} {
  const metadataPairs: Record<string, string> = {};
  const items: { description: string; specifications?: string; hsnSac?: string; uom: string; qty: number; rate: number; taxRate: number }[] = [];

  let headerIdx = -1;
  let colMap = {
    desc: -1,
    spec: -1,
    hsn: -1,
    qty: -1,
    uom: -1,
    rate: -1,
    amount: -1,
    tax: -1,
  };

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i].map(c => cleanCell(c));
    if (row.filter(Boolean).length === 2) {
      const k = row[0].toLowerCase().replace(/[:*]/g, '').trim();
      if (k && row[1]) metadataPairs[k] = row[1];
    }

    const joined = row.join(' ').toLowerCase();
    const looksLikeHeader =
      /(description|item|particular|scope|material|service|product)/.test(joined) &&
      /(qty|quantity|nos|uom|unit|rate|price|amount)/.test(joined);

    if (looksLikeHeader) {
      headerIdx = i;
      row.forEach((cell, idx) => {
        const c = cell.toLowerCase();
        if (colMap.desc === -1 && /(description|item|particular|scope|material|work|service)/.test(c)) colMap.desc = idx;
        else if (colMap.spec === -1 && /(spec|detail|remark|standard|grade|size)/.test(c)) colMap.spec = idx;
        else if (colMap.hsn === -1 && /(hsn|sac)/.test(c)) colMap.hsn = idx;
        else if (colMap.qty === -1 && /(qty|quantity|qnty)/.test(c)) colMap.qty = idx;
        else if (colMap.uom === -1 && /(uom|unit)/.test(c) && !/rate|price/.test(c)) colMap.uom = idx;
        else if (colMap.rate === -1 && /(rate|unit price|unit cost|price)/.test(c)) colMap.rate = idx;
        else if (colMap.amount === -1 && /(total|amount|value)/.test(c)) colMap.amount = idx;
        else if (colMap.tax === -1 && /(gst|tax)/.test(c)) colMap.tax = idx;
      });
      break;
    }
  }

  if (headerIdx >= 0 && colMap.desc >= 0) {
    for (let r = headerIdx + 1; r < rows.length; r++) {
      const row = rows[r].map(c => cleanCell(c));
      if (row.every(c => !c)) continue;
      const joined = row.join(' ').toLowerCase();
      if (/^(sub\s*total|subtotal|grand\s*total|total|tax|gst|cgst|sgst|igst|terms)/.test(joined)) {
        break;
      }
      const desc = row[colMap.desc] || '';
      if (!desc || desc.length < 2 || /^\d+$/.test(desc)) continue;

      const qty = colMap.qty >= 0 ? Math.max(1, parseNumber(row[colMap.qty])) : 1;
      const uom = colMap.uom >= 0 && row[colMap.uom] ? row[colMap.uom] : detectUom(desc);
      let rate = colMap.rate >= 0 ? parseNumber(row[colMap.rate]) : 0;
      const amt = colMap.amount >= 0 ? parseNumber(row[colMap.amount]) : 0;
      if (rate <= 0 && amt > 0 && qty > 0) rate = Math.round(amt / qty);
      const taxRate = colMap.tax >= 0 && parseNumber(row[colMap.tax]) > 0 ? parseNumber(row[colMap.tax]) : 18;
      const spec = colMap.spec >= 0 ? row[colMap.spec] : '';
      const hsnSac = colMap.hsn >= 0 ? row[colMap.hsn] : '';

      items.push({
        description: desc,
        specifications: spec || undefined,
        hsnSac: hsnSac || undefined,
        uom,
        qty,
        rate,
        taxRate,
      });
    }
  }

  return { items, metadataPairs };
}

function parseLooseLines(text: string): {
  items: { description: string; specifications?: string; hsnSac?: string; uom: string; qty: number; rate: number; taxRate: number }[];
} {
  const lines = text
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(l => l.length > 4);

  const items: { description: string; specifications?: string; hsnSac?: string; uom: string; qty: number; rate: number; taxRate: number }[] = [];

  for (const line of lines) {
    if (/^(customer|company|client|contact|email|phone|gstin|address|date|rfq|po\s*no|subject|payment|delivery|terms|regards|dear|from|to)\s*[:\-]/i.test(line)) {
      continue;
    }

    // Pipe or tab or multi-space separated rows
    const cols = line.split(/\t|\s*\|\s*|\s{3,}/).map(c => c.trim()).filter(Boolean);
    if (cols.length >= 2) {
      const cleanedCols = cols.filter(c => !/^\d{1,2}[.)]?$/.test(c));
      if (cleanedCols.length >= 2) {
        const nums = cleanedCols.map(c => parseNumber(c)).filter(n => n > 0);
        const textCols = cleanedCols.filter(c => /[a-zA-Z]{3,}/.test(c));
        const desc = textCols[0];
        if (desc && !/^(description|item|qty|rate|amount|total|sr|sl)$/i.test(desc)) {
          const qtyMatch = line.match(/(\d+(?:\.\d+)?)\s*(nos?|pcs?|units?|sets?|kg|mt|tons?|meters?|mtrs?|cum|sqm|hours?|hrs?|job|lot|plates?|bags?)/i);
          const qty = qtyMatch ? parseNumber(qtyMatch[1]) : (nums.length >= 2 ? nums[0] : 1);
          const uom = qtyMatch ? detectUom(qtyMatch[2]) : detectUom(line);
          const rate = nums.length >= 2 ? nums[nums.length - 1] : (nums[0] > 100 ? nums[0] : 0);
          items.push({
            description: desc,
            uom,
            qty: qty > 0 && qty < 100000 ? qty : 1,
            rate,
            taxRate: 18,
          });
          continue;
        }
      }
    }

    // Numbered / bulleted line with qty/rate hints
    const numbered = line.match(/^(?:\d+[.)]\s*|[-*•]\s*)(.+)$/);
    if (numbered) {
      const body = numbered[1].trim();
      if (body.length < 5 || /^(payment|delivery|validity|gst|note|warranty|terms)/i.test(body)) continue;
      const qtyMatch = body.match(/(?:qty[:\s-]*)?(\d+(?:\.\d+)?)\s*(nos?|pcs?|units?|sets?|kg|mt|tons?|meters?|mtrs?|cum|sqm|hours?|hrs?|job|lot|plates?|bags?)/i);
      const rateMatch = body.match(/(?:@|rs\.?|inr|₹|rate[:\s]*)\s*([\d,]+(?:\.\d+)?)/i);
      const qty = qtyMatch ? Math.max(1, parseNumber(qtyMatch[1])) : 1;
      const uom = qtyMatch ? detectUom(qtyMatch[2]) : detectUom(body);
      const rate = rateMatch ? parseNumber(rateMatch[1]) : 0;
      items.push({
        description: body.replace(/\s*[@\-–]\s*(?:rs\.?|inr|₹).*$/i, '').trim(),
        uom,
        qty,
        rate,
        taxRate: 18,
      });
    }
  }

  return { items };
}

function parseCsvRows(text: string): string[][] {
  return text
    .split(/\r?\n/)
    .filter(l => l.trim().length > 0)
    .map(line => {
      const cells: string[] = [];
      let cur = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          inQuotes = !inQuotes;
        } else if ((ch === ',' || ch === '\t' || ch === ';') && !inQuotes) {
          cells.push(cur.trim());
          cur = '';
        } else {
          cur += ch;
        }
      }
      cells.push(cur.trim());
      return cells;
    });
}

async function readRawTextAndRowsFromFile(file: File): Promise<{
  text: string;
  rows: string[][];
  formatLabel: string;
}> {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';

  if (['csv', 'tsv'].includes(ext) || file.type === 'text/csv') {
    const text = await file.text();
    return { text, rows: parseCsvRows(text), formatLabel: ext.toUpperCase() || 'CSV' };
  }

  if (ext === 'json' || file.type === 'application/json') {
    const text = await file.text();
    try {
      const obj = JSON.parse(text);
      const rows: string[][] = [];
      if (Array.isArray(obj.items)) {
        rows.push(['Description', 'UOM', 'Qty', 'Rate', 'Specs']);
        for (const it of obj.items) {
          rows.push([
            cleanCell(it.description || it.name || it.item),
            cleanCell(it.uom || it.unit || 'Nos'),
            cleanCell(it.qty || it.quantity || 1),
            cleanCell(it.unitPrice || it.rate || it.price || 0),
            cleanCell(it.specifications || it.specs || ''),
          ]);
        }
      }
      const flatText = Object.entries(obj)
        .filter(([, v]) => typeof v !== 'object')
        .map(([k, v]) => `${k}: ${v}`)
        .join('\n') + '\n' + text;
      return { text: flatText, rows, formatLabel: 'JSON' };
    } catch {
      return { text, rows: [], formatLabel: 'JSON' };
    }
  }

  if (['txt', 'md', 'eml', 'log'].includes(ext) || file.type.startsWith('text/')) {
    const raw = await file.text();
    const text = ext === 'html' || ext === 'htm'
      ? raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
      : raw;
    return { text, rows: parseCsvRows(raw), formatLabel: ext.toUpperCase() || 'TEXT' };
  }

  if (['html', 'htm', 'xml'].includes(ext)) {
    const raw = await file.text();
    const cleaned = raw
      .replace(/<\/tr>/gi, '\n')
      .replace(/<\/t[dh]>/gi, '\t')
      .replace(/<\/p>|<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&');
    return { text: cleaned, rows: parseCsvRows(cleaned), formatLabel: ext.toUpperCase() };
  }

  if (['xlsx', 'xls', 'ods'].includes(ext)) {
    try {
      const XLSX = await import('xlsx');
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const allRows: string[][] = [];
      const textChunks: string[] = [];
      for (const sheetName of wb.SheetNames) {
        const sheet = wb.Sheets[sheetName];
        const sheetRows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
        for (const r of sheetRows) {
          const strRow = (Array.isArray(r) ? r : []).map(c => cleanCell(c));
          if (strRow.some(Boolean)) {
            allRows.push(strRow);
            textChunks.push(strRow.join('\t'));
          }
        }
      }
      return { text: textChunks.join('\n'), rows: allRows, formatLabel: ext.toUpperCase() };
    } catch {
      return { text: '', rows: [], formatLabel: ext.toUpperCase() || 'EXCEL' };
    }
  }

  if (ext === 'docx') {
    try {
      const mammoth = await import('mammoth');
      const buf = await file.arrayBuffer();
      const result = await mammoth.extractRawText({ arrayBuffer: buf });
      const htmlRes = await mammoth.convertToHtml({ arrayBuffer: buf });
      const tableText = htmlRes.value
        .replace(/<\/tr>/gi, '\n')
        .replace(/<\/t[dh]>/gi, '\t')
        .replace(/<[^>]+>/g, ' ');
      const combined = `${result.value}\n${tableText}`;
      return { text: combined, rows: parseCsvRows(tableText), formatLabel: 'DOCX' };
    } catch {
      return { text: '', rows: [], formatLabel: 'DOCX' };
    }
  }

  if (ext === 'pdf' || file.type === 'application/pdf') {
    try {
      const pdfjsLib = await import('pdfjs-dist');
      const workerModule = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
      pdfjsLib.GlobalWorkerOptions.workerSrc = workerModule.default;
      const buf = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise;
      const pageLines: string[] = [];
      const rows: string[][] = [];

      for (let p = 1; p <= pdf.numPages; p++) {
        const page = await pdf.getPage(p);
        const content = await page.getTextContent();
        const lineBuckets = new Map<number, { x: number; str: string }[]>();
        for (const item of content.items as { str?: string; transform?: number[] }[]) {
          if (!item.str || !item.str.trim()) continue;
          const y = Math.round((item.transform?.[5] || 0) / 4) * 4;
          const x = item.transform?.[4] || 0;
          const bucket = lineBuckets.get(y) || [];
          bucket.push({ x, str: item.str.trim() });
          lineBuckets.set(y, bucket);
        }
        const sortedYs = Array.from(lineBuckets.keys()).sort((a, b) => b - a);
        for (const y of sortedYs) {
          const tokens = (lineBuckets.get(y) || []).sort((a, b) => a.x - b.x);
          const lineStr = tokens.map(t => t.str).join('  ');
          pageLines.push(lineStr);
          if (tokens.length >= 2) {
            rows.push(tokens.map(t => t.str));
          }
        }
      }

      const fullText = pageLines.join('\n');
      return { text: fullText, rows, formatLabel: 'PDF' };
    } catch {
      // Lightweight fallback text scan from binary PDF stream
      const buf = await file.arrayBuffer();
      const decoded = new TextDecoder('latin1').decode(buf);
      const matches = Array.from(decoded.matchAll(/\(([^()]{3,120})\)\s*Tj/g)).map(m => m[1]);
      const text = matches.join('\n');
      return { text, rows: parseCsvRows(text), formatLabel: 'PDF' };
    }
  }

  // Fallback for .doc, images, CAD, or unknown files
  return {
    text: '',
    rows: [],
    formatLabel: ext ? ext.toUpperCase() : 'DOCUMENT',
  };
}

function extractLabeledValue(text: string, patterns: RegExp[]): string {
  for (const pat of patterns) {
    const m = text.match(pat);
    if (m && m[1]) {
      const cleaned = m[1].replace(/\s+/g, ' ').trim();
      if (cleaned.length > 0 && cleaned.length < 180) return cleaned;
    }
  }
  return '';
}

export function extractRfqFromText(
  rawText: string,
  fileName: string,
  formatLabel: string,
  customers: CustomerRecord[],
  prebuiltRows: string[][] = []
): RfqExtractionResult {
  const rows = prebuiltRows.length > 0 ? prebuiltRows : parseCsvRows(rawText);
  const { items: tableItems, metadataPairs } = extractLinesFromTabularRows(rows);
  const looseItems = tableItems.length === 0 ? parseLooseLines(rawText).items : [];
  const rawItems = tableItems.length > 0 ? tableItems : looseItems;

  const emailMatch = rawText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const phoneMatch = rawText.match(/(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}/);
  const gstinMatch = rawText.match(/\b\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]\b/);

  const email = metadataPairs['email'] || metadataPairs['official email'] || (emailMatch ? emailMatch[0] : '');
  const phone = metadataPairs['phone'] || metadataPairs['mobile'] || metadataPairs['contact no'] || (phoneMatch ? phoneMatch[0] : '');
  const gstin = metadataPairs['gstin'] || metadataPairs['gst'] || (gstinMatch ? gstinMatch[0] : '');

  const matchedCustomer = matchCustomerFromText(rawText + ' ' + fileName, customers, email, gstin);

  const extractedCompany =
    metadataPairs['customer'] ||
    metadataPairs['customer name'] ||
    metadataPairs['company'] ||
    metadataPairs['company name'] ||
    metadataPairs['client'] ||
    extractLabeledValue(rawText, [
      /(?:customer|client|company|organization|buyer|m\/s)\s*(?:name)?\s*[:\-]\s*([^\n\r]+)/i,
    ]) ||
    matchedCustomer?.companyName ||
    '';

  const extractedContact =
    metadataPairs['contact person'] ||
    metadataPairs['attn'] ||
    metadataPairs['kind attention'] ||
    extractLabeledValue(rawText, [
      /(?:contact\s*person|kind\s*attention|attn|attention|requester)\s*[:\-]\s*([^\n\r]+)/i,
    ]) ||
    matchedCustomer?.contactPerson ||
    '';

  const extractedAddress =
    metadataPairs['address'] ||
    metadataPairs['location'] ||
    metadataPairs['site'] ||
    extractLabeledValue(rawText, [
      /(?:address|delivery\s*location|plant\s*location|site\s*address)\s*[:\-]\s*([^\n\r]+)/i,
    ]) ||
    matchedCustomer?.address ||
    '';

  const rfqNumber =
    metadataPairs['rfq no'] ||
    metadataPairs['rfq number'] ||
    metadataPairs['tender no'] ||
    extractLabeledValue(rawText, [
      /(?:rfq|enquiry|inquiry|tender|ref)\s*(?:no|number|#)?\s*[:\-]?\s*([A-Z0-9/-]{4,32})/i,
    ]) ||
    `RFQ-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 899) + 100)}`;

  const cleanFileTitle = fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  const projectTitle =
    metadataPairs['project'] ||
    metadataPairs['project title'] ||
    metadataPairs['subject'] ||
    extractLabeledValue(rawText, [
      /(?:project\s*(?:title|name)?|subject|title|work\s*description)\s*[:\-]\s*([^\n\r]+)/i,
    ]) ||
    (rawItems[0]?.description ? rawItems[0].description.slice(0, 72) : '') ||
    (cleanFileTitle ? `RFQ: ${cleanFileTitle}` : '');

  const rawDate =
    metadataPairs['delivery date'] ||
    metadataPairs['target date'] ||
    metadataPairs['due date'] ||
    extractLabeledValue(rawText, [
      /(?:target\s*delivery|delivery\s*date|required\s*by|due\s*date|deadline)\s*[:\-]\s*([^\n\r]+)/i,
    ]);
  const targetDeliveryDate = rawDate ? normalizeDateCandidate(rawDate) : '';

  const paymentTerms =
    metadataPairs['payment terms'] ||
    extractLabeledValue(rawText, [/(?:payment\s*terms?)\s*[:\-]\s*([^\n\r]+)/i]) ||
    matchedCustomer?.paymentTerms ||
    '';

  const technicalScope =
    metadataPairs['scope'] ||
    metadataPairs['technical scope'] ||
    metadataPairs['specifications'] ||
    extractLabeledValue(rawText, [/(?:technical\s*scope|specifications?|standards?)\s*[:\-]\s*([^\n\r]+)/i]) ||
    rawItems
      .map(it => (it.specifications ? `${it.description} (${it.specifications})` : it.description))
      .slice(0, 4)
      .join('; ');

  const vertical = matchedCustomer?.vertical || inferVertical(`${rawText} ${fileName} ${projectTitle}`);

  const lineItems: QuotationLineItem[] = rawItems.map((it, idx) => {
    const qty = it.qty > 0 ? it.qty : 1;
    const unitPrice = it.rate > 0 ? it.rate : 0;
    const unitCost = 0; // Compulsory costing to be filled/verified by PM in Quotation Builder
    const totalPrice = qty * unitPrice;
    return {
      id: `rfq-li-${Date.now()}-${idx}`,
      description: it.description,
      specifications: it.specifications,
      hsnSac: it.hsnSac,
      uom: it.uom || 'Nos',
      qty,
      unitCost,
      unitPrice,
      totalCost: 0,
      totalPrice,
      marginPercent: 0,
      taxRate: it.taxRate || 18,
    };
  });

  const estimatedValue = lineItems.reduce((s, it) => s + it.totalPrice, 0);

  const extractedFields: string[] = [];
  const missingFields: string[] = [];

  if (extractedCompany) extractedFields.push('Customer Company');
  else missingFields.push('Customer Company Name');

  if (extractedContact) extractedFields.push('Contact Person');
  else missingFields.push('Contact Person');

  if (email || matchedCustomer?.email) extractedFields.push('Email');
  else missingFields.push('Customer Email');

  if (phone || matchedCustomer?.phone) extractedFields.push('Phone');
  else missingFields.push('Customer Phone');

  if (projectTitle) extractedFields.push('Project Title');
  else missingFields.push('Project Title');

  if (lineItems.length > 0) extractedFields.push(`${lineItems.length} Line Item(s)`);
  else missingFields.push('Line Items & Quantities');

  if (!targetDeliveryDate) missingFields.push('Target Delivery Date');
  if (!paymentTerms) missingFields.push('Payment Terms');

  return {
    sourceFileName: fileName,
    sourceFormat: formatLabel,
    rawTextPreview: rawText.slice(0, 1500),
    customerMatchedId: matchedCustomer?.id,
    customerName: extractedCompany || matchedCustomer?.companyName || '',
    contactPerson: extractedContact || matchedCustomer?.contactPerson || '',
    email: email || matchedCustomer?.email || '',
    phone: phone || matchedCustomer?.phone || '',
    address: extractedAddress || matchedCustomer?.address || '',
    gstin: gstin || matchedCustomer?.gstin || '',
    rfqNumber,
    projectTitle,
    vertical,
    technicalScope,
    targetDeliveryDate,
    paymentTerms,
    estimatedValue,
    lineItems,
    extractedFields,
    missingFields,
    notes: rawText
      ? `Auto-extracted from ${fileName} (${formatLabel}).${matchedCustomer ? ` Matched customer record: ${matchedCustomer.companyName}.` : ''}`
      : `Uploaded ${fileName} (${formatLabel}). Scanned/binary document — please verify and complete any missing RFQ fields below.`,
  };
}

export async function extractRfqFromFile(file: File, customers: CustomerRecord[]): Promise<RfqExtractionResult> {
  const { text, rows, formatLabel } = await readRawTextAndRowsFromFile(file);
  return extractRfqFromText(text, file.name, formatLabel, customers, rows);
}

export function comparePoItemsWithQuotation(
  poItems: CustomerPOLineItem[],
  quoteItems: QuotationLineItem[]
): { items: CustomerPOLineItem[]; differenceFlags: string[] } {
  const flags: string[] = [];
  const usedQuoteIds = new Set<string>();

  const enriched: CustomerPOLineItem[] = poItems.map((poItem, idx) => {
    const descLower = poItem.description.toLowerCase();
    const matched = quoteItems.find(q => {
      if (usedQuoteIds.has(q.id)) return false;
      const qLower = q.description.toLowerCase();
      return (
        qLower === descLower ||
        qLower.includes(descLower.slice(0, 18)) ||
        descLower.includes(qLower.slice(0, 18))
      );
    });

    if (!matched) {
      flags.push(`PO Line ${idx + 1} "${poItem.description.slice(0, 36)}" not in original quotation (Added in PO)`);
      return {
        ...poItem,
        lineNumber: idx + 1,
        matchStatus: 'Added in PO',
        varianceNote: 'Contractual addition in customer PO — accepted without forcing quote match',
      };
    }

    usedQuoteIds.add(matched.id);
    const qtyChanged = Math.abs(poItem.qty - matched.qty) > 0.001;
    const priceChanged = Math.abs(poItem.unitPrice - matched.unitPrice) > 1;

    if (qtyChanged && priceChanged) {
      flags.push(`Line ${idx + 1}: Qty ${matched.qty}→${poItem.qty} & Rate ₹${matched.unitPrice.toLocaleString('en-IN')}→₹${poItem.unitPrice.toLocaleString('en-IN')}`);
      return {
        ...poItem,
        lineNumber: idx + 1,
        matchedQuoteItemId: matched.id,
        matchStatus: 'Modified',
        varianceNote: `Qty ${matched.qty}→${poItem.qty}, Rate ₹${matched.unitPrice.toLocaleString('en-IN')}→₹${poItem.unitPrice.toLocaleString('en-IN')}`,
      };
    }
    if (qtyChanged) {
      flags.push(`Line ${idx + 1}: Qty changed (${matched.qty} → ${poItem.qty} ${poItem.uom})`);
      return {
        ...poItem,
        lineNumber: idx + 1,
        matchedQuoteItemId: matched.id,
        matchStatus: 'Qty Changed',
        varianceNote: `Quoted ${matched.qty} ${matched.uom} vs PO ${poItem.qty} ${poItem.uom}`,
      };
    }
    if (priceChanged) {
      flags.push(`Line ${idx + 1}: Rate changed (₹${matched.unitPrice.toLocaleString('en-IN')} → ₹${poItem.unitPrice.toLocaleString('en-IN')})`);
      return {
        ...poItem,
        lineNumber: idx + 1,
        matchedQuoteItemId: matched.id,
        matchStatus: 'Price Changed',
        varianceNote: `Quoted ₹${matched.unitPrice.toLocaleString('en-IN')} vs PO ₹${poItem.unitPrice.toLocaleString('en-IN')}`,
      };
    }

    return {
      ...poItem,
      lineNumber: idx + 1,
      matchedQuoteItemId: matched.id,
      matchStatus: 'Matched',
    };
  });

  const omittedQuotes = quoteItems.filter(q => !usedQuoteIds.has(q.id));
  if (omittedQuotes.length > 0) {
    flags.push(`${omittedQuotes.length} quoted item(s) omitted in Customer PO (${omittedQuotes.map(q => q.description.slice(0, 25)).join(', ')})`);
  }

  return { items: enriched, differenceFlags: flags };
}

export async function extractCustomerPoFromFile(
  file: File,
  quotation?: Quotation,
  customers: CustomerRecord[] = []
): Promise<PoExtractionResult> {
  const { text, rows, formatLabel } = await readRawTextAndRowsFromFile(file);
  const { items: tableItems, metadataPairs } = extractLinesFromTabularRows(rows);
  const looseItems = tableItems.length === 0 ? parseLooseLines(text).items : [];
  const rawItems = tableItems.length > 0 ? tableItems : looseItems;

  const poNumber =
    metadataPairs['po number'] ||
    metadataPairs['po no'] ||
    metadataPairs['purchase order no'] ||
    extractLabeledValue(text, [
      /(?:purchase\s*order|p\.?o\.?)\s*(?:no|number|#)?\s*[:\-]?\s*([A-Z0-9/-]{4,35})/i,
    ]) ||
    '';

  const rawPoDate =
    metadataPairs['po date'] ||
    metadataPairs['date'] ||
    extractLabeledValue(text, [/(?:p\.?o\.?\s*date|order\s*date|date)\s*[:\-]\s*([^\n\r]+)/i]);
  const poDate = (rawPoDate ? normalizeDateCandidate(rawPoDate) : '') || new Date().toISOString().split('T')[0];

  const rawDeadline =
    metadataPairs['delivery date'] ||
    metadataPairs['delivery deadline'] ||
    extractLabeledValue(text, [/(?:delivery\s*(?:date|deadline|schedule)|due\s*date)\s*[:\-]\s*([^\n\r]+)/i]);
  const deliveryDeadline =
    (rawDeadline ? normalizeDateCandidate(rawDeadline) : '') ||
    new Date(Date.now() + (quotation?.deliveryWeeks || 6) * 7 * 86400000).toISOString().split('T')[0];

  const gstinMatch = text.match(/\b\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]\b/);
  const matchedCust = matchCustomerFromText(text, customers, quotation?.customerEmail || '', gstinMatch?.[0] || '');

  const customerName =
    metadataPairs['buyer'] ||
    metadataPairs['customer'] ||
    extractLabeledValue(text, [/(?:buyer|customer|issued\s*by|bill\s*to)\s*[:\-]\s*([^\n\r]+)/i]) ||
    quotation?.customerName ||
    matchedCust?.companyName ||
    '';

  const paymentTerms =
    metadataPairs['payment terms'] ||
    extractLabeledValue(text, [/(?:payment\s*terms?)\s*[:\-]\s*([^\n\r]+)/i]) ||
    quotation?.paymentTerms ||
    '';

  const initialPoItems: CustomerPOLineItem[] =
    rawItems.length > 0
      ? rawItems.map((it, idx) => {
          const qty = it.qty > 0 ? it.qty : 1;
          const unitPrice = it.rate > 0 ? it.rate : 0;
          const taxRate = it.taxRate || 18;
          const base = qty * unitPrice;
          const totalAmount = Math.round(base * (1 + taxRate / 100));
          return {
            id: `cpo-li-${Date.now()}-${idx}`,
            lineNumber: idx + 1,
            description: it.description,
            specifications: it.specifications,
            hsnSac: it.hsnSac,
            uom: it.uom || 'Nos',
            qty,
            unitPrice,
            taxRate,
            totalAmount,
            matchStatus: 'Matched',
          };
        })
      : (quotation?.items || []).map((qi, idx) => {
          const taxRate = qi.taxRate || 18;
          const totalAmount = Math.round(qi.totalPrice * (1 + taxRate / 100));
          return {
            id: `cpo-li-${Date.now()}-${idx}`,
            lineNumber: idx + 1,
            description: qi.description,
            specifications: qi.specifications,
            hsnSac: qi.hsnSac,
            uom: qi.uom,
            qty: qi.qty,
            unitPrice: qi.unitPrice,
            taxRate,
            totalAmount,
            matchedQuoteItemId: qi.id,
            matchStatus: 'Matched',
          };
        });

  const compared = comparePoItemsWithQuotation(initialPoItems, quotation?.items || []);
  const subtotal = compared.items.reduce((s, it) => s + it.qty * it.unitPrice, 0);
  const taxAmount = compared.items.reduce((s, it) => s + Math.round(it.qty * it.unitPrice * (it.taxRate / 100)), 0);
  const orderValue = subtotal + taxAmount;

  const extractedFields: string[] = [];
  const missingFields: string[] = [];
  if (poNumber) extractedFields.push('PO Number');
  else missingFields.push('Customer PO Number');
  if (rawItems.length > 0) extractedFields.push(`${rawItems.length} PO Line Item(s)`);
  else missingFields.push('PO Line Items (defaulted from Quote for review)');
  if (paymentTerms) extractedFields.push('Payment Terms');
  if (customerName) extractedFields.push('Customer Details');

  return {
    sourceFileName: file.name,
    sourceFormat: formatLabel,
    rawTextPreview: text.slice(0, 1200),
    poNumber,
    poDate,
    deliveryDeadline,
    customerName,
    contactPerson: quotation?.contactPerson || matchedCust?.contactPerson || '',
    customerGstin: gstinMatch?.[0] || quotation?.customerGstin || matchedCust?.gstin || '',
    customerAddress: quotation?.customerAddress || matchedCust?.address || '',
    paymentTerms,
    items: compared.items,
    subtotal,
    taxAmount,
    orderValue,
    differenceFlags: compared.differenceFlags,
    extractedFields,
    missingFields,
    extractedSummary: rawItems.length > 0
      ? `Extracted ${rawItems.length} contractual PO line item(s) from ${file.name} (${formatLabel}).`
      : `Uploaded ${file.name} (${formatLabel}). Pre-populated line items for manual review — modify freely if PO differs from quote.`,
  };
}
