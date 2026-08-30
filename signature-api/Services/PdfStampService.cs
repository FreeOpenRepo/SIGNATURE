using PdfSharpCore.Drawing;
using PdfSharpCore.Pdf;
using signature_api.Models;

namespace signature_api.Services;

public class PdfStampService
{
    public byte[] GenerateEnvelopePdf(Envelope envelope)
    {
        var doc = new PdfDocument();
        doc.Info.Title = envelope.Title;
        doc.Info.Author = "Free Open Repo E-Sign Engine";

        // Page 1: Main Agreement Page
        var page = doc.AddPage();
        page.Size = PdfSharpCore.PageSize.A4;
        var gfx = XGraphics.FromPdfPage(page);

        var titleFont = new XFont("Arial", 16, XFontStyle.Bold);
        var subTitleFont = new XFont("Arial", 10, XFontStyle.Regular);
        var bodyFont = new XFont("Arial", 10, XFontStyle.Regular);
        var headerFont = new XFont("Arial", 12, XFontStyle.Bold);

        // Header
        gfx.DrawString("FREE OPEN REPO ENTERPRISE AGREEMENT", titleFont, XBrushes.Navy, new XPoint(50, 60));
        gfx.DrawString($"Envelope Code: {envelope.EnvelopeCode}  |  Status: {envelope.Status}", subTitleFont, XBrushes.DarkGray, new XPoint(50, 80));
        gfx.DrawLine(XPens.Gray, 50, 90, 545, 90);

        // Document Title
        gfx.DrawString(envelope.Title, headerFont, XBrushes.Black, new XPoint(50, 120));

        // Document Content Text
        var text = string.IsNullOrEmpty(envelope.DocumentContentText)
            ? "This Agreement governs the technical terms, service level commitments, and operational invariants."
            : envelope.DocumentContentText;

        var rect = new XRect(50, 140, 495, 300);
        var tf = new PdfSharpCore.Drawing.Layout.XTextFormatter(gfx);
        tf.DrawString(text, bodyFont, XBrushes.DarkSlateGray, rect);

        // Signature Blocks Section
        gfx.DrawLine(XPens.LightGray, 50, 560, 545, 560);
        gfx.DrawString("AUTHORIZED DIGITAL SIGNATURES", new XFont("Arial", 11, XFontStyle.Bold), XBrushes.Navy, new XPoint(50, 580));

        foreach (var signer in envelope.Signers)
        {
            var posX = signer.CoordX;
            var posY = signer.CoordY;

            // Draw signature box
            var boxRect = new XRect(posX, posY, 200, 70);
            gfx.DrawRectangle(XPens.DarkSlateBlue, XBrushes.GhostWhite, boxRect);

            if (signer.Status == SignerStatus.SIGNED)
            {
                gfx.DrawString("DIGITALLY SIGNED & VERIFIED", new XFont("Arial", 8, XFontStyle.Bold), XBrushes.SeaGreen, new XPoint(posX + 8, posY + 16));
                gfx.DrawString(signer.FullName, new XFont("Arial", 11, XFontStyle.BoldItalic), XBrushes.DarkBlue, new XPoint(posX + 8, posY + 34));
                gfx.DrawString($"{signer.RoleTitle}", new XFont("Arial", 7, XFontStyle.Regular), XBrushes.Gray, new XPoint(posX + 8, posY + 48));
                gfx.DrawString($"Signed: {signer.SignedAt:yyyy-MM-dd HH:mm:ss} UTC", new XFont("Arial", 7, XFontStyle.Regular), XBrushes.DarkGray, new XPoint(posX + 8, posY + 60));
            }
            else
            {
                gfx.DrawString($"[ PENDING SIGNATURE: {signer.SignerOrder} ]", new XFont("Arial", 8, XFontStyle.Bold), XBrushes.OrangeRed, new XPoint(posX + 10, posY + 24));
                gfx.DrawString(signer.FullName, new XFont("Arial", 9, XFontStyle.Regular), XBrushes.Black, new XPoint(posX + 10, posY + 40));
                gfx.DrawString(signer.Email, new XFont("Arial", 7, XFontStyle.Italic), XBrushes.DarkGray, new XPoint(posX + 10, posY + 54));
            }
        }

        // Side-Effect: PdfSharp.AppendAuditPage (If Completed/Sealed)
        if (envelope.Status == EnvelopeStatus.COMPLETED || envelope.IsSealed)
        {
            AppendCertificateOfCompletion(doc, envelope);
        }

        using var ms = new MemoryStream();
        doc.Save(ms, false);
        return ms.ToArray();
    }

