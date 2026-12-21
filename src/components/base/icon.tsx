const symbols = {
  tasks: 'M3 4h7v6H3zM14 14h7v6h-7zM6.5 10v7h7.5M14 7h7m-3-3 3 3-3 3',
  ask: 'M20 12a8 8 0 0 1-8 8H4l1.8-3A8 8 0 1 1 20 12ZM8.5 12h.1m3.4 0h.1m3.4 0h.1',
  graph:
    'M9 5a3 3 0 1 0 6 0 3 3 0 1 0-6 0M2 18a3 3 0 1 0 6 0 3 3 0 1 0-6 0M16 18a3 3 0 1 0 6 0 3 3 0 1 0-6 0M11 8l-5 7m7-7 5 7M8 18h8',
  data: 'M3 6a9 3.5 0 1 0 18 0 9 3.5 0 1 0-18 0M3 6v12c0 5 18 5 18 0V6M3 12c0 5 18 5 18 0',
  chart: 'M3 3v18h18M7 16v-4m5 4V5m5 11V9',
  help: 'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M9 9a3 3 0 1 1 5 2.2c-1.4 1-2 1.5-2 2.8m0 3h.01',
  close: 'm6 6 12 12M6 18 18 6',
  arrow: 'm9 6 6 6-6 6',
  send: 'M4 12h16m-6-6 6 6-6 6',
  import: 'M4 16v4h16v-4M12 16V3M7 8l5-5 5 5',
  export: 'M4 16v4h16v-4M12 3v12M7 10l5 5 5-5',
  search: 'M3 10a7 7 0 1 0 14 0 7 7 0 1 0-14 0m12 5 6 6',
  link: 'M5 5h6m-6 0v14h14v-6m-9 1L20 4m-7 0h7v7',
  key: 'M8 14a6 6 0 1 1 3 3l-3 3H4v-4zM15 8h.1',
  file: 'M5 3h9l5 5v13H5zM14 3v6h5M9 13h6m-6 4h4',
  menu: 'M4 6h16M4 12h16M4 18h16',
  check: 'm5 12 4 4L19 6',
  layers: 'm2 8 10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5',
}
export function Icon({ name, size = 18 }: { name: keyof typeof symbols; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={symbols[name]} />
    </svg>
  )
}
