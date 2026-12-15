// Ligent Machines — Shared Document Formatting, Indian Currency Words & GST Tax Engine

export const INDIAN_STATE_CODES: Record<string, string> = {
  '01': 'Jammu & Kashmir',
  '02': 'Himachal Pradesh',
  '03': 'Punjab',
  '04': 'Chandigarh',
  '05': 'Uttarakhand',
  '06': 'Haryana',
  '07': 'Delhi',
  '08': 'Rajasthan',
  '09': 'Uttar Pradesh',
  '10': 'Bihar',
  '11': 'Sikkim',
  '12': 'Arunachal Pradesh',
  '13': 'Nagaland',
  '14': 'Manipur',
  '15': 'Mizoram',
  '16': 'Tripura',
  '17': 'Meghalaya',
  '18': 'Assam',
  '19': 'West Bengal',
  '20': 'Jharkhand',
  '21': 'Odisha',
  '22': 'Chhattisgarh',
  '23': 'Madhya Pradesh',
  '24': 'Gujarat',
  '26': 'Dadra & Nagar Haveli and Daman & Diu',
  '27': 'Maharashtra',
  '28': 'Andhra Pradesh (Old)',
  '29': 'Karnataka',
  '30': 'Goa',
  '31': 'Lakshadweep',
  '32': 'Kerala',
  '33': 'Tamil Nadu',
  '34': 'Puducherry',
  '35': 'Andaman & Nicobar Islands',
  '36': 'Telangana',
  '37': 'Andhra Pradesh',
  '38': 'Ladakh',
  '97': 'Other Territory'
};

export interface ResolvedStateInfo {
  code: string;
  name: string;
  label: string;
}

const STATE_ADDRESS_HINTS: Array<{ keywords: string[]; code: string }> = [
  { keywords: ['maharashtra', 'pune', 'mumbai', 'thane', 'nashik', 'nagpur', 'aurangabad', 'chakan', 'pimpri', 'chinchwad', 'bhoasari', 'bhosari', 'kolhapur', 'solapur', 'raigad', 'satara'], code: '27' },
  { keywords: ['karnataka', 'bengaluru', 'bangalore', 'peenya', 'mysuru', 'mysore', 'hubli', 'dharwad', 'mangalore', 'belagavi', 'ballari', 'toranagallu', 'kgf'], code: '29' },
  { keywords: ['tamil nadu', 'chennai', 'coimbatore', 'hosur', 'madurai', 'trichy', 'tiruchirappalli', 'salem', 'ambattur'], code: '33' },
  { keywords: ['gujarat', 'ahmedabad', 'vadodara', 'surat', 'rajkot', 'bharuch', 'ankleshwar', 'vapi', 'hazira', 'jamnagar'], code: '24' },
  { keywords: ['telangana', 'hyderabad', 'secunderabad', 'warangal'], code: '36' },
  { keywords: ['andhra pradesh', 'visakhapatnam', 'vijayawada', 'tirupati', 'kakinada'], code: '37' },
  { keywords: ['delhi', 'new delhi'], code: '07' },
  { keywords: ['haryana', 'gurugram', 'gurgaon', 'faridabad', 'manesar', 'panipat'], code: '06' },
  { keywords: ['uttar pradesh', 'noida', 'ghaziabad', 'lucknow', 'kanpur'], code: '09' },
  { keywords: ['rajasthan', 'jaipur', 'udaipur', 'jodhpur', 'bhiwadi'], code: '08' },
  { keywords: ['jharkhand', 'jamshedpur', 'bokaro', 'ranchi', 'dhanbad'], code: '20' },
  { keywords: ['odisha', 'bhubaneswar', 'rourkela', 'kalinganagar', 'jajpur'], code: '21' },
  { keywords: ['west bengal', 'kolkata', 'howrah', 'durgapur', 'haldia'], code: '19' },
  { keywords: ['madhya pradesh', 'indore', 'bhopal', 'jabalpur', 'pithampur'], code: '23' },
  { keywords: ['chhattisgarh', 'raipur', 'bhilai', 'korba'], code: '22' },
  { keywords: ['kerala', 'kochi', 'ernakulam', 'thiruvananthapuram'], code: '32' },
  { keywords: ['punjab', 'ludhiana', 'chandigarh', 'mohali', 'jalandhar'], code: '03' },
  { keywords: ['goa', 'panaji', 'verna', 'vasco'], code: '30' }
];

export function inferStateCodeFromAddress(address?: string): string {
  const lower = (address || '').trim().toLowerCase();
  if (!lower) return '';
  for (const hint of STATE_ADDRESS_HINTS) {
    if (hint.keywords.some(kw => lower.includes(kw))) {
      return hint.code;
    }
  }
  return '';
}

