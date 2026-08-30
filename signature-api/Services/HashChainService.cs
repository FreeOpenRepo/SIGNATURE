using System.Security.Cryptography;
using System.Text;
using signature_api.Models;

namespace signature_api.Services;

public class HashChainService
{
    public const string GenesisPrevHash = "0000000000000000000000000000000000000000000000000000000000000000";

    public string ComputeSha256(string raw)
    {
        using var sha256 = SHA256.Create();
        var bytes = sha256.ComputeHash(Encoding.UTF8.GetBytes(raw));
        return Convert.ToHexString(bytes).ToLowerInvariant();
    }

    public HashChainBlock CreateBlock(
        int envelopeId,
        int blockIndex,
        string previousHash,
        string payloadData,
        string actionDescription,
        string actor)
    {
        var timestamp = DateTime.UtcNow;
        var payloadHash = ComputeSha256(payloadData);
        var rawBlockData = $"{previousHash}:{payloadHash}:{timestamp:O}:{actionDescription}:{actor}";
        var currentHash = ComputeSha256(rawBlockData);

        return new HashChainBlock
        {
            EnvelopeId = envelopeId,
            BlockIndex = blockIndex,
            PreviousHash = previousHash,
            PayloadHash = payloadHash,
            CurrentHash = currentHash,
            ActionDescription = actionDescription,
            Actor = actor,
            Timestamp = timestamp
        };
    }

    // Invariant: HashChainIntegritySHA256
    public (bool IsValid, int? BrokenBlockIndex, string? ErrorMessage) VerifyChain(List<HashChainBlock> blocks)
    {
        if (blocks.Count == 0) return (true, null, null);

        var ordered = blocks.OrderBy(b => b.BlockIndex).ToList();

        // 1. Genesis Block check
        if (ordered[0].PreviousHash != GenesisPrevHash)
        {
            return (false, 0, "Genesis block previous hash is corrupted.");
        }

        // 2. Linear hash linkage validation
        for (int i = 0; i < ordered.Count; i++)
        {
            var block = ordered[i];

            if (i > 0)
            {
                var prevBlock = ordered[i - 1];
                if (block.PreviousHash != prevBlock.CurrentHash)
                {
                    return (false, block.BlockIndex,
                        $"Hash chain broken at Block #{block.BlockIndex}. PreviousHash '{block.PreviousHash}' does not match prior block hash '{prevBlock.CurrentHash}'.");
                }
            }

            // Verify CurrentHash calculation
            var rawData = $"{block.PreviousHash}:{block.PayloadHash}:{block.Timestamp:O}:{block.ActionDescription}:{block.Actor}";
            var expectedHash = ComputeSha256(rawData);
            if (block.CurrentHash != expectedHash)
            {
                return (false, block.BlockIndex,
                    $"Block #{block.BlockIndex} payload/hash integrity violation! Expected '{expectedHash}', found '{block.CurrentHash}'.");
            }
        }

        return (true, null, null);
    }
}
