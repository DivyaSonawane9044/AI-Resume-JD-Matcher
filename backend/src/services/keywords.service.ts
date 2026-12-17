/**
 * Deterministic keyword matching. Used to:
 *  1. build realistic mock results when there's no API key / quota, and
 *  2. fact-check the model: a "matched" keyword must really appear in the resume.
 */

type Term = { label: string; aliases: string[] };

const t = (label: string, ...aliases: string[]): Term => ({ label, aliases: [label, ...aliases] });

export const SKILL_TERMS: Term[] = [
  // Languages
  t("JavaScript", "js", "ecmascript", "es6"), t("TypeScript"), t("Python"), t("Java"), t("C#", "c sharp", ".net"),
  t("C++", "cpp"), { label: "Go", aliases: ["golang", "go lang"] } /* bare "go" matches "go-to" */,
  t("Rust"), t("Ruby"), t("PHP"), t("Kotlin"), t("Swift"), t("Scala"), t("SQL"),
  t("HTML", "html5"), t("CSS", "css3"), t("Sass", "scss"), t("Bash", "shell scripting"),
  // Frontend
  t("React", "react.js", "reactjs"), t("Next.js", "nextjs"), t("Vue", "vue.js", "vuejs"), t("Angular"), t("Svelte"),
  t("Redux"), t("React Query", "tanstack query"), t("Tailwind CSS", "tailwind"), t("Vite"), t("Webpack"),
  t("Framer Motion"), t("React Native"), t("Accessibility", "accessible", "a11y", "wcag"), t("Responsive design", "responsive"),
  t("Web performance", "core web vitals", "lighthouse"),
  // Backend
  t("Node.js", "node", "nodejs"), t("Express", "express.js", "expressjs"), t("NestJS"), t("Django"), t("Flask"),
  t("FastAPI"), t("Spring Boot"), t("REST APIs", "restful", "rest api", "rest apis") /* bare "rest" matches "the rest of" */,
  t("GraphQL"), t("gRPC"),
  t("WebSockets", "websocket", "socket.io"), t("Microservices", "microservice"), t("Authentication", "auth", "oauth", "jwt"),
  // Data
  t("MongoDB", "mongo", "mongoose"), t("PostgreSQL", "postgres"), t("MySQL"), t("Redis"), t("Elasticsearch"),
  t("Prisma"), t("Kafka"), t("RabbitMQ"), t("Data modeling", "schema design"),
  // Cloud / DevOps
  t("AWS", "amazon web services"), t("Azure"), t("GCP", "google cloud"), t("Docker"), t("Kubernetes", "k8s"),
  t("Terraform"), t("CI/CD", "ci cd", "continuous integration", "github actions", "jenkins"), t("Linux"),
  t("Vercel"), t("Serverless", "lambda"), t("Nginx"), t("Monitoring", "observability", "datadog", "grafana", "prometheus"),
  // Quality
  t("Unit testing", "unit tests", "jest", "vitest", "mocha"), t("Testing Library", "react testing library"),
  t("End-to-end testing", "e2e", "cypress", "playwright"), t("TDD", "test-driven"), t("Code review", "code reviews"),
  t("Git", "github", "gitlab"),
  // AI / data
  t("Machine learning", "ml"), t("LLMs", "llm", "large language models", "generative ai", "genai"), t("OpenAI"),
  t("Gemini"), t("Prompt engineering"), t("Pandas"), t("Data analysis") /* not "analytics": it appears in company names */,
  // Practices / soft
  t("Agile", "scrum", "kanban"), t("System design"), t("Mentoring", "mentor", "mentorship"),
  t("Communication", "communicate"), t("Collaboration", "cross-functional", "collaborate"), t("Leadership", "team lead", "tech lead", "led a team"),
  t("Problem solving", "problem-solving"), t("Ownership"), t("Figma"), t("Jira"), t("Security", "owasp"),
  t("Performance optimization", "optimisation", "optimization"),
];

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Whole-word, case-insensitive match that also works for terms like "C++", "C#" and "Node.js". */
function containsTerm(haystack: string, alias: string): boolean {
  const re = new RegExp(`(^|[^a-z0-9+#])${escape(alias.toLowerCase())}(?=$|[^a-z0-9+#])`, "i");
  return re.test(haystack);
}

export function findTerms(text: string): string[] {
  const lower = text.toLowerCase();
  return SKILL_TERMS.filter((term) => term.aliases.some((a) => containsTerm(lower, a))).map((term) => term.label);
}

/** True if `keyword` (any label/alias, or the raw phrase) appears in `text`. */
export function textMentions(text: string, keyword: string): boolean {
  const lower = text.toLowerCase();
  const term = SKILL_TERMS.find((t) => t.aliases.some((a) => a.toLowerCase() === keyword.toLowerCase()));
  const candidates = term ? term.aliases : [keyword];
  return candidates.some((a) => containsTerm(lower, a));
}

export function keywordCoverage(resume: string, jd: string) {
  const required = findTerms(jd);
  const matched = required.filter((k) => textMentions(resume, k));
  const missing = required.filter((k) => !matched.includes(k));
  const coverage = required.length ? Math.round((matched.length / required.length) * 100) : 50;
  return { required, matched, missing, coverage };
}
