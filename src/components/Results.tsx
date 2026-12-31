// What works on a model, sorted by how it does. The page is built with the results known then, so they can be read
// without JavaScript, and the browser asks /api/models/<id> for newer ones, so a new run shows without a rebuild.
// What each check means is on /docs/checks, once for every model.
import { createSignal, For, onMount, Show, type JSX } from 'solid-js';
import type { Finding } from '../lib/checks';
import { countText, dateText, fromElsewhere, outdated, resultsHere, resultsNow, standing, stateOf, type Change, type Need, type OwnerCheck, type Owners, type Setup, type Standing, type State } from '../lib/results';
import { PILL, TONE } from '../lib/tones';

export type Row = { id: string; title: string; finding: Finding | null; expected: boolean };
type Note = { id: string; check: string | null; kind: string; title: string; status?: string; created: string; replies: number; logs: { name: string }[]; kernel: string | null };
type Fix = { id: string; check: string | null; url: string; note: string | null; created: string; changes?: { check: string; from: { state: State }; to: { state: State } }[] };
type Live = { owners: Owners; fixes: Fix[]; notes?: Note[] };

const KIND: Record<string, string> = { problem: 'Problem', workaround: 'Workaround', upstream: 'Work elsewhere', note: 'Note' };
const LABEL: Record<State, string> = { works: 'Works', partial: 'Partly', broken: 'Broken', untested: 'Untested', absent: 'Not on this model' };
const TONES: Record<State, keyof typeof TONE> = { works: 'good', partial: 'close', broken: 'wanted', untested: 'muted', absent: 'muted' };
const DOT: Record<State, string> = { works: 'bg-emerald-400', partial: 'bg-amber-400', broken: 'bg-rose-400', untested: 'bg-zinc-600', absent: 'bg-zinc-600' };
const RING: Record<State, string> = { works: 'ring-emerald-400', partial: 'ring-amber-400', broken: 'ring-rose-400', untested: 'ring-zinc-600', absent: 'ring-zinc-600' };
const HOW: Record<string, string> = { measured: 'measured by the test', owner: 'seen by the person testing', agent: "an agent's reading" };
const FROM: Record<string, string> = { 'other-distro': 'on another distro', 'tree-author': "by the device tree's author" };
const LINK = 'underline decoration-zinc-600 underline-offset-2 hover:text-zinc-100 hover:decoration-zinc-300';
const HEADING = 'text-lg font-semibold text-zinc-100';

// "a device rule for usb that sets power/control=on", from "usb sets power/control=on"
function ruleText(rule: string): string {
  const [kind, verb, what] = rule.split(' ');
  const does = verb === 'runs' ? 'runs a program' : verb === 'permissions' ? 'changes who may use it' : `sets ${what}`;
  return `a device rule${kind === 'any' ? '' : ` for ${kind}`} that ${does}`;
}

// "This computer ran with kernel module omnibook_fix, kernel option regulator_ignore_unused."
/** What a computer ran beyond what Omarchy installs, in a few sentences, or nothing when it ran nothing of the kind. */
function setupText(setup?: Setup): string | undefined {
  if (!setup) return undefined;
  const parts = [
    setup.kernel ? `the kernel package ${setup.kernel}` : '',
    ...(setup.rebuilt ?? []).map((name) => `its own build of ${name}`),
    ...(setup.modules ?? []).map((name) => `kernel module ${name}`),
    ...(setup.options ?? []).map((option) => `kernel option ${option}`),
    ...(setup.packages ?? []).map((name) => `package ${name}`),
    setup.testTree ? 'a test device tree' : '',
  ].filter(Boolean);
  // What hw-test read out of the settings files the owner wrote, without their names
  const settings = [
    ...(setup.moduleOptions ?? []).map((option) => `module option ${option}`),
    ...(setup.blocked ?? []).map((name) => `kernel module ${name} kept from loading`),
    ...(setup.loaded ?? []).map((name) => `kernel module ${name} loaded at start`),
    ...(setup.rules ?? []).map(ruleText),
    ...(setup.sound ?? []).map((key) => `sound setting ${key}`),
  ];
  const files = setup.files ?? [];
  const shown = files.slice(0, 6).join(', ') + (files.length > 6 ? ` and ${files.length - 6} more` : '');
  return [
    setup.live ? 'This ran in a Try Omarchy live session.' : '',
    parts.length ? `This computer ran with ${parts.join(', ')}.` : '',
    settings.length ? `Its owner's settings files hold ${settings.join(', ')}.` : '',
    files.length ? `It has files that no package holds (${shown}).` : '',
    setup.altered?.length ? `Files of ${setup.altered.join(' and ')} were changed after the install.` : '',
    setup.note ? `Asked what they changed for the hardware, the owner wrote “${setup.note}”.` : '',
  ].filter(Boolean).join(' ') || undefined;
}

