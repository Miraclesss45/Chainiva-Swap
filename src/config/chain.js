import { getAddress } from "viem";
import { base } from "wagmi/chains";

// Base is the only chain the product supports. Everything that needs chain
// metadata reads it from here instead of hardcoding values in components.
export const CHAIN = Object.freeze({
  id: base.id,
  hexId: `0x${base.id.toString(16)}`,
  name: base.name,
  explorerUrl: "https://basescan.org",
  // Chain ids use their own encodings per provider.
  oneInchChainId: 8453,
  moralisChain: "0x2105",
});

// 1inch uses this sentinel address to represent the chain's native asset (ETH).
export const NATIVE_TOKEN_ADDRESS = getAddress(
  "0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
);

// 1inch AggregationRouterV6, deployed at the same address on Base.
export const ONEINCH_ROUTER = getAddress(
  "0x111111125421cA6dc452d289314280a0f8842A65",
);

// Only these contracts may receive a swap transaction. If 1inch returns any
// other target, the swap is blocked instead of signing unknown calldata.
export const ALLOWED_SWAP_TARGETS = new Set([ONEINCH_ROUTER.toLowerCase()]);

// Block explorer URL builders for BaseScan.
export const explorer = {
  token: (address) => `${CHAIN.explorerUrl}/token/${address}`,
  tx: (hash) => `${CHAIN.explorerUrl}/tx/${hash}`,
};
