import { Envelope, AuditVerificationResult } from './types';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5070';

export async function fetchEnvelopes(): Promise<Envelope[]> {
  const res = await fetch(`${API_BASE}/api/envelopes`);
  if (!res.ok) throw new Error(`HTTP error ${res.status}`);
  return await res.json();
}

export async function fetchEnvelopeById(id: number): Promise<Envelope> {
  const res = await fetch(`${API_BASE}/api/envelopes/${id}`);
  if (!res.ok) throw new Error(`HTTP error ${res.status}`);
  return await res.json();
}

export async function createEnvelope(payload: {
  title: string;
  documentName?: string;
  documentContentText?: string;
  ownerName?: string;
  ownerEmail?: string;
  signers: { fullName: string; email: string; roleTitle?: string; coordX: number; coordY: number }[];
}): Promise<Envelope> {
  const res = await fetch(`${API_BASE}/api/envelopes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  if (!res.ok) throw new Error(`HTTP error ${res.status}`);
  return await res.json();
}

export async function sendEnvelope(id: number): Promise<Envelope> {
  const res = await fetch(`${API_BASE}/api/envelopes/${id}/send`, {
    method: 'POST'
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Send envelope failed' }));
    throw new Error(err.error || `HTTP error ${res.status}`);
  }

  return await res.json();
}

export async function applySignature(id: number, payload: {
  signerId: number;
  signatureImageBase64?: string;
  signerIpAddress?: string;
}): Promise<Envelope> {
  const res = await fetch(`${API_BASE}/api/envelopes/${id}/sign`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Sign step failed' }));
    throw new Error(err.error || `HTTP error ${res.status}`);
  }

  return await res.json();
}

export async function fetchAuditTrail(id: number): Promise<AuditVerificationResult> {
  const res = await fetch(`${API_BASE}/api/envelopes/${id}/audit`);
  if (!res.ok) throw new Error(`HTTP error ${res.status}`);
  return await res.json();
}

export function getPdfDownloadUrl(id: number): string {
  return `${API_BASE}/api/envelopes/${id}/pdf`;
}