// "Works with a change made on this computer. The kernel option … (shown by switching it off and measuring again, 2026-11-20)"
function needsText(need: Need): string {
  const by = need.proved ? 'shown by switching it off and measuring again' : need.how === 'owner' ? "the owner's word" : "their agent's reading";
  return `Works with a change made on this computer. ${need.text} (${by}, ${dateText(need.created)})`;
}

// "Worked on 7.3.0-67, broken since 7.3.0-72 (2026-11-17), on 2 machines"
function changeText(change: Change, kind: 'regressed' | 'fixed'): string {
  const on = change.machines === 1 ? 'on one machine' : `on ${change.machines} machines`;
  const from = change.from ?? 'an earlier kernel';
  const to = change.to ?? 'a newer kernel';
  return kind === 'regressed'
    ? `Worked on ${from}, not working since ${to} (${dateText(change.since)}), ${on}.`
    : `Didn't work on ${from}, works since ${to} (${dateText(change.since)}), ${on}.`;
}

async function load(id: string): Promise<Live | null> {
  try {
    const response = await fetch(`/api/models/${id}`);
    return response.ok ? ((await response.json()) as Live) : null;
  } catch {
    return null;
  }
}

const Pill = (props: { state: State }) => <span class={`${PILL} ${TONE[TONES[props.state]]}`}>{LABEL[props.state]}</span>;

