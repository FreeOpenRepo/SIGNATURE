using Microsoft.EntityFrameworkCore;
using signature_api.Data;
using signature_api.Models;

namespace signature_api.Services;

public class EnvelopeService
{
    private readonly SignatureDbContext _db;
    private readonly HashChainService _hashService;
    private readonly PdfStampService _pdfService;
    private readonly ILogger<EnvelopeService> _logger;

    public EnvelopeService(
        SignatureDbContext db,
        HashChainService hashService,
        PdfStampService pdfService,
        ILogger<EnvelopeService> logger)
    {
        _db = db;
        _hashService = hashService;
        _pdfService = pdfService;
        _logger = logger;
    }

    public async Task<Envelope> CreateEnvelopeAsync(
        string title,
        string documentName,
        string documentContentText,
        string ownerName,
        string ownerEmail,
        List<(string FullName, string Email, string RoleTitle, double CoordX, double CoordY)> signers)
    {
        var envelopeCode = $"ENV-{DateTime.UtcNow.Year}-{(Random.Shared.Next(1000, 9999))}";

        var envelope = new Envelope
        {
            EnvelopeCode = envelopeCode,
            Title = title,
            DocumentName = documentName,
            DocumentContentText = documentContentText,
            Status = EnvelopeStatus.DRAFT,
            CurrentSignerIndex = 0,
            IsSealed = false,
            OwnerName = ownerName,
            OwnerEmail = ownerEmail,
            CreatedAt = DateTime.UtcNow
        };

        for (int i = 0; i < signers.Count; i++)
        {
            var s = signers[i];
            envelope.Signers.Add(new Signer
            {
                SignerOrder = i + 1,
                FullName = s.FullName,
                Email = s.Email,
                RoleTitle = s.RoleTitle,
                Status = SignerStatus.WAITING,
                CoordX = s.CoordX,
                CoordY = s.CoordY
            });
        }

        _db.Envelopes.Add(envelope);
        await _db.SaveChangesAsync();

        return envelope;
    }

    // State Transition: DRAFT -> IN_PROGRESS (Trigger: SEND_ENVELOPE)
    public async Task<Envelope> SendEnvelopeAsync(int envelopeId)
    {
        var envelope = await _db.Envelopes
            .Include(e => e.Signers)
            .Include(e => e.HashChain)
            .FirstOrDefaultAsync(e => e.Id == envelopeId)
            ?? throw new KeyNotFoundException($"Envelope #{envelopeId} not found.");

        // Invariant: SealedDocumentBecomesImmutable
        if (envelope.IsSealed || envelope.Status == EnvelopeStatus.COMPLETED)
        {
            throw new InvalidOperationException("Invariant violation [SealedDocumentBecomesImmutable]: Cannot modify a completed/sealed envelope.");
        }

        if (envelope.Signers.Count == 0)
        {
            throw new InvalidOperationException("Envelope must have at least one designated signer.");
        }

        envelope.Status = EnvelopeStatus.IN_PROGRESS;
        envelope.CurrentSignerIndex = 0;
        envelope.Signers[0].Status = SignerStatus.PENDING;

        // Side-effect: HashChain.Append Genesis Block
        if (envelope.HashChain.Count == 0)
        {
            var genesis = _hashService.CreateBlock(
                envelope.Id,
                0,
                HashChainService.GenesisPrevHash,
                $"{envelope.EnvelopeCode}:{envelope.Title}:{envelope.OwnerEmail}",
                "Genesis: Envelope created and dispatched (SEND_ENVELOPE)",
                $"{envelope.OwnerName} (EnvelopeOwner)"
            );
            envelope.HashChain.Add(genesis);
        }

        // Side-effect: Mail.SendMagicLink(Signer[0])
        _logger.LogInformation("Side-effect [Mail.SendMagicLink]: Dispatched magic signing link to Signer #1: {Email} ({Name})",
            envelope.Signers[0].Email, envelope.Signers[0].FullName);

        await _db.SaveChangesAsync();
        return envelope;
    }

