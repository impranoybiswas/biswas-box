/**
 * Payload builders for QR Code presets (URL/Text, Wi-Fi, bKash/Nagad Payment Note, vCard).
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

function escapeWifiField(value: string): string {
  return value.replace(/([\\;,:"])/g, '\\$1');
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
