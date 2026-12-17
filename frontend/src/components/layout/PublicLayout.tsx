import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import { AnimatedMain } from "./AnimatedMain";

/** Logged-out pages (Landing, Login, Signup): top navbar, page, footer. */
export function PublicLayout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <Navbar />
      <AnimatedMain />
      <Footer />
    </div>
  );
}
