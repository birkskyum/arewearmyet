import status from '../data/status.json';
import { TONE, type Tone } from './tones';

export { TONE, type Tone };
export type Model = (typeof status.models)[number];
export type NvidiaModel = (typeof status.nvidia)[number];

// A label as the legend shows it. Cells reuse its text as their hover title and sort by rank
type State = { label: string; tone: Tone; meaning: string };
type Channel = 'stable' | 'rc' | 'edge';
// `full` is the cell in words, for the spreadsheet, where the table shows only a mark
export type Cell = State & { key: string; title: string; href?: string; rank: number; full?: string };

const kernel = status.omarchy.kernelBase.replace(/^v/, '');
const channelKernel = (name: string) => status.omarchy.channels.find((c) => c.name === name)?.kernel ?? '';

const STATES = {
  // Whether it boots. Either an owner reached the desktop, or the pieces are shipped and nobody has confirmed it.
  // The shipped pieces don't say whether the installed system lights its disk password prompt, which takes the
  // model's screen drivers in the early boot image. A dark prompt still takes the password, so such a model boots,
  // and the label stays an invitation to try. The desktop is where an owner's agent can start on the rest
  // The channel that has the pieces is in the hover text, since a first version of a device tree can be in
  // stable while the fixes to it are on edge only, and "Stable" in the cell read as "stable is enough"
  bootable: {
    boots: { label: 'Boots', tone: 'good', meaning: `An owner reached the Omarchy desktop on it, with the device tree and hardware IDs Omarchy ships. Not every feature has to work yet.` },
    should: { label: 'Should boot', tone: 'good-seen', meaning: `Omarchy ships its device tree and hardware IDs, so the install image picks the tree by itself. No owner has confirmed that it boots yet. On some models the screen stays dark at the disk password prompt after installing, and the password can still be typed there. The install guide says how.` },
    works: { label: 'Boots by hand', tone: 'good', meaning: `An owner booted into the Omarchy desktop, with a device tree or hardware IDs Omarchy doesn't ship yet.` },
    workaround: { label: 'Workaround', tone: 'close', meaning: `An owner reached the Omarchy desktop on the current release with a workaround, such as typing the disk password while the screen is dark. The notes say which.` },
    problems: { label: 'Problems', tone: 'wanted', meaning: `An owner tried the current release and couldn't get to the Omarchy desktop.` },
    pr: { label: 'After PRs', tone: 'close', meaning: 'Open pull requests on omarchy-pkgs add the device tree or hardware IDs it still lacks.' },
    carry: { label: 'Not carried', tone: 'close', meaning: `Its device tree and hardware IDs exist, in a newer Linux, a posted patch, systemd or sent in here, but Omarchy doesn't carry them yet.` },
    'needs-ids': { label: 'Needs IDs', tone: 'wanted', meaning: `Nobody has sent its hardware IDs yet, so the install image can't pick its device tree by itself.` },
    'needs-deviceTree': { label: 'Needs a tree', tone: 'wanted', meaning: `Nobody has written its device tree yet, so Linux can't start on it.` },
  },
  deviceTree: {
    released: { label: 'Linux 6.x', tone: 'good', meaning: 'In Linux since that release.' },
    next: { label: 'linux-next', tone: 'close', meaning: 'Accepted, and coming in the next Linux release.' },
    posted: { label: 'Kernel patch', tone: 'close', meaning: 'Sent to the Linux kernel mailing list as a patch, not accepted yet.' },
    'out-of-tree': { label: 'Out of tree', tone: 'close', meaning: 'One exists outside Linux, in Omarchy\'s kernel, Ubuntu\'s kernel or a community repository, but it hasn\'t been sent there yet.' },
    wanted: { label: 'Wanted', tone: 'wanted', meaning: `Doesn't exist yet.` },
  },
  ids: {
    listed: { label: 'systemd 2xx', tone: 'good', meaning: `In systemd's list since that release, so an install image recognises the model.` },
    ubuntu: { label: 'In Ubuntu', tone: 'close', meaning: `In the list of Ubuntu's stubble, which systemd copies its list from in batches. Not in systemd yet.` },
    posted: { label: 'Stubble PR', tone: 'close', meaning: `A pull request adding its hardware IDs is open on Ubuntu's stubble, which systemd copies its list from in batches.` },
    collected: { label: 'Collected', tone: 'close', meaning: `Its hardware IDs have been sent in, and still have to go to Ubuntu's stubble, which systemd copies its list from.` },
    mismatch: { label: 'Mismatch', tone: 'close', meaning: `systemd's entry names a different device tree than the kernel's, so it never matches.` },
    wanted: { label: 'Wanted', tone: 'wanted', meaning: `Not in systemd's list yet.` },
  },
  // The Omarchy view, which is what Omarchy's packages ship, by the most stable channel that has it
  omarchyTree: {
    stable: { label: '✓ Stable', tone: 'good', meaning: `Omarchy's stable kernel ships it (linux-omarchy ${channelKernel('stable')}). Later fixes to it can still be on edge only.` },
    rc: { label: '✓ RC', tone: 'good', meaning: `Omarchy's RC kernel ships it (linux-omarchy ${channelKernel('rc')}), the one the current install image has. Later fixes to it can still be on edge only.` },
    edge: { label: '✓ Edge only', tone: 'good', meaning: `Omarchy's edge kernel ships it (linux-omarchy ${channelKernel('edge')}), the one the nightly image has. Stable and RC don't have it yet.` },
    pr: { label: 'Open PR', tone: 'close', meaning: `An open pull request on omarchy-pkgs adds it to Omarchy's kernel.` },
    elsewhere: { label: 'Not carried', tone: 'close', meaning: `One exists, in a newer Linux, a posted patch or out of tree, but Omarchy's kernel doesn't carry it yet. Whoever wrote it had the machine, unless its notes say otherwise.` },
    wanted: { label: 'Wanted', tone: 'wanted', meaning: `Doesn't exist yet. An ACPI dump is what one gets written from.` },
  },
  machine: {
    team: { label: 'Omarchy team', tone: 'good', meaning: 'Someone on the Omarchy team has one and tries changes on it.' },
    omarchy: { label: 'Omarchy community', tone: 'good', meaning: `An Omarchy user has one. They ran hw-test on it, reported on an Omarchy release, sent a hardware report or its hardware IDs, or work on it in an Omarchy discussion.` },
    linux: { label: 'Linux community', tone: 'muted', meaning: `Someone in the wider Linux community has one. Its tree is in Linux or a posted patch, an owner keeps one in their own repository, or its tables are in aarch64-laptops.` },
    nobody: { label: 'Nobody yet', tone: 'wanted', meaning: `Nobody we know has one, since there's no device tree, ACPI dump or owner report for it. An owner's hardware report is the first step.` },
  },
  omarchyIds: {
    stable: { label: '✓ Stable', tone: 'good', meaning: `Omarchy's stable channel recognises it and picks its device tree, through systemd's list or the IDs Omarchy's kernel adds. Later fixes to it can still be on edge only.` },
    rc: { label: '✓ RC', tone: 'good', meaning: `Omarchy's RC channel recognises it and picks its device tree, through systemd's list or the IDs Omarchy's kernel adds. Later fixes to it can still be on edge only.` },
    edge: { label: '✓ Edge only', tone: 'good', meaning: `Omarchy's edge channel recognises it and picks its device tree, through systemd's list or the IDs Omarchy's kernel adds. Stable and RC don't have it yet.` },
    pr: { label: 'Open PR', tone: 'close', meaning: `An open pull request on omarchy-pkgs adds its hardware IDs to Omarchy's kernel.` },
    elsewhere: { label: 'Not carried', tone: 'close', meaning: `Its hardware IDs exist, in a newer systemd, Ubuntu's stubble or sent in here, but Omarchy doesn't carry them yet.` },
    mismatch: { label: 'Mismatch', tone: 'close', meaning: `systemd's entry names a different device tree than the kernel's, so it never matches.` },
    wanted: { label: 'Wanted', tone: 'wanted', meaning: `Nobody has sent its hardware IDs yet.` },
  },
  omarchyFirmware: {
    stable: { label: '✓ Stable', tone: 'good', meaning: `Every file its device tree loads is in Omarchy's stable packages, from linux-firmware or the maker's own package. Later fixes to it can still be on edge only.` },
    rc: { label: '✓ RC', tone: 'good', meaning: `Every file its device tree loads is in Omarchy's RC packages, from linux-firmware or the maker's own package. Later fixes to it can still be on edge only.` },
    edge: { label: '✓ Edge only', tone: 'good', meaning: `Every file its device tree loads is in Omarchy's edge packages, from linux-firmware or the maker's own package. Stable and RC don't have it yet.` },
    pr: { label: 'Open PR', tone: 'close', meaning: `An open pull request on omarchy-pkgs packages the maker's files.` },
    partial: { label: 'Partly', tone: 'close', meaning: `Omarchy's packages have some of the files its device tree loads. The installer copies the rest from Windows.` },
    download: { label: 'Not packaged', tone: 'close', meaning: `The maker's driver download has it, but Omarchy doesn't package it yet. Until then the installer copies it from Windows.` },
    windows: { label: 'From Windows', tone: 'close', meaning: `Omarchy's installer copies it from the laptop's own Windows. Nobody has found it in a maker's download yet.` },
  },
  // The upstream view of firmware, which is linux-firmware on its own
  upstreamFirmware: {
    released: { label: 'Released', tone: 'good', meaning: `Every file its device tree loads is in linux-firmware's newest release (${status.firmwareRelease}).` },
    'next-release': { label: 'Next release', tone: 'close', meaning: 'Merged into linux-firmware, and coming with its next release.' },
    posted: { label: 'MR open', tone: 'close', meaning: 'A merge request with its files is open on linux-firmware, not merged yet.' },
    partial: { label: 'Partly', tone: 'close', meaning: 'linux-firmware has some of the files its device tree loads.' },
    missing: { label: 'Missing', tone: 'wanted', meaning: `linux-firmware doesn't have its files. It takes them only when the maker submits or signs them off.` },
  },
  acpi: {
    report: { label: 'Report', tone: 'good', meaning: `An owner sent a hardware report from Omarchy's report tool, with its ACPI tables, hardware IDs, panels and firmware list.` },
    collected: { label: 'ACPI dump', tone: 'good', meaning: `Its ACPI tables are in the aarch64-laptops collection or this board's copy of a dump not merged there yet, which is enough to write a device tree from. An Omarchy hardware report still adds its hardware IDs, panels and firmware list.` },
    firmware: { label: 'From BIOS', tone: 'close', meaning: `Its ACPI tables were taken out of the maker's BIOS image, which is enough to start a device tree. An owner's dump still adds its hardware IDs, panels, firmware list and the values the firmware fills in at boot.` },
    helps: { label: 'Still useful', tone: 'muted', meaning: `It has a device tree, but a report still gives the hardware IDs for each of its model numbers, the maker's firmware list, its panels and the tables to check the tree against.` },
    wanted: { label: 'Wanted', tone: 'wanted', meaning: 'The first thing to send for a model without a device tree.' },
  },
  // Whether it boots, which is when someone booted this model, or another of its platform
  nvidiaOmarchy: {
    boots: { label: 'Boots', tone: 'good', meaning: `Someone booted into Omarchy on it. Not every feature has to work yet.` },
    should: { label: 'Should boot', tone: 'good-seen', meaning: `Same platform as a model that boots, but nobody has tried this one yet.` },
    problems: { label: 'Problems', tone: 'wanted', meaning: `Someone tried it and couldn't get to the Omarchy desktop.` },
    untested: { label: 'Not tested', tone: 'muted', meaning: 'Nobody has tried Omarchy on it yet.' },
  },
  nvidiaKernel: {
    stable: { label: '✓ Stable', tone: 'good', meaning: `Omarchy's stable kernel carries the patches it needs (linux-omarchy ${channelKernel('stable')}). Later fixes to it can still be on edge only.` },
    rc: { label: '✓ RC', tone: 'good', meaning: `Omarchy's RC kernel carries the patches it needs (linux-omarchy ${channelKernel('rc')}), the one the current install image has. Later fixes to it can still be on edge only.` },
    edge: { label: '✓ Edge only', tone: 'good', meaning: `Omarchy's edge kernel carries the patches it needs (linux-omarchy ${channelKernel('edge')}), the one the nightly image has. Stable and RC don't have it yet.` },
  },
  nvidiaLinux: {
    omarchy: { label: 'Not in Linux yet', tone: 'close', meaning: `Needs patches Linux doesn't have yet. Omarchy's kernel carries them.` },
    mainline: { label: 'Mainline', tone: 'good', meaning: 'Plain Linux supports it.' },
  },
  googlebookOmarchy: {
    works: { label: 'Yes', tone: 'good', meaning: 'An owner booted into Omarchy on it. Not every feature has to work yet.' },
    workaround: { label: 'Workaround', tone: 'close', meaning: 'An owner booted into Omarchy on it with a workaround, which the notes describe.' },
    problems: { label: 'Problems', tone: 'wanted', meaning: `An owner tried it and couldn't get to the Omarchy desktop.` },
    untested: { label: 'Not tested', tone: 'muted', meaning: 'A Linux image starts on it, but nobody has tried Omarchy on it yet.' },
    notyet: { label: 'Not yet', tone: 'wanted', meaning: `Nothing starts on it yet. It needs a device tree and a Linux image for its Android-style bootloader.` },
  },
  bootloader: {
    unlockable: { label: 'Unlockable', tone: 'good', meaning: 'Google lets owners unlock the bootloader to try another system. Unlocking wipes the laptop.' },
    locked: { label: 'Locked', tone: 'wanted', meaning: 'The bootloader only starts the system it shipped with.' },
  },
  linuxImage: {
    boots: { label: 'Starts', tone: 'good', meaning: 'A Linux image starts on it.' },
    none: { label: 'None yet', tone: 'wanted', meaning: 'Nobody has built a Linux image that starts on it yet.' },
  },
  announced: { label: 'Announced', tone: 'info', meaning: 'Announced by the vendor, but not confirmed in shops yet.' },
} satisfies Record<string, Record<string, State> | State>;

