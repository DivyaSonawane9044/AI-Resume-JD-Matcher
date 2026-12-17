/**
 * Curated, free learning resources for common skills. Used by the mock roadmap and as the
 * fallback when the model suggests a link we don't recognise. Official docs first.
 */
import type { ResourceType } from "../../models/career/Roadmap.js";

export type Resource = { title: string; url: string; type: ResourceType; free: true };
type Entry = { hours: number; resources: Resource[] };

const docs = (title: string, url: string): Resource => ({ title, url, type: "docs", free: true });
const course = (title: string, url: string): Resource => ({ title, url, type: "course", free: true });
const practice = (title: string, url: string): Resource => ({ title, url, type: "practice", free: true });
const video = (title: string, url: string): Resource => ({ title, url, type: "video", free: true });

/** YouTube channel search, so the link always lands on a real channel page. */
const fccVideo = (topic: string) =>
  video(`freeCodeCamp.org on YouTube: ${topic}`, `https://www.youtube.com/@freecodecamp/search?query=${encodeURIComponent(topic)}`);

const MAP: Record<string, Entry> = {
  javascript: { hours: 24, resources: [docs("MDN JavaScript Guide", "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide"), course("The Modern JavaScript Tutorial", "https://javascript.info/"), fccVideo("JavaScript")] },
  typescript: { hours: 14, resources: [docs("TypeScript Handbook", "https://www.typescriptlang.org/docs/handbook/intro.html"), fccVideo("TypeScript")] },
  python: { hours: 24, resources: [docs("The Python Tutorial", "https://docs.python.org/3/tutorial/"), fccVideo("Python")] },
  java: { hours: 28, resources: [docs("Learn Java (dev.java)", "https://dev.java/learn/"), fccVideo("Java")] },
  go: { hours: 18, resources: [practice("A Tour of Go", "https://go.dev/tour/"), docs("Go documentation", "https://go.dev/doc/")] },
  rust: { hours: 30, resources: [docs("The Rust Programming Language", "https://doc.rust-lang.org/book/"), practice("Rustlings", "https://github.com/rust-lang/rustlings")] },
  "c#": { hours: 24, resources: [docs("C# documentation (Microsoft Learn)", "https://learn.microsoft.com/en-us/dotnet/csharp/")] },
  kotlin: { hours: 18, resources: [docs("Kotlin docs: Getting started", "https://kotlinlang.org/docs/getting-started.html")] },
  sql: { hours: 12, resources: [practice("SQLBolt interactive lessons", "https://sqlbolt.com/"), docs("PostgreSQL tutorial", "https://www.postgresql.org/docs/current/tutorial.html")] },
  html: { hours: 8, resources: [docs("MDN HTML", "https://developer.mozilla.org/en-US/docs/Web/HTML"), course("freeCodeCamp Responsive Web Design", "https://www.freecodecamp.org/learn")] },
  css: { hours: 12, resources: [docs("MDN CSS", "https://developer.mozilla.org/en-US/docs/Web/CSS"), course("web.dev Learn CSS", "https://web.dev/learn/css")] },
  react: { hours: 20, resources: [docs("React: Learn", "https://react.dev/learn"), fccVideo("React")] },
  "next.js": { hours: 14, resources: [course("Next.js Learn course", "https://nextjs.org/learn"), docs("Next.js docs", "https://nextjs.org/docs")] },
  vue: { hours: 16, resources: [docs("Vue.js guide", "https://vuejs.org/guide/introduction.html")] },
  angular: { hours: 22, resources: [docs("Angular tutorials", "https://angular.dev/tutorials")] },
  svelte: { hours: 12, resources: [practice("Svelte interactive tutorial", "https://svelte.dev/tutorial")] },
  redux: { hours: 8, resources: [docs("Redux Essentials tutorial", "https://redux.js.org/tutorials/essentials/part-1-overview-concepts")] },
  "react query": { hours: 6, resources: [docs("TanStack Query docs", "https://tanstack.com/query/latest/docs/framework/react/overview")] },
  "tailwind css": { hours: 6, resources: [docs("Tailwind CSS docs", "https://tailwindcss.com/docs")] },
  "node.js": { hours: 18, resources: [docs("Learn Node.js", "https://nodejs.org/en/learn"), fccVideo("Node.js")] },
  express: { hours: 8, resources: [docs("Express: Getting started", "https://expressjs.com/en/starter/installing.html")] },
  nestjs: { hours: 14, resources: [docs("NestJS documentation", "https://docs.nestjs.com/")] },
  django: { hours: 18, resources: [docs("Django tutorial", "https://docs.djangoproject.com/en/stable/intro/tutorial01/")] },
  flask: { hours: 10, resources: [docs("Flask tutorial", "https://flask.palletsprojects.com/en/stable/tutorial/")] },
  fastapi: { hours: 10, resources: [docs("FastAPI tutorial", "https://fastapi.tiangolo.com/tutorial/")] },
  "spring boot": { hours: 22, resources: [docs("Spring Boot guides", "https://spring.io/guides")] },
  "rest apis": { hours: 8, resources: [docs("MDN: An overview of HTTP", "https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview")] },
  graphql: { hours: 10, resources: [docs("Learn GraphQL", "https://graphql.org/learn/")] },
  websockets: { hours: 6, resources: [docs("MDN WebSockets API", "https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API")] },
  mongodb: { hours: 12, resources: [docs("MongoDB manual", "https://www.mongodb.com/docs/manual/"), course("MongoDB University", "https://learn.mongodb.com/")] },
  postgresql: { hours: 14, resources: [docs("PostgreSQL tutorial", "https://www.postgresql.org/docs/current/tutorial.html")] },
  redis: { hours: 8, resources: [docs("Redis docs", "https://redis.io/docs/latest/")] },
  kafka: { hours: 14, resources: [docs("Apache Kafka quickstart", "https://kafka.apache.org/quickstart")] },
  prisma: { hours: 6, resources: [docs("Prisma: Getting started", "https://www.prisma.io/docs/getting-started")] },
  docker: { hours: 12, resources: [docs("Docker: Get started", "https://docs.docker.com/get-started/"), fccVideo("Docker")] },
  kubernetes: { hours: 20, resources: [docs("Kubernetes basics tutorial", "https://kubernetes.io/docs/tutorials/kubernetes-basics/")] },
  aws: { hours: 24, resources: [docs("AWS documentation", "https://docs.aws.amazon.com/"), fccVideo("AWS")] },
  azure: { hours: 24, resources: [course("Microsoft Learn: Azure training", "https://learn.microsoft.com/en-us/training/azure/")] },
  gcp: { hours: 24, resources: [docs("Google Cloud documentation", "https://cloud.google.com/docs")] },
  terraform: { hours: 12, resources: [course("Terraform tutorials (HashiCorp)", "https://developer.hashicorp.com/terraform/tutorials")] },
  "ci/cd": { hours: 8, resources: [docs("GitHub Actions documentation", "https://docs.github.com/en/actions")] },
  linux: { hours: 12, resources: [course("Linux Journey", "https://linuxjourney.com/"), docs("Ubuntu: The Linux command line for beginners", "https://ubuntu.com/tutorials/command-line-for-beginners")] },
  git: { hours: 6, resources: [docs("Pro Git book", "https://git-scm.com/book/en/v2"), practice("Learn Git Branching", "https://learngitbranching.js.org/")] },
  "unit testing": { hours: 8, resources: [docs("Vitest guide", "https://vitest.dev/guide/"), docs("Jest: Getting started", "https://jestjs.io/docs/getting-started")] },
  "testing library": { hours: 6, resources: [docs("Testing Library docs", "https://testing-library.com/docs/")] },
  "end-to-end testing": { hours: 8, resources: [docs("Playwright: Getting started", "https://playwright.dev/docs/intro")] },
  accessibility: { hours: 10, resources: [docs("MDN Accessibility", "https://developer.mozilla.org/en-US/docs/Web/Accessibility"), course("web.dev Learn Accessibility", "https://web.dev/learn/accessibility")] },
  "web performance": { hours: 8, resources: [course("web.dev Learn Performance", "https://web.dev/learn/performance")] },
  "system design": { hours: 20, resources: [docs("The System Design Primer", "https://github.com/donnemartin/system-design-primer")] },
  microservices: { hours: 12, resources: [docs("Microservice patterns (microservices.io)", "https://microservices.io/patterns/")] },
  authentication: { hours: 6, resources: [docs("OWASP Authentication Cheat Sheet", "https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html")] },
  security: { hours: 8, resources: [docs("OWASP Top 10", "https://owasp.org/www-project-top-ten/")] },
  "machine learning": { hours: 30, resources: [course("Google Machine Learning Crash Course", "https://developers.google.com/machine-learning/crash-course")] },
  pandas: { hours: 10, resources: [docs("pandas: Getting started tutorials", "https://pandas.pydata.org/docs/getting_started/intro_tutorials/index.html")] },
  "data analysis": { hours: 16, resources: [course("Kaggle Learn", "https://www.kaggle.com/learn")] },
  llms: { hours: 12, resources: [course("Hugging Face LLM Course", "https://huggingface.co/learn/llm-course"), docs("Gemini API docs", "https://ai.google.dev/gemini-api/docs")] },
  agile: { hours: 4, resources: [docs("The Scrum Guide", "https://scrumguides.org/scrum-guide.html")] },
  figma: { hours: 6, resources: [docs("Figma Help Center", "https://help.figma.com/hc/en-us")] },
};

