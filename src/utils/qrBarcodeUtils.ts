/**
 * Payload builders and scanned-content parsers for QR Codes & Barcodes.
 */

export type QrPresetType = 'text' | 'wifi' | 'payment' | 'vcard';

export interface WifiQrConfig {
  ssid: string;
  password: string;
  encryption: 'WPA' | 'WEP' | 'nopass';
  hidden: boolean;
}

export interface PaymentQrConfig {
  provider: 'bKash' | 'Nagad' | 'Rocket' | 'Upay';
  accountNumber: string;
  amount: string;
  reference: string;
}

export interface VCardQrConfig {
  fullName: string;
  phone: string;
  email: string;
  organization: string;
}

export interface ParsedScanPayload {
  kind: 'url' | 'wifi' | 'vcard' | 'email' | 'phone' | 'barcode' | 'text';
  kindLabel: string;
  rawText: string;
  fields: Array<{ label: string; value: string }>;
  actionUrl?: string;
}

function escapeWifiField(value: string): string {
  return value.replace(/([\\;,:"])/g, '\\$1');
}

function unescapeWifiField(value: string): string {
  return value.replace(/\\([\\;,:"])/g, '$1');
}

export function buildWifiQrPayload(config: WifiQrConfig): string {
  const ssid = config.ssid.trim();
  if (!ssid) return '';
  const enc = config.encryption;
  const passPart = enc === 'nopass' ? '' : `P:${escapeWifiField(config.password)};`;
  const hiddenPart = config.hidden ? 'H:true;' : '';
  return `WIFI:T:${enc};S:${escapeWifiField(ssid)};${passPart}${hiddenPart};`;
}

export function buildPaymentQrPayload(config: PaymentQrConfig): string {
  const account = config.accountNumber.trim();
  if (!account) return '';
  const parts = [`${config.provider}: ${account}`];
  if (config.amount.trim()) {
    parts.push(`Amount: BDT ${config.amount.trim()}`);
  }
  if (config.reference.trim()) {
    parts.push(`Ref: ${config.reference.trim()}`);
  }
  return parts.join(' | ');
}

export function buildVCardQrPayload(config: VCardQrConfig): string {
  const name = config.fullName.trim();
  const phone = config.phone.trim();
  const email = config.email.trim();
  const org = config.organization.trim();

  if (!name && !phone && !email) return '';

  const lines = ['BEGIN:VCARD', 'VERSION:3.0'];
  if (name) lines.push(`FN:${name}`);
  if (org) lines.push(`ORG:${org}`);
  if (phone) lines.push(`TEL;TYPE=CELL:${phone}`);
  if (email) lines.push(`EMAIL:${email}`);
  lines.push('END:VCARD');
  return lines.join('\n');
}

export function formatZxingFormatLabel(formatIndex: number): string {
  const names: Record<number, string> = {
    0: 'AZTEC',
    1: 'CODABAR',
    2: 'CODE 39',
    3: 'CODE 93',
    4: 'CODE 128',
    5: 'DATA MATRIX',
    6: 'EAN-8',
    7: 'EAN-13',
    8: 'ITF',
    9: 'MAXICODE',
    10: 'PDF417',
    11: 'QR CODE',
    12: 'RSS-14',
    13: 'RSS EXPANDED',
    14: 'UPC-A',
    15: 'UPC-E',
    16: 'UPC/EAN EXT',
  };
  return names[formatIndex] ?? 'CODE';
}

export function parseScannedPayload(
  rawText: string,
  formatLabel: string
): ParsedScanPayload {
  const trimmed = rawText.trim();

  // 1. HTTP/HTTPS URL
  if (/^https?:\/\/\S+$/i.test(trimmed)) {
    return {
      kind: 'url',
      kindLabel: 'Website URL',
      rawText,
      fields: [{ label: 'URL', value: trimmed }],
      actionUrl: trimmed,
    };
  }

  // 2. Wi-Fi QR (WIFI:T:WPA;S:MyNet;P:Secret;;)
  if (/^WIFI:/i.test(trimmed)) {
    const body = trimmed.slice(5);
    const getField = (tag: string): string => {
      const m = new RegExp(`(?:^|;)${tag}:((?:\\\\.|[^;])*)`, 'i').exec(body);
      return m ? unescapeWifiField(m[1]) : '';
    };
    const ssid = getField('S');
    const password = getField('P');
    const encryption = getField('T') || 'nopass';
    const hidden = getField('H').toLowerCase() === 'true';

    const fields: Array<{ label: string; value: string }> = [];
    if (ssid) fields.push({ label: 'Network (SSID)', value: ssid });
    fields.push({ label: 'Security', value: encryption === 'nopass' ? 'Open (None)' : encryption });
    if (password) fields.push({ label: 'Password', value: password });
    if (hidden) fields.push({ label: 'Hidden Network', value: 'Yes' });

    return {
      kind: 'wifi',
      kindLabel: 'Wi-Fi Network',
      rawText,
      fields,
    };
  }

  // 3. vCard Contact
  if (/BEGIN:VCARD/i.test(trimmed)) {
    const lines = trimmed.split(/\r?\n/);
    const fields: Array<{ label: string; value: string }> = [];
    for (const line of lines) {
      if (/^FN:/i.test(line)) fields.push({ label: 'Name', value: line.slice(3).trim() });
      else if (/^ORG:/i.test(line)) fields.push({ label: 'Organization', value: line.slice(4).trim() });
      else if (/^TEL[^:]*:/i.test(line)) {
        const val = line.split(':').slice(1).join(':').trim();
        if (val) fields.push({ label: 'Phone', value: val });
      } else if (/^EMAIL[^:]*:/i.test(line)) {
        const val = line.split(':').slice(1).join(':').trim();
        if (val) fields.push({ label: 'Email', value: val });
      }
    }
    return {
      kind: 'vcard',
      kindLabel: 'Contact (vCard)',
      rawText,
      fields,
    };
  }

  // 4. Email / Tel URIs
  if (/^mailto:/i.test(trimmed)) {
    const email = trimmed.replace(/^mailto:/i, '');
    return {
      kind: 'email',
      kindLabel: 'Email Address',
      rawText,
      fields: [{ label: 'Email', value: email }],
      actionUrl: trimmed,
    };
  }
  if (/^tel:/i.test(trimmed)) {
    const phone = trimmed.replace(/^tel:/i, '');
    return {
      kind: 'phone',
      kindLabel: 'Phone Number',
      rawText,
      fields: [{ label: 'Phone', value: phone }],
      actionUrl: trimmed,
    };
  }

  // 5. 1D Barcode vs Plain Text
  const is1DBarcode =
    formatLabel !== 'QR CODE' && formatLabel !== 'DATA MATRIX' && formatLabel !== 'AZTEC';

  return {
    kind: is1DBarcode ? 'barcode' : 'text',
    kindLabel: is1DBarcode ? `${formatLabel} Value` : 'Plain Text',
    rawText,
    fields: [{ label: 'Decoded Content', value: trimmed }],
  };
}