export const ANNOUNCED = STATES.announced as State;

type Group = { column: string; question: string; states: State[] };

const ACPI_GROUP: Group = { column: 'Hardware report', question: `The laptop's own hardware tables, hardware IDs, panel and firmware list, from Omarchy's report tool or a dump in aarch64-laptops. A device tree is written from it and checked against it.`, states: Object.values(STATES.acpi) as State[] };
const CHECK = '✓';
const CHANNELS = ['stable', 'rc', 'edge'];
// A piece Omarchy ships shows a check, whichever channel has it. The legend says so once, and the
// states that aren't a channel follow
const shipped = (group: Record<string, State>, what: string): State[] => [
  { label: CHECK, tone: 'good', meaning: `${what} Pointing at it says whether stable, RC or only edge has it. A first version can be in stable while later fixes are still on edge only.` },
  ...Object.entries(group).filter(([key]) => !CHANNELS.includes(key)).map(([, state]) => state),
];
const BOOTABLE_GROUP: Group = { column: 'Bootable', question: `Whether it boots Omarchy, and otherwise what it still needs. A filled label means an owner reached the desktop, an outlined one that nobody has confirmed it yet. Reports from any distro are welcome. Booting needs no firmware, and features like suspend and USB4 come next.`, states: Object.values(STATES.bootable) as State[] };

