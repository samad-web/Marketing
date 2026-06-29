import type { CSSProperties } from 'react';

const ICON_PATHS: Record<string, string> = {
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z',
  sparkles: 'M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6zM18 14l.8 2.2L21 17l-2.2.8L18 20l-.8-2.2L15 17l2.2-.8z',
  images: 'M4 5h13v10H4zM4 5l4.5 6 3-3 5.5 7M20 9v10H7',
  layers: 'M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5M3 17l9 5 9-5',
  users: 'M16 19v-2a3 3 0 0 0-3-3H5a3 3 0 0 0-3 3v2M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM22 19v-2a3 3 0 0 0-2.2-2.9M16 4.1A3.5 3.5 0 0 1 16 11',
  sheet: 'M5 3h14v18H5zM5 9h14M5 15h14M10 3v18M15 3v18',
  calendar: 'M4 5h16v16H4zM4 9h16M8 3v4M16 3v4',
  cog: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM19.4 13a7.6 7.6 0 0 0 0-2l1.8-1.4-2-3.4-2.1.8a7 7 0 0 0-1.7-1l-.3-2.3h-3.9l-.3 2.3a7 7 0 0 0-1.7 1l-2.1-.8-2 3.4L4.6 11a7.6 7.6 0 0 0 0 2l-1.8 1.4 2 3.4 2.1-.8a7 7 0 0 0 1.7 1l.3 2.3h3.9l.3-2.3a7 7 0 0 0 1.7-1l2.1.8 2-3.4z',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  chevron: 'M9 6l6 6-6 6',
  chevronDown: 'M6 9l6 6 6-6',
  check: 'M4 12l5 5L20 6',
  download: 'M12 3v12M7 11l5 5 5-5M4 21h16',
  bolt: 'M13 2L4 14h7l-1 8 9-12h-7z',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  sun: 'M12 4V2M12 22v-2M4 12H2M22 12h-2M5.6 5.6L4.2 4.2M19.8 19.8l-1.4-1.4M5.6 18.4l-1.4 1.4M19.8 4.2l-1.4 1.4M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9z',
  moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z',
  bell: 'M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0',
  help: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.5 9a2.5 2.5 0 0 1 4.5 1.5c0 1.7-2 2-2 3.5M12 17h.01',
  zap: 'M13 2L4 14h7l-1 8 9-12h-7z',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',
  plus: 'M12 5v14M5 12h14',
  filter: 'M3 5h18l-7 8v5l-4 2v-7z',
  send: 'M22 2L11 13M22 2l-7 20-4-9-9-4z',
  drive: 'M8 3h8l5.5 9.5L17 22H7L2.5 12.5zM8 3l4.5 9.5M16 3l-4.5 9.5M2.5 12.5H12',
  refresh: 'M21 12a9 9 0 1 1-3-6.7M21 4v4h-4',
  folder: 'M3 6h6l2 2h10v11H3z',
  link: 'M10 13a5 5 0 0 0 7 0l2-2a5 5 0 0 0-7-7l-1 1M14 11a5 5 0 0 0-7 0l-2 2a5 5 0 0 0 7 7l1-1',
  x: 'M6 6l12 12M18 6L6 18',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-4.3-4.3',
  archive: 'M3 7h18v4H3zM5 11h14v9H5zM9 15h6',
  arrowRight: 'M5 12h14M13 6l6 6-6 6',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
};

export interface IconProps {
  name: string;
  size?: number;
  sw?: number;
  fill?: boolean;
  style?: CSSProperties;
  className?: string;
}

export function Icon({ name, size = 18, sw = 1.7, fill = false, style, className }: IconProps) {
  const d = ICON_PATHS[name];
  if (!d) return null;
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'}
      stroke={fill ? 'none' : 'currentColor'} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" style={style}>
      <path d={d} />
    </svg>
  );
}
