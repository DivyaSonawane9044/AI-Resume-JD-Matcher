import { Badge } from "../../ui/Badge";
import { DIFFICULTY_LABELS, type Difficulty } from "../../../types/career/code";

const TONE = { easy: "success", medium: "warning", hard: "danger" } as const;

export function DifficultyBadge({ difficulty, className }: { difficulty: Difficulty; className?: string }) {
  return (
    <Badge tone={TONE[difficulty]} className={className}>
      {DIFFICULTY_LABELS[difficulty]}
    </Badge>
  );
}
