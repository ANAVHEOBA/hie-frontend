import { For, Show, onSettled } from 'solid-js';
import Avatar from '../Avatar';
import { PhIcon } from '../home/icons';
import { people, refreshPeople } from '../../lib/people';
import { withBase } from '../../lib/base';
import './people.css';

// The people you pay, one tap from paying them again (Revolut's row of
// faces). Not there until there is somebody to show.

const MOST = 8;

export default function PeopleRow(props: { title: string }) {
  onSettled(() => {
    void refreshPeople();
  });

  return (
    <Show when={people().length > 0}>
      <section class="people" aria-label={props.title}>
        <h2 class="people__title">{props.title}</h2>
        <div class="people__row">
          <a class="people__one" href={withBase('/send/tag')}>
            <span class="people__new">
              <PhIcon name="plus" size={22} />
            </span>
            <span class="people__name">New</span>
          </a>
          <For each={people().slice(0, MOST)}>
            {(person) => (
              <a class="people__one" href={withBase(`/send/tag?pay=${encodeURIComponent(person.tag)}`)}>
                <Avatar name={person.tag} seed={person.tag} size={56} />
                <span class="people__name">{person.tag}</span>
              </a>
            )}
          </For>
        </div>
      </section>
    </Show>
  );
}
