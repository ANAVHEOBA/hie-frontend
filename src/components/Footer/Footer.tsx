import './Footer.css';

const COLUMNS = [
  {
    title: 'Product',
    links: [
      { label: 'What Hie does', href: '/#features' },
      { label: 'Questions', href: '/#faq' },
      { label: 'Log in', href: '/login' },
    ],
  },
  {
    title: 'Built with',
    links: [
      { label: 'Stellar', href: 'https://stellar.org' },
      { label: 'Blend', href: 'https://www.blend.capital' },
    ],
  },
  {
    title: 'Code',
    links: [
      { label: 'Website', href: 'https://github.com/ANAVHEOBA/hie-frontend' },
      { label: 'Backend', href: 'https://github.com/ANAVHEOBA/HieBackend' },
    ],
  },
];

export default function Footer() {
  return (
    <footer class="global-footer global-footer--has-menu global-footer--short">
      <div class="global-footer__inner">
        <div class="global-footer__top">
          {COLUMNS.map((column) => (
            <div class="global-footer__column">
              <h2>{column.title}</h2>
              <ul class="global-footer__menu">
                {column.links.map((link) => (
                  <li><a href={link.href}>{link.label}</a></li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div class="global-footer__middle">
          <a aria-label="Home" class="global-footer__logo" href="/">
            <img src="/logo-mark.svg" alt="" width="44" height="44" />
            <span class="global-footer__logo-word">Hie</span>
          </a>
        </div>

        <p class="global-footer__disclaimer">
          © 2026 Hie. Hie is a new project on Stellar mainnet and uses real
          money, so start small. It is not a bank, and balances are not insured.
        </p>
      </div>
    </footer>
  );
}
