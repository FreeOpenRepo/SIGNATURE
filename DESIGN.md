system: 09_ESIGN_ENGINE
tech_stack:
  frontend: "Next.js 16 + pdfjs-dist + signature_pad + @use-gesture/react"
  backend: ".NET 10 + PDFsharp + System.Security.Cryptography"
  orm: "EF Core 10 (Npgsql.EntityFrameworkCore.PostgreSQL)"
  storage: "PostgreSQL 18 + S3 WORM Object Lock"
  protocols: "HTTPS, Signed PDF Streams"
spec:
  actors: [EnvelopeOwner, SignerRecipient, Auditor]
  invariants: [HashChainIntegritySHA256, SealedDocumentBecomesImmutable]
  state_transitions:
    - { from: DRAFT, to: IN_PROGRESS, trigger: SEND_ENVELOPE, handler: "Envelopes.Send", side_effects: ["Mail.SendMagicLink(Signer[0])"] }
    - { from: IN_PROGRESS, to: IN_PROGRESS, trigger: SIGN_STEP, handler: "Envelopes.ApplySign", side_effects: ["PdfSharp.Stamp(X,Y)", "HashChain.Append", "Router.NextSigner"] }
    - { from: IN_PROGRESS, to: COMPLETED, trigger: FINAL_SIGN, handler: "Envelopes.Finalize", side_effects: ["PdfSharp.AppendAuditPage", "Pdf.ApplyLock", "S3.ArchiveWorm"] }