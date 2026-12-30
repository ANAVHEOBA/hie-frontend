import { For, Show, createEffect, onSettled } from 'solid-js';
import { PhIcon } from '../home/icons';
import { GivingRow, ReceivingCard } from './rows';
import { FAMILY_PAGE, family, loadRate, watchFamily } from '../../lib/family';
import { withBase } from '../../lib/base';
import './family.css';

// Family on the home screen. Whoever shared money with me comes first, with
// the button to take it; then who can take mine, and what is left. With
// nobody yet, it says what this is.

export default function FamilyCard() {
  onSettled(() => watchFamily());
  createEffect(
    () => Boolean(family()?.receiving.length),
    (receiving) => {
      if (receiving) loadRate();
    },
  );

  return (
    <Show when={family()}>
      {(links) => (
        <section class="fam-card" aria-label="Family">
          <div class="activity__head">
            <h2 class="activity__title">Family</h2>
            <Show when={links().giving.length + links().receiving.length > 0}>
              <a class="activity__all" href={withBase(FAMILY_PAGE)}>
                Manage
              </a>
            </Show>
          </div>
          <Show
            when={links().giving.length + links().receiving.length > 0}
            fallback={
              <a class="fam-card__intro" href={withBase(FAMILY_PAGE)}>
                <span class="fam-card__intro-ic">
                  <PhIcon name="users-three" size={24} />
                </span>
                <span class="fam__names">
                  <span class="fam__name">Share your wallet, not your keys</span>
                  <span class="fam__sub">
                    Let family take money with their own passkey, up to a limit you set.
                  </span>
                </span>
                <span class="fam__chev">›</span>
              </a>
            }
          >
            <For each={links().receiving} keyed={false}>
              {(link) => <ReceivingCard link={link()} />}
            </For>
            <Show when={links().giving.length > 0}>
              <div class="fam__list">
                <For each={links().giving} keyed={false}>
                  {(link) => <GivingRow link={link()} />}
                </For>
              </div>
            </Show>
          </Show>
        </section>
      )}
    </Show>
  );
}
