import './FaqSection.css';

// 1:1 structural replica of XPlace's `global-faq` section, with Hie content.

const FAQS = [
  {
    q: 'How do I split a payment?',
    a: 'Create a split, add up to 10 recipients and set each share. You get one claim link — send it anywhere, and everyone claims their own cut.',
  },
  {
    q: 'What do recipients need to claim?',
    a: 'Just a passkey — Face ID or a fingerprint. No seed phrase, no app to download, no wallet setup.',
  },
  {
    q: 'Which chains can they claim on?',
    a: 'Stellar by default, or Base and Solana if they prefer. Same money, their choice of chain.',
  },
  {
    q: 'Can I withdraw to a Nigerian bank account?',
    a: 'Yes. Withdraw naira to any Nigerian bank with no fixed fee, just one all-in rate shown before you confirm.',
  },
  {
    q: 'How much does it cost?',
    a: 'Creating a split is free. Claims on Stellar are free; cross-chain claims show the bridge fee in the app before you confirm.',
  },
  {
    q: 'Can an AI agent really receive money?',
    a: 'Yes. Add an agent as a recipient and it gets its own wallet. It claims its share and spends it on the tools it runs on — APIs, compute, subscriptions.',
  },
  {
    q: 'Is Hie free?',
    a: 'Yes. The basic plan costs nothing: a passkey wallet, claim links, and naira withdrawals with no fixed fee.',
  },
];

export default function FaqSection() {
  return (
    <section id="faq" class="ctsp-native-block ctsp-native-light-surface global-faq">
      <h2>Got questions?</h2>
      <div class="global-faq__items">
        {FAQS.map((item) => (
          <details class="global-faq__item global-faq__item--answer" name="global-faq-1">
            <summary>
              <span>{item.q}</span>
              <span aria-hidden="true" class="global-faq__arrow">
                <svg focusable="false" viewBox="0 0 24 24">
                  <use href="#ctsp-icon-faq-closed" />
                </svg>
              </span>
            </summary>
            <p>{item.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