export function resolveGstStateInfo(
  gstin?: string,
  explicitCode?: string,
  explicitName?: string,
  defaultCode = '27',
  addressHint?: string
): ResolvedStateInfo {
  const cleanGstin = (gstin || '').trim().toUpperCase();
  const gstPrefix = /^\d{2}[A-Z0-9]{5,}/.test(cleanGstin) ? cleanGstin.slice(0, 2) : '';
  const inferredFromAddr = !explicitCode && !gstPrefix ? inferStateCodeFromAddress(addressHint) : '';
  const code = (explicitCode || gstPrefix || inferredFromAddr || defaultCode || '27').trim().slice(0, 2).padStart(2, '0');
  const name = (explicitName || INDIAN_STATE_CODES[code] || 'Maharashtra').trim();
  return {
    code,
    name,
    label: `${code} ${name}`
  };
}

export function isStatutoryTaxInvoice(inv: { invoiceType?: string; status?: string }): boolean {
  return inv.invoiceType !== 'Proforma Invoice' && inv.status !== 'Converted';
}

export function extractPanFromGstin(gstin?: string): string {
  const clean = (gstin || '').trim().toUpperCase();
  if (clean.length >= 12 && /^\d{2}[A-Z]{5}\d{4}[A-Z]/.test(clean)) {
    return clean.slice(2, 12);
  }
  return '';
}

export function isLocalGstSupply(sellerStateCode?: string, partyStateCode?: string): boolean {
  const s = (sellerStateCode || '27').trim().slice(0, 2);
  const p = (partyStateCode || s).trim().slice(0, 2);
  return s === p;
}

const ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
  'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
  'Seventeen', 'Eighteen', 'Nineteen'
];

const TENS = [
  '', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'
];

function twoDigitWords(n: number): string {
  if (n <= 0) return '';
  if (n < 20) return ONES[n];
  const tensPart = TENS[Math.floor(n / 10)];
  const onesPart = ONES[n % 10];
  return onesPart ? `${tensPart} ${onesPart}` : tensPart;
}

function threeDigitWords(n: number): string {
  if (n <= 0) return '';
  const hundreds = Math.floor(n / 100);
  const rem = n % 100;
  const parts: string[] = [];
  if (hundreds > 0) parts.push(`${ONES[hundreds]} Hundred`);
  if (rem > 0) parts.push(twoDigitWords(rem));
  return parts.join(' ');
}

export function integerToIndianWords(num: number): string {
  const n = Math.floor(Math.abs(num));
  if (n === 0) return 'Zero';

  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n % 10000000) / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const rest = n % 1000;

  const parts: string[] = [];
  if (crore > 0) parts.push(`${integerToIndianWords(crore)} Crore`);
  if (lakh > 0) parts.push(`${twoDigitWords(lakh)} Lakh`);
  if (thousand > 0) parts.push(`${twoDigitWords(thousand)} Thousand`);
  if (rest > 0) parts.push(threeDigitWords(rest));

  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

export function numberToIndianCurrencyWords(
  amount: number,
  options?: { includeZeroPaise?: boolean; prefix?: string }
): string {
  const safe = Number.isFinite(amount) ? Math.max(0, amount) : 0;
  const totalPaise = Math.round(safe * 100);
  const rupees = Math.floor(totalPaise / 100);
  const paise = totalPaise % 100;
  const prefix = options?.prefix ?? 'Rupees';

  const rupeeText = integerToIndianWords(rupees);
  if (paise > 0) {
    return `${prefix} ${rupeeText} And ${twoDigitWords(paise)} Paise Only.`;
  }
  if (options?.includeZeroPaise) {
    return `${prefix} ${rupeeText} And Zero Paise Only.`;
  }
  return `${prefix} ${rupeeText} Only.`;
}

export function formatMoney(amount: number, decimals = 2): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return safe.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  });
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatDocumentDate(
  dateInput?: string,
  style: 'slash' | 'dash-month' = 'dash-month'
): string {
  if (!dateInput) return '—';
  const trimmed = dateInput.trim();
  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  let day = 0;
  let month = 0;
  let year = 0;

  if (isoMatch) {
    year = Number(isoMatch[1]);
    month = Number(isoMatch[2]);
    day = Number(isoMatch[3]);
  } else {
    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) return trimmed;
    day = parsed.getDate();
    month = parsed.getMonth() + 1;
    year = parsed.getFullYear();
  }

  const dd = String(day).padStart(2, '0');
  const mm = String(month).padStart(2, '0');
  if (style === 'slash') {
    return `${dd}/${mm}/${year}`;
  }
  const mmm = SHORT_MONTHS[month - 1] || mm;
  return `${dd}-${mmm}-${year}`;
}

