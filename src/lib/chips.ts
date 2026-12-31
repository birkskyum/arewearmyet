// The page's three sections of machines, and the buttons under each one's heading that narrow it to one kind.
// This file goes to the browser, so it stays free of the collected data
export type Section = 'snapdragon' | 'nvidia' | 'google';
// `label` is the full name a button says on hover and to a screen reader, and `short` the words on it
export type ProgressGroup = { key: string; section: Section; label: string; short: string; about?: string };
export const PROGRESS_GROUPS: ProgressGroup[] = [
  { key: 'x1', section: 'snapdragon', label: 'Snapdragon X1', short: 'X1' },
  { key: 'x2', section: 'snapdragon', label: 'Snapdragon X2', short: 'X2' },
  { key: 'older', section: 'snapdragon', label: 'Snapdragon 7c, 8cx, 835 and 850', short: '7c, 8cx, 835 and 850', about: 'The Windows on Arm PCs from before Snapdragon X.' },
  { key: 'c', section: 'snapdragon', label: 'Snapdragon C', short: 'C' },
  { key: 'n1x', section: 'nvidia', label: 'NVIDIA N1x', short: 'N1x' },
  { key: 'gb10', section: 'nvidia', label: 'NVIDIA GB10', short: 'GB10' },
  { key: 'googlebooks', section: 'google', label: 'Googlebooks with Snapdragon', short: 'Googlebooks' },
  { key: 'chromebooks', section: 'google', label: 'Chromebooks', short: 'Chromebooks' },
];
export const groupsOf = (section: Section) => PROGRESS_GROUPS.filter((group) => group.section === section);
export const PROGRESS_PARAM = 'progress';
