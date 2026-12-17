/**
 * Common requirement sets for ~25 entry-to-mid level tech roles, written from what these roles
 * typically ask for. A skill written "A|B|C" is satisfied by any one of them (e.g. one backend
 * language). Labels follow SKILL_TERMS (services/keywords.service.ts) where one exists, so
 * aliases like "k8s" or "react.js" match; anything else is matched as a whole phrase.
 *
 * These are typical requirements, not a hiring bar: Position AI uses them for a fit estimate only.
 */
export type RoleProfile = {
  id: string;
  title: string;
  /** Lower-case phrases that identify the role in a job title or a user's target role. */
  aliases: string[];
  core: string[];
  niceToHave: string[];
  /** Typical years of experience asked for in listings for this role. */
  experience: { min: number; max: number };
  responsibilities: string[];
};

const CLOUD = "AWS|Azure|GCP";

export const ROLE_PROFILES: RoleProfile[] = [
  {
    id: "frontend-developer",
    title: "Frontend Developer",
    aliases: ["frontend", "front end", "front-end", "react developer", "ui developer", "angular developer", "web developer"],
    core: ["JavaScript", "TypeScript", "HTML", "CSS", "React|Angular|Vue", "Responsive design", "REST APIs", "Git"],
    niceToHave: ["Next.js", "Redux", "Tailwind CSS", "Accessibility", "Unit testing", "Web performance", "Vite|Webpack", "Figma"],
    experience: { min: 0, max: 5 },
    responsibilities: ["Build responsive, accessible UI from designs", "Integrate REST/GraphQL APIs", "Write component and unit tests", "Keep pages fast (Core Web Vitals)"],
  },
  {
    id: "backend-developer",
    title: "Backend Developer",
    aliases: ["backend", "back end", "back-end", "api developer", "node.js developer", "node developer", "server-side"],
    core: ["Node.js|Java|Python|Go|C#", "SQL", "REST APIs", "Data modeling", "Authentication", "Git"],
    niceToHave: ["Docker", "Redis", "Microservices", "PostgreSQL|MySQL|MongoDB", "Unit testing", CLOUD, "Kafka|RabbitMQ", "System design"],
    experience: { min: 0, max: 6 },
    responsibilities: ["Design and build APIs and services", "Model data and write efficient queries", "Handle auth, caching and background jobs", "Write tests and monitor production"],
  },
  {
    id: "full-stack-developer",
    title: "Full Stack Developer",
    aliases: ["full stack", "full-stack", "fullstack", "mern", "mean stack"],
    core: ["JavaScript", "TypeScript", "React|Angular|Vue", "Node.js|Java|Python", "SQL|MongoDB", "REST APIs", "HTML", "CSS", "Git"],
    niceToHave: ["Next.js", "Docker", CLOUD, "Unit testing", "CI/CD", "GraphQL", "Redis", "System design"],
    experience: { min: 0, max: 6 },
    responsibilities: ["Ship features end to end, UI to database", "Design APIs and data models", "Deploy and monitor the app", "Review code and write tests"],
  },
  {
    id: "software-engineer",
    title: "Software Engineer (SDE)",
    aliases: ["software engineer", "software developer", "sde", "software development engineer", "graduate engineer", "programmer"],
    core: ["Java|Python|C++|JavaScript|Go", "Data structures", "Algorithms", "SQL", "Git", "Problem solving"],
    niceToHave: ["System design", "REST APIs", "Unit testing", "Linux", "Docker", CLOUD, "Agile"],
    experience: { min: 0, max: 5 },
    responsibilities: ["Write clean, tested code for product features", "Solve problems with the right data structures", "Take part in code reviews", "Debug and fix production issues"],
  },
  {
    id: "java-developer",
    title: "Java Developer",
    aliases: ["java developer", "java engineer", "spring boot developer", "java backend", "j2ee"],
    core: ["Java", "Spring Boot", "SQL", "REST APIs", "Microservices", "Git"],
    niceToHave: ["Hibernate", "Kafka", "Docker", "Unit testing", "MySQL|PostgreSQL", "Maven|Gradle", CLOUD, "System design"],
    experience: { min: 0, max: 7 },
    responsibilities: ["Build Spring Boot services and APIs", "Work with relational databases and JPA", "Write JUnit tests", "Maintain and improve existing services"],
  },
  {
    id: "python-developer",
    title: "Python Developer",
    aliases: ["python developer", "python engineer", "django developer", "flask developer"],
    core: ["Python", "Django|Flask|FastAPI", "SQL", "REST APIs", "Git"],
    niceToHave: ["Docker", "PostgreSQL", CLOUD, "Unit testing", "Pandas", "Linux", "Redis", "Celery"],
    experience: { min: 0, max: 6 },
    responsibilities: ["Build web services and scripts in Python", "Design APIs and database schemas", "Automate workflows", "Write tests and documentation"],
  },
  {
    id: "data-analyst",
    title: "Data Analyst",
    aliases: ["data analyst", "business intelligence", "bi analyst", "analytics analyst", "mis analyst", "reporting analyst"],
    core: ["SQL", "Excel", "Data analysis", "Power BI|Tableau|Looker", "Statistics", "Python"],
    niceToHave: ["Pandas", "Data visualization", "Google Analytics", "A/B testing", "Communication", "Dashboards"],
    experience: { min: 0, max: 4 },
    responsibilities: ["Query and clean data", "Build dashboards and reports", "Answer business questions with data", "Present findings to stakeholders"],
  },
  {
    id: "data-scientist",
    title: "Data Scientist",
    aliases: ["data scientist", "data science", "applied scientist"],
    core: ["Python", "Machine learning", "Statistics", "SQL", "Pandas", "scikit-learn"],
    niceToHave: ["Deep learning", "TensorFlow|PyTorch", "Data visualization", "Spark", CLOUD, "LLMs", "A/B testing"],
    experience: { min: 0, max: 6 },
    responsibilities: ["Explore data and frame problems", "Build and evaluate models", "Run experiments", "Explain results to non-technical teams"],
  },
  {
    id: "ml-engineer",
    title: "Machine Learning Engineer",
    aliases: ["machine learning engineer", "ml engineer", "mlops", "deep learning engineer"],
    core: ["Python", "Machine learning", "TensorFlow|PyTorch", "Deep learning", "SQL", "Git"],
    niceToHave: ["Docker", "Kubernetes", "MLOps", CLOUD, "LLMs", "Spark", "REST APIs", "System design"],
    experience: { min: 1, max: 6 },
    responsibilities: ["Train, evaluate and ship models", "Build data and training pipelines", "Serve models behind APIs", "Monitor model quality in production"],
  },
  {
    id: "ai-engineer",
    title: "AI / GenAI Engineer",
    aliases: ["ai engineer", "genai", "generative ai", "llm engineer", "prompt engineer", "ai developer"],
    core: ["Python", "LLMs", "Prompt engineering", "REST APIs", "Git"],
    niceToHave: ["OpenAI|Gemini", "RAG", "Vector databases", "LangChain", "FastAPI", "Docker", "Machine learning", CLOUD],
    experience: { min: 0, max: 5 },
    responsibilities: ["Build features on top of LLM APIs", "Design prompts and retrieval (RAG)", "Evaluate output quality and cost", "Ship and monitor AI services"],
  },
  {
    id: "data-engineer",
    title: "Data Engineer",
    aliases: ["data engineer", "etl developer", "big data", "analytics engineer"],
    core: ["Python", "SQL", "ETL", "Spark", "Airflow", CLOUD],
    niceToHave: ["Kafka", "Data modeling", "Snowflake", "dbt", "Docker", "Scala", "Linux"],
    experience: { min: 1, max: 6 },
    responsibilities: ["Build and schedule data pipelines", "Model data for analytics", "Keep data quality high", "Optimise storage and query cost"],
  },
  {
    id: "devops-engineer",
    title: "DevOps Engineer",
    aliases: ["devops", "dev ops", "build and release", "platform engineer"],
    core: ["Linux", "Docker", "Kubernetes", "CI/CD", CLOUD, "Bash", "Git"],
    niceToHave: ["Terraform", "Monitoring", "Nginx", "Python", "Ansible", "Security", "Serverless"],
    experience: { min: 1, max: 7 },
    responsibilities: ["Automate builds, tests and deploys", "Run containers and clusters", "Manage infrastructure as code", "Set up monitoring and alerts"],
  },
  {
    id: "cloud-engineer",
    title: "Cloud Engineer",
    aliases: ["cloud engineer", "cloud developer", "aws engineer", "azure engineer", "cloud architect", "cloud support"],
    core: [CLOUD, "Linux", "Networking", "Terraform", "Docker", "Security"],
    niceToHave: ["Kubernetes", "Serverless", "CI/CD", "Python", "Monitoring", "Bash"],
    experience: { min: 1, max: 7 },
    responsibilities: ["Provision and secure cloud infrastructure", "Design networks and access policies", "Automate with infrastructure as code", "Control cloud costs"],
  },
  {
    id: "sre",
    title: "Site Reliability Engineer",
    aliases: ["site reliability", "sre", "reliability engineer", "production engineer"],
    core: ["Linux", "Monitoring", "Kubernetes", "Python|Go", "CI/CD", CLOUD],
    niceToHave: ["Terraform", "Incident response", "Bash", "Docker", "System design", "Nginx"],
    experience: { min: 2, max: 8 },
    responsibilities: ["Keep services reliable and fast", "Define SLOs and alerts", "Respond to incidents and write postmortems", "Automate away manual work"],
  },
  {
    id: "qa-sdet",
    title: "QA / SDET Engineer",
    aliases: ["qa", "quality assurance", "sdet", "test engineer", "tester", "automation engineer", "test automation"],
    core: ["Manual testing", "Test automation", "Selenium|End-to-end testing", "Java|Python|JavaScript", "API testing", "Git"],
    niceToHave: ["CI/CD", "Postman", "JMeter", "Agile", "Jira", "SQL", "TDD"],
    experience: { min: 0, max: 5 },
    responsibilities: ["Write test plans and cases", "Automate UI and API tests", "Report and track bugs", "Run tests in CI before each release"],
  },
  {
    id: "android-developer",
    title: "Android Developer",
    aliases: ["android"],
    core: ["Kotlin|Java", "Android SDK", "Jetpack Compose", "REST APIs", "Git"],
    niceToHave: ["Room", "Coroutines", "Firebase", "Unit testing", "MVVM", "CI/CD"],
    experience: { min: 0, max: 5 },
    responsibilities: ["Build native Android screens", "Integrate APIs and offline storage", "Handle app lifecycle and performance", "Publish to the Play Store"],
  },
  {
    id: "ios-developer",
    title: "iOS Developer",
    aliases: ["ios", "iphone developer", "swift developer"],
    core: ["Swift", "SwiftUI|UIKit", "Xcode", "REST APIs", "Git"],
    niceToHave: ["Core Data", "Combine", "Firebase", "Unit testing", "MVVM", "CI/CD"],
    experience: { min: 0, max: 5 },
    responsibilities: ["Build native iOS screens", "Integrate APIs and local storage", "Profile and fix performance issues", "Ship through App Store review"],
  },
  {
    id: "mobile-developer",
    title: "Cross-platform Mobile Developer",
    aliases: ["react native", "flutter", "mobile developer", "mobile app developer", "app developer"],
    core: ["React Native|Flutter", "JavaScript|Dart", "REST APIs", "Git"],
    niceToHave: ["TypeScript", "Redux", "Firebase", "Unit testing", "CI/CD", "Kotlin|Swift"],
    experience: { min: 0, max: 5 },
    responsibilities: ["Build one app for Android and iOS", "Integrate APIs and push notifications", "Handle device features and permissions", "Release to both stores"],
  },
  {
    id: "ui-ux-designer",
    title: "UI/UX Designer",
    aliases: ["ui/ux", "ux designer", "ui designer", "product designer", "ux researcher", "interaction designer", "visual designer"],
    core: ["Figma", "User research", "Wireframing", "Prototyping", "Design systems", "Usability testing"],
    niceToHave: ["Accessibility", "HTML", "CSS", "Interaction design", "Adobe XD", "Communication"],
    experience: { min: 0, max: 5 },
    responsibilities: ["Research users and their problems", "Design flows, wireframes and prototypes", "Maintain a design system", "Test designs with real users"],
  },
  {
    id: "product-manager",
    title: "Product Manager",
    aliases: ["product manager", "associate product manager", "apm", "product owner"],
    core: ["Roadmapping", "User research", "Stakeholder management", "Data analysis", "Communication", "Prioritization|Prioritisation"],
    niceToHave: ["SQL", "Agile", "Jira", "A/B testing", "Figma", "Product analytics"],
    experience: { min: 1, max: 8 },
    responsibilities: ["Decide what to build and why", "Write clear requirements", "Work with design and engineering to ship", "Measure impact and iterate"],
  },
  {
    id: "business-analyst",
    title: "Business Analyst",
    aliases: ["business analyst", "functional analyst", "systems analyst", "process analyst"],
    core: ["Requirements gathering", "SQL", "Excel", "Stakeholder management", "Communication", "Process mapping"],
    niceToHave: ["Power BI|Tableau", "Jira", "Agile", "Data analysis", "UML", "BPMN"],
    experience: { min: 0, max: 5 },
    responsibilities: ["Gather and document requirements", "Map current and future processes", "Analyse data to support decisions", "Bridge business and tech teams"],
  },
  {
    id: "cybersecurity-analyst",
    title: "Cybersecurity Analyst",
    aliases: ["cybersecurity", "cyber security", "security analyst", "soc analyst", "information security", "infosec", "penetration tester"],
    core: ["Security", "Networking", "Linux", "SIEM", "Vulnerability assessment", "Incident response"],
    niceToHave: ["Python", "Penetration testing", "Cloud security", "Firewalls", "ISO 27001", "Bash"],
    experience: { min: 0, max: 5 },
    responsibilities: ["Monitor alerts and investigate incidents", "Find and track vulnerabilities", "Harden systems and networks", "Write incident reports"],
  },
  {
    id: "embedded-engineer",
    title: "Embedded Systems Engineer",
    aliases: ["embedded", "firmware", "iot engineer"],
    core: ["C++|Embedded C", "Microcontrollers", "RTOS", "Debugging", "Linux"],
    niceToHave: ["I2C|SPI|UART", "Python", "Git", "Firmware", "PCB design"],
    experience: { min: 0, max: 6 },
    responsibilities: ["Write firmware for microcontrollers", "Bring up and debug hardware", "Work with sensors and protocols", "Optimise for memory and power"],
  },
  {
    id: "blockchain-developer",
    title: "Blockchain Developer",
    aliases: ["blockchain", "web3", "smart contract", "solidity developer"],
    core: ["Solidity", "Smart contracts", "Ethereum", "JavaScript|TypeScript", "Git"],
    niceToHave: ["Rust", "Web3.js|ethers.js", "Security", "Node.js", "React"],
    experience: { min: 0, max: 5 },
    responsibilities: ["Write and test smart contracts", "Build dApp front ends", "Audit for security issues", "Integrate wallets and chains"],
  },
  {
    id: "database-administrator",
    title: "Database Administrator",
    aliases: ["database administrator", "dba", "database engineer", "sql developer"],
    core: ["SQL", "PostgreSQL|MySQL", "Backup and recovery", "Performance tuning", "Linux"],
    niceToHave: ["MongoDB", "Redis", CLOUD, "Bash", "Security", "Data modeling"],
    experience: { min: 1, max: 7 },
    responsibilities: ["Keep databases available and backed up", "Tune slow queries and indexes", "Manage access and security", "Plan upgrades and migrations"],
  },
];