// The Omarchy view, which is what Omarchy's packages ship today
export const OMARCHY_LEGEND: Group[] = [
  BOOTABLE_GROUP,
  ACPI_GROUP,
  { column: 'Device tree', question: `The description of the hardware that Linux needs for each model, in Omarchy's kernel.`, states: shipped(STATES.omarchyTree, `Omarchy's kernel ships it.`) },
  { column: 'Hardware IDs', question: `How Omarchy's install image recognises the model and picks its device tree.`, states: shipped(STATES.omarchyIds, `Omarchy recognises it and picks its device tree.`) },
  { column: 'Firmware', question: `Signed files for its audio, sensor and graphics chips, in Omarchy's packages. Booting doesn't need them, but without them there's no sound, battery status, USB-C display, sensors or graphics acceleration.`, states: shipped(STATES.omarchyFirmware, `Every file its device tree loads is in Omarchy's packages.`) },
  { column: 'Who has one', question: 'Who we know has the machine and can try changes on it.', states: Object.values(STATES.machine) as State[] },
];

// The upstream view, which is what Linux, systemd and linux-firmware have and every distro gets
export const UPSTREAM_LEGEND: Group[] = [
  { column: 'Linux', question: 'Its device tree in Linux itself.', states: Object.values(STATES.deviceTree) as State[] },
  { column: 'systemd', question: `Its hardware IDs in systemd's list, which boot images pick the device tree from.`, states: Object.values(STATES.ids) as State[] },
  { column: 'linux-firmware', question: 'Its firmware files in linux-firmware.', states: Object.values(STATES.upstreamFirmware) as State[] },
];

