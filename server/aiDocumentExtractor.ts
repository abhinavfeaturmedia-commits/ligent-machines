import { metric } from '@vercel/functions';
import {
  type AiDocumentKind,
  MODELS_WITHOUT_RESPONSE_FORMAT,
  chooseBestFreeModelsForDocument,
  loadAiSettings,
} from './aiConfig.js';
import {
  jsonResponse,
  readJsonBody,
  requireStaffSession,
  verifySameOriginMutation,
} from './security.js';

export type VerticalType =
  | 'Civil Construction'
  | 'Machine Repair & Selling'
  | 'Fabrication'
  | 'Machine Shop';

export type PriorityType = 'Critical' | 'High' | 'Medium' | 'Standard';

export interface ExtractedLineItemDto {
  description: string;
  specifications: string;
  hsnSac: string;
  uom: string;
  qty: number;
  unitCost: number;
  unitPrice: number;
  discountPercent: number;
  taxRate: number;
}

export interface ExtractedDocumentDto {
  customerName: string;
  contactPerson: string;
  email: string;
  phone: string;
  address: string;
  gstin: string;
  stateCode: string;
  rfqNumber: string;
  rfqDate: string;
  poNumber: string;
  poDate: string;
  deliveryDeadline: string;
  deliveryWeeks: number;
  validityDays: number;
  deliveryBasis: string;
  discountPercent: number;
  estimatedValue: number;
  priority: PriorityType;
  leadSource: string;
  projectTitle: string;
  vertical: VerticalType;
  technicalScope: string;
  targetDeliveryDate: string;
  paymentTerms: string;
  termsAndConditions: string;
  notes: string;
  rfqUnderstanding: string;
  documentUnderstanding: string;
  clarificationQuestions: string[];
  lineItems: ExtractedLineItemDto[];
}

export interface QuotationContextHint {
  quotationNumber?: string;
  customerName?: string;
  paymentTerms?: string;
  deliveryWeeks?: number;
  totalAmount?: number;
  items?: Array<{
    description?: string;
    qty?: number;
    uom?: string;
    unitPrice?: number;
  }>;
}

const VALID_VERTICALS: VerticalType[] = [
  'Fabrication',
  'Machine Shop',
  'Civil Construction',
  'Machine Repair & Selling',
];

const VALID_PRIORITIES: PriorityType[] = ['Critical', 'High', 'Medium', 'Standard'];

