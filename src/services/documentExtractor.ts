import {
  BusinessVertical,
  CustomerPOLineItem,
  CustomerRecord,
  Quotation,
  QuotationLineItem,
} from '../types';
import {
  extractDocumentWithOpenRouter,
  extractRfqWithOpenRouter,
  type AiDocumentExtractedPayloadDto,
  type AiDocumentKindDto,
  type AiQuotationContextHintDto,
  type AiRfqExtractedPayloadDto,
} from './authClient';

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
  priority?: 'Critical' | 'High' | 'Medium' | 'Standard';
  leadSource?: string;
  technicalScope: string;
  targetDeliveryDate: string;
  paymentTerms: string;
  estimatedValue: number;
  lineItems: QuotationLineItem[];
  extractedFields: string[];
  missingFields: string[];
  notes: string;
  extractionEngine?: 'openrouter' | 'fallback';
  aiModelUsed?: string;
  routingCategory?: string;
  routingRationale?: string;
  rfqUnderstanding?: string;
  documentUnderstanding?: string;
  clarificationQuestions?: string[];
  aiNotice?: string;
  aiReason?: string;
}

export interface SheetDataChunk {
  name: string;
  rows: string[][];
}

export interface ParsedDocumentArtifacts {
  text: string;
  rows: string[][];
  sheets: SheetDataChunk[];
  formatLabel: string;
  images: string[];
  readError?: string;
}

export interface PoExtractionResult {
  sourceFileName: string;
  sourceFormat: string;
  rawTextPreview: string;
  customerMatchedId?: string;
  poNumber: string;
  poDate: string;
  deliveryDeadline: string;
  projectTitle?: string;
  vertical?: BusinessVertical;
  customerName: string;
  contactPerson: string;
  email?: string;
  phone?: string;
  customerGstin: string;
  customerAddress: string;
  paymentTerms: string;
  deliveryBasis?: string;
  items: CustomerPOLineItem[];
  subtotal: number;
  taxAmount: number;
  orderValue: number;
  differenceFlags: string[];
  extractedFields: string[];
  missingFields: string[];
  extractedSummary: string;
  extractionEngine?: 'openrouter' | 'fallback';
  aiModelUsed?: string;
  routingCategory?: string;
  routingRationale?: string;
  documentUnderstanding?: string;
  clarificationQuestions?: string[];
  aiNotice?: string;
  aiReason?: string;
}

export interface QuotationExtractionResult {
  sourceFileName: string;
  sourceFormat: string;
  rawTextPreview: string;
  customerMatchedId?: string;
  customerName: string;
  contactPerson: string;
  email: string;
  phone: string;
  gstin: string;
  stateCode: string;
  address: string;
  rfqNumber: string;
  rfqDate: string;
  vertical: BusinessVertical;
  deliveryWeeks: number;
  validityDays: number;
  deliveryBasis: string;
  discountPercent: number;
  paymentTerms: string;
  termsAndConditions: string;
  lineItems: QuotationLineItem[];
  extractedFields: string[];
  missingFields: string[];
  notes: string;
  extractionEngine?: 'openrouter' | 'fallback';
  aiModelUsed?: string;
  routingCategory?: string;
  routingRationale?: string;
  documentUnderstanding?: string;
  clarificationQuestions?: string[];
  aiNotice?: string;
  aiReason?: string;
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
  if (/\b(cnc|vmc|5-axis|milling|lathe|impeller|cmm|edm|tolerance|spindle|turning\s+center|cnc\s+turning)\b/.test(lower)) {
    return 'Machine Shop';
  }
  if (/\b(overhaul|repair|rebuilt|retrofit|gearbox|balancing|dynamo|dyno|hydraulic|bearing|spindle rebuild|transformer)\b/.test(lower)) {
    return 'Machine Repair & Selling';
  }
  if (/\b(foundation|rcc|concrete|excavat\w*|grout\w*|bilz|civil|rebar|tmt|footing)\b/.test(lower)) {
    return 'Civil Construction';
  }
  return 'Fabrication';
}

function detectUom(text: string): string {
  const m = text.match(/\b(nos?|ea|each|pcs?|units?|sets?|kg|mt|tons?|tonnes?|meters?|mtrs?|m|cum|sqm|hours?|hrs?|job|lot|pakage|package|plates?|bags?|liters?|ltr)\b/i);
  if (!m) return 'Nos';
  const raw = m[1].toLowerCase();
  if (raw === 'ea' || raw === 'each' || raw.startsWith('no') || raw.startsWith('pc') || raw.startsWith('unit')) return 'Nos';
  if (raw.startsWith('set')) return 'Sets';
  if (raw === 'mt' || raw.startsWith('ton')) return 'MT';
  if (raw === 'm' || raw.startsWith('meter') || raw.startsWith('mtr')) return 'Meters';
  if (raw.startsWith('hour') || raw === 'hrs' || raw === 'hr') return 'Hours';
  if (raw === 'job') return 'Job';
  if (raw === 'lot' || raw === 'package' || raw === 'pakage') return 'Lot';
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

const CUSTOMER_MATCH_STOPWORDS = new Set([
  'ltd', 'limited', 'pvt', 'private', 'llp', 'inc', 'corp', 'corporation', 'co', 'company',
  'india', 'indian', 'global', 'national', 'international', 'group', 'enterprise', 'enterprises',
  'industries', 'industrial', 'engineering', 'engineers', 'systems', 'solutions', 'services',
  'technologies', 'technology', 'tech', 'works', 'mfg', 'manufacturing', 'products',
  'heavy', 'steel', 'steels', 'alloys', 'metals', 'metal', 'auto', 'automotive', 'power',
  'energy', 'infra', 'infrastructure', 'division', 'unit', 'plant', 'traders', 'trading',
  'distributors', 'associates', 'projects', 'machines', 'machinery', 'parts', 'components',
  'equipment', 'equipments', 'fabricators', 'fabrication', 'precision', 'and', 'the', 'for',
]);

const GENERIC_EMAIL_DOMAINS = new Set([
  'gmail.com', 'yahoo.com', 'yahoo.co.in', 'hotmail.com', 'outlook.com', 'live.com', 'icloud.com', 'rediffmail.com',
]);

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function matchCustomerFromText(
  text: string,
  customers: CustomerRecord[],
  emailHint: string,
  gstinHint: string
): CustomerRecord | undefined {
  const lower = text.toLowerCase();
  const normalizedHintGstin = (gstinHint || '').trim().toUpperCase();
  const textGstinMatch = text.toUpperCase().match(/\b\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]\b/);
  const resolvedGstin = normalizedHintGstin || (textGstinMatch ? textGstinMatch[0] : '');

  if (resolvedGstin) {
    const byGstin = customers.find(c => c.gstin && c.gstin.trim().toUpperCase() === resolvedGstin);
    if (byGstin) return byGstin;
  }

  const normalizedEmailHint = (emailHint || '').trim().toLowerCase();
  if (normalizedEmailHint) {
    const exactByEmail = customers.find(c => c.email && c.email.trim().toLowerCase() === normalizedEmailHint);
    if (exactByEmail) return exactByEmail;
    const domain = normalizedEmailHint.split('@')[1];
    if (domain && !GENERIC_EMAIL_DOMAINS.has(domain)) {
      const domainMatches = customers.filter(c => c.email && c.email.trim().toLowerCase().endsWith(`@${domain}`));
      if (domainMatches.length === 1) return domainMatches[0];
    }
  }

  const normalizedText = lower.replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const tokenCustomerMap = new Map<string, number>();
  const tokenized = customers.map(c => {
    const cleanFullName = c.companyName.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
    const distinctiveTokens = Array.from(
      new Set(
        cleanFullName
          .split(/\s+/)
          .filter(t => t.length >= 4 && !CUSTOMER_MATCH_STOPWORDS.has(t))
      )
    );
    distinctiveTokens.forEach(tok => tokenCustomerMap.set(tok, (tokenCustomerMap.get(tok) || 0) + 1));
    return { customer: c, cleanFullName, distinctiveTokens };
  });

  // Exact full company name match (with word boundaries)
  for (const entry of tokenized) {
    if (!entry.cleanFullName) continue;
    const fullRe = new RegExp(`(?:^|\\s)${escapeRegExp(entry.cleanFullName)}(?:$|\\s)`);
    if (fullRe.test(normalizedText) || lower.includes(entry.customer.companyName.toLowerCase())) {
      return entry.customer;
    }
  }

  // Scored distinctive token matching: require >=2 matching tokens, or 1 unambiguous token (>=5 chars) if company only has 1 distinctive token
  let bestCustomer: CustomerRecord | undefined;
  let bestScore = 0;
  for (const entry of tokenized) {
    if (entry.distinctiveTokens.length === 0) continue;
    const matched = entry.distinctiveTokens.filter(tok => {
      const re = new RegExp(`\\b${escapeRegExp(tok)}\\b`, 'i');
      return re.test(text);
    });
    if (matched.length === 0) continue;

    const minRequired = entry.distinctiveTokens.length === 1 ? 1 : 2;
    const singleTokenQualified =
      minRequired === 1 &&
      matched[0].length >= 4 &&
      (tokenCustomerMap.get(matched[0]) || 0) === 1;

    if (matched.length >= 2 || singleTokenQualified) {
      if (matched.length > bestScore) {
        bestScore = matched.length;
        bestCustomer = entry.customer;
      }
    }
  }
  return bestCustomer;
}

type RawExtractedLineItem = {
  description: string;
  specifications?: string;
  hsnSac?: string;
  uom: string;
  qty: number;
  rate: number;
  taxRate: number;
};