// The Omarchy view, which is what Omarchy's packages ship for it and what owners reached
export const GOOGLEBOOK_OMARCHY_LEGEND: Group[] = [
  { column: 'Bootloader', question: 'Whether its Android-style bootloader lets owners start another system.', states: Object.values(STATES.bootloader) as State[] },
  { column: 'Device tree', question: `The description of the hardware that Linux needs, in Omarchy's kernel, the same work as for the other Snapdragon laptops.`, states: shipped(STATES.omarchyTree, `Omarchy's kernel ships it.`) },
  { column: 'Linux image', question: 'Whether a Linux image starts on it, the step before Omarchy can.', states: Object.values(STATES.linuxImage) as State[] },
  { column: 'Bootable', question: 'Has an owner reached the desktop on it? Tested on Omarchy so far.', states: Object.values(STATES.googlebookOmarchy) as State[] },
];

// Chromebooks get the same columns, with ChromeOS's bootloader, which starts another system in developer mode
export const CHROMEBOOK_OMARCHY_LEGEND: Group[] = GOOGLEBOOK_OMARCHY_LEGEND.map((group, i) =>
  i === 0 ? { ...group, question: `Whether ChromeOS's bootloader lets owners start another system. Developer mode does, and turning it on wipes the laptop.` }
    : i === 1 ? { ...group, question: `The description of the hardware that Linux needs, in Omarchy's kernel.` } : group,
);