    // State Transition: IN_PROGRESS -> IN_PROGRESS / COMPLETED (Trigger: SIGN_STEP / FINAL_SIGN)
    public async Task<Envelope> ApplySignatureAsync(
        int envelopeId,
        int signerId,
        string signatureImageBase64,
        string signerIpAddress = "127.0.0.1")
    {
        var envelope = await _db.Envelopes
            .Include(e => e.Signers)
            .Include(e => e.HashChain)
            .FirstOrDefaultAsync(e => e.Id == envelopeId)
            ?? throw new KeyNotFoundException($"Envelope #{envelopeId} not found.");

        // Invariant: SealedDocumentBecomesImmutable
        if (envelope.IsSealed || envelope.Status == EnvelopeStatus.COMPLETED)
        {
            throw new InvalidOperationException("Invariant violation [SealedDocumentBecomesImmutable]: Envelope is sealed and immutable. No new signatures allowed.");
        }

        var signer = envelope.Signers.FirstOrDefault(s => s.Id == signerId)
            ?? throw new KeyNotFoundException($"Signer #{signerId} not found in envelope #{envelopeId}.");

        if (signer.Status == SignerStatus.SIGNED)
        {
            throw new InvalidOperationException($"Signer '{signer.FullName}' has already signed this envelope.");
        }

        // Side-effect 1: PdfSharp.Stamp(X,Y)
        signer.SignatureImageBase64 = signatureImageBase64;
        signer.SignedAt = DateTime.UtcNow;
        signer.SignerIpAddress = signerIpAddress;
        signer.Status = SignerStatus.SIGNED;
        _logger.LogInformation("Side-effect [PdfSharp.Stamp({X},{Y})]: Stamped signature for {Name}", signer.CoordX, signer.CoordY, signer.FullName);

        // Side-effect 2: HashChain.Append
        var lastBlock = envelope.HashChain.OrderBy(b => b.BlockIndex).LastOrDefault();
        var prevHash = lastBlock?.CurrentHash ?? HashChainService.GenesisPrevHash;
        var nextBlockIndex = (lastBlock?.BlockIndex ?? -1) + 1;

        var payloadData = $"{signer.FullName}:{signer.Email}:{signer.SignedAt:O}:{signerIpAddress}";
        var newBlock = _hashService.CreateBlock(
            envelope.Id,
            nextBlockIndex,
            prevHash,
            payloadData,
            $"Signer #{signer.SignerOrder} ({signer.FullName}) authorized digital signature (SIGN_STEP)",
            $"{signer.FullName} ({signer.Email})"
        );
        envelope.HashChain.Add(newBlock);

        // Side-effect 3: Router.NextSigner or Finalize
        var allSigned = envelope.Signers.All(s => s.Status == SignerStatus.SIGNED);

        if (allSigned)
        {
            // State Transition: FINAL_SIGN -> COMPLETED
            envelope.Status = EnvelopeStatus.COMPLETED;
            envelope.IsSealed = true;
            envelope.CompletedAt = DateTime.UtcNow;

            // Generate Final Sealed PDF and hash
            var pdfBytes = _pdfService.GenerateEnvelopePdf(envelope);
            envelope.FinalDocumentHash = _hashService.ComputeSha256(Convert.ToBase64String(pdfBytes));

            // Append Final Sealed Block
            var sealBlock = _hashService.CreateBlock(
                envelope.Id,
                nextBlockIndex + 1,
                newBlock.CurrentHash,
                envelope.FinalDocumentHash,
                "Envelope Finalized: Certificate of completion appended & WORM Lock applied (FINAL_SIGN)",
                "System Cryptographic Authority"
            );
            envelope.HashChain.Add(sealBlock);

            _logger.LogInformation("Side-effect [PdfSharp.AppendAuditPage & S3.ArchiveWorm]: Envelope #{Code} COMPLETED! WORM Hash: {Hash}",
                envelope.EnvelopeCode, envelope.FinalDocumentHash);
        }
        else
        {
            // Route to next signer in sequence
            envelope.CurrentSignerIndex++;
            var nextSigner = envelope.Signers.OrderBy(s => s.SignerOrder).FirstOrDefault(s => s.Status == SignerStatus.WAITING);
            if (nextSigner != null)
            {
                nextSigner.Status = SignerStatus.PENDING;
                _logger.LogInformation("Side-effect [Router.NextSigner]: Advanced queue to Signer #{Order}: {Email} ({Name})",
                    nextSigner.SignerOrder, nextSigner.Email, nextSigner.FullName);
            }
        }

        await _db.SaveChangesAsync();
        return envelope;
    }
}