function extractLinesFromTabularRows(rows: string[][]): {
  items: RawExtractedLineItem[];
  metadataPairs: Record<string, string>;
  narrativeNotes: string[];
} {
  const metadataPairs: Record<string, string> = {};
  const items: RawExtractedLineItem[] = [];
  const narrativeNotes: string[] = [];

  let headerIdx = -1;
  const colMap = {
    desc: -1,
    spec: -1,
    theme: -1,
    hsn: -1,
    qty: -1,
    uom: -1,
    rate: -1,
    amount: -1,
    tax: -1,
  };

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i].map(c => cleanCell(c));
    const nonEmpty = row.filter(Boolean);

    if (nonEmpty.length === 2) {
      const k = nonEmpty[0].toLowerCase().replace(/[:：*]/g, '').trim();
      const valIsInlineKv = /^[a-zA-Z\s]{2,24}\s*[:：]\s*.+$/.test(nonEmpty[1]);
      if (valIsInlineKv && nonEmpty[0].length > 5) {
        if (!metadataPairs['__banner_title']) metadataPairs['__banner_title'] = nonEmpty[0];
      } else if (k && nonEmpty[1] && !/^\d+$/.test(k) && k.length <= 28) {
        metadataPairs[k] = nonEmpty[1];
      }
    }
    for (const cell of nonEmpty) {
      const inlineKv = cell.match(/^([a-zA-Z\s]{2,24})\s*[:：]\s*(.+)$/);
      if (inlineKv) {
        const k = inlineKv[1].toLowerCase().trim();
        if (!metadataPairs[k]) metadataPairs[k] = inlineKv[2].trim();
      }
    }

    const joined = row.join(' ').toLowerCase();
    const looksLikeHeader =
      /(description|item|particular|scope|material|service|product|物料名称)/.test(joined) &&
      /(qty|quantity|nos|uom|unit|rate|price|amount|数量)/.test(joined);

    if (looksLikeHeader) {
      headerIdx = i;
      row.forEach((cell, idx) => {
        const c = cell.toLowerCase();
        if (colMap.desc === -1 && /(description|item|particular|material|work|service|物料名称)/.test(c)) {
          colMap.desc = idx;
        } else if (colMap.spec === -1 && /(spec|detail|standard|grade|size|make|规格|型号)/.test(c)) {
          colMap.spec = idx;
        } else if (colMap.theme === -1 && /(theme|remark|work scope|requirement|需求主题|note)/.test(c)) {
          colMap.theme = idx;
        } else if (colMap.hsn === -1 && /(hsn|sac)/.test(c)) {
          colMap.hsn = idx;
        } else if (colMap.qty === -1 && /(qty|quantity|qnty|数量)/.test(c)) {
          colMap.qty = idx;
        } else if (colMap.uom === -1 && /(uom|unit)/.test(c) && !/rate|price/.test(c)) {
          colMap.uom = idx;
        } else if (colMap.rate === -1 && /(rate|unit price|unit cost|price)/.test(c)) {
          colMap.rate = idx;
        } else if (colMap.amount === -1 && /(total|amount|value)/.test(c)) {
          colMap.amount = idx;
        } else if (colMap.tax === -1 && /(gst|tax)/.test(c)) {
          colMap.tax = idx;
        }
      });
      break;
    }

    if (nonEmpty.length === 1 && nonEmpty[0].length > 35) {
      narrativeNotes.push(nonEmpty[0]);
    }
  }

  if (headerIdx >= 0 && colMap.desc >= 0) {
    for (let r = headerIdx + 1; r < rows.length; r++) {
      const row = rows[r].map(c => cleanCell(c));
      if (row.every(c => !c)) continue;
      const joined = row.join(' ').toLowerCase().trim();
      if (/\b(sub\s*total|subtotal|grand\s*total|total\s*price|total\s*amount)\b/.test(joined)) {
        break;
      }
      if (/^(note\s*[:\-]|terms\s*&?\s*conditions)/i.test(joined)) {
        narrativeNotes.push(row.filter(Boolean).join(' '));
        continue;
      }
      const desc = row[colMap.desc] || '';
      if (!desc || desc.length < 2 || /^\d+$/.test(desc)) continue;

      const rawQty = colMap.qty >= 0 ? parseNumber(row[colMap.qty]) : 1;
      const specPart = colMap.spec >= 0 ? row[colMap.spec] : '';
      const themePart = colMap.theme >= 0 ? row[colMap.theme] : '';

      if (/^if\s*other$/i.test(desc) && rawQty <= 0 && !specPart && !themePart) {
        continue;
      }

      const qty = rawQty > 0 ? rawQty : 1;
      const uom = colMap.uom >= 0 && row[colMap.uom] ? detectUom(row[colMap.uom]) : detectUom(desc);
      let rate = colMap.rate >= 0 ? parseNumber(row[colMap.rate]) : 0;
      const amt = colMap.amount >= 0 ? parseNumber(row[colMap.amount]) : 0;
      if (rate <= 0 && amt > 0 && qty > 0) rate = Math.round(amt / qty);
      const taxRate = colMap.tax >= 0 && parseNumber(row[colMap.tax]) > 0 ? parseNumber(row[colMap.tax]) : 18;
      const hsnSac = colMap.hsn >= 0 ? row[colMap.hsn] : '';

      const combinedSpecParts = [specPart, themePart].filter(
        (p, idx, arr) => Boolean(p) && p.toLowerCase() !== desc.toLowerCase() && (idx === 0 || p !== arr[0])
      );
      const specifications = combinedSpecParts.join(' | ');

      items.push({
        description: desc,
        specifications: specifications || undefined,
        hsnSac: hsnSac || undefined,
        uom,
        qty,
        rate,
        taxRate,
      });
    }
  }

  return { items, metadataPairs, narrativeNotes };
}

function isNarrativeTechnicalSpec(text: string): boolean {
  const lower = text.toLowerCase();
  const hasSectionHeadings =
    /(?:requirement overview|design basis|scope of supply|technical requirements|safety requirements|supplier deliverables|documentation requirement|activity brief)/i.test(
      lower
    );
  const bulletCount = (text.match(/^\s*[•*-]\s+/gm) || []).length;
  return hasSectionHeadings || (bulletCount >= 6 && !/\|\s*\d+\s*\|/.test(text));
}

function buildNarrativeDeliverableItem(
  text: string,
  projectTitle: string
): RawExtractedLineItem[] {
  const cleanTitle = projectTitle.replace(/^RFQ:\s*/i, '').trim() || 'Custom Industrial System / Scope';
  const capacityMatch = text.match(/(\d[\d,]*(?:\.\d+)?\s*(?:ton|tons|tonnes|mt|kva|kw|kg)\b)/i);
  const dimsMatch = text.match(/(\d+\s*(?:x|×)\s*\d+\s*(?:mtr|m|mm)\b|stroke[:\s]*\d+\s*mm\b|\d+\s*mtr\s*in\s*length[^.\n]*)/i);
  const dwgMatch = text.match(/(?:drawing\s*reference|dwg\s*ref)[:\s|-]*([A-Z0-9._-]{4,40})/i);

  const specBits = [
    capacityMatch ? `Capacity: ${capacityMatch[1]}` : '',
    dimsMatch ? `Envelope/Size: ${dimsMatch[1]}` : '',
    dwgMatch ? `Drawing Ref: ${dwgMatch[1]}` : '',
  ].filter(Boolean);

  return [
    {
      description: cleanTitle,
      specifications: specBits.join(' | ') || undefined,
      uom: 'Sets',
      qty: 1,
      rate: 0,
      taxRate: 18,
    },
  ];
}