// The upstream view, which is its device tree in Linux itself
export const GOOGLEBOOK_UPSTREAM_LEGEND: Group[] = [
  { column: 'Linux', question: 'Its device tree in Linux itself.', states: Object.values(STATES.deviceTree) as State[] },
];

// The Omarchy view, which is Omarchy's kernel and whether it boots
export const NVIDIA_OMARCHY_LEGEND: Group[] = [
  { column: 'Kernel', question: `Omarchy's kernel with the patches it needs.`, states: shipped(STATES.nvidiaKernel, `Omarchy's kernel carries the patches it needs.`) },
  { column: 'Bootable', question: `Whether it boots Omarchy. A filled label means someone reached the desktop on it, an outlined one that another model of the same platform boots and nobody has tried this one. Reports from any distro are welcome.`, states: Object.values(STATES.nvidiaOmarchy) as State[] },
];

// The upstream view, which is what Linux itself has and every distro gets
export const NVIDIA_UPSTREAM_LEGEND: Group[] = [
  { column: 'Linux', question: `Whether plain Linux runs it, or it needs patches Linux doesn't have yet.`, states: Object.values(STATES.nvidiaLinux) as State[] },
];

// Ranks sort best first, by a state's position in its group, or a release number within "done"
const cell = (group: Record<string, State>, key: string, extra: { label?: string; tone?: Tone; title?: string; href?: string; rank?: number; full?: string } = {}): Cell => {
  const state = group[key];
  return { ...state, key, label: extra.label ?? state.label, tone: extra.tone ?? state.tone, title: extra.title ?? state.meaning, href: extra.href, rank: extra.rank ?? 1000 + Object.keys(group).indexOf(key), full: extra.full };
};
// A piece Omarchy ships gets a check in the cell, and the channel that has it in the hover text and the spreadsheet
const CHANNEL_WORD: Record<string, string> = { stable: 'stable', rc: 'RC', edge: 'edge only' };
const check = (group: Record<string, State>, channel: string, title?: string): Cell => cell(group, channel, { label: CHECK, title, full: `Yes (${CHANNEL_WORD[channel] ?? channel})` });
// Which channel has the pieces a model boots with, said after whether it boots
const SINCE: Record<string, string> = {
  stable: `Omarchy's stable channel has them. Later fixes can still be on edge only.`,
  rc: `Omarchy's RC channel, the current install image, has them. Later fixes can still be on edge only.`,
  edge: `Only Omarchy's edge channel, the nightly image, has them so far.`,
};
const release = (tag: string) => tag.replace(/^v/, '');
const releaseRank = (tag: string) => {
  const [major, minor] = release(tag).split('.').map(Number);
  return major * 100 + (minor || 0);
};
const reportNotes = (reports: { note: string; variant?: string }[]) => reports.map((r) => (r.variant ? `(${r.variant}) ${r.note}` : r.note)).join(' ');

/** Whether Omarchy's edge install image starts the model by itself, which takes the model's device tree and the hardware IDs that pick it. */
export function edgeStarts(model: Model): boolean {
  const carried = (channel: string | null | undefined) => channel === 'stable' || channel === 'rc' || channel === 'edge';
  return carried(model.omarchy?.deviceTree) && carried(model.omarchy?.ids);
}

