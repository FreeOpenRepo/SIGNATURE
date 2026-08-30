'use client';

import { showSuccess, showError, showInfo, showWarning, showConfirm } from '@/lib/swal';

import React, { useState, useEffect } from 'react';
import { Envelope, AuditVerificationResult } from '@/lib/types';
import { fetchEnvelopes, fetchAuditTrail, getPdfDownloadUrl } from '@/lib/api';
import { ShieldCheck, AlertTriangle, Download, RefreshCw, Lock, Link as LinkIcon, FileText } from 'lucide-react';

export default function AuditorView() {
  const [envelopes, setEnvelopes] = useState<Envelope[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [auditResult, setAuditResult] = useState<AuditVerificationResult | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadEnvelopes();
  }, []);

  async function loadEnvelopes() {
    const list = await fetchEnvelopes();
    setEnvelopes(list);
    if (list.length > 0 && !selectedId) {
      setSelectedId(list[0].id);
      loadAudit(list[0].id);
    }
  }

  async function loadAudit(id: number) {
    setLoading(true);
    try {
      const res = await fetchAuditTrail(id);
      setAuditResult(res);
    } catch (err: any) {
      showInfo('แจ้งเตือนระบบ', 'Audit load failed: ' + err.message);
    } finally {
      setLoading(false);
    }
  }

  function handleSelect(id: number) {
    setSelectedId(id);
    loadAudit(id);
  }

  return (
    <div style={{ maxWidth: '1400px', margin: '0 auto', padding: '24px 16px', minHeight: '100vh' }}>
      {/* Header */}
      <div className="glass-panel" style={{ padding: '20px 24px', marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <ShieldCheck style={{ color: 'var(--accent-purple)', width: 28, height: 28 }} />
            <h1 style={{ fontSize: '1.5rem', fontWeight: 800 }}>Cryptographic Audit Trail & SHA-256 Hash Chain Inspector</h1>
          </div>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginTop: '4px' }}>
            Invariant: HashChainIntegritySHA256 • WORM Object Lock Verification • Certificate of Completion
          </p>
        </div>

        {/* Envelope Selector */}
        {selectedId && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <select
              value={selectedId}
              onChange={e => handleSelect(Number(e.target.value))}
              style={{ padding: '8px 12px', borderRadius: '8px', background: 'rgba(255,255,255,0.06)', border: '1px solid var(--border-glass)', color: '#fff', fontSize: '0.85rem', fontWeight: 700 }}
            >
              {envelopes.map(env => (
                <option key={env.id} value={env.id} style={{ background: '#0f172a' }}>
                  {env.envelopeCode} - {env.title.substring(0, 30)}...
                </option>
              ))}
            </select>
            <button onClick={() => loadAudit(selectedId)} className="btn-secondary" style={{ padding: '8px 12px' }}>
              <RefreshCw style={{ width: 14, height: 14 }} />
            </button>
          </div>
        )}
      </div>

      {auditResult && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* Integrity Verification Card */}
          <div
            className="glass-panel"
            style={{
              padding: '20px 24px',
              border: auditResult.chainIntegrityValid ? '1px solid rgba(16,185,129,0.3)' : '1px solid rgba(244,63,94,0.4)',
              background: auditResult.chainIntegrityValid ? 'rgba(16,185,129,0.08)' : 'rgba(244,63,94,0.08)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '16px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              {auditResult.chainIntegrityValid ? (
                <ShieldCheck style={{ width: 36, height: 36, color: 'var(--accent-emerald)' }} />
              ) : (
                <AlertTriangle style={{ width: 36, height: 36, color: 'var(--accent-rose)' }} />
              )}
              <div>
                <div style={{ fontWeight: 800, fontSize: '1.15rem', color: auditResult.chainIntegrityValid ? '#34d399' : '#fda4af' }}>
                  {auditResult.chainIntegrityValid ? 'CRYPTOGRAPHIC HASH CHAIN INTEGRITY: 100% INTACT' : 'TAMPER DETECTED IN HASH CHAIN'}
                </div>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                  {auditResult.verificationMessage}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '10px' }}>
              <a
                href={getPdfDownloadUrl(auditResult.envelopeId)}
                target="_blank"
                rel="noreferrer"
                className="btn-primary"
                style={{ fontSize: '0.85rem', textDecoration: 'none' }}
              >
                <Download style={{ width: 14, height: 14 }} /> Download Verified PDF
              </a>
            </div>
          </div>

          {/* WORM Object Lock & Final Hash Badge */}
          {auditResult.isSealed && (
            <div className="glass-panel" style={{ padding: '16px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Lock style={{ width: 20, height: 20, color: 'var(--accent-cyan)' }} />
                <span style={{ fontSize: '0.85rem', fontWeight: 700 }}>Final Sealed WORM SHA-256 Hash:</span>
                <code className="font-mono" style={{ fontSize: '0.75rem', background: 'rgba(0,0,0,0.4)', padding: '4px 8px', borderRadius: '6px', color: 'var(--accent-cyan)' }}>
                  {auditResult.finalDocumentHash}
                </code>
              </div>
              <span className="badge-completed" style={{ padding: '4px 10px', borderRadius: '10px', fontSize: '0.75rem', fontWeight: 700 }}>
                🔒 Immutable (WORM Locked)
              </span>
            </div>
          )}

          {/* Block-by-Block สายโซ่แฮชความปลอดภัยขั้นสูง Table */}
          <div className="glass-panel" style={{ padding: '24px' }}>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <LinkIcon style={{ width: 18, height: 18, color: 'var(--accent-cyan)' }} />
              Sequential Hash Chain Blocks ({auditResult.blocks.length})
            </h2>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {auditResult.blocks.map(block => (
                <div
                  key={block.id}
                  style={{
                    padding: '16px',
                    borderRadius: '12px',
                    background: 'rgba(255,255,255,0.03)',
                    border: '1px solid var(--border-glass)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <span style={{ background: 'rgba(59,130,246,0.2)', color: '#60a5fa', padding: '2px 8px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 800 }}>
                        Block #{block.blockIndex}
                      </span>
                      <strong style={{ fontSize: '0.95rem', color: '#fff' }}>{block.actionDescription}</strong>
                    </div>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      {new Date(block.timestamp).toLocaleString()}
                    </span>
                  </div>

                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    Actor: <strong>{block.actor}</strong>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', fontSize: '0.75rem' }}>
                    <div style={{ background: 'rgba(0,0,0,0.3)', padding: '8px 10px', borderRadius: '8px' }}>
                      <div style={{ color: 'var(--text-muted)', marginBottom: '2px' }}>Previous Hash:</div>
                      <code className="font-mono" style={{ color: '#94a3b8' }}>{block.previousHash}</code>
                    </div>
                    <div style={{ background: 'rgba(0,0,0,0.3)', padding: '8px 10px', borderRadius: '8px' }}>
                      <div style={{ color: 'var(--text-muted)', marginBottom: '2px' }}>Current Hash:</div>
                      <code className="font-mono" style={{ color: '#34d399' }}>{block.currentHash}</code>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}



