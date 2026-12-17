import { lazy, Suspense, type ReactNode } from "react";
import { createBrowserRouter } from "react-router";
import { AppShell } from "../components/layout/AppShell";
import { PublicLayout } from "../components/layout/PublicLayout";
import { AuthedLayout, AutoLayout } from "../components/layout/AuthedLayout";
import { PageFallback } from "../components/layout/PageFallback";
import { RouteError } from "../components/layout/RouteError";
import { GuestRoute, ProtectedRoute } from "../components/auth/ProtectedRoute";
import { PracticeLayout } from "../components/practice/PracticeLayout";

// Each page is its own chunk, so the landing page doesn't download charts etc.
const Landing = lazy(() => import("../pages/Landing"));
const Login = lazy(() => import("../pages/Login"));
const Signup = lazy(() => import("../pages/Signup"));
const Dashboard = lazy(() => import("../pages/Dashboard"));
const Analyze = lazy(() => import("../pages/Analyze"));
const Result = lazy(() => import("../pages/Result"));
const History = lazy(() => import("../pages/History"));
const Settings = lazy(() => import("../pages/Settings"));
const Onboarding = lazy(() => import("../pages/Onboarding"));
const Profile = lazy(() => import("../pages/Profile"));
const Resumes = lazy(() => import("../pages/Resumes"));
const ResumeBuilder = lazy(() => import("../pages/ResumeBuilder"));
const TailorResume = lazy(() => import("../pages/TailorResume"));
const Jobs = lazy(() => import("../pages/Jobs"));
const JobDetail = lazy(() => import("../pages/JobDetail"));
const ApplyHub = lazy(() => import("../pages/ApplyHub"));
const RecruiterConnect = lazy(() => import("../pages/RecruiterConnect"));
const NotFound = lazy(() => import("../pages/NotFound"));
// Career tools
const Tracker = lazy(() => import("../pages/career/Tracker"));
const CoverLetter = lazy(() => import("../pages/career/CoverLetter"));
const LinkedInOptimiser = lazy(() => import("../pages/career/LinkedInOptimiser"));
const OfferCompare = lazy(() => import("../pages/career/OfferCompare"));
const Interview = lazy(() => import("../pages/career/Interview"));
const InterviewSession = lazy(() => import("../pages/career/InterviewSession"));
const Roadmap = lazy(() => import("../pages/career/Roadmap"));
const Privacy = lazy(() => import("../pages/career/Privacy"));
const SalaryInsights = lazy(() => import("../pages/career/SalaryInsights"));
const Companies = lazy(() => import("../pages/career/Companies"));
const ApplicationKit = lazy(() => import("../pages/career/ApplicationKit"));
const PortfolioEditor = lazy(() => import("../pages/career/PortfolioEditor"));
const PublicPortfolio = lazy(() => import("../pages/career/PublicPortfolio"));
const Community = lazy(() => import("../pages/career/Community"));
const CommunityPost = lazy(() => import("../pages/career/CommunityPost"));
const Mentors = lazy(() => import("../pages/career/Mentors"));
const MentorDashboard = lazy(() => import("../pages/career/MentorDashboard"));
const MentorDetail = lazy(() => import("../pages/career/MentorDetail"));
const VideoResume = lazy(() => import("../pages/career/VideoResume"));
const Documents = lazy(() => import("../pages/career/Documents"));
const Quests = lazy(() => import("../pages/career/Quests"));
const QuizRun = lazy(() => import("../pages/career/QuizRun"));
const Personality = lazy(() => import("../pages/career/Personality"));
const Scorecard = lazy(() => import("../pages/career/Scorecard"));
const Milestones = lazy(() => import("../pages/career/Milestones"));
const Events = lazy(() => import("../pages/career/Events"));
const PositionAI = lazy(() => import("../pages/career/PositionAI"));
const CodeQuest = lazy(() => import("../pages/career/CodeQuest"));
const CodeProblem = lazy(() => import("../pages/career/CodeProblem"));
const CodeLab = lazy(() => import("../pages/career/CodeLab"));
const CodingProfiles = lazy(() => import("../pages/career/CodingProfiles"));
const Practice = lazy(() => import("../pages/Practice"));

const page = (el: ReactNode) => <Suspense fallback={<PageFallback />}>{el}</Suspense>;
const guest = (el: ReactNode) => page(<GuestRoute>{el}</GuestRoute>);
const authed = (el: ReactNode) => page(<ProtectedRoute>{el}</ProtectedRoute>);

