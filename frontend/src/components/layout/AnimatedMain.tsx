import { useLocation, useOutlet } from "react-router";
import { AnimatePresence, motion } from "framer-motion";
import { pageTransition } from "../../lib/motion";
import { cn } from "../../lib/cn";

/** <main id="main"> (the skip-link target) with the animated page outlet. */
export function AnimatedMain({ className }: { className?: string }) {
  const location = useLocation();
  const outlet = useOutlet();
  return (
    <main id="main" tabIndex={-1} className={cn("flex-1 outline-none", className)}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={location.pathname} variants={pageTransition} initial="initial" animate="animate" exit="exit">
          {outlet}
        </motion.div>
      </AnimatePresence>
    </main>
  );
}
