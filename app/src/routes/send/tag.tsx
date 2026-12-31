import { createSignal, onSettled } from 'solid-js';
import { useSearchParams } from '@solidjs/router';
import FindPerson from '../../components/send/FindPerson';
import TransferPage from '../../components/send/TransferPage';
import { findPerson, readTag, type Person } from '../../lib/transfers';

// Transfer To Hie Tag — OPay's "Transfer To OPay Account", screen for screen
// (opayflowusername/IMG_1181-1185), on Hie's tokens. This is the first half,
// finding the person (FindPerson); TransferPage does the rest:
//
//   1181  recipient  free banner · boxed input + QR · Suggested Recipient ·
//                    Recents / Connections with search
//   1182  results    drop over the page as you type, the match highlighted
//
// Left out: "Use Payment PIN" (only the passkey can sign for the wallet) and
// the Business badge (Hie has no business accounts).

export default function TransferToTag() {
  const [query, setQuery] = useSearchParams();
  const [typed, setTyped] = createSignal('');
  const [scan, setScan] = createSignal(false);
  const [payee, setPayee] = createSignal<Person | undefined>(undefined);

  onSettled(() => {
    const to = readTag(String(query.to ?? ''));
    if (to) setTyped(to);
    if (query.scan) setScan(true);
    // Someone picked from a list of people: straight to the amount.
    const pay = readTag(String(query.pay ?? ''));
    if (pay) {
      void findPerson(pay).then(
        (person) => (person ? setPayee(person) : setTyped(pay)),
        () => setTyped(pay),
      );
    }
    if (query.to || query.scan || query.pay) {
      setQuery({ to: undefined, scan: undefined, pay: undefined }, { replace: true });
    }
  });

  return (
    <TransferPage
      title="Transfer To Hie Tag"
      payee={payee()}
      onChange={() => {
        setScan(false);
        setPayee(undefined);
      }}
    >
      <p class="tg__banner">
        <span class="tg__banner-ic">$</span>
        Instant, Zero Issues, Free
      </p>
      <FindPerson
        heading="Recipient Account"
        suggested="Suggested Recipient"
        typed={typed()}
        onType={setTyped}
        onPick={setPayee}
        scan={scan()}
      />
    </TransferPage>
  );
}
