import {
  Dumbbell,
  CalendarDays,
  Crosshair,
  Trophy,
  FolderLock,
  Video,
  GraduationCap,
  FilePen,
  Handshake,
  Send,
  Building2,
  Globe,
  PackageCheck,
  Wallet,
  BriefcaseBusiness,
  FileText,
  History,
  IdCard,
  Kanban,
  LayoutDashboard,
  MessagesSquare,
  Route,
  Scale,
  ScanSearch,
  Settings,
  ShieldCheck,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { PRACTICE_PATHS } from "./practice";

/**
 * The ONE place the authenticated navigation is defined. The sidebar, mobile drawer and topbar
 * title all read from here, so a new feature adds a single entry:
 *
 *   { to: "/jobs", label: "Explore Jobs", icon: BriefcaseBusiness }
 *
 * inside the right group (or a new `{ id, label, items }` group). Only list routes that exist
 * in routes/router.tsx.
 */
export type NavItem = {
  /** Route path, e.g. "/history". Also active on nested paths ("/history/…"). */
  to: string;
  /** Sidebar label; also the topbar page title unless `title` is given. */
  label: string;
  icon: LucideIcon;
  /** Topbar title, when it should differ from the label. */
  title?: string;
  /** Extra path prefixes that should mark this item active, e.g. ["/analysis/"]. */
  match?: string[];
};

export type NavGroup = {
  /** Stable id (used for the collapsible group's DOM ids). */
  id: string;
  label: string;
  items: NavItem[];
};

export const NAV: NavGroup[] = [
  {
    id: "overview",
    label: "Overview",
    items: [
      { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { to: "/milestones", label: "Milestones", icon: Trophy },
      { to: "/position", label: "Position AI", icon: Crosshair },
    ],
  },
  {
    id: "profile",
    label: "Profile",
    items: [
      { to: "/profile", label: "My Profile", icon: UserRound },
      { to: "/video-resume", label: "Video resume", icon: Video },
      { to: "/documents", label: "Documents", icon: FolderLock },
    ],
  },
  {
    id: "resume",
    label: "Resume",
    items: [
      { to: "/resumes", label: "Resume builder", icon: FilePen, title: "Resume builder", match: ["/resumes/"] },
      { to: "/analyze", label: "ATS Score Checker", icon: ScanSearch },
      { to: "/history", label: "Analysis history", icon: History, match: ["/analysis/"] },
    ],
  },
  {
    id: "jobs",
    label: "Jobs",
    items: [
      { to: "/jobs", label: "Explore Jobs", icon: BriefcaseBusiness },
      { to: "/apply", label: "Apply hub", icon: Send, title: "Apply from one place" },
      { to: "/network", label: "Recruiter Connect", icon: Handshake },
      { to: "/companies", label: "Companies hiring", icon: Building2 },
      { to: "/salaries", label: "Salary insights", icon: Wallet },
    ],
  },
  {
    id: "career",
    label: "Career tools",
    items: [
      { to: "/tracker", label: "Applications", icon: Kanban, title: "Application tracker" },
      { to: "/kit", label: "Application kit", icon: PackageCheck },
      { to: "/portfolio", label: "Public portfolio", icon: Globe },
      { to: "/interview", label: "Mock interview", icon: MessagesSquare },
      { to: "/roadmap", label: "Skill roadmap", icon: Route },
      { to: "/cover-letter", label: "Cover letter", icon: FileText },
      { to: "/linkedin", label: "LinkedIn optimiser", icon: IdCard },
      { to: "/offers", label: "Compare offers", icon: Scale },
      { to: "/practice", label: "Practice", icon: Dumbbell, title: "Practice", match: PRACTICE_PATHS },
    ],
  },
  {
    id: "connect",
    label: "Connect",
    items: [
      { to: "/community", label: "Community", icon: MessagesSquare },
      { to: "/mentors", label: "Book a mentor", icon: GraduationCap },
      { to: "/events", label: "Events", icon: CalendarDays },
    ],
  },
  {
    id: "account",
    label: "Account",
    items: [
      { to: "/settings", label: "Settings", icon: Settings },
      { to: "/privacy", label: "Your data", icon: ShieldCheck },
    ],
  },
];

/** Topbar titles for routes that are not sidebar entries. */
const EXTRA_TITLES: { prefix: string; title: string }[] = [
  { prefix: "/analysis/", title: "Analysis" },
  { prefix: "/onboarding", title: "Set up your profile" },
  { prefix: "/quests", title: "Quests" },
];

/**
 * `search` (location.search) is only needed for items whose `to` has a query string,
 * e.g. "/quests?track=aptitude": those are active when the path AND every listed param match.
 */
export function isNavItemActive(item: NavItem, pathname: string, search = ""): boolean {
  const [path = item.to, query] = item.to.split("?");
  if (query) {
    if (pathname !== path) return false;
    const want = new URLSearchParams(query);
    const have = new URLSearchParams(search);
    for (const [k, v] of want) if (have.get(k) !== v) return false;
    return true;
  }
  if (pathname === item.to || pathname.startsWith(`${item.to}/`)) return true;
  return item.match?.some((p) => pathname.startsWith(p)) ?? false;
}

export function findNavItem(pathname: string, groups: NavGroup[] = NAV): NavItem | undefined {
  for (const g of groups) for (const item of g.items) if (isNavItemActive(item, pathname)) return item;
  return undefined;
}

/** Title shown in the authed topbar for the current path. */
export function pageTitleFor(pathname: string, groups: NavGroup[] = NAV): string {
  const extra = EXTRA_TITLES.find((e) => pathname.startsWith(e.prefix));
  if (extra) return extra.title;
  const item = findNavItem(pathname, groups);
  return item ? (item.title ?? item.label) : "ResumeMatch AI";
}
