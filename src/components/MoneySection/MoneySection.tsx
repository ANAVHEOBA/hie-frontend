import './MoneySection.css';

// 1:1 structural replica of XPlace's `global-money` section
// (x.place/nigeria, lines 4771-4992 of the scraped page), with Hie content.

function ProgressBars(props: { active: number }) {
  return (
    <span aria-hidden="true" class="global-money__progress" data-style="bars">
      <i class={props.active >= 1 ? 'active' : ''} />
      <i class={props.active >= 2 ? 'active' : ''} />
      <i class={props.active >= 3 ? 'active' : ''} />
      <i class={props.active >= 4 ? 'active' : ''} />
    </span>
  );
}

const PANEL_STYLE = '--money-background:#eeeeee;--money-crop:50%;--money-mobile-crop:50%';

const FEATURES = [
  {
    badge: 'FAMILY',
    title: 'Share your wallet, not your keys',
    text: 'Mum can take up to $50 a week with her own Face ID. Your wallet itself refuses the 51st dollar.',
    photo: '/images/money-split.webp',
    amount: '50 a week',
  },
  {
    badge: 'SPLIT',
    title: 'One link, an equal share each',
    text: 'Put $50 on a link for 10 people. The first 10 to join get $5 each, and it stays in your wallet until they do.',
    photo: '/images/money-claim.webp',
    amount: '10 × 5',
  },
  {
    badge: 'WITHDRAW',
    title: 'Dollars to your naira account',
    text: 'Send to a Nigerian bank, an @tag or any Stellar wallet. You see what arrives before you approve.',
    photo: '/images/money-receive.webp',
    amount: '− 20.00',
  },
  {
    badge: 'EARN',
    title: 'Grow your dollars',
    text: 'Lend USDC through Blend on Stellar and watch it grow. The rate changes, and it is not insured.',
    photo: '/images/money-agent.webp',
    amount: '+ 1.25',
  },
];

type Feature = (typeof FEATURES)[number];

function Picture(props: { feature: Feature }) {
  return (
    <div class="global-money__panel global-money__visual" data-placement="media" style={PANEL_STYLE}>
      <picture class="global-money__photo">
        <img src={props.feature.photo} alt="" loading="lazy" />
      </picture>
      <div class="global-money__amount-row" data-align="bottom" data-has-target="0" data-scale="compact">
        <div class="global-money__amount-flow">
          <span class="global-money__amount-pill">
            <span class="global-money__amount-standard">{props.feature.amount}</span>
            <span class="global-money__currency">
              <img src="/flags/usdc.png" alt="" aria-hidden="true" />
              <b>USDC</b>
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}

function Copy(props: { feature: Feature; step: number }) {
  return (
    <div class="global-money__panel global-money__copy" data-placement="text" style={PANEL_STYLE}>
      <span class="global-money__badge"><span>{props.feature.badge}</span></span>
      <ProgressBars active={props.step} />
      <div class="global-money__copy-bottom">
        <h3>{props.feature.title}</h3>
        <p>{props.feature.text}</p>
      </div>
    </div>
  );
}

export default function MoneySection() {
  return (
    <section id="features" class="ctsp-native-block global-money global-money--width-standard global-money--columns-one global-money--cta-dark global-money--cta-normal global-money--cta-center">
      <div class="global-money__intro">
        <h2 class="global-money__title">Money your family can share</h2>
        <p class="global-money__description">
          You choose who can take from your wallet and how much. The limit is
          kept by the wallet itself on Stellar, not by our server.
        </p>
      </div>

      <div class="global-money__features">
        {/* Photo and text swap sides on every other row. */}
        {FEATURES.map((feature, index) => (
          <div class="global-money__feature" data-mobile-size="normal" data-row-size="normal">
            {index % 2 === 0 ? <Picture feature={feature} /> : <Copy feature={feature} step={index + 1} />}
            {index % 2 === 0 ? <Copy feature={feature} step={index + 1} /> : <Picture feature={feature} />}
          </div>
        ))}
      </div>

      <a class="global-money__cta ctsp-cta ctsp-native-primary-action" href="/login">
        <span>Open Hie</span>
      </a>
    </section>
  );
}
