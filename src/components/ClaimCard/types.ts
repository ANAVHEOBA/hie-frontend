export interface ChainToken {
  id: string;
  chain: string;
  token: string;
  // Single letter/emoji placeholder until real chain-logo assets exist.
  glyph: string;
}

export interface ClaimQuote {
  rateLabel: string;
  networkFee: string;
  bridgeFee: string;
  eta: string;
  receiveAmount: string;
}

export type ClaimStatus = 'idle' | 'claiming' | 'claimed' | 'error';

export const SENT = {
  chain: 'Base',
  token: 'USDC',
  glyph: '🔵',
  amount: '150.00',
  fromLabel: 'Desmond sent you',
};

export const RECEIVE_OPTIONS: ChainToken[] = [
  { id: 'stellar-usdc', chain: 'Stellar', token: 'USDC', glyph: '⭐' },
  { id: 'base-usdc', chain: 'Base', token: 'USDC', glyph: '🔵' },
  { id: 'solana-usdc', chain: 'Solana', token: 'USDC', glyph: '🟣' },
  { id: 'base-ngn', chain: 'Base', token: 'NGN', glyph: '🟢' },
];

// Static mock quotes — swap for a real Axelar/CCTP/LayerZero quote call later.
// Keyed by ChainToken.id.
export const MOCK_QUOTES: Record<string, ClaimQuote> = {
  'stellar-usdc': {
    rateLabel: '1:1 via CCTP',
    networkFee: 'Free',
    bridgeFee: 'Free',
    eta: '~30s',
    receiveAmount: '150.00',
  },
  'base-usdc': {
    rateLabel: 'Same chain',
    networkFee: 'Free',
    bridgeFee: '—',
    eta: 'Instant',
    receiveAmount: '150.00',
  },
  'solana-usdc': {
    rateLabel: '1:1 via LayerZero',
    networkFee: '$0.02',
    bridgeFee: 'Free',
    eta: '~45s',
    receiveAmount: '149.98',
  },
  'base-ngn': {
    rateLabel: '1 USDC = 1,457.55 NGN',
    networkFee: 'Free',
    bridgeFee: '0.5%',
    eta: '< 1 hour',
    receiveAmount: '217,758.19',
  },
};