function normalizeVertical(raw: unknown, fallbackText: string): VerticalType {
  const str = String(raw || '').trim();
  const exact = VALID_VERTICALS.find((v) => v.toLowerCase() === str.toLowerCase());
  if (exact) return exact;

  const lower = `${str} ${fallbackText}`.toLowerCase();
  if (/\b(cnc|vmc|5-axis|milling|lathe|impeller|cmm|edm|tolerance|spindle|cnc turning)\b/.test(lower)) {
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

function normalizePriority(raw: unknown): PriorityType {
  const str = String(raw || '').trim().toLowerCase();
  const exact = VALID_PRIORITIES.find((p) => p.toLowerCase() === str);
  if (exact) return exact;
  if (/urgent|asap|critical|immediate/.test(str)) return 'Critical';
  if (/low|normal|standard/.test(str)) return 'Standard';
  if (/medium/.test(str)) return 'Medium';
  return 'High';
}

function normalizeUom(raw: unknown): string {
  const str = String(raw || '').trim();
  if (!str) return 'Nos';
  const low = str.toLowerCase();
  if (['ea', 'each', 'pc', 'pcs', 'no', 'nos', 'unit', 'units'].includes(low)) return 'Nos';
  if (['set', 'sets'].includes(low)) return 'Sets';
  if (['m', 'mtr', 'mtrs', 'meter', 'meters'].includes(low)) return 'Meters';
  if (['pakage', 'package', 'pkg', 'lot', 'lump', 'lumpsum', 'ls'].includes(low)) return 'Lot';
  if (['kg', 'kgs'].includes(low)) return 'Kg';
  if (['mt', 'ton', 'tons', 'tonne', 'tonnes'].includes(low)) return 'MT';
  if (['hr', 'hrs', 'hour', 'hours'].includes(low)) return 'Hours';
  return str.slice(0, 24);
}

function normalizeDateIso(raw: unknown): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const dmy = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})$/);
  if (dmy) {
    const year = dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3];
    const m = Number(dmy[2]) > 12 ? dmy[1] : dmy[2];
    const d = Number(dmy[2]) > 12 ? dmy[2] : dmy[1];
    return `${year}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }
  const parsed = new Date(s);
  return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString().split('T')[0];
}

function toFiniteNumber(raw: unknown, fallback = 0): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  const str = String(raw ?? '').trim();
  const lakhMatch = str.match(/([\d,.]+)\s*(?:lakh|lakhs|lac|lacs|l)\b/i);
  if (lakhMatch) {
    const base = parseFloat(lakhMatch[1].replace(/,/g, ''));
    if (Number.isFinite(base)) return Math.round(base * 100_000);
  }
  const crMatch = str.match(/([\d,.]+)\s*(?:cr|crore|crores)\b/i);
  if (crMatch) {
    const base = parseFloat(crMatch[1].replace(/,/g, ''));
    if (Number.isFinite(base)) return Math.round(base * 10_000_000);
  }
  const cleaned = str.replace(/[₹,\s]/g, '').replace(/[^\d.-]/g, '');
  const n = parseFloat(cleaned);
  return Number.isFinite(n) ? n : fallback;
}

function parseJsonObjectFromModelText(rawContent: string): Record<string, unknown> | null {
  const trimmed = (rawContent || '').trim();
  if (!trimmed) return null;

  const withoutFence = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    const direct = JSON.parse(withoutFence);
    if (direct && typeof direct === 'object' && !Array.isArray(direct)) {
      return direct as Record<string, unknown>;
    }
  } catch {
    // Fall through to brace extraction
  }

  const start = withoutFence.indexOf('{');
  const end = withoutFence.lastIndexOf('}');
  if (start >= 0 && end > start) {
    try {
      const sliced = JSON.parse(withoutFence.slice(start, end + 1));
      if (sliced && typeof sliced === 'object' && !Array.isArray(sliced)) {
        return sliced as Record<string, unknown>;
      }
    } catch {
      return null;
    }
  }
  return null;
}

function sanitizeExtractedPayload(
  raw: Record<string, unknown>,
  rawTextContext: string
): ExtractedDocumentDto {
  const rawItems = Array.isArray(raw.lineItems) ? raw.lineItems : [];
  const lineItems: ExtractedLineItemDto[] = rawItems
    .filter((it): it is Record<string, unknown> => Boolean(it && typeof it === 'object'))
    .map((it) => {
      const description = String(it.description || '').replace(/\s+/g, ' ').trim();
      const specifications = String(it.specifications || '').replace(/\s+/g, ' ').trim();
      const hsnSac = String(it.hsnSac || '').replace(/\s+/g, ' ').trim();
      const qtyVal = toFiniteNumber(it.qty, 1);
      const unitCostVal = Math.max(0, toFiniteNumber(it.unitCost, 0));
      const unitPriceVal = Math.max(0, toFiniteNumber(it.unitPrice, 0));
      const discVal = Math.max(0, Math.min(100, toFiniteNumber(it.discountPercent, 0)));
      const taxVal = toFiniteNumber(it.taxRate, 18);
      return {
        description,
        specifications,
        hsnSac,
        uom: normalizeUom(it.uom),
        qty: qtyVal > 0 ? qtyVal : 1,
        unitCost: unitCostVal,
        unitPrice: unitPriceVal,
        discountPercent: discVal,
        taxRate: taxVal >= 0 && taxVal <= 28 ? taxVal : 18,
      };
    })
    .filter((it) => {
      if (!it.description || it.description.length < 2) return false;
      const lower = it.description.toLowerCase();
      if (/^(if\s*other|total\s*price|grand\s*total|subtotal|sub\s*total)$/i.test(lower)) {
        return false;
      }
      return true;
    })
    .slice(0, 120);

  const gstinRaw = String(raw.gstin || '').toUpperCase().trim();
  const gstinMatch = gstinRaw.match(/\b\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]\b/);
  const cleanGstin = gstinMatch ? gstinMatch[0] : '';
  const stateCodeRaw = String(raw.stateCode || '').trim();
  const cleanStateCode = /^\d{2}$/.test(stateCodeRaw)
    ? stateCodeRaw
    : cleanGstin
      ? cleanGstin.slice(0, 2)
      : '';

  const rawQuestions = Array.isArray(raw.clarificationQuestions)
    ? raw.clarificationQuestions
    : [];
  const clarificationQuestions = rawQuestions
    .map((q) => String(q || '').replace(/\s+/g, ' ').trim())
    .filter((q) => q.length > 4)
    .slice(0, 5);

  const understanding = String(raw.documentUnderstanding || raw.rfqUnderstanding || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 650);

  const deliveryWeeksRaw = Math.round(toFiniteNumber(raw.deliveryWeeks, 0));
  const validityDaysRaw = Math.round(toFiniteNumber(raw.validityDays, 0));

  return {
    customerName: String(raw.customerName || '').replace(/\s+/g, ' ').trim().slice(0, 180),
    contactPerson: String(raw.contactPerson || '').replace(/\s+/g, ' ').trim().slice(0, 120),
    email: String(raw.email || '').trim().slice(0, 180),
    phone: String(raw.phone || '').replace(/\s+/g, ' ').trim().slice(0, 40),
    address: String(raw.address || '').replace(/\s+/g, ' ').trim().slice(0, 300),
    gstin: cleanGstin,
    stateCode: cleanStateCode,
    rfqNumber: String(raw.rfqNumber || '').replace(/\s+/g, ' ').trim().slice(0, 64),
    rfqDate: normalizeDateIso(raw.rfqDate),
    poNumber: String(raw.poNumber || '').replace(/\s+/g, ' ').trim().slice(0, 64),
    poDate: normalizeDateIso(raw.poDate),
    deliveryDeadline: normalizeDateIso(raw.deliveryDeadline || raw.targetDeliveryDate),
    deliveryWeeks: deliveryWeeksRaw > 0 && deliveryWeeksRaw <= 260 ? deliveryWeeksRaw : 0,
    validityDays: validityDaysRaw > 0 && validityDaysRaw <= 365 ? validityDaysRaw : 0,
    deliveryBasis: String(raw.deliveryBasis || '').replace(/\s+/g, ' ').trim().slice(0, 220),
    discountPercent: Math.max(0, Math.min(50, toFiniteNumber(raw.discountPercent, 0))),
    estimatedValue: Math.max(0, toFiniteNumber(raw.estimatedValue, 0)),
    priority: normalizePriority(raw.priority),
    leadSource: String(raw.leadSource || '').replace(/\s+/g, ' ').trim().slice(0, 120),
    projectTitle: String(raw.projectTitle || '').replace(/\s+/g, ' ').trim().slice(0, 220),
    vertical: normalizeVertical(raw.vertical, `${raw.projectTitle || ''} ${rawTextContext}`),
    technicalScope: String(raw.technicalScope || '').replace(/\s+/g, ' ').trim().slice(0, 1200),
    targetDeliveryDate: normalizeDateIso(raw.targetDeliveryDate || raw.deliveryDeadline),
    paymentTerms: String(raw.paymentTerms || '').replace(/\s+/g, ' ').trim().slice(0, 240),
    termsAndConditions: String(raw.termsAndConditions || '').replace(/\s+/g, ' ').trim().slice(0, 600),
    notes: String(raw.notes || '').replace(/\s+/g, ' ').trim().slice(0, 900),
    rfqUnderstanding: understanding,
    documentUnderstanding: understanding,
    clarificationQuestions,
    lineItems,
  };
}

const COMMON_VERTICALS_BLOCK = `Ligent Machines Business Verticals (pick the single best match for "vertical"):
- "Fabrication": structural steel fabrication, weldments, moving lines / RGV / AGV frames, skids, gantries, vessels, enclosures, electrical cabling & panel fabrication/installation works.
- "Machine Shop": CNC, VMC, 5-axis milling, precision turning, boring, machined components, tight geometric tolerances.
- "Civil Construction": machine foundations, RCC/concrete pits, heavy civil site infra, excavation, grouting, Bilz isolation foundations.
- "Machine Repair & Selling": machine overhaul, rebuild, retrofit, transformer/electrical power equipment supply & commissioning, dynamic balancing, rebuilt machinery sales.`;

function buildRfqOrInquiryPrompt(params: {
  documentType: 'rfq' | 'inquiry';
  fileName: string;
  formatLabel: string;
  rawText: string;
  hasImages: boolean;
}): string {
  const modeNoun = params.documentType === 'inquiry' ? 'Customer Inquiry / RFQ' : 'RFQ';
  return `You are a Senior Industrial Proposal & Estimating Engineer at Ligent Machines Pvt. Ltd. (Pune, India).
