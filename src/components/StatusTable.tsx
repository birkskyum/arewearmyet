/** @jsxImportSource solid-js */
// The model table. TanStack Table does the sorting, filtering and per-option counts. Each column
// header carries its own sort button and filter menu, and the view lives in the page address so
// a filtered table can be shared.
import { For, Show, createEffect, createSignal, on, onCleanup, onMount, untrack } from 'solid-js';
import {
  columnFacetingFeature,
  columnFilteringFeature,
  createColumnHelper,
  createFacetedRowModel,
  createFacetedUniqueValues,
  createFilteredRowModel,
  createSortedRowModel,
  createTable,
  rowSortingFeature,
  sortFn_alphanumeric,
  tableFeatures,
  type ColumnFiltersState,
  type SortingState,
} from '@tanstack/solid-table';
import { PILL, TONE, type Tone } from '../lib/tones';
import { board } from '../lib/board';
import type { CellData, TableRow } from '../lib/rows';
import ExportButton from './ExportButton';
import { MODE_EVENT, readMode, setMode, type Mode } from '../lib/mode';
import { SEARCH_EVENT, type SearchAsked } from '../lib/search';
import { useChosenChip } from '../lib/chip-choice';
import type { Section } from '../lib/chips';

type Option = { key: string; label: string; tone?: Tone };
type Column = { id: string; header: string; question: string; options?: Option[] };
// A set of status columns the table can switch to, like what Omarchy ships or what's upstream
// `sort` names the column a view opens sorted by, when nothing else is sorting, and `then` the one that orders its ties,
// `hidden` holds columns a view sorts by and doesn't show, like how much of a model was seen,
// and `compact` leaves the booting notes and variants out of the model column
type View = { id: string; label: string; question: string; columns: Column[]; hidden?: Column[]; sort?: string; then?: string; compact?: boolean };
// The order a view opens in
const opening = (view: View): SortingState => (view.sort ? [{ id: view.sort, desc: false }, ...(view.then ? [{ id: view.then, desc: false }] : [])] : []);
type Props = {
  family: keyof typeof board.tables;
  // One set of status columns, or several views to switch between, the first one shown by default
  columns?: Column[];
  views?: View[];
  // Filter choices for the Model column, by chip generation
  chips: Option[];
  // The page's section the table is in, whose buttons can choose one chip for it
  section: Section;
  // The chips of this table those buttons choose, when it holds more than one
  pageChips?: string[];
  // Prefix for this table's address parameters. Leave it out to keep the view out of the address
  urlPrefix?: string;
  // The spreadsheet download's file name (without date and extension) and sheet name
  exportName: string;
  exportTitle: string;
};

const features = tableFeatures({
  columnFilteringFeature,
  rowSortingFeature,
  columnFacetingFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  facetedRowModel: createFacetedRowModel(),
  facetedUniqueValues: createFacetedUniqueValues(),
  sortFns: { alphanumeric: sortFn_alphanumeric },
});

type Row = { original: TableRow; getValue: (id: string) => unknown };
// A row passes when its value is one of the ticked choices
const inSet = (row: Row, id: string, value: unknown) => !Array.isArray(value) || value.length === 0 || value.includes(row.getValue(id));
// The search box matches a row that has every word of it, in any part of its text or as a full product number that starts with one of its series
const bySearch = (row: Row, _id: string, value: unknown) =>
  typeof value !== 'string' || !value || value.toLowerCase().split(' ').every((word) => row.original.search.includes(word) || row.original.prefixes.some((prefix) => word.startsWith(prefix)));
// The search as the filter holds it and the address shows it, which is as typed, with single spaces and none at the ends
const normalized = (text: string) => text.trim().split(/\s+/).join(' ');
const byRank = (a: Row, b: Row, id: string) => (a.original.cells[id]?.rank ?? Infinity) - (b.original.cells[id]?.rank ?? Infinity);
// A status cell as the table shows it
const cellText = (cell: CellData | undefined) => (!cell ? null : 'text' in cell ? cell.text || null : ('full' in cell && cell.full) || cell.label);

