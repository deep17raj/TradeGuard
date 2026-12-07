import { createPublicClient, http, formatEther, formatUnits } from "viem";
import { baseSepolia } from "viem/chains";
import { privateKeyToAccount } from "viem/accounts";
import { config } from "../src/config.js";

if (!config.privateKey) {
  console.error("No wallet yet. Run `npm run setup` first.");
  process.exitCode = 1;
} else if (config.network !== "eip155:84532") {
  console.error(`balance.js only supports Base Sepolia (eip155:84532); X402_NETWORK is ${config.network}.`);
  process.exitCode = 1;
} else {
  const account = privateKeyToAccount(config.privateKey);
  const client = createPublicClient({ chain: baseSepolia, transport: http(config.rpcUrl) });
  const erc20 = [{ type: "function", name: "balanceOf", stateMutability: "view", inputs: [{ name: "a", type: "address" }], outputs: [{ type: "uint256" }] }];

  try {
    const [eth, usdc] = await Promise.all([
      client.getBalance({ address: account.address }),
      client.readContract({ address: config.asset, abi: erc20, functionName: "balanceOf", args: [account.address] }),
    ]);
    const usdcNum = Number(formatUnits(usdc, 6));
    console.log(`Wallet        ${account.address}`);
    console.log(`Network       ${config.networkLabel}`);
    console.log(`Test USDC     ${usdcNum}`);
    console.log(`ETH (not needed for x402 exact payments)  ${formatEther(eth)}`);

    const need = (config.maxAmountPerPayment * 3) / 1e6;
    console.log(`\nA verification buys 3 intents at ~$0.01 each; the per-payment cap is $${(config.maxAmountPerPayment / 1e6).toFixed(2)}.`);
    if (usdcNum < 0.1) console.log("Balance is low. Get test USDC for this address at https://faucet.circle.com (select Base Sepolia, USDC).");
    else console.log(`Balance covers roughly ${Math.floor(usdcNum / 0.03)} verifications at base price (worst case ${Math.floor(usdcNum / need)} at the cap).`);
  } catch (err) {
    console.error(`Could not read balances: ${err.message}`);
    process.exitCode = 1;
  }
}
