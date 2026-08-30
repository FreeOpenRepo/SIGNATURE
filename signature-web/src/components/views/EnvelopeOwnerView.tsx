'use client';

import { showSuccess, showError, showInfo, showWarning, showConfirm } from '@/lib/swal';

import React, { useState, useEffect } from 'react';
import { Envelope } from '@/lib/types';
import { fetchEnvelopes, createEnvelope, sendEnvelope } from '@/lib/api';
import { FileSignature, Plus, Send, Users, CheckCircle2, FileText, X, Sparkles, RefreshCw } from 'lucide-react';
import confetti from 'canvas-confetti';

export default function EnvelopeOwnerView() {
  const [envelopes, setEnvelopes] = useState<Envelope[]>([]);
  const [selectedEnv, setSelectedEnv] = useState<Envelope | null>(null);
  const [isNewOpen, setIsNewOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);

  // New Envelope Form State
  const [title, setTitle] = useState('');
  const [contentText, setContentText] = useState('');
  const [signer1Name, setSigner1Name] = useState('Supachai Tantrakul');
  const [signer1Email, setSigner1Email] = useState('supachai@freeopenrepo.com');
  const [signer2Name, setSigner2Name] = useState('Kittipong Chaiyaphum');
  const [signer2Email, setSigner2Email] = useState('kittipong@siamretail.co.th');
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    loadEnvelopes();
  }, []);

  async function loadEnvelopes() {
    const list = await fetchEnvelopes();
    setEnvelopes(list);
    if (list.length > 0 && !selectedEnv) {
      setSelectedEnv(list[0]);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title) return;
    setIsCreating(true);
    try {
      const created = await createEnvelope({
        title,
        documentName: `${title}.pdf`,
        documentContentText: contentText || 'This Digital Agreement is legally binding upon completion of all authorized electronic signatures.',
        ownerName: 'Alex Mercer',
        ownerEmail: 'alex.mercer@freeopenrepo.com',
        signers: [
          { fullName: signer1Name, email: signer1Email, roleTitle: 'Managing Director (Free Open Repo)', coordX: 80, coordY: 620 },
          { fullName: signer2Name, email: signer2Email, roleTitle: 'Client Representative', coordX: 340, coordY: 620 }
        ]
      });

      setIsNewOpen(false);
      setTitle('');
      setContentText('');
      await loadEnvelopes();
      setSelectedEnv(created);
      confetti({ particleCount: 50, spread: 60 });
    } catch (err: any) {
      showInfo('แจ้งเตือนระบบ', 'Creation failed: ' + err.message);
    } finally {
      setIsCreating(false);
    }
  }

  async function handleSend(id: number) {
    setIsSending(true);
    try {
      const updated = await sendEnvelope(id);
      setSelectedEnv(updated);
      await loadEnvelopes();
      confetti({ particleCount: 60, spread: 70, origin: { y: 0.6 } });
      showInfo('แจ้งเตือนระบบ', `Envelope ${updated.envelopeCode} sent! Genesis block generated and dispatched to ${updated.signers[0].fullName}.`);
    } catch (err: any) {
      showInfo('แจ้งเตือนระบบ', 'Sending failed: ' + err.message);
    } finally {
      setIsSending(false);
    }
  }

  return (
    <div style={{ maxWidth: '1400px', margin: '0 auto', padding: '24px 16px', minHeight: '100vh' }}>
      {/* Top Header */}
      <div className="glass-panel" style={{ padding: '20px 24px', marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <FileSignature style={{ color: 'var(--accent-cyan)', width: 28, height: 28 }} />
            <h1 style={{ fontSize: '1.5rem', fontWeight: 800 }}>Envelope Management & Dispatch Desk</h1>
          </div>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginTop: '4px' }}>
            Sequential multi-party signing • SHA-256 Genesis block creation • PDFsharp coordinate stamping
          </p>
        </div>

        <button onClick={() => setIsNewOpen(true)} className="btn-primary" style={{ fontSize: '0.9rem' }}>
          <Plus style={{ width: 16, height: 16 }} /> สร้างชุดเอกสารขอลงนาม
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '24px' }}>
        {/* Left: Envelopes Queue */}
        <div className="glass-panel" style={{ padding: '20px' }}>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: '16px' }}>
            All Envelopes ({envelopes.length})
          </h2>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '680px', overflowY: 'auto' }}>
            {envelopes.map(env => (
              <div
                key={env.id}
                onClick={() => setSelectedEnv(env)}
                style={{
                  padding: '14px',
                  borderRadius: '10px',
                  border: selectedEnv?.id === env.id ? '1px solid var(--accent-cyan)' : '1px solid var(--border-glass)',
                  background: selectedEnv?.id === env.id ? 'rgba(6,182,212,0.12)' : 'rgba(255,255,255,0.03)',
                  cursor: 'pointer'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <span className="font-mono" style={{ fontSize: '0.75rem', color: 'var(--accent-cyan)', fontWeight: 800 }}>
                    {env.envelopeCode}
                  </span>
                  <span className={`badge-${env.status.toLowerCase()}`} style={{ padding: '2px 8px', borderRadius: '10px', fontSize: '0.7rem', fontWeight: 700 }}>
                    {env.status}
                  </span>
                </div>

                <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#fff', marginBottom: '6px', lineHeight: '1.3' }}>
                  {env.title}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  <span>{env.signers.length} Signatories</span>
                  <span>{env.isSealed ? '🔒 Sealed WORM' : 'Pending Signature'}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Envelope Inspector */}
        {selectedEnv ? (
          <div className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '16px', borderBottom: '1px solid var(--border-glass)', marginBottom: '16px' }}>
              <div>
                <span className="font-mono" style={{ fontSize: '0.85rem', color: 'var(--accent-cyan)', fontWeight: 800 }}>
                  {selectedEnv.envelopeCode}
                </span>
                <h2 style={{ fontSize: '1.35rem', fontWeight: 800, marginTop: '2px' }}>{selectedEnv.title}</h2>
              </div>

              {selectedEnv.status === 'DRAFT' && (
                <button
                  onClick={() => handleSend(selectedEnv.id)}
                  disabled={isSending}
                  className="btn-primary"
                  style={{ padding: '10px 18px', fontSize: '0.85rem' }}
                >
                  <Send style={{ width: 14, height: 14 }} />
                  {isSending ? 'Dispatching...' : 'Dispatch Envelope (SEND_ENVELOPE)'}
                </button>
              )}
            </div>

            {/* Sequential Signers Queue */}
            <h3 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Users style={{ width: 16, height: 16, color: 'var(--accent-purple)' }} />
              Sequential Signatory Routing Chain
            </h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '20px' }}>
              {selectedEnv.signers.map(signer => (
                <div
                  key={signer.id}
                  style={{
                    padding: '12px 14px',
                    borderRadius: '10px',
                    background: signer.status === 'SIGNED' ? 'rgba(16,185,129,0.08)' : signer.status === 'PENDING' ? 'rgba(245,158,11,0.08)' : 'rgba(255,255,255,0.03)',
                    border: `1px solid ${signer.status === 'SIGNED' ? 'rgba(16,185,129,0.3)' : signer.status === 'PENDING' ? 'rgba(245,158,11,0.3)' : 'var(--border-glass)'}`,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center'
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#fff' }}>
                      Signer #{signer.signerOrder}: {signer.fullName}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      {signer.email} • Role: {signer.roleTitle}
                    </div>
                    {signer.signedAt && (
                      <div style={{ fontSize: '0.75rem', color: 'var(--accent-emerald)', marginTop: '2px' }}>
                        Signed at: {new Date(signer.signedAt).toLocaleString()} (IP: {signer.signerIpAddress})
                      </div>
                    )}
                  </div>

                  <span className={`badge-${signer.status.toLowerCase()}`} style={{ padding: '4px 10px', borderRadius: '10px', fontSize: '0.75rem', fontWeight: 700 }}>
                    {signer.status}
                  </span>
                </div>
              ))}
            </div>

            {/* Document Content Text */}
            <h3 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: '8px' }}>Agreement Contract Text</h3>
            <div style={{ padding: '16px', borderRadius: '10px', background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-glass)', fontSize: '0.85rem', lineHeight: '1.6', color: 'var(--text-secondary)' }}>
              {selectedEnv.documentContentText}
            </div>
          </div>
        ) : (
          <div className="glass-panel" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
            Select an envelope to view details.
          </div>
        )}
      </div>

      {/* New Envelope Modal */}
      {isNewOpen && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 60, padding: '16px' }}>
          <div className="glass-panel" style={{ maxWidth: '560px', width: '100%', padding: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ fontSize: '1.25rem', fontWeight: 800 }}>สร้างใหม่ E-Signature Envelope</h3>
              <button onClick={() => setIsNewOpen(false)} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}>
                <X style={{ width: 22, height: 22 }} />
              </button>
            </div>

            <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>Agreement Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Master Services Agreement & SLA Guarantee"
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  style={{ width: '100%', padding: '10px', borderRadius: '8px', background: 'rgba(255,255,255,0.06)', border: '1px solid var(--border-glass)', color: '#fff', fontSize: '0.85rem' }}
                />
              </div>

              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>Contract Content Text</label>
                <textarea
                  rows={3}
                  placeholder="Contract terms, deliverables, and service level covenants..."
                  value={contentText}
                  onChange={e => setContentText(e.target.value)}
                  style={{ width: '100%', padding: '10px', borderRadius: '8px', background: 'rgba(255,255,255,0.06)', border: '1px solid var(--border-glass)', color: '#fff', fontSize: '0.85rem' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>Signer #1 Name (Internal)</label>
                  <input
                    type="text"
                    required
                    value={signer1Name}
                    onChange={e => setSigner1Name(e.target.value)}
                    style={{ width: '100%', padding: '8px', borderRadius: '8px', background: 'rgba(255,255,255,0.06)', border: '1px solid var(--border-glass)', color: '#fff', fontSize: '0.8rem' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>Signer #1 Email</label>
                  <input
                    type="email"
                    required
                    value={signer1Email}
                    onChange={e => setSigner1Email(e.target.value)}
                    style={{ width: '100%', padding: '8px', borderRadius: '8px', background: 'rgba(255,255,255,0.06)', border: '1px solid var(--border-glass)', color: '#fff', fontSize: '0.8rem' }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>Signer #2 Name (Client)</label>
                  <input
                    type="text"
                    required
                    value={signer2Name}
                    onChange={e => setSigner2Name(e.target.value)}
                    style={{ width: '100%', padding: '8px', borderRadius: '8px', background: 'rgba(255,255,255,0.06)', border: '1px solid var(--border-glass)', color: '#fff', fontSize: '0.8rem' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>Signer #2 Email</label>
                  <input
                    type="email"
                    required
                    value={signer2Email}
                    onChange={e => setSigner2Email(e.target.value)}
                    style={{ width: '100%', padding: '8px', borderRadius: '8px', background: 'rgba(255,255,255,0.06)', border: '1px solid var(--border-glass)', color: '#fff', fontSize: '0.8rem' }}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
                <button type="button" onClick={() => setIsNewOpen(false)} className="btn-secondary">ยกเลิก</button>
                <button type="submit" disabled={isCreating} className="btn-primary">
                  {isCreating ? 'Creating...' : 'Create Envelope (DRAFT)'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}



