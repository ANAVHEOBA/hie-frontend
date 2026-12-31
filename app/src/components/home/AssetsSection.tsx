import { Show, onSettled } from 'solid-js';
import './AssetsSection.css';
import { withBase } from '../../lib/base';
import { refreshBalance, usdcAmount } from '../../lib/balance';
import { EARN_PAGE, hasSavings, percent, rateNow, refreshEarn, savedNow } from '../../lib/earn';
import { inNaira, loadRate } from '../../lib/family';

// Where the money is: the wallet, and Earn. Only places that hold some.

const fiat = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });

export default function AssetsSection() {
  onSettled(() => {
    void refreshBalance();
    void refreshEarn();
    loadRate();
  });

  return (
    <div class="assets__card">
      <div class="assets__row">
        <img class="assets__mark" src={withBase('/icons/usdc.svg')} alt="" />
        <span class="assets__names">
          <span class="assets__symbol">In your wallet</span>
          <span class="assets__chain">USDC on Stellar</span>
        </span>
        <span class="assets__amounts">
          <span class="assets__fiat">{fiat(usdcAmount())}</span>
          <span class="assets__qty">{inNaira(usdcAmount())}</span>
        </span>
      </div>
      <Show when={hasSavings()}>
        <a class="assets__row" href={withBase(EARN_PAGE)}>
          <img class="assets__mark" src={withBase('/chains/stellar.png')} alt="" />
          <span class="assets__names">
            <span class="assets__symbol">In Earn</span>
            <span class="assets__chain">
              {rateNow() ? `About ${percent()} a year` : 'Earning interest'}
            </span>
          </span>
          <span class="assets__amounts">
            <span class="assets__fiat">{fiat(savedNow())}</span>
            <span class="assets__qty">{inNaira(savedNow())}</span>
          </span>
        </a>
      </Show>
    </div>
  );
}