export default function Results(props: { model: string; rows: Row[]; built: Owners | null }) {
  const [live, setLive] = createSignal<Live | null>(null);
  const [failed, setFailed] = createSignal(false);
  onMount(async () => {
    const data = await load(props.model);
    setLive(data);
    setFailed(!data);
  });

  const check = (id: string): OwnerCheck | undefined => (live()?.owners ?? props.built)?.checks[id];
  const known = (row: Row): Standing | null => standing(row.finding, check(row.id));
  // A lead from another distro or the device tree's author, for a part nobody has tested on Omarchy
  const lead = (row: Row) => !known(row) && row.finding && fromElsewhere(row.finding) && ['works', 'partial', 'broken'].includes(row.finding.state);
  const lacks = (row: Row) => known(row)?.state === 'absent' || (!known(row) && row.finding?.state === 'absent');
  const inState = (...states: State[]) => props.rows.filter((row) => states.includes(known(row)?.state ?? 'untested') && known(row));
  const trouble = () => [...inState('broken'), ...inState('partial')];
  const works = () => inState('works');
  const leads = () => props.rows.filter(lead);
  const lacking = () => props.rows.filter(lacks);
  // A part few machines of this kind have isn't asked for until something is known about it
  const untested = () => props.rows.filter((row) => !known(row) && !lead(row) && !lacks(row) && (row.expected || row.finding));
  const shown = (id: string | null) => Boolean(id) && [...trouble(), ...works(), ...leads()].some((row) => row.id === id);

  const notesFor = (id: string) => live()?.notes?.filter((note) => note.check === id) ?? [];
  // A fix belongs to a check when it names it, or when it measured a change on it
  const checksOf = (fix: Fix) => [fix.check, ...(fix.changes ?? []).map((change) => change.check)];
  const fixesFor = (id: string) => live()?.fixes.filter((fix) => checksOf(fix).includes(id)) ?? [];
  const otherNotes = () => live()?.notes?.filter((note) => !shown(note.check)) ?? [];
  const otherFixes = () => live()?.fixes.filter((fix) => !checksOf(fix).some(shown)) ?? [];
  const measured = (fix: Fix, id: string) => {
    const change = fix.changes?.find((c) => c.check === id);
    return change ? ` The test measured ${LABEL[change.from.state].toLowerCase()} before it and ${LABEL[change.to.state].toLowerCase()} after.` : '';
  };
  // What a computer ran that isn't Omarchy's is a lead once computers disagree on a part, and noise before
  const disagree = (row: Row) => new Set(resultsNow(row.finding, check(row.id)).map((r) => r.state)).size > 1;

  // The line that says the most. Where a part fails that is what the failing computer saw, and where it works, what is written up about it
  const line = (row: Row): string => {
    const here = resultsNow(row.finding, check(row.id));
    const state = known(row)?.state;
    // That the maker lists a part says nothing once someone has tested it
    const written = (row.finding?.state !== 'untested' && row.finding?.note) || '';
    if (lead(row) || !here.length) return written;
    const said = here.filter((r) => state === 'works' || stateOf(r) !== 'works').map((r) => (r.needs ? needsText(r.needs) : r.note || r.evidence || '')).find(Boolean) ?? '';
    return state === 'works' && row.finding && !fromElsewhere(row.finding) ? written || said : said || (row.finding && !fromElsewhere(row.finding) ? written : '');
  };
  const count = (row: Row): string => {
    const standing = known(row);
    if (standing?.from === 'tests') return countText(standing);
    if (row.finding?.basis === 'maker-spec') return "Maker's description";
    return row.finding?.checked ? `Reported ${dateText(row.finding.checked)}` : 'Reported';
  };
  // A note that says less than the tests do is shown beside them, since a test can miss a limit someone wrote down
  const limited = (row: Row) => known(row)?.state === 'works' && known(row)?.from === 'tests' && row.finding && !fromElsewhere(row.finding) && ['partial', 'broken'].includes(row.finding.state);

  const noteLine = (note: Note) => (
    <li class="flex flex-wrap items-baseline gap-2">
      <span class={`${PILL} ${TONE[note.kind === 'problem' ? (note.status === 'solved' ? 'good' : 'wanted') : note.kind === 'workaround' ? 'close' : 'muted']}`}>{note.kind === 'problem' && note.status === 'solved' ? 'Solved' : (KIND[note.kind] ?? note.kind)}</span>
      <a class={LINK} href={`/note?id=${note.id}`}>{note.title}</a>
      <span class="text-xs text-zinc-450">
        {[dateText(note.created), note.kernel, note.replies ? `${note.replies} ${note.replies === 1 ? 'answer' : 'answers'}` : '', note.logs.length ? `${note.logs.length} ${note.logs.length === 1 ? 'log' : 'logs'}` : ''].filter(Boolean).join(' · ')}
      </span>
    </li>
  );
  const fixLine = (fix: Fix, id?: string) => (
    <li>Fix: <a class={LINK} href={fix.url}>{fix.note ?? fix.url}</a>{id ? <span class="text-emerald-300/90">{measured(fix, id)}</span> : <span class="text-xs text-zinc-450"> {dateText(fix.created)}</span>}</li>
  );

  const written = (finding: Finding) => (
    <>
      <Show when={finding.quote}>
        <blockquote class="border-l-2 border-zinc-700 pl-3">
          <span class="text-xs text-zinc-450">The source says{finding.under ? `, under “${finding.under}”` : ''}: </span>“{finding.quote}”
        </blockquote>
      </Show>
      <p class="text-xs text-zinc-450">
        {(fromElsewhere(finding) ? `Reported ${FROM[finding.basis!]}` : finding.basis === 'maker-spec' ? "From the maker's description" : finding.source ? 'Reported on Omarchy' : "The Omarchy ARM team's own note")
          + (finding.where ? `, ${finding.where}` : finding.version ? `, on ${finding.version}` : '') + (finding.checked ? `, ${dateText(finding.checked)}` : '')}
        <Show when={finding.source}>{(href) => <>{' · '}<a class={LINK} href={href()}>source</a></>}</Show>
      </p>
    </>
  );

  const list = (rows: () => Row[]): JSX.Element => (
    <div class="mt-3 divide-y divide-zinc-800 overflow-hidden rounded-xl bg-zinc-900 ring-1 ring-zinc-800">
      <For each={rows()}>
        {(row) => {
          const state = () => (known(row)?.state ?? row.finding?.state ?? 'untested') as State;
          return (
            <details class="group/check" data-check={row.id} data-state={state()}>
              <summary class="grid cursor-pointer list-none grid-cols-[0.5rem_1fr_auto] items-start gap-x-3 gap-y-0.5 px-4 py-2.5 text-sm hover:bg-zinc-800/50 sm:grid-cols-[0.5rem_12rem_1fr_auto] [&::-webkit-details-marker]:hidden">
                <span class={`mt-1.5 h-2 w-2 rounded-full ${lead(row) ? `ring-1 ring-inset ${RING[state()]}` : DOT[state()]}`} aria-hidden="true" />
                <span class="font-medium text-zinc-100">{row.title}</span>
                <span class="col-span-2 col-start-2 row-start-2 line-clamp-2 text-zinc-400 [overflow-wrap:anywhere] group-open/check:line-clamp-none sm:col-span-1 sm:col-start-3 sm:row-start-1">{line(row)}</span>
                <span class="col-start-3 row-start-1 flex flex-col items-end gap-1 pt-0.5 text-xs text-zinc-450 sm:col-start-4">
                  <span class="whitespace-nowrap">{lead(row) ? `${LABEL[state()]} ${row.finding!.basis === 'tree-author' ? 'for its author' : 'elsewhere'}` : count(row)}</span>
                  <Show when={limited(row)}><span class={`${PILL} ${TONE.close}`}>With limits</span></Show>
                  <Show when={check(row.id)?.regressed}><span class={`${PILL} ${TONE.wanted}`}>Regressed</span></Show>
                  <Show when={notesFor(row.id).length}><span class={`${PILL} ${TONE.muted}`}>{notesFor(row.id).length} {notesFor(row.id).length === 1 ? 'note' : 'notes'}</span></Show>
                </span>
              </summary>
              <div class="space-y-3 border-t border-zinc-800 bg-zinc-950/40 px-4 py-3 text-sm text-zinc-400">
                <Show when={row.finding && row.finding.state !== 'untested' ? row.finding : null}>
                  {(finding) => (
                    <>
                      <Show when={finding().note && finding().note !== line(row)}><p>{finding().note}</p></Show>
                      {written(finding())}
                    </>
                  )}
                </Show>
                <Show when={check(row.id)?.regressed}>{(change) => <p class="text-rose-300">{changeText(change(), 'regressed')}</p>}</Show>
                <Show when={check(row.id)?.fixed}>{(change) => <p class="text-emerald-300">{changeText(change(), 'fixed')}</p>}</Show>
                <Show when={resultsHere(check(row.id)).length}>
                  <ul class="space-y-1.5">
                    <For each={resultsHere(check(row.id))}>
                      {(r) => (
                        <li class="flex flex-wrap items-baseline gap-2">
                          <Pill state={r.state} />
                          <span class="text-xs text-zinc-450">{[HOW[r.how] ?? r.how, r.kernel, dateText(r.created)].filter(Boolean).join(' · ')}</span>
                          <Show when={r.note}><span>{r.note}</span></Show>
                          <Show when={r.evidence}><code class="rounded bg-zinc-800 px-1 py-0.5 text-xs text-zinc-300 [overflow-wrap:anywhere]">{r.evidence}</code></Show>
                          <Show when={outdated(r, row.finding)}>{(why) => <p class="basis-full text-xs text-zinc-450" data-outdated>{why()} It doesn't count here.</p>}</Show>
                          <Show when={r.needs}>{(need) => <p class="basis-full text-xs text-amber-200/90" data-needs>{needsText(need())}</p>}</Show>
                          <Show when={disagree(row) && setupText(r.setup)}>{(text) => <p class="basis-full text-xs text-zinc-450" data-setup>{text()}</p>}</Show>
                        </li>
                      )}
                    </For>
                  </ul>
                </Show>
                <Show when={notesFor(row.id).length}><ul class="space-y-1.5"><For each={notesFor(row.id)}>{noteLine}</For></ul></Show>
                <Show when={fixesFor(row.id).length}><ul class="space-y-1"><For each={fixesFor(row.id)}>{(fix) => fixLine(fix, row.id)}</For></ul></Show>
                <p class="text-xs"><a class={LINK} href={`/docs/checks/#${row.id}`}>What this check means</a></p>
              </div>
            </details>
          );
        }}
      </For>
    </div>
  );
  const names = (rows: () => Row[]) => (
    <For each={rows()}>
      {(row, i) => <>{i() > 0 ? ', ' : ''}<a class="hover:text-zinc-100 hover:underline" href={`/docs/checks/#${row.id}`} data-tip={row.finding?.note || undefined}>{row.title}</a></>}
    </For>
  );
  const total = (rows: () => Row[]) => <span class="font-normal text-zinc-450"> {rows().length}</span>;

  return (
    <div class="mt-10 space-y-10" data-results>
      <Show when={trouble().length}>
        <section data-group="trouble">
          <h2 class={HEADING}>What doesn't fully work{total(trouble)}</h2>
          {list(trouble)}
        </section>
      </Show>
      <Show when={works().length}>
        <section data-group="works">
          <h2 class={HEADING}>What works{total(works)}</h2>
          {list(works)}
        </section>
      </Show>
      <Show when={leads().length}>
        <section data-group="leads">
          <h2 class={HEADING}>Reported elsewhere{total(leads)}</h2>
          <p class="mt-1 text-sm">From another distro or whoever wrote the device tree. Not tested on Omarchy yet.</p>
          {list(leads)}
        </section>
      </Show>
      <Show when={otherNotes().length || otherFixes().length}>
        <section data-group="notes">
          <h2 class={HEADING}>Notes from owners</h2>
          <ul class="mt-3 space-y-1.5 text-sm">
            <For each={otherNotes()}>{noteLine}</For>
            <For each={otherFixes()}>{(fix) => fixLine(fix)}</For>
          </ul>
        </section>
      </Show>
      <div class="space-y-2 text-sm text-zinc-450">
        {/* Where nothing is known at all, the box at the top has said so */}
        <Show when={(trouble().length || works().length || leads().length) && untested().length}><p data-group="untested">Not tested yet: {names(untested)}.</p></Show>
        <Show when={lacking().length}><p data-group="absent">Not on this model: {names(lacking)}.</p></Show>
        <Show when={failed()}><p>Newer results than this page was built with couldn't be loaded.</p></Show>
      </div>
    </div>
  );
}