Deeply read and understand the uploaded ${modeNoun} (${params.formatLabel}: "${params.fileName}")${params.hasImages ? ' and ALL attached document/diagram/screenshot images' : ''}.
Extract every real commercial, customer, engineering, and BOQ detail into one clean JSON object so the sales team can record the inquiry and prepare a quotation.

${COMMON_VERTICALS_BLOCK}

DEEP EXTRACTION RULES:
1. CUSTOMER & CONTACT DETECTION (ZERO HALLUCINATION):
   - Look everywhere: letterheads, image logos, PDF metadata headers, email headers (From:/To:), WhatsApp sender signatures ("Regards Ramesh - Kirloskar 98220...", "Ramesh (BHEL)"), tables, and filenames.
   - If a company or buyer name is genuinely present (even informally in WhatsApp chat or a signature), extract BOTH "customerName" and "contactPerson".
   - If customer name / contact / email / phone / GSTIN / payment terms are truly NOT in the document or images, return "" (empty string) — never invent fake details.
2. UNDERSTANDING THE INQUIRY DEEPLY ("documentUnderstanding" & "clarificationQuestions"):
   - Write "documentUnderstanding" (1-2 clear sentences): explain what the client wants built/supplied/installed, the engineering scale (tonnage, dimensions, voltage/kVA, quantities), and any special site/compliance/pricing split requirements.
   - Write "clarificationQuestions" (1-4 short bullets): practical questions the sales team must ask the buyer before finalizing price (missing dimensions, soil/site inspection, missing commercial contact details, testing/freight scope).
