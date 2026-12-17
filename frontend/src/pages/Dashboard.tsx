import { Link } from "react-router";
import { motion } from "framer-motion";
import { Plus } from "lucide-react";
import { Container } from "../components/layout/PageHeader";
import { buttonClasses } from "../components/ui/buttonStyles";
import { WelcomeHeader } from "../components/dashboard/WelcomeHeader";
import { NextActionCard } from "../components/dashboard/NextActionCard";
import { StatsGrid } from "../components/dashboard/StatsGrid";
import { PerformanceSection } from "../components/dashboard/PerformanceSection";
import { RecentAnalyses } from "../components/dashboard/RecentAnalyses";
import { DashboardEmpty, DashboardError, DashboardSkeleton } from "../components/dashboard/DashboardStates";
import { getNextAction } from "../components/dashboard/nextAction";
import { WeeklyReportCard } from "../components/career/WeeklyReportCard";
import { useAnalyses, useAnalysisStats } from "../hooks/useAnalyses";
import { useMe } from "../hooks/useAuth";
import { fadeUp, staggerContainer } from "../lib/motion";

/**
 * Career command centre. Built from section components on one grid; future cards
 * (profile completeness, matching jobs, applications) slot in as more <motion.div variants={fadeUp}> rows.
 * Uses only real data from /api/analyses/stats, /api/analyses and the weekly report (/api/applications).
 */
export default function Dashboard() {
  const { data: user } = useMe();
  const stats = useAnalysisStats();
  const list = useAnalyses();
  const firstName = user?.name.trim().split(/\s+/)[0] || "there";

  const newButton = (
    <Link to="/analyze" className={buttonClasses({ variant: "brand" })}>
      <Plus className="h-4 w-4" aria-hidden /> New analysis
    </Link>
  );

  let body;
  if (stats.isPending || list.isPending) {
    body = <DashboardSkeleton />;
  } else if (stats.isError || list.isError) {
    body = (
      <DashboardError
        retrying={stats.isFetching || list.isFetching}
        onRetry={() => {
          void stats.refetch();
          void list.refetch();
        }}
      />
    );
  } else {
    const action = getNextAction(stats.data, list.data);
    body =
      action.id === "first-analysis" ? (
        <DashboardEmpty action={action} />
      ) : (
        <motion.div variants={staggerContainer(0.06)} initial="initial" animate="animate" className="space-y-8">
          <motion.div variants={fadeUp}>
            <NextActionCard action={action} />
          </motion.div>
          <motion.div variants={fadeUp}>
            <WeeklyReportCard />
          </motion.div>
          <motion.div variants={fadeUp}>
            <StatsGrid stats={stats.data} />
          </motion.div>
          <motion.div variants={fadeUp}>
            <PerformanceSection stats={stats.data} />
          </motion.div>
          <motion.div variants={fadeUp}>
            <RecentAnalyses analyses={list.data} />
          </motion.div>
        </motion.div>
      );
  }

  const hasData = !!stats.data?.count;
  return (
    <Container className="space-y-8 lg:px-8">
      <WelcomeHeader firstName={firstName} actions={hasData ? newButton : undefined} />
      {body}
    </Container>
  );
}
