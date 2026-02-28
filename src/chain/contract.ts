import { ethers, ContractTransactionReceipt } from 'ethers';
import * as fs from 'fs';
import * as path from 'path';
import { getSourceProvider, getWallet } from './provider';

// ── Load artifact ─────────────────────────────────────────────────────────────

interface DeployedArtifact {
  address: string;
  txHash: string;
  chainId: number;
}

interface ArtifactFile {
  abi: object[];
  networks: Record<string, { contractAddress: string; txHash: string; deployedAt: string }>;
}

function loadArtifact(): { abi: object[]; address: string } {
  const artifactPath = path.resolve(__dirname, '../../contracts/artifacts/PaymentRecorder.json');

  if (!fs.existsSync(artifactPath)) {
    throw new Error('PaymentRecorder artifact not found — run: npm run deploy');
  }

  const artifact = JSON.parse(fs.readFileSync(artifactPath, 'utf8')) as ArtifactFile;
  const network = artifact.networks['11155111'];

  if (!network?.contractAddress) {
    throw new Error(
      'Contract address not set in artifact — run: npm run deploy\n' +
        'Or manually set CONTRACT_ADDRESS in your .env',
    );
  }

  return { abi: artifact.abi, address: network.contractAddress };
}

function getContractAddress(): string {
  // Env override takes priority (useful after manual deploy)
  if (process.env['CONTRACT_ADDRESS']) return process.env['CONTRACT_ADDRESS'];
  return loadArtifact().address;
}

function getAbi(): object[] {
  return loadArtifact().abi;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

/**
 * Convert a UUID string (e.g. "550e8400-e29b-41d4-a716-446655440000")
 * to a bytes32 hex value for use in the contract.
 */
export function uuidToBytes32(uuid: string): string {
  const hex = uuid.replace(/-/g, '');
  if (hex.length !== 32) throw new Error(`Invalid UUID: ${uuid}`);
  return '0x' + hex.padEnd(64, '0');
}

// ── Contract calls ────────────────────────────────────────────────────────────

/**
 * Call PaymentRecorder.recordPayment() on Sepolia.
 * Returns the transaction hash.
 */
export async function recordPaymentOnChain(
  paymentId: string,
  senderAddress: string,
  amountWei: string,
): Promise<string> {
  const provider = getSourceProvider();
  const wallet = getWallet(provider);
  const address = getContractAddress();
  const abi = getAbi();

  const contract = new ethers.Contract(address, abi, wallet);

  const paymentIdBytes32 = uuidToBytes32(paymentId);

  console.log(`[Contract] Recording payment ${paymentId} on Sepolia …`);
  const tx = await (contract['recordPayment'] as (
    id: string,
    sender: string,
    amount: bigint,
  ) => Promise<ethers.ContractTransactionResponse>)(
    paymentIdBytes32,
    senderAddress,
    BigInt(amountWei),
  );

  console.log(`[Contract] Tx submitted: ${tx.hash}`);
  const receipt: ContractTransactionReceipt | null = await tx.wait(1);
  if (!receipt || receipt.status !== 1) {
    throw new Error(`Contract tx reverted: ${tx.hash}`);
  }

  console.log(`[Contract] PaymentReceived event emitted. Block: ${receipt.blockNumber}`);
  return tx.hash;
}

/**
 * Query whether a payment has already been recorded on-chain.
 */
export async function isPaymentRecorded(paymentId: string): Promise<boolean> {
  const provider = getSourceProvider();
  const address = getContractAddress();
  const abi = getAbi();

  const contract = new ethers.Contract(address, abi, provider);
  const bytes32 = uuidToBytes32(paymentId);

  return (await (contract['isRecorded'] as (id: string) => Promise<boolean>)(bytes32));
}