const DOT = {
  good: ['bg-emerald-400', 'ring-1 ring-inset ring-emerald-400/80'],
  close: ['bg-amber-400', 'ring-1 ring-inset ring-amber-400/80'],
  wanted: ['bg-rose-400', 'ring-1 ring-inset ring-rose-400/80'],
} as const;

const VARIANT_TONE = { good: 'text-emerald-400', close: 'text-amber-400', wanted: 'text-rose-400', muted: 'text-zinc-450' };
const ICON_BUTTON = 'inline-flex items-center gap-0.5 rounded px-1 py-0.5 text-zinc-450 hover:bg-zinc-800 hover:text-zinc-100';

// The parts past booting as a row of dots. A dot is filled when seen on Omarchy, outlined when known from
// elsewhere, faint when nobody knows, and a dash when the model lacks the part
function Dots(props: { cell: Extract<CellData, { dots: unknown }>; column: string; open?: () => void }) {
  const dots = (
    <span class="inline-flex items-center gap-1">
      <For each={props.cell.dots}>
        {(dot) =>
          dot.tone === 'absent' ? (
            <span class="h-px w-2.5 bg-zinc-600" />
          ) : (
            <span class={`h-2.5 w-2.5 rounded-full ${dot.tone === 'none' ? 'bg-zinc-800' : DOT[dot.tone][dot.solid ? 0 : 1]}`} />
          )
        }
      </For>
    </span>
  );
  return props.open ? (
    <button type="button" class="rounded py-1 hover:brightness-125" data-tip={props.cell.title} data-tip-title={props.column} aria-label={props.cell.label} onClick={props.open} data-open-hardware>
      {dots}
    </button>
  ) : (
    <span data-tip={props.cell.title} data-tip-title={props.column} aria-label={props.cell.label}>
      {dots}
    </span>
  );
}

function Pill(props: { cell: CellData; column: string }) {
  const cell = props.cell;
  if ('dots' in cell) return <Dots cell={cell} column={props.column} />;
  if ('text' in cell) {
    return (
      <span data-tip={cell.title} data-tip-title={cell.title ? props.column : undefined} class={`text-xs ${cell.muted ? 'text-zinc-450' : 'text-zinc-300'}`}>
        {cell.text}
      </span>
    );
  }
  const classes = `${PILL} ${TONE[cell.tone]}`;
  return cell.href ? (
    <a href={cell.href} data-tip={cell.title} data-tip-title={props.column} class={`${classes} hover:brightness-125`}>
      {cell.label}
    </a>
  ) : (
    <span data-tip={cell.title} data-tip-title={props.column} class={classes}>
      {cell.label}
    </span>
  );
}

// The address's word for Bring-up while every table there shows its first view
const BRING_UP = 'bring-up';
// How many rows a long table shows before its Show all button
const CAP = 10;

