using Microsoft.EntityFrameworkCore;
using signature_api.Models;

namespace signature_api.Data;

public class SignatureDbContext : DbContext
{
    public SignatureDbContext(DbContextOptions<SignatureDbContext> options) : base(options)
    {
    }

    public DbSet<Envelope> Envelopes => Set<Envelope>();
    public DbSet<Signer> Signers => Set<Signer>();
    public DbSet<HashChainBlock> HashChainBlocks => Set<HashChainBlock>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // Seed initial envelope with 2 signers
        modelBuilder.Entity<Envelope>().HasData(
            new Envelope
            {
                Id = 1,
                EnvelopeCode = "ENV-2026-9001",
                Title = "Cloud Infrastructure Modernization Master Agreement (2026)",
                DocumentName = "Enterprise Agreement Siam Retail.pdf",
                DocumentContentText = "This Master Services Agreement is entered into between Free Open Repo Enterprise and Siam Retail Group PCL regarding the enterprise deployment of POS, Accounting, CMMS, CMS, CRM, and Helpdesk micro-engines.",
                Status = EnvelopeStatus.IN_PROGRESS,
                CurrentSignerIndex = 0,
                IsSealed = false,
                OwnerName = "Alex Mercer",
                OwnerEmail = "alex.mercer@freeopenrepo.com",
                CreatedAt = DateTime.UtcNow.AddDays(-2)
            },
            new Envelope
            {
                Id = 2,
                EnvelopeCode = "ENV-2026-9002",
                Title = "Annual Maintenance & Level 1 SLA Service Contract",
                DocumentName = "Bangkok Hospitality Partners SLA.pdf",
                DocumentContentText = "Service Level Agreement guaranteeing 99.99% uptime for KDS and POS hardware terminals across 18 hospitality outlets.",
                Status = EnvelopeStatus.DRAFT,
                CurrentSignerIndex = 0,
                IsSealed = false,
                OwnerName = "Alex Mercer",
                OwnerEmail = "alex.mercer@freeopenrepo.com",
                CreatedAt = DateTime.UtcNow.AddDays(-1)
            }
        );

        // Seed signers for Envelope 1
        modelBuilder.Entity<Signer>().HasData(
            new Signer
            {
                Id = 1,
                EnvelopeId = 1,
                SignerOrder = 1,
                FullName = "Supachai Tantrakul",
                Email = "supachai@freeopenrepo.com",
                RoleTitle = "Managing Director (Free Open Repo)",
                Status = SignerStatus.PENDING,
                CoordX = 80,
                CoordY = 620
            },
            new Signer
            {
                Id = 2,
                EnvelopeId = 1,
                SignerOrder = 2,
                FullName = "Kittipong Chaiyaphum",
                Email = "kittipong@siamretail.co.th",
                RoleTitle = "VP of IT (Siam Retail Group)",
                Status = SignerStatus.WAITING,
                CoordX = 340,
                CoordY = 620
            },
            new Signer
            {
                Id = 3,
                EnvelopeId = 2,
                SignerOrder = 1,
                FullName = "Siriporn Wattana",
                Email = "siriporn@bkhospitality.com",
                RoleTitle = "Director of Operations",
                Status = SignerStatus.WAITING,
                CoordX = 100,
                CoordY = 620
            }
        );

        // Seed Genesis Block for Envelope 1
        modelBuilder.Entity<HashChainBlock>().HasData(
            new HashChainBlock
            {
                Id = 1,
                EnvelopeId = 1,
                BlockIndex = 0,
                PreviousHash = "0000000000000000000000000000000000000000000000000000000000000000",
                PayloadHash = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
                CurrentHash = "4b227777d4dd1fc61c6f884f48641d02b4d121d3fd328cb08b5531fcacdabf8a",
                ActionDescription = "Genesis Block: Envelope created and dispatched (SEND_ENVELOPE)",
                Actor = "Alex Mercer (EnvelopeOwner)",
                Timestamp = DateTime.UtcNow.AddDays(-2)
            }
        );
    }
}
