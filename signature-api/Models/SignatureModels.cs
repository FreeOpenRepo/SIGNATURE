namespace signature_api.Models;

public class Envelope
{
    public int Id { get; set; }
    public string EnvelopeCode { get; set; } = string.Empty; // e.g. ENV-2026-9001
    public string Title { get; set; } = string.Empty;
    public string DocumentName { get; set; } = "Enterprise Service Agreement.pdf";
    public string DocumentContentText { get; set; } = string.Empty;

    public EnvelopeStatus Status { get; set; } = EnvelopeStatus.DRAFT;
    public int CurrentSignerIndex { get; set; } = 0; // Points to current active signer in sequence

    // Invariant: SealedDocumentBecomesImmutable
    public bool IsSealed { get; set; } = false;
    public string? FinalDocumentHash { get; set; } // Final SHA-256 sealed hash

    public string OwnerName { get; set; } = "Legal Director";
    public string OwnerEmail { get; set; } = "legal@freeopenrepo.com";

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? CompletedAt { get; set; }

    public List<Signer> Signers { get; set; } = new();
    public List<HashChainBlock> HashChain { get; set; } = new();
}

public class Signer
{
    public int Id { get; set; }
    public int EnvelopeId { get; set; }
    public int SignerOrder { get; set; } = 1; // 1, 2, 3 ...
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string RoleTitle { get; set; } = "Authorized Signatory";
    
    public SignerStatus Status { get; set; } = SignerStatus.WAITING;
    public string? SignatureImageBase64 { get; set; }
    public DateTime? SignedAt { get; set; }
    public string? SignerIpAddress { get; set; }
    
    // PDF Coordinates (X, Y in points on Page)
    public double CoordX { get; set; } = 80;
    public double CoordY { get; set; } = 200;
}

public class HashChainBlock
{
    public int Id { get; set; }
    public int EnvelopeId { get; set; }
    public int BlockIndex { get; set; }
    
    // Invariant: HashChainIntegritySHA256
    public string PreviousHash { get; set; } = "0000000000000000000000000000000000000000000000000000000000000000";
    public string PayloadHash { get; set; } = string.Empty;
    public string CurrentHash { get; set; } = string.Empty;
    
    public string ActionDescription { get; set; } = string.Empty;
    public string Actor { get; set; } = string.Empty;
    public DateTime Timestamp { get; set; } = DateTime.UtcNow;
}
