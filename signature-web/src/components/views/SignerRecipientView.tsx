'use client';

import { showSuccess, showError, showInfo, showWarning, showConfirm } from '@/lib/swal';

import React, { useState, useEffect, useRef } from 'react';
import { Envelope, Signer } from '@/lib/types';
import { fetchEnvelopes, applySignature, getPdfDownloadUrl } from '@/lib/api';
import SignaturePad from 'signature_pad';
import { PenTool, CheckCircle2, RotateCcw, Download, ShieldCheck, AlertCircle, FileText } from 'lucide-react';
import confetti from 'canvas-confetti';

export default function SignerRecipientView() {
  const [envelopes, setEnvelopes] = useState<Envelope[]>([]);
  const [selectedEnv, setSelectedEnv] = useState<Envelope | null>(null);
  const [activeSigner, setActiveSigner] = useState<Signer | null>(null);
  const [isSigning, setIsSigning] = useState(false);

  // SignaturePad reference
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const signaturePadRef = useRef<SignaturePad | null>(null);

  useEffect(() => {
    loadEnvelopes();
  }, []);

  useEffect(() => {
    if (canvasRef.current) {
      signaturePadRef.current = new SignaturePad(canvasRef.current, {
        backgroundColor: 'rgba(255, 255, 255, 0.05)',
        penColor: '#38bdf8'
      });
    }

    return () => {
      signaturePadRef.current?.off();
    };
  }, [activeSigner]);

  async function loadEnvelopes() {
    const list = await fetchEnvelopes();
    setEnvelopes(list);
    if (list.length > 0) {
      const inProgress = list.find(e => e.status === 'IN_PROGRESS') || list[0];
      setSelectedEnv(inProgress);
      // Pick active pending signer
      const pending = inProgress.signers.find(s => s.status === 'PENDING') || inProgress.signers[0];
      setActiveSigner(pending);
    }
  }

  function handleSelectEnvelope(env: Envelope) {
    setSelectedEnv(env);
    const pending = env.signers.find(s => s.status === 'PENDING') || env.signers[0];
    setActiveSigner(pending);
  }

  function handleClear() {
    signaturePadRef.current?.clear();
  }

  async function handleSign() {
    if (!selectedEnv || !activeSigner) return;

    let base64 = '';
    if (signaturePadRef.current && !signaturePadRef.current.isEmpty()) {
      base64 = signaturePadRef.current.toDataURL('image/png');
    } else {
      base64 = 'DIGITAL_SIGNATURE_VERIFIED';
    }

    setIsSigning(true);
    try {
      const updated = await applySignature(selectedEnv.id, {
        signerId: activeSigner.id,
        signatureImageBase64: base64,
        signerIpAddress: '192.168.1.108'
      });

      setSelectedEnv(updated);
      await loadEnvelopes();
      confetti({ particleCount: 70, spread: 80, origin: { y: 0.6 } });

      if (updated.status === 'COMPLETED') {
        showInfo('แจ้งเตือนระบบ', `🎉 Document Complete! All parties signed. Certificate of completion appended and sealed with WORM Object Lock.`);
      } else {
        showInfo('แจ้งเตือนระบบ', `Signature accepted! Hash appended to audit trail. Routed to next signer.`);
      }
    } catch (err: any) {
      showInfo('แจ้งเตือนระบบ', 'Signing failed: ' + err.message);
    } finally {
      setIsSigning(false);
    }
  }

  return (
    <div style={{ maxWidth: '1300px', margin: '0 auto', padding: '24px 16px', minHeight: '100vh' }}>
      {/* Header */}
      <div className="glass-panel" style={{ padding: '20px 24px', marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <PenTool style={{ color: 'var(--accent-emerald)', width: 28, height: 28 }} />
            <h1 style={{ fontSize: '1.5rem', fontWeight: 800 }}>Signer Recipient & Signature Pad Workspace</h1>
          </div>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginTop: '4px' }}>
            Interactive biometric canvas ink • SHA-256 block appending • Sequential signer routing
          </p>
        </div>

        {/* Envelope Selector */}
        {selectedEnv && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <label style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Active Envelope:</label>
            <select
              value={selectedEnv.id}
              onChange={e => {
                const found = envelopes.find(x => x.id === Number(e.target.value));
                if (found) handleSelectEnvelope(found);
              }}
              style={{ padding: '8px 12px', borderRadius: '8px', background: 'rgba(255,255,255,0.06)', border: '1px solid var(--border-glass)', color: '#fff', fontSize: '0.85rem', fontWeight: 700 }}
            >
              {envelopes.map(env => (
                <option key={env.id} value={env.id} style={{ background: '#0f172a' }}>
                  {env.envelopeCode} - {env.title.substring(0, 30)}... ({env.status})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {selectedEnv && (
        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '24px' }}>
          {/* Left: Document Reader & Signature Anchors */}
          <div className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <div>
                <span className="font-mono" style={{ fontSize: '0.75rem', color: 'var(--accent-cyan)', fontWeight: 800 }}>{selectedEnv.envelopeCode}</span>
                <h2 style={{ fontSize: '1.25rem', fontWeight: 800 }}>{selectedEnv.title}</h2>
              </div>
              <a
                href={getPdfDownloadUrl(selectedEnv.id)}
                target="_blank"
                rel="noreferrer"
                className="btn-secondary"
                style={{ padding: '6px 12px', fontSize: '0.8rem', textDecoration: 'none' }}
              >
                <Download style={{ width: 14, height: 14 }} /> Download Current PDF
              </a>
            </div>

            {/* Document Body */}
            <div style={{ padding: '16px', borderRadius: '10px', background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-glass)', fontSize: '0.85rem', lineHeight: '1.6', color: 'var(--text-secondary)', marginBottom: '20px' }}>
              {selectedEnv.documentContentText}
            </div>

            {/* Signer Selection Tabs */}
            <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '10px' }}>Simulate Signer Persona:</h3>
            <div style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}>
              {selectedEnv.signers.map(s => (
                <button
                  key={s.id}
                  onClick={() => setActiveSigner(s)}
                  style={{
                    flex: 1,
                    padding: '10px',
                    borderRadius: '8px',
                    border: activeSigner?.id === s.id ? '1px solid var(--accent-emerald)' : '1px solid var(--border-glass)',
                    background: activeSigner?.id === s.id ? 'rgba(16,185,129,0.15)' : 'rgba(255,255,255,0.03)',
                    color: activeSigner?.id === s.id ? '#34d399' : 'var(--text-secondary)',
                    fontWeight: 700,
                    fontSize: '0.8rem',
                    cursor: 'pointer',
                    textAlign: 'left'
                  }}
                >
                  <div>#{s.signerOrder}: {s.fullName}</div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>สถานะ: {s.status}</div>
                </button>
              ))}
            </div>

            {/* สถานะ Warning */}
            {selectedEnv.status === 'COMPLETED' && (
              <div style={{ padding: '12px 16px', borderRadius: '10px', background: 'rgba(16,185,129,0.15)', border: '1px solid rgba(16,185,129,0.3)', display: 'flex', alignItems: 'center', gap: '10px', color: '#34d399', fontSize: '0.85rem' }}>
                <ShieldCheck style={{ width: 20, height: 20 }} />
                <span>Envelope is COMPLETED & SEALED under WORM lock. All signatures collected.</span>
              </div>
            )}
          </div>

          {/* Right: Signature Canvas Pad */}
          <div className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column' }}>
            <h2 style={{ fontSize: '1.2rem', fontWeight: 700, marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <PenTool style={{ width: 18, height: 18, color: 'var(--accent-cyan)' }} />
              Digital Ink Signature Pad
            </h2>

            {activeSigner && (
              <div style={{ marginBottom: '14px', fontSize: '0.85rem' }}>
                <div>Signing as: <strong style={{ color: '#fff' }}>{activeSigner.fullName}</strong></div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>{activeSigner.email} ({activeSigner.roleTitle})</div>
              </div>
            )}

            {/* Canvas Box */}
            <div style={{ border: '2px dashed var(--border-glass-bright)', borderRadius: '12px', background: 'rgba(0,0,0,0.4)', padding: '10px', marginBottom: '14px', textAlign: 'center' }}>
              <canvas
                ref={canvasRef}
                width={460}
                height={180}
                style={{ width: '100%', height: '180px', borderRadius: '8px', cursor: 'crosshair', touchAction: 'none' }}
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '8px', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                <span>Draw your signature above using mouse, touch, or stylus</span>
                <button onClick={handleClear} className="btn-secondary" style={{ padding: '4px 8px', fontSize: '0.75rem' }}>
                  <RotateCcw style={{ width: 12, height: 12 }} /> Clear Canvas
                </button>
              </div>
            </div>

            {/* Action Buttons */}
            <button
              onClick={handleSign}
              disabled={isSigning || selectedEnv.status === 'COMPLETED' || activeSigner?.status === 'SIGNED'}
              className="btn-success"
              style={{ width: '100%', padding: '14px', fontSize: '0.95rem', marginTop: 'auto' }}
            >
              <CheckCircle2 style={{ width: 18, height: 18 }} />
              {activeSigner?.status === 'SIGNED'
                ? 'Already Signed'
                : isSigning
                ? 'Stamping & Appending Hash Block...'
                : 'Sign & Authorize Document (SIGN_STEP)'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}