3. BOQ / SPREADSHEET RFQs (Excel / CSV / Word Tables / HTML):
   - Extract EVERY genuine material/work/service line item (even 30-50+ items — do not summarize or skip items!).
   - Read ALL sheets/tabs and merge specs from secondary sheets or "Theme" / "Work Scope" / "Remarks" columns into each item's "specifications".
   - Handle bilingual headers (e.g., Chinese + English like "物料名称 Material name", "规格/型号 Specifications") and clean minor spelling typos gently while keeping exact electrical/mechanical ratings.
   - SKIP empty placeholder rows ("IF Other" with empty qty/specs) and summary/footer rows ("Total Price in INR", "Subtotal", "Grand Total").
4. TECHNICAL SPEC & DIAGRAM PDFs:
   - For narrative spec RFQs (Design Basis, Scope of Supply, Safety Requirements, Supplier Deliverables): DO NOT turn 40-50 checklist bullet points into 50 fake BOQ rows! Create concise commercial deliverable line item(s) and put key specs, drawing refs, safety & doc requirements into "specifications", "technicalScope", and "notes".
   - For diagram PDFs / photos / WhatsApp screenshots: read ALL labels, dimensions, flow arrows, weights, and layout text inside the images.
5. WHATSAPP / INFORMAL TEXT & INDIAN SHORTHAND:
   - Parse casual messages cleanly ("need 2 nos 5T EOT girder fab @ Chakan MIDC, budget 2.5L, target 15 Jan"). Convert Indian shorthand into numbers ("2.5L" -> 250000; "1 Cr" -> 10000000) for "estimatedValue" or "unitPrice" when stated. Set "unitPrice" to 0 when customer is asking us to quote.
6. DATES, PRIORITY & UOMs:
   - Set "targetDeliveryDate" (YYYY-MM-DD) ONLY for a target delivery / due date. If only an issue date is shown, record it in "notes" and keep "targetDeliveryDate" as "".
   - Set "priority" to one of "Critical", "High", "Medium", "Standard" based on urgency cues ("urgent/ASAP" -> "Critical").
   - Normalize UOMs cleanly ("Nos", "Sets", "Meters", "Kg", "MT", "Lot", "Hours"). Default "taxRate" to 18.

Return ONLY valid JSON with this exact structure (no markdown fences, no extra commentary):
{
  "customerName": "string",
  "contactPerson": "string",
  "email": "string",
  "phone": "string",
  "address": "string",
  "gstin": "string",
  "rfqNumber": "string",
  "projectTitle": "string",
  "vertical": "Fabrication | Machine Shop | Civil Construction | Machine Repair & Selling",
  "priority": "Critical | High | Medium | Standard",
  "leadSource": "string",
  "estimatedValue": 0,
  "technicalScope": "string",
  "targetDeliveryDate": "YYYY-MM-DD or empty string",
  "paymentTerms": "string",
  "notes": "string",
  "documentUnderstanding": "string",
  "clarificationQuestions": ["string"],
  "lineItems": [
    {
      "description": "string",
      "specifications": "string",
      "hsnSac": "string",
      "uom": "string",
      "qty": 1,
      "unitPrice": 0,
      "taxRate": 18
    }
  ]
}

DOCUMENT CONTENT:
${params.rawText || '(No embedded text — inspect the attached image(s) carefully.)'}`;
}

function buildPoPrompt(params: {
  fileName: string;
  formatLabel: string;
  rawText: string;
  hasImages: boolean;
  quotationContext?: QuotationContextHint;
}): string {
  const quoteSummaryLines = (params.quotationContext?.items || [])
    .slice(0, 35)
    .map(
      (it, i) =>
        `  ${i + 1}. ${it.description || 'Item'} | Qty: ${it.qty ?? 1} ${it.uom || 'Nos'} | Quoted Rate: ₹${it.unitPrice ?? 0}`
    )
    .join('\n');

  const contextBlock = params.quotationContext
    ? `\nLINKED QUOTATION CONTEXT (for comparison ONLY — NEVER force PO values to match Quote if PO says something different):
