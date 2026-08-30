namespace signature_api.Models;

public enum EnvelopeStatus
{
    DRAFT,
    IN_PROGRESS,
    COMPLETED,
    DECLINED
}

public enum SignerStatus
{
    WAITING,
    PENDING,
    SIGNED,
    DECLINED
}

public enum ActorRole
{
    EnvelopeOwner,
    SignerRecipient,
    Auditor
}