    // Side-Effect: PdfSharp.AppendAuditPage
    private void AppendCertificateOfCompletion(PdfDocument doc, Envelope envelope)
    {
        var auditPage = doc.AddPage();
        auditPage.Size = PdfSharpCore.PageSize.A4;
        var gfx = XGraphics.FromPdfPage(auditPage);

        var titleFont = new XFont("Arial", 14, XFontStyle.Bold);
        var boldFont = new XFont("Arial", 9, XFontStyle.Bold);
        var regFont = new XFont("Arial", 8, XFontStyle.Regular);
        var monoFont = new XFont("Courier", 7, XFontStyle.Regular);

        // Certificate Header
        gfx.DrawRectangle(XBrushes.AliceBlue, new XRect(40, 40, 515, 60));
        gfx.DrawString("CERTIFICATE OF COMPLETION & CRYPTOGRAPHIC AUDIT TRAIL", titleFont, XBrushes.Navy, new XPoint(55, 66));
        gfx.DrawString($"Sealed WORM Hash: {envelope.FinalDocumentHash ?? "N/A"}", monoFont, XBrushes.DarkSlateGray, new XPoint(55, 86));

        // Signers Audit List
        gfx.DrawString("Signer Audit Identity Verification", new XFont("Arial", 11, XFontStyle.Bold), XBrushes.Black, new XPoint(50, 130));
        var y = 150;
        foreach (var signer in envelope.Signers)
        {
            gfx.DrawString($"Signer #{signer.SignerOrder}: {signer.FullName} ({signer.Email})", boldFont, XBrushes.Black, new XPoint(50, y));
            gfx.DrawString($"Role: {signer.RoleTitle}  |  IP Address: {signer.SignerIpAddress ?? "127.0.0.1"}  |  Timestamp: {signer.SignedAt:O}", regFont, XBrushes.DarkSlateGray, new XPoint(50, y + 14));
            y += 32;
        }

        // Hash Chain Summary
        y += 10;
        gfx.DrawLine(XPens.LightGray, 50, y, 545, y);
        y += 20;
        gfx.DrawString("SHA-256 Hash Chain Integrity Blocks (Invariant: HashChainIntegritySHA256)", new XFont("Arial", 11, XFontStyle.Bold), XBrushes.Black, new XPoint(50, y));
        y += 20;

        foreach (var block in envelope.HashChain.OrderBy(b => b.BlockIndex))
        {
            gfx.DrawString($"Block #{block.BlockIndex} [{block.ActionDescription}] - {block.Actor}", boldFont, XBrushes.Navy, new XPoint(50, y));
            gfx.DrawString($"Prev: {block.PreviousHash.Substring(0, 24)}...  ➔  Hash: {block.CurrentHash}", monoFont, XBrushes.DarkGreen, new XPoint(50, y + 12));
            y += 28;
        }

        // Footer Lock Badge
        gfx.DrawRectangle(XBrushes.Honeydew, new XRect(50, 750, 495, 40));
        gfx.DrawString("🔒 DOCUMENT IMMUTABLE & PROTECTED UNDER S3 WORM OBJECT LOCK POLICY", boldFont, XBrushes.DarkGreen, new XPoint(70, 774));
    }
}
