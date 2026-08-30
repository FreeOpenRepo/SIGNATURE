export type EnvelopeStatus = 'DRAFT' | 'IN_PROGRESS' | 'COMPLETED' | 'DECLINED';
export type SignerStatus = 'WAITING' | 'PENDING' | 'SIGNED' | 'DECLINED';
export type ActorRole = 'EnvelopeOwner' | 'SignerRecipient' | 'Auditor';

export interface Signer {
  id: number;
  envelopeId: number;
  signerOrder: number;
  fullName: string;
  email: string;
  roleTitle: string;
  status: SignerStatus;
  signatureImageBase64?: string;
  signedAt?: string;
  signerIpAddress?: string;
  coordX: number;
  coordY: number;
}

export interface HashChainBlock {
  id: number;
  envelopeId: number;
  blockIndex: number;
  previousHash: string;
  payloadHash: string;
  currentHash: string;
  actionDescription: string;
  actor: string;
  timestamp: string;
}

export interface Envelope {
  id: number;
  envelopeCode: string;
  title: string;
  documentName: string;
  documentContentText: string;
  status: EnvelopeStatus;
  currentSignerIndex: number;
  isSealed: boolean;
  finalDocumentHash?: string;
  ownerName: string;
  ownerEmail: string;
  createdAt: string;
  completedAt?: string;
  signers: Signer[];
  hashChain: HashChainBlock[];
}

export interface AuditVerificationResult {
  envelopeId: number;
  envelopeCode: string;
  isSealed: boolean;
  finalDocumentHash?: string;
  chainIntegrityValid: boolean;
  brokenBlockIndex?: number;
  verificationMessage: string;
  blocks: HashChainBlock[];
}
