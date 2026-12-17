import { Container, PageHeader } from "../../components/layout/PageHeader";
import { ScorecardPanel } from "../../components/career/ScorecardPanel";

export default function Scorecard() {
  return (
    <Container>
      <PageHeader
        title="Scorecard"
        description="Your quests, work style, resume, interview practice and profile in one place. Anything you haven't tried yet links straight to it."
      />
      <ScorecardPanel />
    </Container>
  );
}