function parseLooseLines(text: string): {
  items: RawExtractedLineItem[];
} {
  const lines = text
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(l => l.length > 4);

  const items: RawExtractedLineItem[] = [];

  for (const line of lines) {
    if (/^(customer|company|client|contact|email|phone|gstin|address|date|rfq|po\s*no|subject|payment|delivery|terms|regards|dear|from|to)\s*[:：\-]/i.test(line)) {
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
          const qtyMatch = line.match(/(\d+(?:\.\d+)?)\s*(nos?|ea|pcs?|units?|sets?|kg|mt|tons?|meters?|mtrs?|cum|sqm|hours?|hrs?|job|lot|plates?|bags?)/i);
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
      const qtyMatch = body.match(/(?:qty[:\s-]*)?(\d+(?:\.\d+)?)\s*(nos?|ea|pcs?|units?|sets?|kg|mt|tons?|meters?|mtrs?|cum|sqm|hours?|hrs?|job|lot|plates?|bags?)/i);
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

function detectCsvDelimiter(text: string): string {
  const firstLine = (text.split(/\r?\n/).find(l => l.trim().length > 0) || '').slice(0, 2000);
  const candidates = ['\t', ',', ';', '|'];
  let bestDelim = ',';
  let bestCount = 0;
  for (const delim of candidates) {
    let count = 0;
    let inQuotes = false;
    for (let i = 0; i < firstLine.length; i++) {
      const ch = firstLine[i];
      if (ch === '"') {
        if (inQuotes && firstLine[i + 1] === '"') {
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === delim && !inQuotes) {
        count++;
      }
    }
    if (count > bestCount) {
      bestCount = count;
      bestDelim = delim;
    }
  }
  return bestDelim;
}

export function parseCsvRows(text: string): string[][] {
  const cleanText = (text || '').replace(/^\uFEFF/, '');
  if (!cleanText.trim()) return [];

  const delimiter = detectCsvDelimiter(cleanText);
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let cur = '';
  let inQuotes = false;

  for (let i = 0; i < cleanText.length; i++) {
    const ch = cleanText[i];
    if (ch === '"') {
      if (inQuotes && cleanText[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (!inQuotes && ch === delimiter) {
      currentRow.push(cur.trim());
      cur = '';
      continue;
    }
    if (!inQuotes && (ch === '\n' || ch === '\r')) {
      if (ch === '\r' && cleanText[i + 1] === '\n') {
        i++;
      }
      currentRow.push(cur.trim());
      if (currentRow.some(cell => cell.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      cur = '';
      continue;
    }
    cur += ch;
  }

  currentRow.push(cur.trim());
  if (currentRow.some(cell => cell.length > 0)) {
    rows.push(currentRow);
  }
  return rows;
}

const MAX_VERCEL_AI_IMAGES_CHARS = 3_100_000;

function fitImagesWithinPayloadBudget(
  images: string[],
  maxTotalChars = MAX_VERCEL_AI_IMAGES_CHARS
): string[] {
  const fitted: string[] = [];
  let runningTotal = 0;
  for (const img of images) {
    if (!img || typeof img !== 'string') continue;
    if (runningTotal + img.length > maxTotalChars) {
      if (fitted.length === 0 && img.length <= 3_500_000) {
        fitted.push(img);
      }
      break;
    }
    fitted.push(img);
    runningTotal += img.length;
  }
  return fitted;
}

async function compressImageFileToDataUrl(file: File): Promise<string> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Unable to read image file'));
    reader.readAsDataURL(file);
  });

  if (typeof document === 'undefined') return rawDataUrl;

  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1500;
      const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
      if (scale === 1 && rawDataUrl.length < 900_000) {
        resolve(rawDataUrl);
        return;
      }
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(rawDataUrl);
        return;
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      let compressed = canvas.toDataURL('image/jpeg', 0.85);
      if (compressed.length > 2_000_000) {
        compressed = canvas.toDataURL('image/jpeg', 0.68);
      }
      resolve(compressed);
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

function extractLegacyDocText(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  const asciiDecoder = new TextDecoder('latin1').decode(bytes);
  const asciiRuns = Array.from(asciiDecoder.matchAll(/[A-Za-z0-9][A-Za-z0-9\s.,:;()\-/₹@+*&%#]{12,}/g))
    .map(m => m[0].replace(/\s+/g, ' ').trim())
    .filter(s => !/Microsoft|Word\.Document|Root Entry|SummaryInformation/i.test(s));

  const utf16Decoder = new TextDecoder('utf-16le', { fatal: false }).decode(bytes);
  const utf16Runs = Array.from(utf16Decoder.matchAll(/[A-Za-z0-9][A-Za-z0-9\s.,:;()\-/₹@+*&%#]{12,}/g))
    .map(m => m[0].replace(/\s+/g, ' ').trim())
    .filter(s => !/Microsoft|Word\.Document|Normal\.dotm/i.test(s));

  const combined = Array.from(new Set([...utf16Runs, ...asciiRuns]));
  return combined.join('\n').slice(0, 30_000);
}

export async function prepareRfqDocumentForAi(file: File): Promise<ParsedDocumentArtifacts> {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';

  if (file.type.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'].includes(ext)) {
    const imgUrl = await compressImageFileToDataUrl(file);
    return {
      text: '',
      rows: [],
      sheets: [],
      formatLabel: 'IMAGE',
      images: imgUrl ? [imgUrl] : [],
    };
  }

  if (['csv', 'tsv'].includes(ext) || file.type === 'text/csv') {
    const text = await file.text();
    const rows = parseCsvRows(text);
    return {
      text,
      rows,
      sheets: [{ name: file.name, rows }],
      formatLabel: ext.toUpperCase() || 'CSV',
      images: [],
    };
  }

  if (ext === 'json' || file.type === 'application/json') {
    const text = await file.text();
    try {
      const obj = JSON.parse(text);
      const rows: string[][] = [];
      const itemList = Array.isArray(obj.items)
        ? obj.items
        : Array.isArray(obj.lineItems)
          ? obj.lineItems
          : Array.isArray(obj.boq)
            ? obj.boq
            : null;
      if (itemList) {
        rows.push(['Description', 'UOM', 'Qty', 'Rate', 'Specs']);
        for (const it of itemList) {
          rows.push([
            cleanCell(it.description || it.name || it.item),
            cleanCell(it.uom || it.unit || 'Nos'),
            cleanCell(it.qty || it.quantity || 1),
            cleanCell(it.unitPrice || it.rate || it.price || 0),
            cleanCell(it.specifications || it.specs || ''),
          ]);
        }
      }
      const flatHeader = Object.entries(obj)
        .filter(([, v]) => v !== null && typeof v !== 'object')
        .map(([k, v]) => `${k}: ${v}`)
        .join('\n');
      const pretty = JSON.stringify(obj, null, 2);
      return {
        text: flatHeader ? `${flatHeader}\n\n${pretty}` : pretty,
        rows,
        sheets: rows.length > 0 ? [{ name: 'JSON', rows }] : [],
        formatLabel: 'JSON',
        images: [],
      };
    } catch {
      return { text, rows: [], sheets: [], formatLabel: 'JSON', images: [] };
    }
  }

  if (['txt', 'md', 'eml', 'log'].includes(ext) || file.type.startsWith('text/')) {
    const raw = await file.text();
    const text =
      ext === 'html' || ext === 'htm'
        ? raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
        : raw;
    const rows = parseCsvRows(raw);
    return {
      text,
      rows,
      sheets: [{ name: file.name, rows }],
      formatLabel: ext.toUpperCase() || 'TEXT',
      images: [],
    };
  }

  if (['html', 'htm', 'xml'].includes(ext)) {
    const raw = await file.text();
    const cleaned = raw
      .replace(/<\/tr>/gi, '\n')
      .replace(/<\/t[dh]>/gi, ' | ')
      .replace(/<\/p>|<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"');
    const rows = parseCsvRows(cleaned);
    return {
      text: cleaned,
      rows,
      sheets: [{ name: file.name, rows }],
      formatLabel: ext.toUpperCase(),
      images: [],
    };
  }

  if (['xlsx', 'xls', 'ods'].includes(ext)) {
    try {
      const XLSX = await import('xlsx');
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array', cellDates: true });
      const allRows: string[][] = [];
      const sheets: SheetDataChunk[] = [];
      const textChunks: string[] = [];

      for (const sheetName of wb.SheetNames) {
        const sheet = wb.Sheets[sheetName];
        const sheetRows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
          header: 1,
          defval: '',
          raw: false,
        });
        const cleanSheetRows: string[][] = [];
        textChunks.push(`=== SHEET: ${sheetName} ===`);
        for (const r of sheetRows) {
          const strRow = (Array.isArray(r) ? r : []).map(c => cleanCell(c));
          while (strRow.length > 0 && !strRow[strRow.length - 1]) {
            strRow.pop();
          }
          if (strRow.some(Boolean)) {
            cleanSheetRows.push(strRow);
            allRows.push(strRow);
            textChunks.push(strRow.join(' | '));
          }
        }
        if (cleanSheetRows.length > 0) {
          sheets.push({ name: sheetName, rows: cleanSheetRows });
        }
      }
      return {
        text: textChunks.join('\n'),
        rows: allRows,
        sheets,
        formatLabel: ext.toUpperCase(),
        images: [],
      };
    } catch (err: any) {
      return {
        text: '',
        rows: [],
        sheets: [],
        formatLabel: ext.toUpperCase() || 'EXCEL',
        images: [],
        readError: err?.message || 'Unable to parse spreadsheet workbook.',
      };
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
        .replace(/<\/t[dh]>/gi, ' | ')
        .replace(/<\/p>|<br\s*\/?>/gi, '\n')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&nbsp;/gi, ' ')
        .replace(/&amp;/gi, '&');
      const combined = `${result.value}\n\n--- TABLES ---\n${tableText}`;
      const rows = parseCsvRows(tableText);
      return {
        text: combined,
        rows,
        sheets: [{ name: 'DOCX', rows }],
        formatLabel: 'DOCX',
        images: [],
      };
    } catch (err: any) {
      return {
        text: '',
        rows: [],
        sheets: [],
        formatLabel: 'DOCX',
        images: [],
        readError: err?.message || 'Unable to read Word (.docx) file.',
      };
    }
  }

  if (ext === 'doc') {
    const buf = await file.arrayBuffer();
    const extracted = extractLegacyDocText(buf);
    const rows = parseCsvRows(extracted);
    return {
      text: extracted,
      rows,
      sheets: [{ name: 'DOC', rows }],
      formatLabel: 'DOC',
      images: [],
    };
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
      const images: string[] = [];
      let shouldRenderVisionPages = false;

      const meta = await pdf.getMetadata().catch(() => null);
      const info = (meta?.info || {}) as Record<string, unknown>;
      const metaEntries = ['Title', 'Author', 'Subject', 'Creator']
        .map(k => (typeof info[k] === 'string' && info[k].trim() ? `${k}: ${info[k].trim()}` : ''))
        .filter(Boolean);
      if (metaEntries.length > 0) {
        pageLines.push(`[PDF Metadata] ${metaEntries.join(' | ')}`);
      }

      for (let p = 1; p <= pdf.numPages; p++) {
        const page = await pdf.getPage(p);
        try {
          const content = await page.getTextContent();
          const lineBuckets = new Map<number, { x: number; str: string }[]>();
          let pageChars = 0;
          for (const item of content.items as { str?: string; transform?: number[] }[]) {
            if (!item.str || !item.str.trim()) continue;
            const y = Math.round((item.transform?.[5] || 0) / 4) * 4;
            const x = item.transform?.[4] || 0;
            const bucket = lineBuckets.get(y) || [];
            bucket.push({ x, str: item.str.trim() });
            lineBuckets.set(y, bucket);
            pageChars += item.str.trim().length;
          }
          pageLines.push(`--- PAGE ${p} ---`);
          const sortedYs = Array.from(lineBuckets.keys()).sort((a, b) => b - a);
          for (const y of sortedYs) {
            const tokens = (lineBuckets.get(y) || []).sort((a, b) => a.x - b.x);
            const lineStr = tokens.map(t => t.str).join('  ');
            pageLines.push(lineStr);
            if (tokens.length >= 2) {
              rows.push(tokens.map(t => t.str));
            }
          }

          if (pageChars < 240 || p === 1) {
            const ops = await page.getOperatorList().catch(() => null);
            const hasImageOps = ops
              ? ops.fnArray.some(
                  fn =>
                    fn === pdfjsLib.OPS.paintImageXObject ||
                    fn === pdfjsLib.OPS.paintInlineImageXObject ||
                    fn === pdfjsLib.OPS.paintImageMaskXObject
                )
              : false;
            if (pageChars < 120 || hasImageOps) {
              shouldRenderVisionPages = true;
            }
          }
        } finally {
          page.cleanup();
        }
      }

      const fullText = pageLines.join('\n');
      if (/(image above|diagram|layout|drawing|sketch|figure)/i.test(fullText) && pdf.numPages <= 3) {
        shouldRenderVisionPages = true;
      }

      if (shouldRenderVisionPages && typeof document !== 'undefined') {
        const maxPagesToRender = Math.min(pdf.numPages, 3);
        let runningImageChars = 0;
        for (let p = 1; p <= maxPagesToRender; p++) {
          const page = await pdf.getPage(p);
          try {
            const baseViewport = page.getViewport({ scale: 1 });
            const targetScale = Math.min(
              1.8,
              1400 / Math.max(baseViewport.width || 1, baseViewport.height || 1)
            );
            const viewport = page.getViewport({ scale: Math.max(1, targetScale) });
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(viewport.width));
            canvas.height = Math.max(1, Math.round(viewport.height));
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.fillStyle = '#ffffff';
              ctx.fillRect(0, 0, canvas.width, canvas.height);
              await page.render({ canvas, canvasContext: ctx, viewport }).promise;
              let pageDataUrl = canvas.toDataURL('image/jpeg', 0.82);
              if (runningImageChars + pageDataUrl.length > MAX_VERCEL_AI_IMAGES_CHARS) {
                pageDataUrl = canvas.toDataURL('image/jpeg', 0.62);
              }
              if (runningImageChars + pageDataUrl.length <= MAX_VERCEL_AI_IMAGES_CHARS || images.length === 0) {
                images.push(pageDataUrl);
                runningImageChars += pageDataUrl.length;
              } else {
                break;
              }
            }
          } finally {
            page.cleanup();
          }
        }
      }

      return {
        text: fullText,
        rows,
        sheets: [{ name: 'PDF', rows }],
        formatLabel: 'PDF',
        images: fitImagesWithinPayloadBudget(images),
      };
    } catch (err: any) {
      // Lightweight fallback text scan from binary PDF stream
      const buf = await file.arrayBuffer().catch(() => null);
      const decoded = buf ? new TextDecoder('latin1').decode(buf) : '';
      const matches = decoded ? Array.from(decoded.matchAll(/\(([^()]{3,120})\)\s*Tj/g)).map(m => m[1]) : [];
      const text = matches.join('\n');
      const rows = parseCsvRows(text);
      return {
        text,
        rows,
        sheets: [{ name: 'PDF', rows }],
        formatLabel: 'PDF',
        images: [],
        readError: text.trim() ? undefined : (err?.message || 'PDF text extractor failed — file may be scanned or encrypted.'),
      };
    }
  }

  // Fallback for CAD or unknown text-like files
  const fallbackText = await file.text().catch(() => '');
  const printable = /^[\x09\x0A\x0D\x20-\x7E\u00A0-\u024F\s]+$/.test(fallbackText.slice(0, 300))
    ? fallbackText.slice(0, 30_000)
    : '';
  return {
    text: printable,
    rows: printable ? parseCsvRows(printable) : [],
    sheets: [],
    formatLabel: ext ? ext.toUpperCase() : 'DOCUMENT',
    images: [],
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

function buildDiagnosticsAndMergeCustomer(params: {
  sourceFileName: string;
  sourceFormat: string;
  rawTextPreview: string;
  customers: CustomerRecord[];
  extractedCompany: string;
  extractedContact: string;
  email: string;
  phone: string;
  extractedAddress: string;
  gstin: string;
  rfqNumber: string;
  projectTitle: string;
  vertical: BusinessVertical;
  technicalScope: string;
  targetDeliveryDate: string;
  paymentTerms: string;
  lineItems: QuotationLineItem[];
  notes: string;
  extractionEngine: 'openrouter' | 'fallback';
  aiModelUsed?: string;
  routingCategory?: string;
  routingRationale?: string;
  rfqUnderstanding?: string;
  clarificationQuestions?: string[];
  aiNotice?: string;
  aiReason?: string;
}): RfqExtractionResult {
  const matchedCustomer = matchCustomerFromText(
    `${params.extractedCompany} ${params.rawTextPreview} ${params.sourceFileName}`,
    params.customers,
    params.email,
    params.gstin
  );

  const finalCompany = params.extractedCompany || matchedCustomer?.companyName || '';
  const finalContact = params.extractedContact || matchedCustomer?.contactPerson || '';
  const finalEmail = params.email || matchedCustomer?.email || '';
  const finalPhone = params.phone || matchedCustomer?.phone || '';
  const finalAddress = params.extractedAddress || matchedCustomer?.address || '';
  const finalGstin = params.gstin || matchedCustomer?.gstin || '';
  const finalPaymentTerms = params.paymentTerms || matchedCustomer?.paymentTerms || '';
  const finalVertical = matchedCustomer?.vertical || params.vertical;

  const extractedFields: string[] = [];
  const missingFields: string[] = [];

  if (finalCompany) extractedFields.push('Customer Company');
  else missingFields.push('Customer Company Name');

  if (finalContact) extractedFields.push('Contact Person');
  else missingFields.push('Contact Person');

  if (finalEmail) extractedFields.push('Email');
  else missingFields.push('Customer Email');

  if (finalPhone) extractedFields.push('Phone');
  else missingFields.push('Customer Phone');

  if (params.projectTitle) extractedFields.push('Project Title');
  else missingFields.push('Project Title');

  if (params.lineItems.length > 0) extractedFields.push(`${params.lineItems.length} Line Item(s)`);
  else missingFields.push('Line Items & Quantities');

  if (!params.targetDeliveryDate) missingFields.push('Target Delivery Date');
  if (!finalPaymentTerms) missingFields.push('Payment Terms');

  const estimatedValue = params.lineItems.reduce((s, it) => s + it.totalPrice, 0);

  return {
    sourceFileName: params.sourceFileName,
    sourceFormat: params.sourceFormat,
    rawTextPreview: params.rawTextPreview,
    customerMatchedId: matchedCustomer?.id,
    customerName: finalCompany,
    contactPerson: finalContact,
    email: finalEmail,
    phone: finalPhone,
    address: finalAddress,
    gstin: finalGstin,
    rfqNumber:
      params.rfqNumber ||
      `RFQ-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 899) + 100)}`,
    projectTitle: params.projectTitle,
    vertical: finalVertical,
    technicalScope: params.technicalScope,
    targetDeliveryDate: params.targetDeliveryDate,
    paymentTerms: finalPaymentTerms,
    estimatedValue,
    lineItems: params.lineItems,
    extractedFields,
    missingFields,
    notes: params.notes,
    extractionEngine: params.extractionEngine,
    aiModelUsed: params.aiModelUsed,
    routingCategory: params.routingCategory,
    routingRationale: params.routingRationale,
    rfqUnderstanding: params.rfqUnderstanding,
    clarificationQuestions: params.clarificationQuestions,
    aiNotice: params.aiNotice,
    aiReason: params.aiReason,
  };
}

export function extractRfqFromText(
  rawText: string,
  fileName: string,
  formatLabel: string,
  customers: CustomerRecord[],
  prebuiltRows: string[][] = [],
  prebuiltSheets: SheetDataChunk[] = []
): RfqExtractionResult {
  const sheetsToScan =
    prebuiltSheets.length > 0
      ? prebuiltSheets
      : [{ name: 'Sheet1', rows: prebuiltRows.length > 0 ? prebuiltRows : parseCsvRows(rawText) }];

  const combinedTableItems: RawExtractedLineItem[] = [];
  const metadataPairs: Record<string, string> = {};
  const sheetNarratives: string[] = [];

  for (const sheet of sheetsToScan) {
    const res = extractLinesFromTabularRows(sheet.rows);
    combinedTableItems.push(...res.items);
    Object.assign(metadataPairs, res.metadataPairs);
    sheetNarratives.push(...res.narrativeNotes);
  }

  const emailMatch = rawText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const phoneMatch = rawText.match(/(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}/);
  const gstinMatch = rawText.match(/\b\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]\b/);

  const email = metadataPairs['email'] || metadataPairs['official email'] || (emailMatch ? emailMatch[0] : '');
  const phone = metadataPairs['phone'] || metadataPairs['mobile'] || metadataPairs['contact no'] || (phoneMatch ? phoneMatch[0] : '');
  const gstin = metadataPairs['gstin'] || metadataPairs['gst'] || (gstinMatch ? gstinMatch[0] : '');

  const whatsappSigMatch = rawText.match(
    /(?:regards|thanks|from)[,:\s-]+([A-Z][a-zA-Z.\s]{2,40}?)\s*\(([^()]{3,60})\)/i
  );

  const extractedCompany =
    metadataPairs['customer'] ||
    metadataPairs['customer name'] ||
    metadataPairs['company'] ||
    metadataPairs['company name'] ||
    metadataPairs['client'] ||
    extractLabeledValue(rawText, [
      /(?:customer|client|company|organization|buyer|m\/s)\s*(?:name)?\s*[:：\-]\s*([^\n\r]+)/i,
    ]) ||
    (whatsappSigMatch?.[2] ? whatsappSigMatch[2].trim() : '');

  const extractedContact =
    metadataPairs['contact person'] ||
    metadataPairs['attn'] ||
    metadataPairs['kind attention'] ||
    extractLabeledValue(rawText, [
      /(?:contact\s*person|kind\s*attention|attn|attention|requester)\s*[:：\-]\s*([^\n\r]+)/i,
    ]) ||
    (whatsappSigMatch?.[1] ? whatsappSigMatch[1].trim() : '');

  const extractedAddress =
    metadataPairs['address'] ||
    metadataPairs['location'] ||
    metadataPairs['site'] ||
    extractLabeledValue(rawText, [
      /(?:address|delivery\s*location|plant\s*location|site\s*address)\s*[:：\-]\s*([^\n\r]+)/i,
    ]);

  const rfqNumber =
    metadataPairs['rfq no'] ||
    metadataPairs['rfq number'] ||
    metadataPairs['tender no'] ||
    extractLabeledValue(rawText, [
      /(?:rfq|enquiry|inquiry|tender|ref)\s*(?:no|number|#)\s*[:：\-]?\s*([A-Z0-9._/-]{4,36})/i,
      /(?:rfq|enquiry|inquiry|tender|drawing\s*reference)\s*[:：\-]\s*([A-Z0-9._/-]{4,36})/i,
    ]);

  const cleanFileTitle = fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  const nonTableTitleLine = rawText
    .split(/\r?\n/)
    .map(l => l.trim())
    .find(l => l.length > 8 && !/^---\s*PAGE/i.test(l) && !/^===\s*SHEET/i.test(l) && !/^\[PDF Metadata\]/i.test(l) && !/^request for quotation/i.test(l) && !/\|/.test(l));

  const projectTitle =
    metadataPairs['project'] ||
    metadataPairs['project title'] ||
    metadataPairs['subject'] ||
    extractLabeledValue(rawText, [
      /(?:project\s*(?:title|name)?|subject|title|work\s*description)\s*[:：\-]+\s*([^\n\r]+)/i,
    ]) ||
    metadataPairs['__banner_title'] ||
    nonTableTitleLine?.slice(0, 95) ||
    (combinedTableItems[0]?.description ? combinedTableItems[0].description.slice(0, 72) : '') ||
    (cleanFileTitle ? `RFQ: ${cleanFileTitle}` : '');

  const rawDate =
    metadataPairs['delivery date'] ||
    metadataPairs['target date'] ||
    metadataPairs['due date'] ||
    extractLabeledValue(rawText, [
      /(?:target\s*delivery|delivery\s*date|required\s*by|due\s*date|deadline)\s*[:：\-]?\s*([0-9A-Za-z/\-\s,]{4,32})/i,
    ]);
  const targetDeliveryDate = rawDate ? normalizeDateCandidate(rawDate) : '';

  const paymentTerms =
    metadataPairs['payment terms'] ||
    extractLabeledValue(rawText, [/(?:payment\s*terms?)\s*[:：\-]\s*([^\n\r]+)/i]);

  let rawItems: RawExtractedLineItem[] = combinedTableItems;
  if (rawItems.length === 0) {
    rawItems = isNarrativeTechnicalSpec(rawText)
      ? buildNarrativeDeliverableItem(rawText, projectTitle)
      : parseLooseLines(rawText).items;
    if (rawItems.length === 0 && rawText.trim().length > 10) {
      rawItems = buildNarrativeDeliverableItem(rawText, projectTitle);
    }
  }

  const technicalScope =
    metadataPairs['scope'] ||
    metadataPairs['technical scope'] ||
    metadataPairs['specifications'] ||
    extractLabeledValue(rawText, [/(?:technical\s*scope|specifications?|standards?)\s*[:：\-]\s*([^\n\r]+)/i]) ||
    sheetNarratives.slice(0, 2).join(' | ').slice(0, 600) ||
    rawItems
      .map(it => (it.specifications ? `${it.description} (${it.specifications})` : it.description))
      .slice(0, 4)
      .join('; ')
      .slice(0, 600);

  const vertical = inferVertical(`${rawText} ${fileName} ${projectTitle}`);

  const lineItems: QuotationLineItem[] = rawItems.map((it, idx) => {
    const qty = it.qty > 0 ? it.qty : 1;
    const unitPrice = it.rate > 0 ? it.rate : 0;
    const totalPrice = qty * unitPrice;
    return {
      id: `rfq-li-${Date.now()}-${idx}`,
      description: it.description,
      specifications: it.specifications,
      hsnSac: it.hsnSac,
      uom: it.uom || 'Nos',
      qty,
      unitCost: 0,
      unitPrice,
      totalCost: 0,
      totalPrice,
      marginPercent: 0,
      taxRate: it.taxRate || 18,
    };
  });

  const rfqIssueDate = metadataPairs['date'] ? normalizeDateCandidate(metadataPairs['date']) : '';
  const notes = rawText
    ? `Extracted using built-in parser from ${fileName} (${formatLabel}).${rfqIssueDate ? ` Document Date: ${rfqIssueDate}.` : ''}`
    : `Uploaded ${fileName} (${formatLabel}). Scanned/binary document — configure OpenRouter API key in Settings for AI vision extraction.`;

  return buildDiagnosticsAndMergeCustomer({
    sourceFileName: fileName,
    sourceFormat: formatLabel,
    rawTextPreview: rawText.slice(0, 1500),
    customers,
    extractedCompany,
    extractedContact,
    email,
    phone,
    extractedAddress,
    gstin,
    rfqNumber,
    projectTitle,
    vertical,
    technicalScope,
    targetDeliveryDate,
    paymentTerms,
    lineItems,
    notes,
    extractionEngine: 'fallback',
  });
}

function mapAiDtoToResult(
  ai: AiDocumentExtractedPayloadDto,
  params: {
    fileName: string;
    formatLabel: string;
    rawText: string;
    customers: CustomerRecord[];
    localFallback: RfqExtractionResult;
    modelUsed?: string;
    routingCategory?: string;
    routingRationale?: string;
  }
): RfqExtractionResult {
  const aiLineItems: QuotationLineItem[] = (ai.lineItems || []).map((it, idx) => {
    const qty = Number(it.qty) > 0 ? Number(it.qty) : 1;
    const unitPrice = Number(it.unitPrice) > 0 ? Number(it.unitPrice) : 0;
    const unitCost = Number(it.unitCost) > 0 ? Number(it.unitCost) : 0;
    return {
      id: `rfq-ai-${Date.now()}-${idx}`,
      description: it.description,
      specifications: it.specifications || undefined,
      hsnSac: it.hsnSac || undefined,
      uom: it.uom || 'Nos',
      qty,
      unitCost,
      unitPrice,
      totalCost: qty * unitCost,
      totalPrice: qty * unitPrice,
      marginPercent: 0,
      taxRate: Number(it.taxRate) > 0 ? Number(it.taxRate) : 18,
    };
  });

  const isSpreadsheet = ['XLSX', 'XLS', 'ODS', 'CSV', 'TSV'].includes(
    params.formatLabel.toUpperCase()
  );
  const preferLocalTableItems =
    (aiLineItems.length === 0 && params.localFallback.lineItems.length > 0) ||
    (isSpreadsheet &&
      params.localFallback.lineItems.length >= 6 &&
      aiLineItems.length < Math.ceil(params.localFallback.lineItems.length * 0.5));

  const finalLineItems = preferLocalTableItems ? params.localFallback.lineItems : aiLineItems;

  const isSyntheticLocalRef = /^RFQ-\d{4}-\d{3}$/.test(params.localFallback.rfqNumber);
  const mergedRfqNumber =
    (ai.rfqNumber || '').trim() ||
    (!isSyntheticLocalRef ? params.localFallback.rfqNumber : '') ||
    params.localFallback.rfqNumber;

  const understanding = (ai.documentUnderstanding || ai.rfqUnderstanding || '').trim();

  const merged = buildDiagnosticsAndMergeCustomer({
    sourceFileName: params.fileName,
    sourceFormat: params.formatLabel,
    rawTextPreview: params.rawText.slice(0, 1500),
    customers: params.customers,
    extractedCompany: (ai.customerName || '').trim() || params.localFallback.customerName,
    extractedContact: (ai.contactPerson || '').trim() || params.localFallback.contactPerson,
    email: (ai.email || '').trim() || params.localFallback.email,
    phone: (ai.phone || '').trim() || params.localFallback.phone,
    extractedAddress: (ai.address || '').trim() || params.localFallback.address,
    gstin: (ai.gstin || '').trim() || params.localFallback.gstin,
    rfqNumber: mergedRfqNumber,
    projectTitle: (ai.projectTitle || '').trim() || params.localFallback.projectTitle,
    vertical: ai.vertical || params.localFallback.vertical || 'Fabrication',
    technicalScope: (ai.technicalScope || '').trim() || params.localFallback.technicalScope,
    targetDeliveryDate:
      (ai.targetDeliveryDate || '').trim() || params.localFallback.targetDeliveryDate,
    paymentTerms: (ai.paymentTerms || '').trim() || params.localFallback.paymentTerms,
    lineItems: finalLineItems,
    notes:
      (ai.notes || '').trim() ||
      `Analyzed by OpenRouter AI (${params.modelUsed || 'auto'}).`,
    extractionEngine: 'openrouter',
    aiModelUsed: params.modelUsed || 'openrouter/free',
    routingCategory: params.routingCategory,
    routingRationale: params.routingRationale,
    rfqUnderstanding: understanding,
    clarificationQuestions: ai.clarificationQuestions,
  });

  const aiEst = Number(ai.estimatedValue) || 0;
  return {
    ...merged,
    priority: ai.priority || 'High',
    leadSource: (ai.leadSource || '').trim() || undefined,
    estimatedValue: merged.estimatedValue > 0 ? merged.estimatedValue : aiEst,
    documentUnderstanding: understanding,
  };
}

async function extractRfqOrInquiryFromTextWithAi(
  documentType: 'rfq' | 'inquiry',
  rawText: string,
  fileName: string,
  formatLabel: string,
  customers: CustomerRecord[],
  options?: {
    prebuiltRows?: string[][];
    prebuiltSheets?: SheetDataChunk[];
    images?: string[];
    readError?: string;
    onStatus?: (msg: string) => void;
  }
): Promise<RfqExtractionResult> {
  const localFallback = extractRfqFromText(
    rawText,
    fileName,
    formatLabel,
    customers,
    options?.prebuiltRows || [],
    options?.prebuiltSheets || []
  );

  const labelText = documentType === 'inquiry' ? 'Inquiry' : 'RFQ';
  options?.onStatus?.(`Routing ${formatLabel} ${labelText} to best free OpenRouter AI model...`);
  let aiRes: Awaited<ReturnType<typeof extractDocumentWithOpenRouter>>;
  try {
    aiRes =
      documentType === 'rfq'
        ? await extractRfqWithOpenRouter({
            fileName,
            formatLabel,
            rawText,
            images: options?.images || [],
          })
        : await extractDocumentWithOpenRouter({
            documentType: 'inquiry',
            fileName,
            formatLabel,
            rawText,
            images: options?.images || [],
          });
  } catch (err: any) {
    aiRes = {
      ok: false,
      reason: 'network_error',
      error: err?.message || 'OpenRouter network request failed.',
    };
  }

  if (aiRes.ok && aiRes.extracted) {
    options?.onStatus?.('Deep-merging AI understanding & matching Customer Master...');
    return mapAiDtoToResult(aiRes.extracted, {
      fileName,
      formatLabel,
      rawText,
      customers,
      localFallback,
      modelUsed: aiRes.modelUsed,
      routingCategory: aiRes.routingCategory,
      routingRationale: aiRes.routingRationale,
    });
  }

  options?.onStatus?.('Using built-in pattern extraction...');
  const noticeParts: string[] = [];
  if (options?.readError) noticeParts.push(`Document reader warning: ${options.readError}`);
  noticeParts.push(
    aiRes.reason === 'missing_api_key'
      ? 'OpenRouter API key not configured yet — used built-in parser. Add your free key in Settings → AI & OpenRouter.'
      : aiRes.error || 'OpenRouter AI unavailable — used built-in parser.'
  );
  return {
    ...localFallback,
    aiReason: aiRes.reason,
    aiNotice: noticeParts.join(' '),
  };
}

export async function extractRfqFromTextWithAi(
  rawText: string,
  fileName: string,
  formatLabel: string,
  customers: CustomerRecord[],
  options?: {
    prebuiltRows?: string[][];
    prebuiltSheets?: SheetDataChunk[];
    images?: string[];
    readError?: string;
    onStatus?: (msg: string) => void;
  }
): Promise<RfqExtractionResult> {
  return extractRfqOrInquiryFromTextWithAi(
    'rfq',
    rawText,
    fileName,
    formatLabel,
    customers,
    options
  );
}

export async function extractInquiryFromTextWithAi(
  rawText: string,
  fileName: string,
  formatLabel: string,
  customers: CustomerRecord[],
  options?: {
    prebuiltRows?: string[][];
    prebuiltSheets?: SheetDataChunk[];
    images?: string[];
    readError?: string;
    onStatus?: (msg: string) => void;
  }
): Promise<RfqExtractionResult> {
  return extractRfqOrInquiryFromTextWithAi(
    'inquiry',
    rawText,
    fileName,
    formatLabel,
    customers,
    options
  );
}

export async function extractRfqFromFile(
  file: File,
  customers: CustomerRecord[]
): Promise<RfqExtractionResult> {
  const { text, rows, sheets, formatLabel } = await prepareRfqDocumentForAi(file);
  return extractRfqFromText(text, file.name, formatLabel, customers, rows, sheets);
}

export async function extractRfqFromFileWithAi(
  file: File,
  customers: CustomerRecord[],
  onStatus?: (msg: string) => void
): Promise<RfqExtractionResult> {
  onStatus?.(`Reading ${file.name}...`);
  const { text, rows, sheets, formatLabel, images, readError } = await prepareRfqDocumentForAi(file);
  return extractRfqFromTextWithAi(text, file.name, formatLabel, customers, {
    prebuiltRows: rows,
    prebuiltSheets: sheets,
    images,
    readError,
    onStatus,
  });
}

export async function extractInquiryFromFileWithAi(
  file: File,
  customers: CustomerRecord[],
  onStatus?: (msg: string) => void
): Promise<RfqExtractionResult> {
  onStatus?.(`Reading ${file.name}...`);
  const { text, rows, sheets, formatLabel, images, readError } = await prepareRfqDocumentForAi(file);
  return extractInquiryFromTextWithAi(text, file.name, formatLabel, customers, {
    prebuiltRows: rows,
    prebuiltSheets: sheets,
    images,
    readError,
    onStatus,
  });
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

export function buildPoFallbackResult(params: {
  text: string;
  rows: string[][];
  sheets: SheetDataChunk[];
  fileName: string;
  formatLabel: string;
  quotation?: Quotation;
  customers: CustomerRecord[];
}): PoExtractionResult {
  const { text, rows, sheets, fileName, formatLabel, quotation, customers } = params;
  const metadataPairs: Record<string, string> = {};
  const tableItems: RawExtractedLineItem[] = [];
  for (const s of sheets.length > 0 ? sheets : [{ name: 'Sheet1', rows: rows.length > 0 ? rows : parseCsvRows(text) }]) {
    const parsed = extractLinesFromTabularRows(s.rows);
    tableItems.push(...parsed.items);
    Object.assign(metadataPairs, parsed.metadataPairs);
  }
  const looseItems = tableItems.length === 0 ? parseLooseLines(text).items : [];
  const rawItems = tableItems.length > 0 ? tableItems : looseItems;

  const poNumber =
    metadataPairs['po number'] ||
    metadataPairs['po no'] ||
    metadataPairs['purchase order no'] ||
    extractLabeledValue(text, [
      /(?:purchase\s*order|p\.?o\.?|work\s*order)\s*(?:no|number|#)?\s*[:\-]?\s*([A-Z0-9._/-]{4,35})/i,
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
          const taxRate = it.taxRate >= 0 ? it.taxRate : 18;
          // totalAmount in CustomerPoInitiationModal represents basic line total (qty * rate) before GST
          const lineBasic = Number((qty * unitPrice).toFixed(2));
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
            totalAmount: lineBasic,
            matchStatus: 'Matched',
          };
        })
      : [];

  const compared =
    initialPoItems.length > 0
      ? comparePoItemsWithQuotation(initialPoItems, quotation?.items || [])
      : {
          items: [] as CustomerPOLineItem[],
          differenceFlags: [
            '0 PO line items were detected in this file/text. Existing quote table lines remain for reference only — verify quantities and unit prices manually against the Customer PO.',
          ],
        };
  const subtotal = compared.items.reduce((s, it) => s + it.qty * it.unitPrice, 0);
  const taxAmount = compared.items.reduce((s, it) => s + Math.round(it.qty * it.unitPrice * ((it.taxRate ?? 18) / 100)), 0);
  const orderValue = subtotal + taxAmount;

  const extractedFields: string[] = [];
  const missingFields: string[] = [];
  if (poNumber) extractedFields.push('PO Number');
  else missingFields.push('Customer PO Number');
  if (rawItems.length > 0) extractedFields.push(`${rawItems.length} PO Line Item(s)`);
  else missingFields.push('PO Line Items (0 items detected — please review or enter manually)');
  if (paymentTerms) extractedFields.push('Payment Terms');
  if (customerName) extractedFields.push('Customer Details');

  return {
    sourceFileName: fileName,
    sourceFormat: formatLabel,
    rawTextPreview: text.slice(0, 1200),
    customerMatchedId: matchedCust?.id,
    poNumber,
    poDate,
    deliveryDeadline,
    vertical: inferVertical(`${text} ${fileName}`),
    customerName,
    contactPerson: quotation?.contactPerson || matchedCust?.contactPerson || '',
    email: quotation?.customerEmail || matchedCust?.email || '',
    phone: quotation?.customerPhone || matchedCust?.phone || '',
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
      ? `Extracted ${rawItems.length} contractual PO line item(s) from ${fileName} (${formatLabel}).`
      : `Uploaded ${fileName} (${formatLabel}). 0 PO line items detected automatically — review and verify items manually.`,
    extractionEngine: 'fallback',
  };
}

function buildQuotationContextHint(quotation?: Quotation): AiQuotationContextHintDto | undefined {
  if (!quotation) return undefined;
  return {
    quotationNumber: quotation.versionCode || quotation.quotationNumber,
    customerName: quotation.customerName,
    paymentTerms: quotation.paymentTerms,
    deliveryWeeks: quotation.deliveryWeeks,
    totalAmount: quotation.totalAmount,
    items: (quotation.items || []).map((it) => ({
      description: it.description,
      qty: it.qty,
      uom: it.uom,
      unitPrice: it.unitPrice * (1 - (quotation.discountPercent || 0) / 100),
    })),
  };
}

function mapAiPoDtoToResult(
  ai: AiDocumentExtractedPayloadDto,
  params: {
    fileName: string;
    formatLabel: string;
    rawText: string;
    quotation?: Quotation;
    customers: CustomerRecord[];
    localFallback: PoExtractionResult;
    modelUsed?: string;
    routingCategory?: string;
    routingRationale?: string;
  }
): PoExtractionResult {
  const aiItems: CustomerPOLineItem[] = (ai.lineItems || []).map((it, idx) => {
    const qty = Number(it.qty) > 0 ? Number(it.qty) : 1;
    const unitPrice = Number(it.unitPrice) >= 0 ? Number(it.unitPrice) : 0;
    const taxRate = Number(it.taxRate) >= 0 ? Number(it.taxRate) : 18;
    return {
      id: `cpo-ai-${Date.now()}-${idx}`,
      lineNumber: idx + 1,
      description: it.description,
      specifications: it.specifications || undefined,
      hsnSac: it.hsnSac || '8466',
      uom: it.uom || 'Nos',
      qty,
      unitPrice,
      taxRate,
      totalAmount: Number((qty * unitPrice).toFixed(2)),
      matchStatus: 'Matched',
    };
  });

  const chosenItems = aiItems.length > 0 ? aiItems : params.localFallback.items;
  const compared =
    chosenItems.length > 0
      ? comparePoItemsWithQuotation(chosenItems, params.quotation?.items || [])
      : {
          items: [] as CustomerPOLineItem[],
          differenceFlags: [
            '0 PO line items were extracted from this document. Verify existing table lines manually against the Customer PO.',
          ],
        };
  const subtotal = compared.items.reduce((s, it) => s + it.qty * it.unitPrice, 0);
  const taxAmount = compared.items.reduce(
    (s, it) => s + Math.round(it.qty * it.unitPrice * ((it.taxRate ?? 18) / 100)),
    0
  );
  const orderValue = subtotal + taxAmount;

  const matchedCust = matchCustomerFromText(
    `${ai.customerName || ''} ${params.rawText} ${params.fileName}`,
    params.customers,
    ai.email || params.quotation?.customerEmail || '',
    ai.gstin || params.quotation?.customerGstin || ''
  );

  const poNumber = (ai.poNumber || '').trim() || params.localFallback.poNumber;
  const poDate = (ai.poDate || '').trim() || params.localFallback.poDate;
  const deliveryDeadline =
    (ai.deliveryDeadline || ai.targetDeliveryDate || '').trim() || params.localFallback.deliveryDeadline;
  const paymentTerms = (ai.paymentTerms || '').trim() || params.localFallback.paymentTerms;
  const customerName =
    (ai.customerName || '').trim() ||
    params.localFallback.customerName ||
    matchedCust?.companyName ||
    '';

  const extractedFields: string[] = [];
  const missingFields: string[] = [];
  if (poNumber) extractedFields.push('PO Number');
  else missingFields.push('Customer PO Number');
  if (aiItems.length > 0) extractedFields.push(`${aiItems.length} PO Line Item(s)`);
  else missingFields.push('PO Line Items (kept existing items for review)');
  if (paymentTerms) extractedFields.push('Payment Terms');
  else missingFields.push('Payment Terms');
  if (deliveryDeadline) extractedFields.push('Delivery Deadline');
  if (customerName) extractedFields.push('Customer Details');

  const understanding = (ai.documentUnderstanding || ai.rfqUnderstanding || '').trim();

  return {
    sourceFileName: params.fileName,
    sourceFormat: params.formatLabel,
    rawTextPreview: params.rawText.slice(0, 1200),
    customerMatchedId: matchedCust?.id,
    poNumber,
    poDate,
    deliveryDeadline,
    projectTitle: (ai.projectTitle || '').trim() || undefined,
    vertical: ai.vertical || params.localFallback.vertical,
    customerName,
    contactPerson:
      (ai.contactPerson || '').trim() ||
      params.quotation?.contactPerson ||
      matchedCust?.contactPerson ||
      '',
    email: (ai.email || '').trim() || params.quotation?.customerEmail || matchedCust?.email || '',
    phone: (ai.phone || '').trim() || params.quotation?.customerPhone || matchedCust?.phone || '',
    customerGstin:
      (ai.gstin || '').trim() ||
      params.localFallback.customerGstin ||
      matchedCust?.gstin ||
      '',
    customerAddress:
      (ai.address || '').trim() ||
      params.localFallback.customerAddress ||
      matchedCust?.address ||
      '',
    paymentTerms,
    deliveryBasis: (ai.deliveryBasis || '').trim() || undefined,
    items: compared.items,
    subtotal,
    taxAmount,
    orderValue,
    differenceFlags: compared.differenceFlags,
    extractedFields,
    missingFields,
    extractedSummary:
      understanding ||
      `Extracted ${compared.items.length} contractual PO line item(s) using OpenRouter AI (${params.modelUsed || 'auto'}).`,
    extractionEngine: 'openrouter',
    aiModelUsed: params.modelUsed || 'openrouter/free',
    routingCategory: params.routingCategory,
    routingRationale: params.routingRationale,
    documentUnderstanding: understanding,
    clarificationQuestions: ai.clarificationQuestions,
  };
}

export async function extractCustomerPoFromFile(
  file: File,
  quotation?: Quotation,
  customers: CustomerRecord[] = []
): Promise<PoExtractionResult> {
  const { text, rows, sheets, formatLabel } = await prepareRfqDocumentForAi(file);
  return buildPoFallbackResult({
    text,
    rows,
    sheets,
    fileName: file.name,
    formatLabel,
    quotation,
    customers,
  });
}

export async function extractCustomerPoFromTextWithAi(
  rawText: string,
  fileName: string,
  formatLabel: string,
  quotation?: Quotation,
  customers: CustomerRecord[] = [],
  options?: {
    prebuiltRows?: string[][];
    prebuiltSheets?: SheetDataChunk[];
    images?: string[];
    readError?: string;
    onStatus?: (msg: string) => void;
  }
): Promise<PoExtractionResult> {
  const localFallback = buildPoFallbackResult({
    text: rawText,
    rows: options?.prebuiltRows || [],
    sheets: options?.prebuiltSheets || [],
    fileName,
    formatLabel,
    quotation,
    customers,
  });

  options?.onStatus?.(`Routing ${formatLabel} PO to best free OpenRouter AI model...`);
  let aiRes: Awaited<ReturnType<typeof extractDocumentWithOpenRouter>>;
  try {
    aiRes = await extractDocumentWithOpenRouter({
      documentType: 'po',
      fileName,
      formatLabel,
      rawText,
      images: options?.images || [],
      quotationContext: buildQuotationContextHint(quotation),
    });
  } catch (err: any) {
    aiRes = {
      ok: false,
      reason: 'network_error',
      error: err?.message || 'OpenRouter network request failed.',
    };
  }

  if (aiRes.ok && aiRes.extracted) {
    options?.onStatus?.('Comparing PO contractual items against quotation...');
    return mapAiPoDtoToResult(aiRes.extracted, {
      fileName,
      formatLabel,
      rawText,
      quotation,
      customers,
      localFallback,
      modelUsed: aiRes.modelUsed,
      routingCategory: aiRes.routingCategory,
      routingRationale: aiRes.routingRationale,
    });
  }

  options?.onStatus?.('Using built-in PO parser...');
  const noticeParts: string[] = [];
  if (options?.readError) noticeParts.push(`Document reader warning: ${options.readError}`);
  noticeParts.push(
    aiRes.reason === 'missing_api_key'
      ? 'OpenRouter API key not configured yet — used built-in PO parser. Add your free key in Settings → AI & OpenRouter.'
      : aiRes.error || 'OpenRouter AI unavailable — used built-in PO parser.'
  );
  return {
    ...localFallback,
    aiReason: aiRes.reason,
    aiNotice: noticeParts.join(' '),
  };
}

export async function extractCustomerPoFromFileWithAi(
  file: File,
  quotation?: Quotation,
  customers: CustomerRecord[] = [],
  onStatus?: (msg: string) => void
): Promise<PoExtractionResult> {
  onStatus?.(`Reading PO file ${file.name}...`);
  const { text, rows, sheets, formatLabel, images, readError } = await prepareRfqDocumentForAi(file);
  return extractCustomerPoFromTextWithAi(text, file.name, formatLabel, quotation, customers, {
    prebuiltRows: rows,
    prebuiltSheets: sheets,
    images,
    readError,
    onStatus,
  });
}

function mapFallbackToQuotationResult(
  rfqRes: RfqExtractionResult
): QuotationExtractionResult {
  return {
    sourceFileName: rfqRes.sourceFileName,
    sourceFormat: rfqRes.sourceFormat,
    rawTextPreview: rfqRes.rawTextPreview,
    customerMatchedId: rfqRes.customerMatchedId,
    customerName: rfqRes.customerName,
    contactPerson: rfqRes.contactPerson,
    email: rfqRes.email,
    phone: rfqRes.phone,
    gstin: rfqRes.gstin,
    stateCode: rfqRes.gstin && /^\d{2}/.test(rfqRes.gstin) ? rfqRes.gstin.slice(0, 2) : '27',
    address: rfqRes.address,
    rfqNumber: rfqRes.rfqNumber,
    rfqDate: new Date().toISOString().split('T')[0],
    vertical: rfqRes.vertical,
    deliveryWeeks: 6,
    validityDays: 30,
    deliveryBasis: 'Ex-Works Ligent Machines Works (Moi, Pune - 410501)',
    discountPercent: 0,
    paymentTerms: rfqRes.paymentTerms || '30% Advance with PO, 60% against FAT, 10% on Delivery',
    termsAndConditions:
      'GST extra as applicable. Delivery Ex-Works Moi, Pune unless specified. Inspection & test certificates included.',
    lineItems: rfqRes.lineItems,
    extractedFields: rfqRes.extractedFields,
    missingFields: rfqRes.missingFields,
    notes: rfqRes.notes,
    extractionEngine: rfqRes.extractionEngine,
    aiModelUsed: rfqRes.aiModelUsed,
    routingCategory: rfqRes.routingCategory,
    routingRationale: rfqRes.routingRationale,
    documentUnderstanding: rfqRes.documentUnderstanding || rfqRes.rfqUnderstanding,
    clarificationQuestions: rfqRes.clarificationQuestions,
    aiNotice: rfqRes.aiNotice,
    aiReason: rfqRes.aiReason,
  };
}

export async function extractQuotationFromTextWithAi(
  rawText: string,
  fileName: string,
  formatLabel: string,
  customers: CustomerRecord[],
  options?: {
    prebuiltRows?: string[][];
    prebuiltSheets?: SheetDataChunk[];
    images?: string[];
    readError?: string;
    onStatus?: (msg: string) => void;
  }
): Promise<QuotationExtractionResult> {
  const localRfq = extractRfqFromText(
    rawText,
    fileName,
    formatLabel,
    customers,
    options?.prebuiltRows || [],
    options?.prebuiltSheets || []
  );
  const localFallback = mapFallbackToQuotationResult(localRfq);

  options?.onStatus?.(`Routing ${formatLabel} document to best free OpenRouter AI model...`);
  let aiRes: Awaited<ReturnType<typeof extractDocumentWithOpenRouter>>;
  try {
    aiRes = await extractDocumentWithOpenRouter({
      documentType: 'quotation',
      fileName,
      formatLabel,
      rawText,
      images: options?.images || [],
    });
  } catch (err: any) {
    aiRes = {
      ok: false,
      reason: 'network_error',
      error: err?.message || 'OpenRouter network request failed.',
    };
  }

  if (!aiRes.ok || !aiRes.extracted) {
    options?.onStatus?.('Using built-in quotation parser...');
    const noticeParts: string[] = [];
    if (options?.readError) noticeParts.push(`Document reader warning: ${options.readError}`);
    noticeParts.push(
      aiRes.reason === 'missing_api_key'
        ? 'OpenRouter API key not configured yet — used built-in parser. Add your free key in Settings → AI & OpenRouter.'
        : aiRes.error || 'OpenRouter AI unavailable — used built-in parser.'
    );
    return {
      ...localFallback,
      aiReason: aiRes.reason,
      aiNotice: noticeParts.join(' '),
    };
  }

  options?.onStatus?.('Populating Quotation BOQ & matching Customer Master...');
  const ai = aiRes.extracted;
  const matchedCust = matchCustomerFromText(
    `${ai.customerName || ''} ${rawText} ${fileName}`,
    customers,
    ai.email || '',
    ai.gstin || ''
  );

  const aiLineItems: QuotationLineItem[] = (ai.lineItems || []).map((it, idx) => {
    const qty = Number(it.qty) > 0 ? Number(it.qty) : 1;
    const unitCost = Number(it.unitCost) > 0 ? Number(it.unitCost) : 0;
    const unitPrice = Number(it.unitPrice) > 0 ? Number(it.unitPrice) : 0;
    const disc = Math.max(0, Math.min(100, Number(it.discountPercent) || 0));
    const totalCost = qty * unitCost;
    const totalPrice = Number((qty * unitPrice * (1 - disc / 100)).toFixed(2));
    return {
      id: `qt-ai-${Date.now()}-${idx}`,
      description: it.description,
      specifications: it.specifications || undefined,
      hsnSac: it.hsnSac || '995473',
      uom: it.uom || 'Nos',
      qty,
      unitCost,
      unitPrice,
      discountPercent: disc,
      totalCost,
      totalPrice,
      marginPercent: totalPrice > 0 ? ((totalPrice - totalCost) / totalPrice) * 100 : 0,
      taxRate: Number(it.taxRate) >= 0 ? Number(it.taxRate) : 18,
    };
  });

  const isSpreadsheet = ['XLSX', 'XLS', 'ODS', 'CSV', 'TSV'].includes(formatLabel.toUpperCase());
  const preferLocal =
    (aiLineItems.length === 0 && localFallback.lineItems.length > 0) ||
    (isSpreadsheet &&
      localFallback.lineItems.length >= 6 &&
      aiLineItems.length < Math.ceil(localFallback.lineItems.length * 0.5));
  const finalLineItems = preferLocal ? localFallback.lineItems : aiLineItems;

  const finalCompany = (ai.customerName || '').trim() || localFallback.customerName || matchedCust?.companyName || '';
  const finalContact = (ai.contactPerson || '').trim() || localFallback.contactPerson || matchedCust?.contactPerson || '';
  const finalEmail = (ai.email || '').trim() || localFallback.email || matchedCust?.email || '';
  const finalPhone = (ai.phone || '').trim() || localFallback.phone || matchedCust?.phone || '';
  const finalGstin = (ai.gstin || '').trim() || localFallback.gstin || matchedCust?.gstin || '';
  const finalAddress = (ai.address || '').trim() || localFallback.address || matchedCust?.address || '';
  const finalStateCode =
    (ai.stateCode || '').trim() ||
    (finalGstin && /^\d{2}/.test(finalGstin) ? finalGstin.slice(0, 2) : '') ||
    matchedCust?.stateCode ||
    '27';

  const extractedFields: string[] = [];
  const missingFields: string[] = [];
  if (finalCompany) extractedFields.push('Customer Company');
  else missingFields.push('Customer Company');
  if (finalContact) extractedFields.push('Contact Person');
  else missingFields.push('Contact Person');
  if (finalLineItems.length > 0) extractedFields.push(`${finalLineItems.length} BOQ Item(s)`);
  else missingFields.push('BOQ Line Items');
  if (!finalGstin) missingFields.push('Customer GSTIN');
  if (finalLineItems.some((it) => Number(it.unitCost) <= 0 || Number(it.unitPrice) <= 0)) {
    missingFields.push('Internal Costing / Selling Rates');
  }

  const understanding = (ai.documentUnderstanding || ai.rfqUnderstanding || '').trim();

  return {
    sourceFileName: fileName,
    sourceFormat: formatLabel,
    rawTextPreview: rawText.slice(0, 1500),
    customerMatchedId: matchedCust?.id,
    customerName: finalCompany,
    contactPerson: finalContact,
    email: finalEmail,
    phone: finalPhone,
    gstin: finalGstin,
    stateCode: finalStateCode,
    address: finalAddress,
    rfqNumber: (ai.rfqNumber || '').trim() || localFallback.rfqNumber,
    rfqDate: (ai.rfqDate || '').trim() || localFallback.rfqDate,
    vertical: matchedCust?.vertical || ai.vertical || localFallback.vertical,
    deliveryWeeks: Number(ai.deliveryWeeks) > 0 ? Number(ai.deliveryWeeks) : 6,
    validityDays: Number(ai.validityDays) > 0 ? Number(ai.validityDays) : 30,
    deliveryBasis: (ai.deliveryBasis || '').trim() || localFallback.deliveryBasis,
    discountPercent: Number(ai.discountPercent) > 0 ? Number(ai.discountPercent) : 0,
    paymentTerms:
      (ai.paymentTerms || '').trim() ||
      matchedCust?.paymentTerms ||
      localFallback.paymentTerms,
    termsAndConditions:
      (ai.termsAndConditions || '').trim() || localFallback.termsAndConditions,
    lineItems: finalLineItems,
    extractedFields,
    missingFields,
    notes: (ai.notes || '').trim() || `Analyzed by OpenRouter AI (${aiRes.modelUsed || 'auto'}).`,
    extractionEngine: 'openrouter',
    aiModelUsed: aiRes.modelUsed || 'openrouter/free',
    routingCategory: aiRes.routingCategory,
    routingRationale: aiRes.routingRationale,
    documentUnderstanding: understanding,
    clarificationQuestions: ai.clarificationQuestions,
  };
}

export async function extractQuotationFromFileWithAi(
  file: File,
  customers: CustomerRecord[],
  onStatus?: (msg: string) => void
): Promise<QuotationExtractionResult> {
  onStatus?.(`Reading ${file.name}...`);
  const { text, rows, sheets, formatLabel, images, readError } = await prepareRfqDocumentForAi(file);
  return extractQuotationFromTextWithAi(text, file.name, formatLabel, customers, {
    prebuiltRows: rows,
    prebuiltSheets: sheets,
    images,
    readError,
    onStatus,
  });
}
