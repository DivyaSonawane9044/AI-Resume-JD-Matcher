import { Divya } from "../components/divya/Divya";
import { Link } from "react-router";
import { Container } from "../components/layout/PageHeader";
import { EmptyState } from "../components/ui/EmptyState";
import { buttonClasses } from "../components/ui/buttonStyles";

export default function NotFound() {
  return (
    <Container>
      <EmptyState
        illustration={<Divya mood="encouraging" size={104} />}
        title="Page not found"
        description="The page you're looking for doesn't exist or has moved."
        action={
          <Link to="/" className={buttonClasses()}>
            Back to home
          </Link>
        }
      />
    </Container>
  );
}
