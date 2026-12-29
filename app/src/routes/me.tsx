import { Title } from '@solidjs/meta';
import { Show } from 'solid-js';
import { displayName, me, refreshMe, signedIn } from '../lib/me';
import { PhIcon } from '../components/home/icons';
import Avatar from '../components/Avatar';
import './stub.css';

export default function Me() {
  refreshMe();

  return (
    <main class="stub">
      <Title>Me · Hie</Title>
      <h1 class="stub__title">Me</h1>
      <div class="stub__empty">
        <Show
          when={signedIn()}
          fallback={
            <span class="stub__icon">
              <PhIcon name="user" size={28} />
            </span>
          }
        >
          <Avatar name={displayName()} seed={me()?.user_id} size={56} />
        </Show>
        <Show
          when={signedIn()}
          fallback={
            <>
              <p class="stub__text">Not signed in</p>
              <a class="stub__hint" href="http://localhost:3005/login">
                Log in to Hie
              </a>
            </>
          }
        >
          <p class="stub__text">{displayName() || 'Your account'}</p>
          <p class="stub__hint">
            {me()?.username ? `@${me()?.username}` : 'No username claimed yet'}
          </p>
        </Show>
      </div>
    </main>
  );
}
