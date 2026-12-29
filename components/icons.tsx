import type { ReactNode } from "react";

function Icon({ children, size = 18, width = 1.7 }: { children: ReactNode; size?: number; width?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export const IconStore = () => (
  <Icon>
    <path d="M4 10l1.5-5.5h13L20 10M5.5 10v9.5h13V10M4 10h16M10 19.5v-5h4v5" />
  </Icon>
);
export const IconPin = () => (
  <Icon>
    <path d="M12 21s-6.5-5.6-6.5-10.5a6.5 6.5 0 0113 0C18.5 15.4 12 21 12 21z" />
    <circle cx="12" cy="10.5" r="2.3" />
  </Icon>
);
export const IconPeople = () => (
  <Icon>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5M16 4.8a3.5 3.5 0 010 6.4M18.5 14.9c1.7.8 2.7 2.4 3 5.1" />
  </Icon>
);
export const IconFlow = () => (
  <Icon>
    <path d="M4 6h9M4 12h16M4 18h6" />
    <circle cx="17" cy="6" r="2.2" />
    <circle cx="14" cy="18" r="2.2" />
  </Icon>
);
export const IconTeam = () => (
  <Icon>
    <circle cx="12" cy="8" r="3.5" />
    <path d="M5 20c.7-3.6 3.4-5.5 7-5.5s6.3 1.9 7 5.5" />
  </Icon>
);
export const IconLog = () => (
  <Icon>
    <path d="M6 4h9l3 3v13H6zM9 10h6M9 14h6M9 18h3" />
  </Icon>
);
export const IconUpload = () => (
  <Icon>
    <path d="M12 16V5M8 9l4-4 4 4M5 19h14" />
  </Icon>
);
export const IconLogout = () => (
  <Icon>
    <path d="M10 5H6v14h4M14 8l4 4-4 4M18 12H9" />
  </Icon>
);
export const IconSearch = () => (
  <Icon size={17} width={1.8}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="M16 16l4.5 4.5" />
  </Icon>
);
export const IconPlus = () => (
  <Icon size={17} width={2}>
    <path d="M12 5v14M5 12h14" />
  </Icon>
);
export const IconClose = () => (
  <Icon size={17} width={2}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Icon>
);
export const IconRows = () => (
  <Icon size={16} width={1.9}>
    <path d="M4 6h16M4 12h16M4 18h16" />
  </Icon>
);
export const IconGrid = () => (
  <Icon size={16} width={1.9}>
    <rect x="4" y="4" width="6.5" height="6.5" rx="1.6" />
    <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6" />
    <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6" />
    <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6" />
  </Icon>
);
export const IconDensity = () => (
  <Icon size={16} width={1.8}>
    <path d="M12 3v7M9 7l3 3 3-3M12 21v-7M9 17l3-3 3 3" />
  </Icon>
);
export const IconSun = () => (
  <Icon size={14} width={2}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" />
  </Icon>
);
export const IconMoon = () => (
  <Icon size={14} width={2}>
    <path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z" />
  </Icon>
);
export const IconTrash = () => (
  <Icon size={16} width={1.8}>
    <path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 12.5h9l1-12.5M10 11v5M14 11v5" />
  </Icon>
);
export const IconChevron = () => (
  <Icon size={16} width={2}>
    <path d="M6 9l6 6 6-6" />
  </Icon>
);
