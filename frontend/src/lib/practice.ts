import {
  Brain,
  Calculator,
  CodeXml,
  Cpu,
  Gauge,
  MessageSquareText,
  SquareTerminal,
  Swords,
  Target,
  type LucideIcon,
} from "lucide-react";

/**
 * Everything under the single "Practice" sidebar entry. The /practice overview shows these as
 * cards; PracticeLayout shows them as a tab strip above each practice page.
 * A new practice page adds one entry here (and its route inside PracticeLayout in router.tsx).
 */
export type PracticeItem = {
  to: string;
  label: string;
  description: string;
  icon: LucideIcon;
};

export const PRACTICE_ITEMS: PracticeItem[] = [
  { to: "/quests?track=aptitude", label: "Aptitude Quest", description: "Numbers, logic and reasoning rounds.", icon: Calculator },
  { to: "/quests?track=communication", label: "Communication Quest", description: "Grammar, email and verbal ability.", icon: MessageSquareText },
  { to: "/quests?track=management", label: "Management Quest", description: "Situational and leadership questions.", icon: Target },
  { to: "/quests?track=engineering", label: "Engineering Quest", description: "Core CS and engineering fundamentals.", icon: Cpu },
  { to: "/personality", label: "Personality test", description: "Find your work style and strengths.", icon: Brain },
  { to: "/scorecard", label: "Scorecard", description: "All your practice results in one place.", icon: Gauge },
  { to: "/code", label: "Code Quest", description: "Solve coding problems with tests.", icon: Swords },
  { to: "/code-lab", label: "Code Lab", description: "Write and run code in the browser.", icon: SquareTerminal },
  { to: "/coding-profiles", label: "Coding Profiles", description: "Link LeetCode, GitHub and more.", icon: CodeXml },
];

/** Tabs above each practice page: the four quest tracks share one Quests page, so they are one tab. */
export const PRACTICE_TABS: { to: string; label: string; match: string }[] = [
  { to: "/practice", label: "Overview", match: "/practice" },
  { to: "/quests", label: "Quests", match: "/quests" },
  { to: "/personality", label: "Personality", match: "/personality" },
  { to: "/scorecard", label: "Scorecard", match: "/scorecard" },
  { to: "/code", label: "Code Quest", match: "/code" },
  { to: "/code-lab", label: "Code Lab", match: "/code-lab" },
  { to: "/coding-profiles", label: "Coding Profiles", match: "/coding-profiles" },
];

/** Path prefixes that keep the "Practice" sidebar entry highlighted. */
export const PRACTICE_PATHS = ["/quests", "/personality", "/scorecard", "/code", "/coding-profiles"];

export function isPracticeTabActive(tab: { match: string }, pathname: string): boolean {
  return pathname === tab.match || pathname.startsWith(`${tab.match}/`);
}
