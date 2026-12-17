import { Link } from "react-router";
import { motion } from "framer-motion";
import { Container, PageHeader } from "../components/layout/PageHeader";
import { Card, CardDescription, CardTitle } from "../components/ui/Card";
import { PRACTICE_ITEMS } from "../lib/practice";
import { fadeUp, staggerContainer } from "../lib/motion";

/** /practice: one entry point for every quest, test and coding tool. */
export default function Practice() {
  return (
    <Container>
      <PageHeader
        title="Practice"
        description="Quests, tests and coding practice in one place. Pick one to start."
      />
      <motion.ul
        variants={staggerContainer()}
        initial="initial"
        animate="animate"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        aria-label="Practice options"
      >
        {PRACTICE_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <motion.li key={item.to} variants={fadeUp}>
              <Link to={item.to} className="block h-full rounded-card focus-visible:outline-offset-2">
                <Card interactive className="flex h-full items-start gap-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent-text">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <div>
                    <CardTitle>{item.label}</CardTitle>
                    <CardDescription>{item.description}</CardDescription>
                  </div>
                </Card>
              </Link>
            </motion.li>
          );
        })}
      </motion.ul>
    </Container>
  );
}
