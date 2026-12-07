import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

export function loadEnv(file = join(ROOT, ".env")) {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (!m || line.trim().startsWith("#")) continue;
    if (process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

loadEnv();

const int = (v, d) => {
  const n = Number.parseInt(v ?? "", 10);
  return Number.isFinite(n) ? n : d;
};

export const NETWORK_LABELS = {
  "eip155:84532": "Base Sepolia (testnet)",
  "eip155:11155111": "Ethereum Sepolia (testnet)",
};

const network = process.env.X402_NETWORK || "eip155:84532";

export const config = {
  baseUrl: (process.env.TELEGRAPH_URL || "https://devnode.telegraphprotocol.com").replace(/\/$/, ""),
  network,
  asset: process.env.X402_ASSET || "0x036CbD53842c5426634e7929541eC2318f3dCF7e",
  rpcUrl: process.env.RPC_URL || "https://sepolia.base.org",
  privateKey: process.env.EVM_PRIVATE_KEY || "",
  maxAmountPerPayment: int(process.env.MAX_AMOUNT_PER_PAYMENT, 20000),
  // 0 = do not send max_budget_usdc (Base and Solana reject budgeted asks)
  maxBudgetUsdc: int(process.env.MAX_BUDGET_USDC, 0),
  spendCapUsdc: int(process.env.SPEND_CAP_USDC, 1000000),
  ownMinerIds: (process.env.OWN_MINER_IDS || "").split(",").map((s) => s.trim()).filter(Boolean),
  port: int(process.env.PORT, 8788),
  // Render sets RENDER=true and needs a public bind. Everywhere else stays on loopback unless HOST is set.
  host: process.env.HOST || (process.env.RENDER ? "0.0.0.0" : "127.0.0.1"),
  recordsDir: join(ROOT, "records"),
  networkLabel: NETWORK_LABELS[network] || network,
};

export const INTENTS = {
  authenticity: "PRODUCT_AUTHENTICITY_GENERAL",
  shelfPrice: "LIVE_SHELF_PRICE_GENERAL",
  fraudRisk: "FRAUD_RISK_GENERAL",
  urlScan: "URL_SCAN_VERDICT",
};