- Quotation Ref: ${params.quotationContext.quotationNumber || 'N/A'}
- Customer: ${params.quotationContext.customerName || 'N/A'}
- Quoted Payment Terms: ${params.quotationContext.paymentTerms || 'N/A'}
- Quoted Lead Time: ${params.quotationContext.deliveryWeeks || 6} weeks
- Quoted Grand Total: ₹${params.quotationContext.totalAmount || 0}
- Quoted Line Items:
${quoteSummaryLines || '  (None listed)'}\n`
    : '';

  return `You are a Senior Contracts & Commercial Operations Engineer at Ligent Machines Pvt. Ltd. (Pune, India).
Deeply read and extract the uploaded Customer Purchase Order (${params.formatLabel}: "${params.fileName}")${params.hasImages ? ' and ALL attached PO/diagram/screenshot images' : ''}.
${contextBlock}
DEEP PO EXTRACTION RULES:
1. CONTRACTUAL ACCURACY (ZERO FORCED MATCHING):
   - Always extract the EXACT contractual values stated on the Customer Purchase Order — even if quantities, unit prices, tax rates, payment terms, or delivery deadlines differ from our Quotation!
   - Extract "poNumber" (Purchase Order / Work Order / LOI number), "poDate" (YYYY-MM-DD), and "deliveryDeadline" (YYYY-MM-DD — if PO says "within 6 weeks from PO date", compute the exact date from poDate!).
   - Extract "projectTitle" concisely describing the ordered machine/work/supply.
   - Extract buyer details ("customerName", "contactPerson", "email", "phone", "address", "gstin") if shown on the PO, or "" if absent.
2. LINE ITEMS & CONTRACT RATES:
   - Extract EVERY PO line item with exact "description", "specifications" (drawings, tolerance, delivery/inspection clauses per line), "hsnSac", "uom", "qty", basic "unitPrice" (in INR before GST; if only line basic amount is shown, divide by qty), and "taxRate" (e.g., 18, 12, 5, 28; default 18).
   - Convert Indian shorthand ("2.5L" -> 250000, "1.2 Cr" -> 12000000) if informal PO/LOI text uses it.
   - SKIP subtotal, CGST/SGST/IGST summary rows, freight summary rows if already rolled up, and grand total footer rows.
3. PO UNDERSTANDING & CONTRACTUAL RISK REVIEW:
   - Write "documentUnderstanding" (1-2 crisp sentences): summarize what the customer ordered, total contractual scope, and overall alignment or key commercial differences compared to the quotation.
   - Write "clarificationQuestions" (1-5 short bullets): highlight any commercial/execution variances or risks found in the PO (e.g., changed unit rates, changed qty, added/omitted scope items, longer credit/payment terms, liquidated damages / penalty clauses, missing GSTIN or delivery date, extra FAT/testing requirements).

Return ONLY valid JSON with this exact structure (no markdown fences, no extra commentary):
{
  "poNumber": "string",
  "poDate": "YYYY-MM-DD or empty string",
  "deliveryDeadline": "YYYY-MM-DD or empty string",
  "customerName": "string",
  "contactPerson": "string",
  "email": "string",
  "phone": "string",
  "address": "string",
  "gstin": "string",
  "projectTitle": "string",
  "vertical": "Fabrication | Machine Shop | Civil Construction | Machine Repair & Selling",
  "paymentTerms": "string",
  "deliveryBasis": "string",
  "notes": "string",
  "documentUnderstanding": "string",
  "clarificationQuestions": ["string"],
  "lineItems": [
    {
      "description": "string",
      "specifications": "string",
      "hsnSac": "string",
      "uom": "string",
      "qty": 1,
      "unitPrice": 0,
      "taxRate": 18
    }
  ]
}

DOCUMENT CONTENT:
${params.rawText || '(No embedded text — inspect the attached image(s) carefully.)'}`;
}

function buildQuotationPrompt(params: {
  fileName: string;
  formatLabel: string;
  rawText: string;
  hasImages: boolean;
}): string {
  return `You are a Senior Commercial Proposal & Costing Engineer at Ligent Machines Pvt. Ltd. (Pune, India).
Deeply read the uploaded document (${params.formatLabel}: "${params.fileName}")${params.hasImages ? ' and ALL attached document/diagram/screenshot images' : ''}.
The uploaded document may be a Customer RFQ, an Excel/CSV BOQ, a supplier/internal costing sheet, a WhatsApp/Email revision request, or a reference Quotation PDF/image.
Extract all commercial header details, terms, and Bill of Quantities (BOQ) rows into one clean JSON object to populate the Commercial Quotation builder.

${COMMON_VERTICALS_BLOCK}