type Report = { state: string; note: string; checked?: string; from?: string; distro?: string; variant?: string };
/** A report made from a computer's checks (scripts/starts.ts), so of one that has Omarchy running. */
export const fromChecks = (report: Report): boolean => report.from === 'hw-test' || report.from === 'findings';
/** Whether the only problem reported is an installer that failed, on a model an owner runs Omarchy on. */
export function onlyInstallerFails(model: Model): boolean {
  const problems = (model.reports as Report[]).filter((report) => report.state === 'problems');
  return problems.length > 0 && problems.every(fromChecks);
}

export function bootableCell(model: Model): Cell {
  // With the pieces shipped, the cell says whether an owner confirmed it, and the hover text which channel has them
  const channel = CHANNELS.includes(model.bootable) ? model.bootable : null;
  const key = (channel ? (model.outcome === 'works' ? 'boots' : 'should') : model.bootable) as keyof typeof STATES.bootable;
  const installer = key === 'problems' && onlyInstallerFails(model);
  const meaning = installer ? 'An owner has Omarchy running on it, and the install image failed there.' : STATES.bootable[key].meaning;
  const notes = ['works', 'workaround', 'problems'].includes(model.outcome) ? reportNotes(model.reports) : '';
  // Each piece it still needs, and the pull request that adds it
  const pulls = { deviceTree: model.omarchy.deviceTreePull, ids: model.omarchy.idsPull };
  const pull = key === 'pr' ? (['deviceTree', 'ids'] as const).map((piece) => (model.pieces[piece] === 'pr' ? pulls[piece] : null)).find(Boolean) : null;
  return cell(STATES.bootable, key, {
    label: installer ? 'Installer fails' : undefined,
    title: [meaning, channel ? SINCE[channel] : '', notes, pull ? `#${pull.number} (${pull.title}).` : ''].filter(Boolean).join(' '),
    href: pull?.url,
    full: channel ? `${STATES.bootable[key].label} (${CHANNEL_WORD[channel]})` : undefined,
  });
}

export function deviceTreeCell(model: Model): Cell {
  const { deviceTree, firstRelease, devicetreePosted, devicetreeOutOfTree, devicetreeArchive } = model.upstream;
  if (deviceTree === 'released') return { ...cell(STATES.deviceTree, 'released', { label: `Linux ${release(firstRelease!)}`, title: `In Linux since ${release(firstRelease!)}.`, rank: releaseRank(firstRelease!) }), key: `linux-${release(firstRelease!)}` };
  // The copy in device-trees/ names the original and has the files
  if (deviceTree === 'posted') return cell(STATES.deviceTree, 'posted', { href: devicetreeArchive ?? devicetreePosted ?? undefined });
  if (deviceTree === 'out-of-tree') return cell(STATES.deviceTree, 'out-of-tree', { href: devicetreeArchive ?? devicetreeOutOfTree ?? undefined });
  return cell(STATES.deviceTree, deviceTree === 'next' ? 'next' : 'wanted');
}

export function idsCell(model: Model): Cell {
  if (model.upstream.ids === 'listed') {
    const first = model.variants.flatMap((variant) => variant.ids).filter((entry) => entry.matches).map((entry) => entry.firstRelease).filter(Boolean).sort()[0];
    const listed = cell(STATES.ids, 'listed', {
      label: first ? `systemd ${release(first)}` : 'systemd main',
      title: first ? `In systemd's list since ${release(first)}, so an install image recognises the model.` : `In systemd's development branch, coming in its next release.`,
      rank: first ? Number(release(first)) : 999,
    });
    return { ...listed, key: first ? `systemd-${release(first)}` : 'systemd-main' };
  }
  if (model.upstream.ids === 'ubuntu' || model.upstream.ids === 'posted') return cell(STATES.ids, model.upstream.ids, { href: model.upstream.idsStubble ?? undefined });
  if (model.upstream.ids === 'collected') return cell(STATES.ids, 'collected', { href: model.upstream.idsCollected ?? undefined });
  return cell(STATES.ids, model.upstream.ids === 'mismatch' ? 'mismatch' : 'wanted');
}

// "#2037 (Add OEM firmware packages)." after a state's meaning, for cells that link to a pull request
const pullTitle = (meaning: string, pull: { number: number; title: string } | null) => (pull ? `${meaning} #${pull.number} (${pull.title}).` : meaning);

