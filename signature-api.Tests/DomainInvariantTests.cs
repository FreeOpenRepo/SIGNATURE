using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using signature_api.Data;
using signature_api.Models;
using signature_api.Services;
using Xunit;

namespace signature_api.Tests;

public class DomainInvariantTests
{
    private SignatureDbContext CreateInMemoryDbContext()
    {
        var options = new DbContextOptionsBuilder<SignatureDbContext>()
            .UseInMemoryDatabase(databaseName: $"SignatureTestDb_{Guid.NewGuid()}")
            .Options;

        var db = new SignatureDbContext(options);
        db.Database.EnsureCreated();
        return db;
    }

    [Fact]
    public void Invariant_HashChainIntegritySHA256_VerifiesCryptographicLinkageAndDetectsTampering()
    {
        var hashService = new HashChainService();
        var blocks = new List<HashChainBlock>();

        // Block 0: Genesis
        var b0 = hashService.CreateBlock(1, 0, HashChainService.GenesisPrevHash, "DocCreated", "Genesis", "Owner");
        blocks.Add(b0);

        // Block 1: Signer 1
        var b1 = hashService.CreateBlock(1, 1, b0.CurrentHash, "Signer1Signed", "ApplySign", "Signer1");
        blocks.Add(b1);

        // Block 2: Signer 2
        var b2 = hashService.CreateBlock(1, 2, b1.CurrentHash, "Signer2Signed", "ApplySign", "Signer2");
        blocks.Add(b2);

        // Valid Chain Verification
        var (isValid, brokenIdx, msg) = hashService.VerifyChain(blocks);
        Assert.True(isValid, "Authentic chain must pass verification");
        Assert.Null(brokenIdx);

        // Tampering with Block 1 payload
        b1.PayloadHash = "000000000000000000000000000000000000000000000000000000000000dead";
        var (tamperedValid, tamperedIdx, tamperedMsg) = hashService.VerifyChain(blocks);
        Assert.False(tamperedValid, "Tampered block must fail cryptographic verification");
        Assert.NotNull(tamperedIdx);
    }

    [Fact]
    public async Task Invariant_SealedDocumentBecomesImmutable_RejectsModifyingCompletedEnvelope()
    {
        using var db = CreateInMemoryDbContext();
        var hashService = new HashChainService();
        var pdfService = new PdfStampService();
        var envService = new EnvelopeService(db, hashService, pdfService, NullLogger<EnvelopeService>.Instance);

        // Envelope 1 has 2 signers
        var env = await envService.SendEnvelopeAsync(1);
        Assert.Equal(EnvelopeStatus.IN_PROGRESS, env.Status);

        // Signer 1 signs (SIGN_STEP)
        await envService.ApplySignatureAsync(1, 1, "BASE64_SIG_1");

        // Signer 2 signs (FINAL_SIGN -> triggers COMPLETED & SEALED)
        var completed = await envService.ApplySignatureAsync(1, 2, "BASE64_SIG_2");
        Assert.Equal(EnvelopeStatus.COMPLETED, completed.Status);
        Assert.True(completed.IsSealed);
        Assert.NotNull(completed.FinalDocumentHash);

        // Attempting any further signature/modification must fail invariant
        var ex = await Assert.ThrowsAsync<InvalidOperationException>(() =>
            envService.ApplySignatureAsync(1, 1, "NEW_SIG_TAMPER")
        );

        Assert.Contains("SealedDocumentBecomesImmutable", ex.Message);
    }

    [Fact]
    public async Task StateTransitions_CompleteSigningWorkflow_AppendsAuditPageAndLocksEnvelope()
    {
        using var db = CreateInMemoryDbContext();
        var hashService = new HashChainService();
        var pdfService = new PdfStampService();
        var envService = new EnvelopeService(db, hashService, pdfService, NullLogger<EnvelopeService>.Instance);

        // Create new envelope with 1 signer
        var created = await envService.CreateEnvelopeAsync(
            "NDA Agreement",
            "NDA.pdf",
            "Non-disclosure terms and confidentiality covenants.",
            "Legal Team",
            "legal@enterprise.com",
            new() { ("Alice Smith", "alice@partner.com", "CEO", 100, 600) }
        );

        // 1. DRAFT -> IN_PROGRESS (SEND_ENVELOPE)
        var sent = await envService.SendEnvelopeAsync(created.Id);
        Assert.Equal(EnvelopeStatus.IN_PROGRESS, sent.Status);
        Assert.Single(sent.HashChain); // Genesis block

        // 2. IN_PROGRESS -> COMPLETED (FINAL_SIGN)
        var signer = sent.Signers[0];
        var finished = await envService.ApplySignatureAsync(sent.Id, signer.Id, "ALICE_SIGNATURE");
        Assert.Equal(EnvelopeStatus.COMPLETED, finished.Status);
        Assert.True(finished.IsSealed);
        Assert.Equal(3, finished.HashChain.Count); // Genesis, Signature, Final Seal

        // Verify PDF Generation with Certificate page
        var pdfBytes = pdfService.GenerateEnvelopePdf(finished);
        Assert.NotNull(pdfBytes);
        Assert.True(pdfBytes.Length > 2000, "Signed PDF with audit certificate must be non-empty");
    }
}