DEEP QUOTATION EXTRACTION RULES:
1. CUSTOMER & REFERENCE DETAILS:
   - Extract "customerName", "contactPerson", "email", "phone", "address", "gstin", "stateCode" (2-digit Indian GST state code like "27" for Maharashtra, "29" for Karnataka, etc.). Leave "" if truly absent.
   - Extract "rfqNumber" (Enquiry / RFQ / Ref No.) and "rfqDate" (YYYY-MM-DD).
2. COMMERCIAL TERMS & SCHEDULE:
   - Extract "deliveryWeeks" (integer number of weeks if stated, e.g. "6 weeks" -> 6, "45 days" -> 7, else 0).
   - Extract "validityDays" (integer if stated, e.g. "30 days" -> 30, else 0).
   - Extract "deliveryBasis" (e.g. "Ex-Works Moi, Pune" or "FOR Client Site Chakan"), "discountPercent" (overall discount % if stated, else 0), "paymentTerms", and "termsAndConditions" (GST, inspection, warranty, freight clauses).
3. LINE ITEMS (COSTING & PRICING):
   - Extract EVERY genuine line item with "description", "specifications", "hsnSac" (if present or leave ""), "uom", "qty", "unitCost" (internal baseline cost if explicitly present in a costing sheet, otherwise 0), "unitPrice" (selling/quoted/budget rate if explicitly present, otherwise 0), "discountPercent" (line discount % if present, else 0), and "taxRate" (GST %, default 18).
   - Skip empty placeholder rows and subtotal/grand-total summary rows.
4. QUOTATION UNDERSTANDING & COMMERCIAL READINESS:
   - Write "documentUnderstanding" (1-2 clear sentences): summarize the quoted/requested engineering scope, pricing split instructions, and commercial setup.
   - Write "clarificationQuestions" (1-4 short bullets): remind the estimator of missing costing inputs, missing customer GSTIN/contact details, freight/erection/testing scope assumptions, or items needing rate confirmation.

Return ONLY valid JSON with this exact structure (no markdown fences, no extra commentary):
{
  "customerName": "string",
  "contactPerson": "string",
  "email": "string",
  "phone": "string",
  "address": "string",
  "gstin": "string",
  "stateCode": "string",
  "rfqNumber": "string",
  "rfqDate": "YYYY-MM-DD or empty string",
  "vertical": "Fabrication | Machine Shop | Civil Construction | Machine Repair & Selling",
  "deliveryWeeks": 0,
  "validityDays": 0,
  "deliveryBasis": "string",
  "discountPercent": 0,
  "paymentTerms": "string",
  "termsAndConditions": "string",
  "notes": "string",
  "documentUnderstanding": "string",
  "clarificationQuestions": ["string"],
  "lineItems": [
    {
      "description": "string",
      "specifications": "string",
      "hsnSac": "string",
      "uom": "string",
      "qty": 1,
      "unitCost": 0,
      "unitPrice": 0,
      "discountPercent": 0,
      "taxRate": 18
    }
  ]
}

