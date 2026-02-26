import dotenv from 'dotenv';
import { ChainConfig } from '../types/payment';

dotenv.config();

function requireEnv(key: string): string {
  const val = process.env[key];
  if (!val) throw new Error(`Missing required env var: ${key}`);
  return val;
}

export const config = {
  port: parseInt(process.env['PORT'] ?? '3000', 10),
  nodeEnv: process.env['NODE_ENV'] ?? 'development',
  databaseUrl: requireEnv('DATABASE_URL'),
} as const;

export const chains: { source: ChainConfig; destination: ChainConfig } = {
  source: {
    chainId: 11155111,
    rpcUrl: requireEnv('SEPOLIA_RPC_URL'),
    name: 'Sepolia',
  },
  destination: {
    chainId: 84532,
    rpcUrl: requireEnv('BASE_SEPOLIA_RPC_URL'),
    name: 'Base Sepolia',
  },
};
