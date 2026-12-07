import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { ROOT } from "../src/config.js";

const envPath = join(ROOT, ".env");
const examplePath = join(ROOT, ".env.example");

let text = existsSync(envPath) ? readFileSync(envPath, "utf8") : readFileSync(examplePath, "utf8");
const existing = text.match(/^EVM_PRIVATE_KEY=(0x[0-9a-fA-F]{64})\s*$/m);

let key = existing?.[1];
if (key) {
  console.log("A wallet already exists in .env; leaving it untouched.");
} else {
  key = generatePrivateKey();
  text = /^EVM_PRIVATE_KEY=.*$/m.test(text) ? text.replace(/^EVM_PRIVATE_KEY=.*$/m, `EVM_PRIVATE_KEY=${key}`) : `${text}\nEVM_PRIVATE_KEY=${key}\n`;
  writeFileSync(envPath, text);
  console.log("Generated a new testnet wallet and saved its key to .env (gitignored, never printed).");
}

const { address } = privateKeyToAccount(key);
console.log(`\nWallet address: ${address}\n`);
console.log("Next steps:");
console.log("  1. Get test USDC for that address at https://faucet.circle.com (choose Base Sepolia, USDC). No ETH is needed.");
console.log("  2. npm run balance   # confirm the USDC arrived");
console.log("  3. npm run quote -- --claim \"<text>\" --ticker NVDA   # free: see what a verification costs");
console.log("\nThis is a throwaway testnet wallet. Never reuse a key that holds real funds.");
