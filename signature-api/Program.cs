using Microsoft.EntityFrameworkCore;
using signature_api.Data;
using signature_api.Models;
using signature_api.Services;

var builder = WebApplication.CreateBuilder(args);
builder.WebHost.UseUrls("http://0.0.0.0:5070");

// Add OpenApi
builder.Services.AddOpenApi();

// Configure CORS
builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
    {
        policy.SetIsOriginAllowed(_ => true)
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials();
    });
});

// Configure Database: PostgreSQL if connection string is set, else InMemory
var postgresConn = builder.Configuration.GetConnectionString("PostgresConnection");
if (!string.IsNullOrEmpty(postgresConn))
{
    builder.Services.AddDbContext<SignatureDbContext>(opt =>
        opt.UseNpgsql(postgresConn));
}
else
{
    builder.Services.AddDbContext<SignatureDbContext>(opt =>
        opt.UseInMemoryDatabase("SignatureInMemoryDb"));
}

builder.Services.AddSingleton<HashChainService>();
builder.Services.AddSingleton<PdfStampService>();
builder.Services.AddScoped<EnvelopeService>();

var app = builder.Build();

// Ensure Database is Created
app.Lifetime.ApplicationStarted.Register(async () =>
{
    for (int i = 0; i < 5; i++)
    {
        try
        {
            using var scope = app.Services.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<SignatureDbContext>();
            await db.Database.EnsureCreatedAsync();
            app.Logger.LogInformation("SIGNATURE Database connected and verified successfully.");
            break;
        }
        catch (Exception ex)
        {
            app.Logger.LogWarning("SIGNATURE DB initialization attempt {Attempt} failed: {Message}. Retrying...", i + 1, ex.Message);
            await Task.Delay(2000);
        }
    }
});

app.UseCors();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

// Health Check
app.MapGet("/api/health", () => Results.Ok(new
{
    status = "healthy",
    system = "09_ESIGN_ENGINE",
    timestamp = DateTime.UtcNow,
    engine = ".NET 10 + PDFsharp + SHA-256 Hash Chaining + EF Core 10"
}));

// Envelopes Endpoints
app.MapGet("/api/envelopes", async (SignatureDbContext db) =>
{
    var list = await db.Envelopes
        .Include(e => e.Signers)
        .Include(e => e.HashChain)
        .OrderByDescending(e => e.CreatedAt)
        .ToListAsync();
    return Results.Ok(list);
});

app.MapGet("/api/envelopes/{id:int}", async (int id, SignatureDbContext db) =>
{
    var envelope = await db.Envelopes
        .Include(e => e.Signers)
        .Include(e => e.HashChain)
        .FirstOrDefaultAsync(e => e.Id == id);
    return envelope != null ? Results.Ok(envelope) : Results.NotFound();
});

// Create Envelope (EnvelopeOwner)
app.MapPost("/api/envelopes", async (CreateEnvelopeDto dto, EnvelopeService service) =>
{
    var signersTuple = dto.Signers
        .Select(s => (s.FullName, s.Email, s.RoleTitle ?? "Authorized Signer", s.CoordX, s.CoordY))
        .ToList();

    var envelope = await service.CreateEnvelopeAsync(
        dto.Title,
        dto.DocumentName ?? "Enterprise Agreement.pdf",
        dto.DocumentContentText ?? "",
        dto.OwnerName ?? "Legal Counsel",
        dto.OwnerEmail ?? "legal@enterprise.com",
        signersTuple
    );

    return Results.Created($"/api/envelopes/{envelope.Id}", envelope);
});

// 1. Send Envelope (Trigger: SEND_ENVELOPE / DRAFT -> IN_PROGRESS)
app.MapPost("/api/envelopes/{id:int}/send", async (int id, EnvelopeService service) =>
{
    try
    {
        var envelope = await service.SendEnvelopeAsync(id);
        return Results.Ok(envelope);
    }
    catch (KeyNotFoundException)
    {
        return Results.NotFound();
    }
    catch (InvalidOperationException ex)
    {
        return Results.BadRequest(new { error = ex.Message });
    }
});

// 2. Sign Step (Trigger: SIGN_STEP / FINAL_SIGN)
app.MapPost("/api/envelopes/{id:int}/sign", async (int id, ApplySignDto dto, EnvelopeService service) =>
{
    try
    {
        var envelope = await service.ApplySignatureAsync(
            id,
            dto.SignerId,
            dto.SignatureImageBase64 ?? "DIGITAL_SIGNATURE_OK",
            dto.SignerIpAddress ?? "127.0.0.1"
        );
        return Results.Ok(envelope);
    }
    catch (KeyNotFoundException)
    {
        return Results.NotFound();
    }
    catch (InvalidOperationException ex)
    {
        return Results.BadRequest(new { error = ex.Message });
    }
});

// 3. Download / Stream PDF (PdfSharp Engine)
app.MapGet("/api/envelopes/{id:int}/pdf", async (int id, SignatureDbContext db, PdfStampService pdfService) =>
{
    var envelope = await db.Envelopes
        .Include(e => e.Signers)
        .Include(e => e.HashChain)
        .FirstOrDefaultAsync(e => e.Id == id);

    if (envelope == null) return Results.NotFound();

    var pdfBytes = pdfService.GenerateEnvelopePdf(envelope);
    return Results.File(pdfBytes, "application/pdf", $"{envelope.EnvelopeCode}.pdf");
});

// 4. Verify Cryptographic Audit Trail (Invariant: HashChainIntegritySHA256)
app.MapGet("/api/envelopes/{id:int}/audit", async (int id, SignatureDbContext db, HashChainService hashService) =>
{
    var envelope = await db.Envelopes
        .Include(e => e.Signers)
        .Include(e => e.HashChain)
        .FirstOrDefaultAsync(e => e.Id == id);

    if (envelope == null) return Results.NotFound();

    var verification = hashService.VerifyChain(envelope.HashChain);

    return Results.Ok(new
    {
        envelopeId = envelope.Id,
        envelopeCode = envelope.EnvelopeCode,
        isSealed = envelope.IsSealed,
        finalDocumentHash = envelope.FinalDocumentHash,
        chainIntegrityValid = verification.IsValid,
        brokenBlockIndex = verification.BrokenBlockIndex,
        verificationMessage = verification.ErrorMessage ?? "All cryptographic SHA-256 blocks verified and intact. No tampering detected.",
        blocks = envelope.HashChain.OrderBy(b => b.BlockIndex)
    });
});

app.Run();

public record CreateEnvelopeDto(
    string Title,
    string? DocumentName,
    string? DocumentContentText,
    string? OwnerName,
    string? OwnerEmail,
    List<SignerInputDto> Signers
);

public record SignerInputDto(string FullName, string Email, string? RoleTitle, double CoordX, double CoordY);
public record ApplySignDto(int SignerId, string? SignatureImageBase64, string? SignerIpAddress);


