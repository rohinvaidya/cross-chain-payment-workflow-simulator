// Payment state machine
export enum PaymentStatus {
  INITIATED = 'INITIATED',
  CONFIRMED = 'CONFIRMED',
  SETTLED = 'SETTLED',
  FAILED = 'FAILED',
}

export interface Payment {
  id: string;
  status: PaymentStatus;
  amountWei: string;
  senderAddress: string;
  recipientAddress: string;
  sourceTxHash?: string;
  destinationTxHash?: string;
  sourceChainId: number;
  destinationChainId: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreatePaymentInput {
  amountWei: string;
  senderAddress: string;
  recipientAddress: string;
}

export interface ChainConfig {
  chainId: number;
  rpcUrl: string;
  name: string;
}
