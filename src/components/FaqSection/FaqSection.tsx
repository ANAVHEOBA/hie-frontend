import './FaqSection.css';

// 1:1 structural replica of XPlace's `global-faq` section, with Hie content.

const FAQS = [
  {
    q: 'How does Family access work?',
    a: 'Pick someone by their @tag and set a limit for a day, a week or a month. They take money from your wallet with their own passkey. Your wallet on Stellar refuses anything over the limit, and you can stop it at any time.',
  },
  {
    q: 'How do I split money with a link?',
    a: 'Choose an amount and how many people can join, then share the link. The first people to join each get an equal share. The money stays in your wallet until someone joins.',
  },
  {
    q: 'Can I withdraw to a Nigerian bank account?',
    a: 'Yes. You see the rate and the naira amount before you approve. Your first withdrawal asks for your NIN. Withdrawals are paid out by Linq, our naira partner.',
  },
  {
    q: 'Is Earn guaranteed?',
    a: 'No. Earn lends your USDC through Blend, a lending app on Stellar. The rate changes, you could lose money, and nobody insures it. You can take money out whenever the pool has enough free.',
  },
  {
    q: 'What does it cost?',
    a: 'Hie pays the Stellar network fee on your payments. For naira, the rate and the amount you get are shown before you approve.',
  },
  {
    q: 'What if I lose my phone?',
    a: 'Your passkey is your wallet. Most phones back up passkeys to your Apple or Google account, so signing in to that account on a new phone brings it back. Without the passkey, Hie can not open your wallet for you.',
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