/**
 * AppShell (skip link, ScrollToTop, ThemeSync, background, Ask Divya)
 * ├─ PublicLayout  (top navbar + footer): /, /login, /signup
 * ├─ AuthedLayout  (sidebar + topbar):    every signed-in page, each guarded by ProtectedRoute
 * └─ AutoLayout    (either, by session):  404
 *
 * New signed-in pages go in the AuthedLayout children AND get one entry in lib/nav.ts.
 */
export const router = createBrowserRouter([
  {
    element: <AppShell />,
    errorElement: <RouteError />,
    children: [
      // Public portfolio: its own slim header/footer, no app layout.
      { path: "/p/:slug", element: page(<PublicPortfolio />) },
      {
        element: <PublicLayout />,
        children: [
          { path: "/", element: page(<Landing />) },
          { path: "/login", element: guest(<Login />) },
          { path: "/signup", element: guest(<Signup />) },
        ],
      },
      {
        element: <AuthedLayout />,
        children: [
          { path: "/dashboard", element: authed(<Dashboard />) },
          { path: "/analyze", element: authed(<Analyze />) },
          { path: "/analysis/:id", element: authed(<Result />) },
          { path: "/history", element: authed(<History />) },
          { path: "/settings", element: authed(<Settings />) },
          { path: "/onboarding", element: authed(<Onboarding />) },
          { path: "/profile", element: authed(<Profile />) },
          { path: "/resumes", element: authed(<Resumes />) },
          { path: "/resumes/templates", element: authed(<Resumes />) },
          { path: "/resumes/tailor", element: authed(<TailorResume />) },
          { path: "/resumes/:id", element: authed(<ResumeBuilder />) },
          { path: "/resumes/:id/tailor", element: authed(<TailorResume />) },
          { path: "/jobs", element: authed(<Jobs />) },
          { path: "/jobs/:id", element: authed(<JobDetail />) },
          { path: "/apply", element: authed(<ApplyHub />) },
          { path: "/network", element: authed(<RecruiterConnect />) },
          // Career tools
          { path: "/tracker", element: authed(<Tracker />) },
          { path: "/cover-letter", element: authed(<CoverLetter />) },
          { path: "/linkedin", element: authed(<LinkedInOptimiser />) },
          { path: "/offers", element: authed(<OfferCompare />) },
          { path: "/interview", element: authed(<Interview />) },
          { path: "/interview/:id", element: authed(<InterviewSession />) },
          { path: "/roadmap", element: authed(<Roadmap />) },
          { path: "/privacy", element: authed(<Privacy />) },
          { path: "/salaries", element: authed(<SalaryInsights />) },
          { path: "/companies", element: authed(<Companies />) },
          { path: "/kit", element: authed(<ApplicationKit />) },
          { path: "/portfolio", element: authed(<PortfolioEditor />) },
          { path: "/community", element: authed(<Community />) },
          { path: "/community/:id", element: authed(<CommunityPost />) },
          { path: "/mentors", element: authed(<Mentors />) },
          { path: "/mentors/me", element: authed(<MentorDashboard />) },
          { path: "/mentors/:userId", element: authed(<MentorDetail />) },
          { path: "/video-resume", element: authed(<VideoResume />) },
          { path: "/documents", element: authed(<Documents />) },
          { path: "/quests/:attemptId", element: authed(<QuizRun />) },
          { path: "/milestones", element: authed(<Milestones />) },
          { path: "/events", element: authed(<Events />) },
          { path: "/position", element: authed(<PositionAI />) },
          { path: "/code/:slug", element: authed(<CodeProblem />) },
          // Practice: one sidebar entry; these pages share a tab strip (lib/practice.ts).
          {
            element: <PracticeLayout />,
            children: [
              { path: "/practice", element: authed(<Practice />) },
              { path: "/quests", element: authed(<Quests />) },
              { path: "/personality", element: authed(<Personality />) },
              { path: "/scorecard", element: authed(<Scorecard />) },
              { path: "/code", element: authed(<CodeQuest />) },
              { path: "/code-lab", element: authed(<CodeLab />) },
              { path: "/coding-profiles", element: authed(<CodingProfiles />) },
            ],
          },
        ],
      },
      {
        element: <AutoLayout />,
        children: [{ path: "*", element: page(<NotFound />) }],
      },
    ],
  },
]);