DOCUMENT CONTENT:
${params.rawText || '(No embedded text — inspect the attached image(s) carefully.)'}`;
}

function buildExtractionPrompt(params: {
  documentType: AiDocumentKind;
  fileName: string;
  formatLabel: string;
  rawText: string;
  hasImages: boolean;
  quotationContext?: QuotationContextHint;
}): string {
  if (params.documentType === 'po') {
    return buildPoPrompt(params);
  }
  if (params.documentType === 'quotation') {
    return buildQuotationPrompt(params);
  }
  return buildRfqOrInquiryPrompt({
    documentType: params.documentType === 'inquiry' ? 'inquiry' : 'rfq',
    fileName: params.fileName,
    formatLabel: params.formatLabel,
    rawText: params.rawText,
    hasImages: params.hasImages,
  });
}

async function callOpenRouterCompletion(params: {
  apiKey: string;
  models: string[];
  systemRoleHint: string;
  prompt: string;
  images: string[];
  referer: string;
  useResponseFormat?: boolean;
  reasoningEffort?: 'low' | 'medium';
}): Promise<{
  ok: boolean;
  status: number;
  modelUsed: string;
  parsed: Record<string, unknown> | null;
  error?: string;
  retryable?: boolean;
}> {
  const userContent: Array<Record<string, unknown>> = [{ type: 'text', text: params.prompt }];
  for (const img of params.images) {
    userContent.push({
      type: 'image_url',
      image_url: { url: img },
    });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 55_000);
  const primaryName = params.models[0] || 'nvidia/nemotron-3.5-super-vl:free';

  try {
    const anyLacksResponseFormat = params.models.some((m) =>
      MODELS_WITHOUT_RESPONSE_FORMAT.has(m)
    );
    const supportsJsonFormat =
      params.useResponseFormat !== false && !anyLacksResponseFormat;

    const requestBody: Record<string, unknown> = {
      ...(params.models.length > 1 ? { models: params.models } : { model: primaryName }),
      temperature: 0.1,
      max_tokens: 8192,
      reasoning: { effort: params.reasoningEffort || 'low' },
      messages: [
        {
          role: 'system',
          content: params.systemRoleHint,
        },
        {
          role: 'user',
          content: params.images.length > 0 ? userContent : params.prompt,
        },
      ],
    };

    if (supportsJsonFormat) {
      requestBody.response_format = { type: 'json_object' };
    }

    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${params.apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': params.referer,
        'X-Title': 'Ligent Machines CRM & ERP',
      },
      body: JSON.stringify(requestBody),
      signal: controller.signal,
    });

    const data = (await res.json().catch(() => ({}))) as {
      model?: string;
      choices?: Array<{ message?: { content?: string | Array<{ text?: string }> } }>;
      error?: {
        message?: string;
        code?: number;
        metadata?: { limit_source?: string };
      };
    };

    if (!res.ok) {
      const errMsg = data.error?.message || `OpenRouter HTTP ${res.status}`;
      const isAuthErr = res.status === 401 || res.status === 403;
      const isDailyCapErr =
        res.status === 429 &&
        (/per-day|daily/i.test(errMsg) || data.error?.metadata?.limit_source === 'user');
      return {
        ok: false,
        status: res.status,
        modelUsed: data.model || primaryName,
        parsed: null,
        error: errMsg,
        retryable: !isAuthErr && !isDailyCapErr && res.status !== 402,
      };
    }

    const rawMsg = data.choices?.[0]?.message?.content;
    const textContent = Array.isArray(rawMsg)
      ? rawMsg.map((part) => part?.text || '').join('\n')
      : String(rawMsg || '');

    const parsed = parseJsonObjectFromModelText(textContent);
    if (!parsed) {
      return {
        ok: false,
        status: 200,
        modelUsed: data.model || primaryName,
        parsed: null,
        error: 'Model returned non-JSON output.',
        retryable: true,
      };
    }

    return {
      ok: true,
      status: 200,
      modelUsed: data.model || primaryName,
      parsed,
    };
  } catch (err: any) {
    return {
      ok: false,
      status: 504,
      modelUsed: primaryName,
      parsed: null,
      error:
        err?.name === 'AbortError'
          ? 'OpenRouter request timed out.'
          : 'Network error calling OpenRouter.',
      retryable: true,
    };
  } finally {
    clearTimeout(timer);
  }
}

function normalizeDocumentKind(raw: unknown, defaultType: AiDocumentKind): AiDocumentKind {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'po' || s === 'purchase_order') return 'po';
  if (s === 'inquiry' || s === 'enquiry' || s === 'lead') return 'inquiry';
  if (s === 'quotation' || s === 'quote') return 'quotation';
  if (s === 'rfq') return 'rfq';
  return defaultType;
}

const MAX_SINGLE_IMAGE_CHARS = 2_400_000;
const MAX_TOTAL_IMAGES_CHARS = 3_600_000;

export async function handleDocumentExtractionRequest(
  request: Request,
  defaultDocumentType: AiDocumentKind = 'rfq'
): Promise<Response> {
  const startedAt = performance.now();
  let outcome = 'success';
  let documentType: AiDocumentKind = defaultDocumentType;

  try {
    const originError = verifySameOriginMutation(request);
    if (originError) {
      outcome = 'rejected';
      return originError;
    }

    const sessionCheck = await requireStaffSession(request, {
      allowedRoles: [
        'Director',
        'Admin',
        'Sales Lead',
        'Project Manager',
        'Procurement Officer',
        'Finance Lead',
      ],
    });
    if ('errorResponse' in sessionCheck) {
      outcome = 'unauthorized';
      return sessionCheck.errorResponse;
    }

    const body = await readJsonBody<{
      documentType?: string;
      fileName?: string;
      formatLabel?: string;
      rawText?: string;
      images?: unknown;
      quotationContext?: QuotationContextHint;
    }>(request);

    if (!body) {
      outcome = 'invalid';
      return jsonResponse({ error: 'Invalid JSON request body' }, 400);
    }

    documentType = normalizeDocumentKind(body.documentType, defaultDocumentType);
    const fileName = String(body.fileName || `${documentType.toUpperCase()}_Document`).slice(0, 180);
    const formatLabel = String(body.formatLabel || 'DOCUMENT').slice(0, 40);
    const rawText = String(body.rawText || '').slice(0, 55_000);

    const images: string[] = [];
    let totalImageChars = 0;
    let skippedOversizedImages = false;
    if (Array.isArray(body.images)) {
      for (const candidate of body.images) {
        if (images.length >= 3) break;
        if (
          typeof candidate !== 'string' ||
          !/^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(candidate)
        ) {
          continue;
        }
        if (
          candidate.length > MAX_SINGLE_IMAGE_CHARS ||
          totalImageChars + candidate.length > MAX_TOTAL_IMAGES_CHARS
        ) {
          skippedOversizedImages = true;
          continue;
        }
        images.push(candidate);
        totalImageChars += candidate.length;
      }
    }

    if (!rawText.trim() && images.length === 0) {
      outcome = 'invalid';
      return jsonResponse({
        ok: false,
        reason: skippedOversizedImages ? 'payload_too_large' : 'empty_input',
        error: skippedOversizedImages
          ? 'Attached image exceeded the 4.5 MB API payload limit. Please upload a smaller or lower-resolution file.'
          : `No readable text or image content found in the ${documentType.toUpperCase()}.`,
      });
    }

    const settings = await loadAiSettings();
    if (!settings.autoExtractEnabled) {
      outcome = 'disabled';
      return jsonResponse({
        ok: false,
        reason: 'disabled',
        error: 'OpenRouter AI extraction is turned off in Settings.',
      });
    }

    if (!settings.apiKey) {
      outcome = 'missing_api_key';
      return jsonResponse({
        ok: false,
        reason: 'missing_api_key',
        error: 'OpenRouter API key is not configured yet.',
      });
    }

    const plan = chooseBestFreeModelsForDocument({
      documentType,
      formatLabel,
      rawTextLength: rawText.length,
      hasImages: images.length > 0,
      routingMode: settings.routingMode,
      manualModel: settings.selectedModel,
      freeModelsOnly: settings.freeModelsOnly,
    });

    const prompt = buildExtractionPrompt({
      documentType,
      fileName,
      formatLabel,
      rawText,
      hasImages: images.length > 0,
      quotationContext: body.quotationContext,
    });

    const systemRoleHint =
      documentType === 'po'
        ? 'You extract structured industrial Customer Purchase Order data and respond strictly with valid JSON matching the requested schema.'
        : documentType === 'quotation'
          ? 'You extract structured industrial Commercial Quotation and BOQ data and respond strictly with valid JSON matching the requested schema.'
          : 'You extract structured industrial RFQ / Customer Inquiry data and respond strictly with valid JSON matching the requested schema.';

    const referer =
      request.headers.get('origin') ||
      new URL(request.url, 'https://ligent-machines.vercel.app').origin;
    const reasoningEffort =
      rawText.length > 3500 || ['XLSX', 'XLS', 'ODS', 'CSV'].includes(formatLabel.toUpperCase())
        ? 'low'
        : 'medium';

    let attempt = await callOpenRouterCompletion({
      apiKey: settings.apiKey,
      models: plan.primaryModels,
      systemRoleHint,
      prompt,
      images,
      referer,
      reasoningEffort,
    });

    // At most 1 backup array retry (without response_format constraint) to recover cleanly without burning quota
    if (!attempt.ok && attempt.retryable) {
      attempt = await callOpenRouterCompletion({
        apiKey: settings.apiKey,
        models: plan.backupModels,
        systemRoleHint,
        prompt,
        images,
        referer,
        useResponseFormat: false,
        reasoningEffort: 'low',
      });
    }

    if (!attempt.ok || !attempt.parsed) {
      outcome =
        attempt.status === 401 || attempt.status === 403
          ? 'invalid_api_key'
          : attempt.status === 429
            ? 'rate_limited'
            : 'provider_error';
      return jsonResponse({
        ok: false,
        reason: outcome,
        modelAttempted: attempt.modelUsed,
        routingCategory: plan.categoryLabel,
        error: attempt.error || 'OpenRouter could not parse this document.',
      });
    }

    const extracted = sanitizeExtractedPayload(attempt.parsed, rawText);
    return jsonResponse({
      ok: true,
      documentType,
      modelUsed: attempt.modelUsed,
      routingCategory: plan.categoryLabel,
      routingRationale: plan.rationale,
      extracted,
    });
  } catch (err) {
    outcome = 'server_error';
    console.error(`[AI Extract ${documentType.toUpperCase()}] Unexpected failure:`, err);
    return jsonResponse({
      ok: false,
      reason: 'server_error',
      error: 'Unexpected server error during OpenRouter AI extraction.',
    });
  } finally {
    metric('ai.extract', 1, { outcome, document_type: documentType });
    metric('ai.duration_ms', performance.now() - startedAt, {
      outcome,
      document_type: documentType,
    });
  }
}
