import { createSignal } from 'solid-js';
import { listPeople, type Contact } from './transfers';

// Everyone I have paid or been paid by. Kept between pages, so the list
// never starts empty twice.

const [people, setPeople] = createSignal<Contact[]>([]);
export { people };

export const refreshPeople = () => listPeople().then(setPeople, () => {});