export function formatTimestampDDMMYYYYHHMMSS(dateInput?: string | Date): string {
  const d = dateInput instanceof Date
    ? dateInput
    : dateInput
      ? new Date(dateInput)
      : new Date();
  if (Number.isNaN(d.getTime())) return String(dateInput || '');
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${hh}:${min}:${ss}`;
}

export interface TaxSlabSummaryRow {
  rate: number;
  taxableBase: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
}

export interface DocumentTaxSummary {
  isLocal: boolean;
  grossSubtotal: number;
  discountTotal: number;
  taxableSubtotal: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  totalTax: number;
  grandTotal: number;
  slabs: TaxSlabSummaryRow[];
}

export interface TaxableLineInput {
  qty: number;
  rate: number;
  discountPercent?: number;
  taxRate?: number;
}

export function computeDocumentTaxSummary(
  lines: TaxableLineInput[],
  sellerStateCode: string,
  partyStateCode?: string,
  globalDiscountPercent = 0,
  adjustmentsAmount = 0
): DocumentTaxSummary {
  const isLocal = isLocalGstSupply(sellerStateCode, partyStateCode);
  const globalDiscFactor = 1 - Math.max(0, Math.min(100, globalDiscountPercent)) / 100;

  let grossSubtotal = 0;
  let taxableSubtotal = 0;
  const slabMap = new Map<number, { taxableBase: number; taxTotal: number }>();

  for (const li of lines) {
    const qty = Math.max(0, Number(li.qty) || 0);
    const rate = Math.max(0, Number(li.rate) || 0);
    const lineDiscPct = Math.max(0, Math.min(100, Number(li.discountPercent) || 0));
    const taxRate = Number.isFinite(Number(li.taxRate)) ? Math.max(0, Number(li.taxRate)) : 18;

    const lineGross = qty * rate;
    const lineAfterDisc = lineGross * (1 - lineDiscPct / 100) * globalDiscFactor;
    const lineTax = (lineAfterDisc * taxRate) / 100;

    grossSubtotal += lineGross;
    taxableSubtotal += lineAfterDisc;

    const prev = slabMap.get(taxRate) || { taxableBase: 0, taxTotal: 0 };
    slabMap.set(taxRate, {
      taxableBase: prev.taxableBase + lineAfterDisc,
      taxTotal: prev.taxTotal + lineTax
    });
  }

  grossSubtotal = Number(grossSubtotal.toFixed(2));
  taxableSubtotal = Number(taxableSubtotal.toFixed(2));
  const discountTotal = Number(Math.max(0, grossSubtotal - taxableSubtotal).toFixed(2));

  let cgstTotal = 0;
  let sgstTotal = 0;
  let igstTotal = 0;
  const slabs: TaxSlabSummaryRow[] = [];

  for (const [rate, data] of Array.from(slabMap.entries()).sort((a, b) => a[0] - b[0])) {
    const base = Number(data.taxableBase.toFixed(2));
    if (isLocal) {
      // Exact integer-paise split guarantees CGST + SGST === rounded totalTax even on odd paise
      const totalTaxPaise = Math.round(data.taxTotal * 100);
      const cgstPaise = Math.floor(totalTaxPaise / 2);
      const sgstPaise = totalTaxPaise - cgstPaise;
      const cgstAmount = Number((cgstPaise / 100).toFixed(2));
      const sgstAmount = Number((sgstPaise / 100).toFixed(2));
      cgstTotal += cgstAmount;
      sgstTotal += sgstAmount;
      slabs.push({
        rate,
        taxableBase: base,
        cgstAmount,
        sgstAmount,
        igstAmount: 0
      });
    } else {
      const igst = Number(data.taxTotal.toFixed(2));
      igstTotal += igst;
      slabs.push({
        rate,
        taxableBase: base,
        cgstAmount: 0,
        sgstAmount: 0,
        igstAmount: igst
      });
    }
  }

  cgstTotal = Number(cgstTotal.toFixed(2));
  sgstTotal = Number(sgstTotal.toFixed(2));
  igstTotal = Number(igstTotal.toFixed(2));
  const totalTax = Number((cgstTotal + sgstTotal + igstTotal).toFixed(2));
  const grandTotal = Math.max(0, Number((taxableSubtotal + totalTax + (Number(adjustmentsAmount) || 0)).toFixed(2)));

  return {
    isLocal,
    grossSubtotal,
    discountTotal,
    taxableSubtotal,
    cgstTotal,
    sgstTotal,
    igstTotal,
    totalTax,
    grandTotal,
    slabs
  };
}