export function omarchyTreeCell(model: Model): Cell {
  const { deviceTree, deviceTreePull } = model.omarchy;
  if (deviceTree) return check(STATES.omarchyTree, deviceTree);
  if (deviceTreePull) return cell(STATES.omarchyTree, 'pr', { href: deviceTreePull.url, title: pullTitle(STATES.omarchyTree.pr.meaning, deviceTreePull) });
  if (model.upstream.deviceTree === 'missing') return cell(STATES.omarchyTree, 'wanted');
  return cell(STATES.omarchyTree, 'elsewhere', { href: deviceTreeCell(model).href });
}

export function omarchyIdsCell(model: Model): Cell {
  const { ids, idsPull } = model.omarchy;
  if (ids) return check(STATES.omarchyIds, ids);
  if (idsPull) return cell(STATES.omarchyIds, 'pr', { href: idsPull.url, title: pullTitle(STATES.omarchyIds.pr.meaning, idsPull) });
  if (model.upstream.ids === 'mismatch') return cell(STATES.omarchyIds, 'mismatch');
  if (model.upstream.ids === 'missing') return cell(STATES.omarchyIds, 'wanted');
  return cell(STATES.omarchyIds, 'elsewhere', { href: idsCell(model).href });
}

export function omarchyFirmwareCell(model: Model): Cell {
  const { firmware, firmwareChannel, firmwarePackages, firmwarePull } = model.omarchy;
  if (firmwareChannel) return check(STATES.omarchyFirmware, firmwareChannel, `${STATES.omarchyFirmware[firmwareChannel as Channel].meaning} The packages are ${firmwarePackages.join(', ')}.`);
  if (firmware === 'pr') return cell(STATES.omarchyFirmware, 'pr', { href: firmwarePull?.url, title: pullTitle(STATES.omarchyFirmware.pr.meaning, firmwarePull) });
  if (firmware === 'download') return cell(STATES.omarchyFirmware, 'download', { href: model.upstream.firmwareDownload ?? undefined });
  return cell(STATES.omarchyFirmware, firmware === 'partial' ? 'partial' : 'windows');
}

export function upstreamFirmwareCell(model: Model): Cell {
  const key = model.upstream.firmwareUpstream as keyof typeof STATES.upstreamFirmware;
  const missing = model.upstream.firmwareUpstreamMissing;
  const detail = key === 'next-release' ? ` The release after ${status.firmwareRelease} adds ${missing.join(', ')}.` : key === 'partial' ? ` It still lacks ${missing.join(', ')}.` : '';
  return cell(STATES.upstreamFirmware, key, { title: STATES.upstreamFirmware[key].meaning + detail, href: key === 'posted' ? model.upstream.firmwarePosted ?? undefined : undefined });
}

export function machineCell(model: Model): Cell {
  return cell(STATES.machine, model.machine);
}

export function acpiCell(model: Model): Cell {
  if (model.upstream.acpi === 'collected') {
    const report = model.upstream.acpiUrls.find((url) => url.includes('/omarchy-hardware-reports/'));
    return report ? cell(STATES.acpi, 'report', { href: report }) : cell(STATES.acpi, 'collected', { href: model.upstream.acpiUrls[0] });
  }
  if (model.upstream.acpi === 'firmware') return cell(STATES.acpi, 'firmware', { href: model.upstream.acpiUrls[0] });
  // Until one is collected, the cell links to how to make a report
  const href = '/docs/help#windows';
  if (model.upstream.deviceTree === 'missing') return cell(STATES.acpi, 'wanted', { href });
  // Grey once every piece exists, amber while the hardware IDs a report gives are still missing
  if (model.pieces.ids !== 'none') return cell(STATES.acpi, 'helps', { href });
  return cell(STATES.acpi, 'helps', { tone: 'close', href, title: `It has a device tree but no hardware IDs yet, and a report gives them for each of its model numbers, along with the maker's firmware list, its panels and the tables to check the tree against.` });
}

export function googlebookOmarchyCell(model: Model): Cell {
  const reported = model.reports.some((r) => r.state === 'problems') ? 'problems' : model.reports.some((r) => r.state === 'workaround') ? 'workaround' : model.reports.some((r) => r.state === 'works') ? 'works' : model.linuxImage === 'boots' ? 'untested' : 'notyet';
  const meaning = reported === 'notyet' && model.boot === 'depthcharge'
    ? 'Nothing starts on it yet. It needs a Linux image for ChromeOS\'s bootloader.'
    : STATES.googlebookOmarchy[reported].meaning;
  const notes = reportNotes(model.reports);
  return cell(STATES.googlebookOmarchy, reported, { title: notes ? `${meaning} ${notes}` : meaning });
}

