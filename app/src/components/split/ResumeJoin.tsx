import { createEffect } from 'solid-js';
import { useNavigate } from '@solidjs/router';
import { withBase } from '../../lib/base';
import { signedIn } from '../../lib/me';
import { JOIN_PAGE, onJoinPage, takeJoin } from '../../lib/split';

/** Takes someone who signed up from a split link back to it. */
export default function ResumeJoin() {
  const navigate = useNavigate();
  createEffect(
    () => signedIn() === true,
    (ready) => {
      if (!ready || onJoinPage()) return;
      const code = takeJoin();
      if (code) navigate(withBase(`${JOIN_PAGE}/${code}`), { replace: true });
    },
  );
  return null;
}