const ALIASES: Record<string, string> = {
  js: "javascript", ts: "typescript", golang: "go", node: "node.js", nodejs: "node.js", "express.js": "express",
  nextjs: "next.js", reactjs: "react", "react.js": "react", "vue.js": "vue", postgres: "postgresql", mongo: "mongodb",
  k8s: "kubernetes", "google cloud": "gcp", tailwind: "tailwind css", "tanstack query": "react query", "rest api": "rest apis",
  "github actions": "ci/cd", jest: "unit testing", vitest: "unit testing", playwright: "end-to-end testing", cypress: "end-to-end testing",
  llm: "llms", "generative ai": "llms", "prompt engineering": "llms", ml: "machine learning", scrum: "agile", ".net": "c#",
  oauth: "authentication", jwt: "authentication", owasp: "security", websocket: "websockets", "socket.io": "websockets",
};

const keyOf = (skill: string) => {
  const k = skill.trim().toLowerCase();
  return ALIASES[k] ?? k;
};

export function knownSkill(skill: string): boolean {
  return keyOf(skill) in MAP;
}

/** Curated resources for a skill, or generic free search links when we don't have it in the map. */
export function resourcesFor(skill: string): Resource[] {
  const entry = MAP[keyOf(skill)];
  if (entry) return entry.resources;
  return [
    course(`freeCodeCamp articles on ${skill}`, `https://www.freecodecamp.org/news/search/?query=${encodeURIComponent(skill)}`),
    fccVideo(skill),
  ];
}

/** Rough hours to reach "can discuss it in an interview and build a small project". */
export function estimatedHours(skill: string): number {
  return MAP[keyOf(skill)]?.hours ?? 12;
}

/** Hosts we trust to be free and real. Model-suggested links outside this list are replaced. */
export const TRUSTED_HOSTS: ReadonlySet<string> = new Set([
  ...Object.values(MAP).flatMap((e) => e.resources.map((r) => new URL(r.url).hostname)),
  "developer.mozilla.org", "www.freecodecamp.org", "freecodecamp.org", "www.youtube.com", "youtube.com",
  "web.dev", "roadmap.sh", "exercism.org", "www.kaggle.com", "github.com", "learn.microsoft.com",
  "docs.python.org", "www.typescriptlang.org", "react.dev", "nodejs.org", "docs.github.com",
]);

export function isTrustedUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && TRUSTED_HOSTS.has(u.hostname);
  } catch {
    return false;
  }
}
