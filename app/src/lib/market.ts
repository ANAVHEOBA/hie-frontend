// Shared stocks market data — demo placeholders until the backend price
// feed. Used by the /stocks screen and the home Invest widget.

export type Stock = {
  ticker: string;
  name: string;
  price: number;
  change: number;
};

export const MARKET: Stock[] = [
  { ticker: 'AAPL', name: 'Apple', price: 259.02, change: 0.84 },
  { ticker: 'NVDA', name: 'NVIDIA', price: 140.82, change: 0.16 },
  { ticker: 'TSLA', name: 'Tesla', price: 436.6, change: -1.42 },
  { ticker: 'MSFT', name: 'Microsoft', price: 441.95, change: 0.37 },
  { ticker: 'AMZN', name: 'Amazon', price: 229.3, change: 0.61 },
  { ticker: 'GOOGL', name: 'Alphabet', price: 290.38, change: 0.1 },
  { ticker: 'META', name: 'Meta', price: 612.77, change: -0.25 },
  { ticker: 'COIN', name: 'Coinbase', price: 98.54, change: 4.9 },
  { ticker: 'HOOD', name: 'Robinhood', price: 112.41, change: 2.1 },
  { ticker: 'MSTR', name: 'Strategy', price: 168.23, change: -3.05 },
];

export const money = (n: number) =>
  n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