export function bootloaderCell(model: Model): Cell {
  return cell(STATES.bootloader, model.bootloader ?? 'locked');
}

export function linuxImageCell(model: Model): Cell {
  return cell(STATES.linuxImage, model.linuxImage ?? 'none');
}

export function nvidiaOmarchyCell(model: NvidiaModel): Cell {
  if (model.omarchy === 'works' || model.omarchy === 'expected') {
    const channel = model.kernel ?? 'edge';
    const key = model.omarchy === 'works' ? 'boots' : 'should';
    const since = channel === 'edge' ? `Only Omarchy's edge channel, the nightly image, boots it so far.` : `Omarchy's ${CHANNEL_WORD[channel]} channel boots it.`;
    return cell(STATES.nvidiaOmarchy, key, { title: `${STATES.nvidiaOmarchy[key].meaning} ${since}`, full: `${STATES.nvidiaOmarchy[key].label} (${CHANNEL_WORD[channel]})` });
  }
  return cell(STATES.nvidiaOmarchy, model.omarchy === 'problems' ? 'problems' : 'untested');
}

export function nvidiaKernelCell(model: NvidiaModel): Cell {
  return check(STATES.nvidiaKernel, model.kernel ?? 'edge');
}

export function nvidiaLinuxCell(model: NvidiaModel): Cell {
  return cell(STATES.nvidiaLinux, model.linux);
}

export const GENERATION: Record<string, string> = { x1: 'Snapdragon X1', x2: 'Snapdragon X2', '8cx': 'Snapdragon 8cx Gen 3', '8cx-gen1': 'Snapdragon 8cx Gen 1 and 2', '850': 'Snapdragon 850', '835': 'Snapdragon 835', c: 'Snapdragon C', '7c': 'Snapdragon 7c', mt8173: 'MediaTek MT8173', mt8183: 'MediaTek Kompanio 500', mt8186: 'MediaTek Kompanio 520', mt8188: 'MediaTek Kompanio 838', mt8189: 'MediaTek Kompanio 540', mt8192: 'MediaTek Kompanio 820', mt8195: 'MediaTek Kompanio 1200', mt8196: 'MediaTek Kompanio Ultra 910', n1x: 'NVIDIA N1x', gb10: 'NVIDIA GB10' };

// The choices a column header's filter offers, one per state, in legend order. "Linux 6.x" and
// "systemd 2xx" stand for any release, so their filter choices say so.
const options = (group: Record<string, State>, skip?: string) => Object.entries(group).filter(([key]) => key !== skip).map(([key, state]) => ({ key, label: state.label, tone: state.tone }));
// Device trees and hardware IDs offer each release that occurs, oldest first, before their other states
const uefi = status.models.filter((model) => model.boot === 'uefi');
const googlebooks = status.models.filter((model) => model.boot === 'android');
const chromebooks = status.models.filter((model) => model.boot === 'depthcharge');
const releases = (cells: { key: string; label: string; rank: number }[], prefix: string) =>
  [...new Map(cells.filter((c) => c.key.startsWith(prefix)).sort((a, b) => a.rank - b.rank).map((c) => [c.key, { key: c.key, label: c.label, tone: 'good' as Tone }])).values()];
export const FILTERS = {
  bootable: options(STATES.bootable),
  'device-tree': [...releases(uefi.map(deviceTreeCell), 'linux-'), ...options(STATES.deviceTree, 'released')],
  ids: [...releases(uefi.map(idsCell), 'systemd-'), ...options(STATES.ids, 'listed')],
  googlebookOmarchy: options(STATES.googlebookOmarchy),
  googlebookDeviceTree: [...releases(googlebooks.map(deviceTreeCell), 'linux-'), ...options(STATES.deviceTree, 'released')],
  chromebookDeviceTree: [...releases(chromebooks.map(deviceTreeCell), 'linux-'), ...options(STATES.deviceTree, 'released')],
  bootloader: options(STATES.bootloader),
  linuxImage: options(STATES.linuxImage),
  firmware: options(STATES.upstreamFirmware),
  tree: options(STATES.omarchyTree),
  hwids: options(STATES.omarchyIds),
  fw: options(STATES.omarchyFirmware),
  machine: options(STATES.machine),
  acpi: options(STATES.acpi),
  nvidiaOmarchy: options(STATES.nvidiaOmarchy),
  nvidiaLinux: options(STATES.nvidiaLinux),
  nvidiaKernel: options(STATES.nvidiaKernel),
};