export default function StatusTable(props: Props) {
  const data = board.tables[props.family];
  const views: View[] = props.views ?? [{ id: 'default', label: '', question: '', columns: props.columns ?? [] }];
  // The page-wide switch picks between Hardware and Bring-up for every table at once. Within Bring-up
  // a table has views of its own (what Omarchy ships, what is upstream), switched from its toolbar.
  // The page is built in Hardware, the mode it opens in
  const booting = views.filter((v) => v.id !== 'hardware');
  const hardware = views.find((v) => v.id === 'hardware');
  const [viewId, setViewId] = createSignal(booting[0].id);
  const [mode, followMode] = createSignal<Mode>(hardware ? 'hardware' : 'booting');
  const view = () => (mode() === 'hardware' && hardware) || booting.find((v) => v.id === viewId()) || booting[0];
  const statusColumns = () => view().columns;
  // Every view's columns exist in the table, so a view switch keeps sorting and counting in one place
  const allColumns = [...new Map(views.flatMap((v) => [...v.columns, ...(v.hidden ?? [])]).map((column) => [column.id, column])).values()];
  const helper = createColumnHelper<typeof features, TableRow>();
  const columns = helper.columns([
    helper.accessor('vendor', { id: 'brand', header: 'Brand', sortFn: 'alphanumeric', filterFn: inSet }),
    helper.accessor('name', { id: 'model', header: 'Model', sortFn: 'alphanumeric' }),
    helper.accessor('generation', { id: 'chip', filterFn: inSet }),
    // Status columns filter and count by state, and sort best first by rank
    ...allColumns.map((column) => helper.accessor((row) => row.cells[column.id]?.key ?? '', { id: column.id, header: column.header, filterFn: inSet, sortFn: byRank, sortDescFirst: false })),
    helper.accessor('search', { id: 'q', filterFn: bySearch }),
  ]);

  // The page is built in Hardware, in the order that view opens in, so the rows a long table shows first are the ones it keeps
  const [sorting, setSorting] = createSignal<SortingState>(hardware ? opening(hardware) : []);
  const [filters, setFilters] = createSignal<ColumnFiltersState>([]);
  const table = createTable({
    features,
    columns,
    data,
    state: {
      get sorting() {
        return sorting();
      },
      get columnFilters() {
        return filters();
      },
    },
    onSortingChange: setSorting,
    onColumnFiltersChange: setFilters,
  });

  const brands = [...new Set(data.map((row) => row.vendor))].sort().map((vendor) => ({ key: vendor, label: vendor }));
  // Every header, with what it sorts by and which column and choices its filter menu uses
  const fixedHeaders = [
    { id: 'brand', header: 'Brand', question: 'Who makes it', filterColumn: 'brand', options: brands as Option[] },
    { id: 'model', header: 'Model', question: 'The model and its variants', filterColumn: props.chips.length ? 'chip' : undefined, options: props.chips },
  ];
  const headerFor = (column: Column) => ({ ...column, filterColumn: column.options ? column.id : undefined });
  const headers = () => [...fixedHeaders, ...statusColumns().map(headerFor)];

  const selected = (id: string) => (filters().find((filter) => filter.id === id)?.value as string[] | undefined) ?? [];
  const setSelected = (id: string, keys: string[]) => setFilters((current) => [...current.filter((filter) => filter.id !== id), ...(keys.length ? [{ id, value: keys }] : [])]);
  const toggle = (id: string, key: string) => setSelected(id, selected(id).includes(key) ? selected(id).filter((k) => k !== key) : [...selected(id), key]);
  const query = () => (filters().find((filter) => filter.id === 'q')?.value as string | undefined) ?? '';
  const setQuery = (value: string) => setFilters((current) => [...current.filter((filter) => filter.id !== 'q'), ...(value ? [{ id: 'q', value }] : [])]);
  // The search box keeps the text as typed, so a space at the end stays while the next word is typed
  const [typed, setTyped] = createSignal('');
  createEffect(() => {
    if (normalized(untrack(typed)) !== query()) setTyped(query());
  });
  const counts = (id: string) => table.getColumn(id)?.getFacetedUniqueValues() ?? new Map<unknown, number>();
  const shown = () => table.getRowModel().rows.length;
  // A long table shows its first rows and a button for the rest while nothing is searched or filtered and no chip is
  // chosen for the section, so every section fits in a few screens. A search or filter looks through every row
  const [expanded, setExpanded] = createSignal(false);
  const chosenChip = useChosenChip(props.section);
  const capped = () => !expanded() && filters().length === 0 && chosenChip() === 'all' && data.length > CAP + 2;
  const rows = () => (capped() ? table.getRowModel().rows.slice(0, CAP) : table.getRowModel().rows);
  // The spreadsheet holds the rows the table shows, in its order, with the labels it shows
  const exportHeader = () => ['Brand', 'Model', 'Details', ...statusColumns().map((column) => column.header), 'Variants', 'Notes', 'Link'];
  const exportRows = () =>
    table.getRowModel().rows.map(({ original: model }) => [
      model.vendor,
      model.name,
      model.subtitle || null,
      ...statusColumns().map((column) => cellText(model.cells[column.id])),
      model.variants.map((variant) => `${variant.text} (${variant.state})`).join(', ') || null,
      model.notes,
      model.href,
    ]);
  const filtering = () => filters().length > 0;
  // The active filters as the bar above the table names them, by the column and each ticked choice with its pill
  const filterLabel: Record<string, string> = { brand: 'Brand', chip: 'Chip' };
  const activeFilters = () =>
    filters()
      .filter((filter) => filter.id !== 'q')
      .map((filter) => {
        const header = headers().find((h) => h.filterColumn === filter.id);
        const keys = (filter.value as string[]) ?? [];
        const options = (header?.options ?? []) as Option[];
        return {
          id: filter.id,
          column: filterLabel[filter.id] ?? header?.header ?? filter.id,
          choices: keys.map((key) => options.find((option) => option.key === key) ?? { key, label: key }),
        };
      });

  // Switching views drops the filters and sorting on columns the new view doesn't have
  const settle = (next: View) => {
    const kept = new Set(['brand', 'chip', 'q', ...[...next.columns, ...(next.hidden ?? [])].map((column) => column.id)]);
    setFilters((current) => current.filter((filter) => kept.has(filter.id)));
    // The order the old view opened in gives way to the new one's, and an order someone chose stays where it can
    setSorting((current) => (current.length && JSON.stringify(current) === JSON.stringify(opening(view())) ? opening(next) : current.filter((sort) => kept.has(sort.id) || sort.id === 'model')));
  };
  const switchView = (id: string) => {
    settle(booting.find((v) => v.id === id) ?? booting[0]);
    setViewId(id);
    openSorted();
  };
  // The page-wide switch was flipped, here or by another table's row of dots
  const heardMode = () => {
    const next = readMode();
    if (next === mode()) return;
    settle((next === 'hardware' && hardware) || booting.find((v) => v.id === viewId()) || booting[0]);
    followMode(next);
    openSorted();
  };
  // A view that names a column to open sorted by gets that order while nothing else sorts
  const openSorted = () => {
    if (sorting().length === 0) setSorting(opening(view()));
  };
  // A page section marked data-views shows the legend of the view in use
  let root!: HTMLDivElement;
  onMount(() => createEffect(() => root.closest('[data-views]')?.setAttribute('data-view', view().id)));
  onMount(() => {
    heardMode();
    addEventListener(MODE_EVENT, heardMode);
    onCleanup(() => removeEventListener(MODE_EVENT, heardMode));
  });
  // A link on the page asked for a search in this table, like a model's cell in the bars at the top
  const heardSearch = (event: Event) => {
    const asked = (event as CustomEvent<SearchAsked>).detail;
    if (asked.prefix !== (props.urlPrefix ?? '')) return;
    event.preventDefault();
    setQuery(normalized(asked.query));
    root.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  onMount(() => {
    addEventListener(SEARCH_EVENT, heardSearch);
    onCleanup(() => removeEventListener(SEARCH_EVENT, heardSearch));
  });

  // The wrapper keeps the table out of sight while the address still has to be applied (ViewState.astro).
  // This runs after the address was read below, since effects registered on mount run in order
  const reveal = () => root.closest('[data-views]')?.removeAttribute('data-pending');

  // An open menu stays under its filter button when the page scrolls or resizes, or the columns
  // change width after filtering. It closes once the button is off screen
  const follow = () => {
    for (const menu of document.querySelectorAll<HTMLElement>('[data-filter-menu]:popover-open')) {
      const rect = document.querySelector(`[popovertarget="${menu.id}"]`)!.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > innerHeight) {
        menu.hidePopover();
      } else {
        menu.style.top = `${rect.bottom + 6}px`;
        menu.style.left = `${Math.max(8, Math.min(rect.left, innerWidth - 272))}px`;
      }
    }
  };
  onMount(() => {
    addEventListener('scroll', follow, { passive: true });
    addEventListener('resize', follow);
    onCleanup(() => {
      removeEventListener('scroll', follow);
      removeEventListener('resize', follow);
    });
    createEffect(() => {
      filters();
      requestAnimationFrame(follow);
    });
  });

  // Read the view from the address once, then keep this table's part of the address in step
  onMount(() => {
    if (props.urlPrefix === undefined) return reveal();
    const prefix = props.urlPrefix;
    const ids = [...fixedHeaders, ...allColumns.map(headerFor)].map((header) => header.filterColumn).filter(Boolean) as string[];
    const params = new URLSearchParams(location.search);
    const fromAddress = params.get(prefix + 'view');
    if (fromAddress && booting.some((v) => v.id === fromAddress)) setViewId(fromAddress);
    setFilters([
      ...ids.filter((id) => params.get(prefix + id)).map((id) => ({ id, value: params.get(prefix + id)!.split(',') })),
      ...(params.get(prefix + 'q') ? [{ id: 'q', value: normalized(params.get(prefix + 'q')!) }] : []),
    ]);
    const sort = params.get(prefix + 'sort');
    if (sort) setSorting([{ id: sort.replace(/^-/, ''), desc: sort.startsWith('-') }]);
    openSorted();
    // A chip of this table chosen for its section shows its rows only, and choosing another clears that again. The first
    // run leaves a chip filter from the address alone, as the section may not have a chip yet
    if (props.pageChips) {
      let first = true;
      createEffect(on(chosenChip, (chip) => {
        if (props.pageChips!.includes(chip)) setSelected('chip', [chip]);
        else if (!first) setSelected('chip', []);
        first = false;
      }));
    }
    createEffect(() => {
      const next = new URLSearchParams(location.search);
      for (const key of [...ids, 'q', 'sort', 'view']) next.delete(prefix + key);
      // Hardware is what the page opens in, so it needs no word in the address. Bring-up is written
      // once, by the table without a prefix, as view=bring-up, or as the view this table shows within it
      if (hardware && mode() === 'booting') {
        if (viewId() !== booting[0].id) next.set(prefix + 'view', viewId());
        else if (prefix === '') next.set('view', BRING_UP);
      } else if (!hardware && viewId() !== booting[0].id) next.set(prefix + 'view', viewId());
      for (const filter of filters()) next.set(prefix + filter.id, Array.isArray(filter.value) ? filter.value.join(',') : String(filter.value));
      // The order a view opens in by itself stays out of the address
      const [first] = sorting();
      if (first && !(first.id === view().sort && !first.desc)) next.set(prefix + 'sort', `${first.desc ? '-' : ''}${first.id}`);
      const search = next.toString().replace(/%2C/g, ',');
      history.replaceState(null, '', `${location.pathname}${search ? `?${search}` : ''}${location.hash}`);
    });
    reveal();
  });

  return (
    <div ref={root} data-table>
      {/* relative, so below the lg width the model number pop-up opens from the toolbar's left edge and stays on the screen */}
      <div class="relative flex flex-wrap items-center gap-3">
        <Show when={booting.length > 1 && view() !== hardware}>
          <div class="inline-flex rounded-lg bg-zinc-900 p-0.5 ring-1 ring-zinc-700" role="tablist" aria-label="View">
            <For each={booting}>
              {(v) => (
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewId() === v.id}
                  onClick={() => switchView(v.id)}
                  data-tip={v.question}
                  data-tip-title={v.label}
                  data-view-button={v.id}
                  class={`rounded-md px-3 py-1 text-sm font-medium ${viewId() === v.id ? 'bg-zinc-100 text-zinc-900' : 'text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100'}`}
                >
                  {v.label}
                </button>
              )}
            </For>
          </div>
        </Show>
        <input
          type="search"
          placeholder="Search by name or model number"
          value={typed()}
          onInput={(event) => {
            setTyped(event.currentTarget.value);
            setQuery(normalized(event.currentTarget.value));
          }}
          class="w-72 max-w-full rounded-md bg-zinc-900 px-3 py-1.5 text-sm text-zinc-100 ring-1 ring-zinc-700 placeholder:text-zinc-450 focus:outline-none focus:ring-zinc-400"
        />
        <details class="text-sm text-zinc-450 lg:relative">
          <summary class="cursor-pointer list-none hover:text-zinc-300">Where's my model number?</summary>
          <div class="absolute left-0 z-20 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-md bg-zinc-900 p-3 text-zinc-300 shadow-lg ring-1 ring-zinc-700">
            <p>It's on the sticker underneath. In Windows, open System Information and look at System Model and System SKU. On Linux, run</p>
            <pre class="mt-2 overflow-x-auto rounded bg-zinc-950 p-2 text-xs">{"cat /sys/class/dmi/id/product_name\ncat /sys/class/dmi/id/product_sku"}</pre>
            <p class="mt-2">A full number like <span class="whitespace-nowrap">83ED0049US</span> or <span class="whitespace-nowrap">14-fe0013dx</span> finds its series.</p>
          </div>
        </details>
        <span class="text-sm text-zinc-450">Filter and sort from the column headers.</span>
        <span class={`ml-auto text-sm tabular-nums ${filtering() ? 'font-medium text-sky-300' : 'text-zinc-450'}`} data-count>
          {shown()} of {data.length}
        </span>
        <ExportButton name={props.exportName} title={props.exportTitle} header={exportHeader()} rows={exportRows()} />
      </div>

      {/* The bar names the column filters. The search shows in its own box, so it gets no pill here */}
      <Show when={activeFilters().length > 0}>
        <div class="mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-sky-400/10 px-3 py-2 text-sm ring-1 ring-sky-400/40" data-active-filters>
          <span class="font-medium text-sky-200">
            Showing {shown()} of {data.length}, filtered by
          </span>
          <For each={activeFilters()}>
            {(filter) => (
              <span class="inline-flex items-center gap-1.5 rounded-md bg-zinc-900 py-0.5 pl-2 pr-1 ring-1 ring-zinc-700">
                <span class="text-xs text-zinc-400">{filter.column}</span>
                <For each={filter.choices.filter((choice) => choice.tone)}>{(choice) => <span class={`${PILL} ${TONE[choice.tone!]}`}>{choice.label}</span>}</For>
                <Show when={filter.choices.some((choice) => !choice.tone)}>
                  <span class="text-zinc-200">{filter.choices.filter((choice) => !choice.tone).map((choice) => choice.label).join(', ')}</span>
                </Show>
                <button type="button" aria-label={`Remove the ${filter.column} filter`} class="rounded px-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100" onClick={() => setSelected(filter.id, [])} data-remove-filter={filter.id}>
                  ×
                </button>
              </span>
            )}
          </For>
          <button type="button" onClick={() => setFilters([])} class="ml-auto rounded-md px-2.5 py-1 text-sm text-sky-100 ring-1 ring-sky-400/50 hover:bg-sky-400/20" data-clear>
            Clear all
          </button>
        </div>
      </Show>

      {/* Below the xl width a row is a card, with the model on top, then each status under its column's name.
          The header row stays, wrapped, since sorting and filtering are done from it. */}
      <div class="mt-4 overflow-x-auto rounded-xl ring-1 ring-zinc-800">
        <table class="w-full text-left text-sm max-xl:block">
          <thead class="bg-zinc-900 text-xs uppercase tracking-wide text-zinc-400 max-xl:block">
            <tr class="max-xl:flex max-xl:flex-wrap max-xl:px-1">
              <For each={headers()}>
                {(header) => {
                  const direction = () => (sorting()[0]?.id === header.id ? (sorting()[0].desc ? 'desc' : 'asc') : null);
                  const menuId = `${props.urlPrefix || 'table-'}filter-${header.id}`;
                  let button!: HTMLButtonElement;
                  // The menu sits in the top layer, so place it under its button by hand
                  const place = (menu: HTMLElement, event: Event) => {
                    if ((event as ToggleEvent).newState !== 'open') return;
                    const rect = button.getBoundingClientRect();
                    menu.style.top = `${rect.bottom + 6}px`;
                    menu.style.left = `${Math.max(8, Math.min(rect.left, innerWidth - 272))}px`;
                  };
                  return (
                    <th class={`${header.id === 'brand' ? 'px-4 py-3 font-medium max-xl:px-3 max-xl:py-2' : 'px-3 py-3 font-medium max-xl:py-2 xl:max-2xl:px-2'} ${header.filterColumn && selected(header.filterColumn).length ? 'bg-sky-400/10 text-sky-200' : ''}`} data-tip={header.question} data-tip-title={header.header} aria-sort={direction() === 'asc' ? 'ascending' : direction() === 'desc' ? 'descending' : 'none'}>
                      <span class="inline-flex items-center gap-1">
                        <button type="button" class="inline-flex items-center gap-1 uppercase tracking-wide hover:text-zinc-100" onClick={table.getColumn(header.id)!.getToggleSortingHandler()} data-sort={header.id}>
                          {header.header}
                          <span class={direction() ? 'text-zinc-200' : 'text-zinc-450'} aria-hidden="true">
                            {direction() === 'asc' ? '↑' : direction() === 'desc' ? '↓' : '↕'}
                          </span>
                        </button>
                        <Show when={header.filterColumn}>
                          <button
                            type="button"
                            ref={button}
                            {...{ popovertarget: menuId }}
                            aria-label={`Filter ${header.header}`}
                            class={`${ICON_BUTTON} ${selected(header.filterColumn!).length ? 'text-sky-300' : ''}`}
                            data-filter-button={header.filterColumn}
                          >
                            <svg class="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                              <path d="M2.5 4.25A.75.75 0 0 1 3.25 3.5h13.5a.75.75 0 0 1 .58 1.22L12 11.3v4.45a.75.75 0 0 1-.42.67l-2.5 1.25A.75.75 0 0 1 8 17v-5.7L2.67 4.72a.75.75 0 0 1-.17-.47Z" />
                            </svg>
                            <Show when={selected(header.filterColumn!).length}>
                              <span class="text-[10px] tabular-nums">{selected(header.filterColumn!).length}</span>
                            </Show>
                          </button>
                          <div
                            id={menuId}
                            {...{ popover: 'auto' }}
                            data-filter-menu={header.filterColumn}
                            ref={(menu: HTMLElement) => menu.addEventListener('beforetoggle', (event) => place(menu, event))}
                            class="fixed m-0 w-64 rounded-lg bg-zinc-900 p-3 text-sm font-normal normal-case tracking-normal text-zinc-200 shadow-2xl ring-1 ring-zinc-700"
                          >
                            <div class="mb-2 flex items-center justify-between text-xs text-zinc-400">
                              <span>Show only</span>
                              <Show when={selected(header.filterColumn!).length}>
                                <button type="button" class="hover:text-zinc-100" onClick={() => setSelected(header.filterColumn!, [])}>
                                  Clear
                                </button>
                              </Show>
                            </div>
                            <ul class="space-y-1">
                              <For each={header.options}>
                                {(option) => {
                                  const count = () => counts(header.filterColumn!).get(option.key) ?? 0;
                                  return (
                                    <li>
                                      <label class={`flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 hover:bg-zinc-800 ${count() === 0 && !selected(header.filterColumn!).includes(option.key) ? 'opacity-40' : ''}`}>
                                        <input
                                          type="checkbox"
                                          class="accent-zinc-200"
                                          checked={selected(header.filterColumn!).includes(option.key)}
                                          onChange={() => toggle(header.filterColumn!, option.key)}
                                          data-option={option.key}
                                        />
                                        {option.tone ? <span class={`${PILL} ${TONE[option.tone]}`}>{option.label}</span> : <span>{option.label}</span>}
                                        <span class="ml-auto text-xs tabular-nums text-zinc-450">{count()}</span>
                                      </label>
                                    </li>
                                  );
                                }}
                              </For>
                            </ul>
                          </div>
                        </Show>
                      </span>
                    </th>
                  );
                }}
              </For>
            </tr>
          </thead>
          <tbody class="divide-y divide-zinc-800 max-xl:block">
            <For each={rows()}>
              {(row) => {
                const model = row.original;
                // The whole row opens the model's page, as its name does. A link or button inside the row
                // keeps its own target, and selecting text opens nothing
                const page = model.href?.startsWith('/') ? model.href : null;
                const openPage = (event: MouseEvent) => {
                  if (!page || event.defaultPrevented || (event.target as Element).closest('a, button')) return;
                  if (event.type === 'auxclick' ? event.button !== 1 : getSelection()?.toString()) return;
                  if (event.type === 'auxclick' || event.metaKey || event.ctrlKey) open(page, '_blank');
                  else location.assign(page);
                };
                return (
                  <tr onClick={openPage} onAuxClick={openPage} classList={{ 'cursor-pointer': Boolean(page) }} class="align-top hover:bg-zinc-900/60 max-xl:grid max-xl:grid-cols-2 max-xl:gap-x-4 max-xl:gap-y-3 max-xl:px-4 max-xl:py-4 sm:max-xl:grid-cols-3 md:max-xl:grid-cols-4 lg:max-xl:grid-cols-6" data-row data-chip={model.generation} data-outcome={model.outcome}>
                    <td class="whitespace-nowrap px-4 py-3 text-zinc-300 max-xl:col-span-full max-xl:-mb-2.5 max-xl:p-0 max-xl:text-xs max-xl:uppercase max-xl:tracking-wide max-xl:text-zinc-450">{model.vendor}</td>
                    <td class="px-3 py-3 max-xl:col-span-full max-xl:p-0">
                      <div class="font-medium text-zinc-100">
                        {model.href ? (
                          <a href={model.href} class="hover:underline hover:decoration-zinc-500 hover:underline-offset-2">
                            {model.name}
                          </a>
                        ) : (
                          model.name
                        )}
                        <Show when={model.announced}>
                          <span data-tip={model.announced!} class={`ml-1.5 align-middle ${PILL} ${TONE.info}`}>
                            Announced
                          </span>
                        </Show>
                      </div>
                      <div class="mt-0.5 text-xs text-zinc-450">{model.subtitle}</div>
                      <Show when={model.variants.length > 0 && !view().compact}>
                        <ul class="mt-1.5 space-y-0.5 text-xs text-zinc-400">
                          <For each={model.variants}>
                            {(variant) => (
                              <li>
                                {variant.text} <span class={VARIANT_TONE[variant.tone]}>{variant.state}</span>
                              </li>
                            )}
                          </For>
                        </ul>
                      </Show>
                      <Show when={(model.notes || model.discussion) && !view().compact}>
                        <p class="mt-1.5 text-xs text-zinc-450 xl:max-w-xs">
                          {model.notes}
                          <Show when={model.discussion}>
                            {' '}
                            <a href={model.discussion!} class="text-zinc-300 underline decoration-zinc-600 underline-offset-2 hover:text-zinc-100">
                              Owner guide
                            </a>
                          </Show>
                        </p>
                      </Show>
                    </td>
                    <For each={statusColumns()}>
                      {(column) => (
                        <td class="px-3 py-3 max-xl:p-0 xl:max-2xl:px-2">
                          <span class="mb-1 block text-xs text-zinc-450 xl:hidden">{column.header}</span>
                          {'dots' in model.cells[column.id] && hardware ? (
                            <Dots cell={model.cells[column.id] as Extract<CellData, { dots: unknown }>} column={column.header} open={() => setMode('hardware')} />
                          ) : (
                            <Pill cell={model.cells[column.id]} column={column.header} />
                          )}
                        </td>
                      )}
                    </For>
                  </tr>
                );
              }}
            </For>
          </tbody>
        </table>
      </div>
      <Show when={shown() === 0}>
        <p class="mt-4 text-sm text-zinc-450">No models match.</p>
      </Show>
      <Show when={capped()}>
        <button type="button" onClick={() => setExpanded(true)} class="mt-3 w-full rounded-lg py-2.5 text-sm font-medium text-zinc-300 ring-1 ring-zinc-700 hover:bg-zinc-800 hover:text-zinc-100" data-show-all>
          Show all {shown()}
        </button>
      </Show>
    </div>
  );
}
