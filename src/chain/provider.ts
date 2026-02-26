import { JsonRpcProvider, Wallet, parseEther } from 'ethers';
import { chains } from '../config';

export function getSourceProvider(): JsonRpcProvider {
  return new JsonRpcProvider(chains.source.rpcUrl);
}

export function getDestinationProvider(): JsonRpcProvider {
  return new JsonRpcProvider(chains.destination.rpcUrl);
}

export function getWallet(provider: JsonRpcProvider): Wallet {
  const privateKey = process.env['PRIVATE_KEY'];
  if (!privateKey) throw new Error('PRIVATE_KEY not set');
  return new Wallet(privateKey, provider);
}

/**
 * Submit a payment transaction on the source chain (Sepolia).
 * Returns the transaction hash.
 */
export async function submitSourceTransaction(
  recipientAddress: string,
  amountWei: string,
): Promise<string> {
  const provider = getSourceProvider();
  const wallet = getWallet(provider);

  const tx = await wallet.sendTransaction({
    to: recipientAddress,
    value: BigInt(amountWei),
  });

  console.log(`[Chain] Source tx submitted: ${tx.hash}`);
  await tx.wait(1);
  console.log(`[Chain] Source tx confirmed: ${tx.hash}`);
  return tx.hash;
}

/**
 * Wait for a given tx hash to be confirmed on the source chain.
 */
export async function waitForConfirmation(txHash: string): Promise<void> {
  const provider = getSourceProvider();
  const receipt = await provider.waitForTransaction(txHash, 1);
  if (!receipt || receipt.status !== 1) {
    throw new Error(`Transaction ${txHash} failed or not found`);
  }
}
