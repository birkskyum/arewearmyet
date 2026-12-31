// The buttons under a section's heading that narrow it to one kind of machine, in both What works and Bring-up.
// They leave the page's other sections alone (src/lib/chip-choice.ts)
import { For, onCleanup, onMount } from 'solid-js';
import { chooseChip, readChoices, useChosenChip } from '../lib/chip-choice';
import { groupsOf, type Section } from '../lib/chips';

type Props = {
  section: Section;
  title: string;
  counts: Record<string, number>;
};

export default function ChipPills(props: Props) {
  const groups = groupsOf(props.section);
  const total = groups.reduce((sum, group) => sum + props.counts[group.key], 0);
  const chosen = useChosenChip(props.section);
  const active = (key: string) => chosen() === key;

  onMount(() => {
    readChoices();
    // A link to a family the chosen chip hides shows the whole section again
    const leave = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.('a[href^="#"]') as HTMLAnchorElement | null;
      const family = link && document.getElementById(decodeURIComponent(link.hash.slice(1)))?.closest<HTMLElement>('[data-chips]');
      if (family && !active('all') && !family.checkVisibility() && groups.some((group) => family.dataset.chips!.split(' ').includes(group.key))) chooseChip(props.section, 'all');
    };
    addEventListener('click', leave);
    onCleanup(() => removeEventListener('click', leave));
  });

  const pill = (on: boolean) =>
    `inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-sm ring-1 ${on ? 'bg-zinc-100 font-medium text-zinc-900 ring-zinc-100' : 'text-zinc-300 ring-zinc-700 hover:bg-zinc-800 hover:text-zinc-100'}`;
  // The chosen button is light, so its count is darker
  const count = (on: boolean) => (on ? 'text-zinc-600' : 'text-zinc-450');
  return (
    <div class="mt-5 flex flex-wrap items-center gap-2" role="group" aria-label={`Which ${props.title} to show`}>
      <button type="button" aria-pressed={active('all')} onClick={() => chooseChip(props.section, 'all')} class={pill(active('all'))}>
        All
        <span class={count(active('all'))}>{total}</span>
      </button>
      <For each={groups}>
        {(group) => (
          <button type="button" aria-pressed={active(group.key)} aria-label={`${group.label}, ${props.counts[group.key]} models`} onClick={() => chooseChip(props.section, group.key)} class={pill(active(group.key))} data-tip-title={group.label} data-tip={group.about ?? `${props.counts[group.key]} models.`}>
            {group.short}
            <span class={count(active(group.key))}>{props.counts[group.key]}</span>
          </button>
        )}
      </For>
    </div>
  );
}
