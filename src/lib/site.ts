// Site-wide constants: navigation and the public links in the footer.

export interface NavItem {
  readonly key: NavKey;
  readonly label: string;
  readonly href: string;
}

export type NavKey = "timeline" | "projects" | "toolbox" | "about" | "journal";

export const NAV: readonly NavItem[] = [
  { key: "timeline", label: "Timeline", href: "/timeline" },
  { key: "projects", label: "Projects", href: "/projects" },
  { key: "toolbox", label: "Toolbox", href: "/toolbox" },
  { key: "about", label: "About", href: "/about" },
  { key: "journal", label: "Journal", href: "/journal" },
];

export const SITE_NAME = "Thanapol Popit";
export const BRAND = "Wan";

export const ELSEWHERE: readonly { readonly label: string; readonly href: string }[] = [
  { label: "GitHub", href: "https://github.com/Saltywan/" },
  { label: "LinkedIn", href: "https://www.linkedin.com/in/thanapol-popit-97883a190/" },
  { label: "Kaggle", href: "https://www.kaggle.com/thanapolpopit" },
];

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Nov 2026": the Bangkok month of an instant, for the footer's "Last patched". */
export function patchedLabel(now: Date): string {
  const bangkok = new Date(now.getTime() + 7 * 3_600_000);
  return `${MONTHS[bangkok.getUTCMonth()] ?? ""} ${bangkok.getUTCFullYear()}`;
}
