/**
 * scripts/deploy.ts
 *
 * Compiles PaymentRecorder with solc, deploys to Sepolia, then submits
 * source for verification on Etherscan — all without Hardhat.
 *
 * Usage:
 *   npx ts-node scripts/deploy.ts
 *
 * Required env vars (in .env):
 *   SEPOLIA_RPC_URL, PRIVATE_KEY, ETHERSCAN_API_KEY
 */

import * as fs from 'fs';
import * as path from 'path';
import { execSync } from 'child_process';
import { ethers } from 'ethers';
import dotenv from 'dotenv';

dotenv.config();

// ── Helpers ───────────────────────────────────────────────────────────────────

function requireEnv(key: string): string {
  const v = process.env[key];
  if (!v) throw new Error(`Missing env var: ${key}`);
  return v;
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

// ── Pre-flight env validation ─────────────────────────────────────────────────

function validateEnv(): void {
  console.log('[0/4] Validating environment …');

  const privateKey = requireEnv('PRIVATE_KEY');
  if (!/^0x[0-9a-fA-F]{64}$/.test(privateKey)) {
    throw new Error(
      `PRIVATE_KEY is not a valid Ethereum private key.\n` +
      `  Expected : 0x followed by exactly 64 hex characters (0-9, a-f)\n` +
      `  Got      : ${privateKey.slice(0, 8)}... (length ${privateKey.length})\n\n` +
      `  How to get your private key:\n` +
      `    MetaMask → click ⋮ next to account → Account Details → Show Private Key\n` +
      `    OR generate a fresh key with: npx ts-node -e "const {ethers}=require('ethers'); const w=ethers.Wallet.createRandom(); console.log('Address:',w.address,'\\nKey:',w.privateKey)"`,
    );
  }

  const etherscanKey = requireEnv('ETHERSCAN_API_KEY');
  if (etherscanKey.startsWith('0x')) {
    throw new Error(
      `ETHERSCAN_API_KEY should NOT start with "0x".\n` +
      `  It is an alphanumeric string from https://etherscan.io/myapikey\n` +
      `  Got: ${etherscanKey.slice(0, 8)}...`,
    );
  }

  requireEnv('SEPOLIA_RPC_URL');
  console.log('  ✅ All env vars look valid.\n');
}

// ── Compile ───────────────────────────────────────────────────────────────────

async function compile(): Promise<{ abi: object[]; bytecode: string }> {
  console.log('[1/4] Compiling PaymentRecorder.sol …');

  // Ensure solc is available; install locally if not
  try {
    execSync('npx solcjs --version', { stdio: 'ignore' });
  } catch {
    console.log('  Installing solc …');
    execSync('npm install --save-dev solc', { stdio: 'inherit' });
  }

  const contractsDir = path.resolve(__dirname, '../contracts');
  const artifactsDir = path.resolve(contractsDir, 'artifacts');
  const solFile = path.join(contractsDir, 'PaymentRecorder.sol');

  execSync(
    `npx solcjs --optimize --optimize-runs 200 --abi --bin ` +
      `--output-dir "${artifactsDir}" "${solFile}"`,
    { stdio: 'inherit' },
  );

  // solcjs output filenames use underscores instead of path separators
  const prefix = 'contracts_PaymentRecorder_sol_PaymentRecorder';
  const abi = JSON.parse(
    fs.readFileSync(path.join(artifactsDir, `${prefix}.abi`), 'utf8'),
  ) as object[];
  const bytecode = '0x' + fs.readFileSync(path.join(artifactsDir, `${prefix}.bin`), 'utf8').trim();

  console.log(`  ABI entries: ${abi.length}`);
  console.log(`  Bytecode length: ${bytecode.length} chars`);

  // Persist merged artifact
  const artifactPath = path.join(artifactsDir, 'PaymentRecorder.json');
  const existing = JSON.parse(fs.readFileSync(artifactPath, 'utf8')) as Record<string, unknown>;
  existing['abi'] = abi;
  existing['bytecode'] = bytecode;
  fs.writeFileSync(artifactPath, JSON.stringify(existing, null, 2));

  return { abi, bytecode };
}

// ── Deploy ────────────────────────────────────────────────────────────────────

async function deploy(abi: object[], bytecode: string): Promise<string> {
  console.log('\n[2/4] Deploying to Sepolia …');

  const provider = new ethers.JsonRpcProvider(requireEnv('SEPOLIA_RPC_URL'));
  const wallet = new ethers.Wallet(requireEnv('PRIVATE_KEY'), provider);

  const network = await provider.getNetwork();
  console.log(`  Connected to chainId: ${network.chainId}`);
  if (network.chainId !== 11155111n) throw new Error('Not connected to Sepolia!');

  const balance = await provider.getBalance(wallet.address);
  console.log(`  Deployer: ${wallet.address}`);
  console.log(`  Balance:  ${ethers.formatEther(balance)} ETH`);
  if (balance === 0n) {
    throw new Error(
      `Deployer wallet has 0 ETH on Sepolia.\n` +
      `  Fund it at: https://faucets.chain.link/sepolia\n` +
      `  Address: ${wallet.address}`,
    );
  }

  const factory = new ethers.ContractFactory(abi, bytecode, wallet);
  const contract = await factory.deploy();
  const deployTx = contract.deploymentTransaction()!;
  console.log(`  Tx hash: ${deployTx.hash}`);

  console.log('  Waiting for 2 confirmations …');
  await contract.waitForDeployment();
  const address = await contract.getAddress();
  console.log(`  ✅ Deployed at: ${address}`);

  // Persist address to artifact
  const artifactPath = path.resolve(__dirname, '../contracts/artifacts/PaymentRecorder.json');
  const artifact = JSON.parse(fs.readFileSync(artifactPath, 'utf8')) as Record<string, unknown>;
  (artifact['networks'] as Record<string, unknown>)['11155111'] = {
    contractAddress: address,
    txHash: deployTx.hash,
    deployedAt: new Date().toISOString(),
  };
  fs.writeFileSync(artifactPath, JSON.stringify(artifact, null, 2));
  console.log('  Artifact updated with contract address.');

  // Also write a lightweight deployed.json for easy import elsewhere
  const deployedPath = path.resolve(__dirname, '../contracts/artifacts/deployed.json');
  fs.writeFileSync(
    deployedPath,
    JSON.stringify(
      {
        PaymentRecorder: {
          address,
          txHash: deployTx.hash,
          chainId: 11155111,
          deployedAt: new Date().toISOString(),
        },
      },
      null,
      2,
    ),
  );

  return address;
}

// ── Verify ────────────────────────────────────────────────────────────────────

async function verify(contractAddress: string): Promise<void> {
  console.log('\n[3/4] Submitting verification to Etherscan …');

  const apiKey = requireEnv('ETHERSCAN_API_KEY');
  const solFile = path.resolve(__dirname, '../contracts/PaymentRecorder.sol');
  const sourceCode = fs.readFileSync(solFile, 'utf8');

  const params = new URLSearchParams({
    apikey: apiKey,
    module: 'contract',
    action: 'verifysourcecode',
    contractaddress: contractAddress,
    sourceCode,
    codeformat: 'solidity-single-file',
    contractname: 'PaymentRecorder',
    compilerversion: 'v0.8.24+commit.e11b9ed9',
    optimizationUsed: '1',
    runs: '200',
    licenseType: '3', // MIT
  });

  const response = await fetch('https://api-sepolia.etherscan.io/api', {
    method: 'POST',
    body: params,
  });
  const result = (await response.json()) as { status: string; message: string; result: string };

  if (result.status !== '1') {
    console.warn(`  ⚠ Verification submission failed: ${result.result}`);
    console.warn('  You can verify manually at https://sepolia.etherscan.io/verifyContract');
    return;
  }

  const guid = result.result;
  console.log(`  Submission GUID: ${guid}`);
  console.log('  Polling for verification result …');

  // Poll up to 12× with 10-second intervals
  for (let i = 0; i < 12; i++) {
    await sleep(10_000);
    const check = await fetch(
      `https://api-sepolia.etherscan.io/api?module=contract&action=checkverifystatus` +
        `&guid=${guid}&apikey=${apiKey}`,
    );
    const status = (await check.json()) as { status: string; result: string };
    console.log(`  [${i + 1}/12] ${status.result}`);
    if (status.result === 'Pass - Verified') {
      console.log(`  ✅ Verified: https://sepolia.etherscan.io/address/${contractAddress}#code`);
      return;
    }
    if (status.result.startsWith('Fail')) {
      console.warn(`  ⚠ Verification failed: ${status.result}`);
      return;
    }
  }
  console.warn('  ⚠ Verification timed out — check Etherscan manually.');
}

// ── Summary ───────────────────────────────────────────────────────────────────

function printSummary(address: string): void {
  console.log('\n[4/4] Summary');
  console.log('─'.repeat(60));
  console.log(`Contract : PaymentRecorder`);
  console.log(`Address  : ${address}`);
  console.log(`Network  : Sepolia (chainId 11155111)`);
  console.log(`Explorer : https://sepolia.etherscan.io/address/${address}`);
  console.log(`Artifact : contracts/artifacts/PaymentRecorder.json`);
  console.log(`Deployed : contracts/artifacts/deployed.json`);
  console.log('─'.repeat(60));
  console.log('\nNext: add CONTRACT_ADDRESS to your .env, then run: npm run dev');
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  validateEnv();
  const { abi, bytecode } = await compile();
  const address = await deploy(abi, bytecode);
  await verify(address);
  printSummary(address);
}

main().catch((err: unknown) => {
  console.error('\n[Fatal]', err instanceof Error ? err.message : err);
  process.exit(1);
});
