/**
 * Work-style self-reflection items (original). Not a clinical or psychological instrument:
 * five everyday work-style dimensions, six items each, two reverse-scored per dimension.
 * Answers are 1 (strongly disagree) – 5 (strongly agree).
 */

export const WORK_STYLE_DIMENSIONS = ["openness", "organisation", "collaboration", "drive", "composure"] as const;
export type WorkStyleDimension = (typeof WORK_STYLE_DIMENSIONS)[number];

export const DIMENSION_LABELS: Record<WorkStyleDimension, string> = {
  openness: "Openness to ideas",
  organisation: "Organisation",
  collaboration: "Collaboration",
  drive: "Drive",
  composure: "Composure",
};

export type PersonalityItem = { id: string; dimension: WorkStyleDimension; text: string; reverse: boolean };

const item = (id: string, dimension: WorkStyleDimension, text: string, reverse = false): PersonalityItem => ({ id, dimension, text, reverse });

const BY_DIMENSION: Record<WorkStyleDimension, PersonalityItem[]> = {
  openness: [
    item("o1", "openness", "I enjoy trying a new way of doing a task, even when the old way works."),
    item("o2", "openness", "I like learning about topics outside my own job."),
    item("o3", "openness", "When someone suggests an unusual idea, my first reaction is curiosity."),
    item("o4", "openness", "I prefer to stick to methods I already know well.", true),
    item("o5", "openness", "I often connect ideas from different fields to solve a problem."),
    item("o6", "openness", "Open-ended, abstract discussions feel like a waste of time to me.", true),
  ],
  organisation: [
    item("g1", "organisation", "I plan my week before it starts."),
    item("g2", "organisation", "I keep track of my tasks in a list, board or calendar."),
    item("g3", "organisation", "I often leave work until close to the deadline.", true),
    item("g4", "organisation", "I finish what I start before moving on to something new."),
    item("g5", "organisation", "My files and notes are usually hard to find things in.", true),
    item("g6", "organisation", "I double-check details before I hand work over."),
  ],
  collaboration: [
    item("c1", "collaboration", "I enjoy working through problems with other people."),
    item("c2", "collaboration", "I make a point of sharing credit when work goes well."),
    item("c3", "collaboration", "I would rather do a task myself than explain it to someone else.", true),
    item("c4", "collaboration", "I ask teammates for their views before decisions that affect them."),
    item("c5", "collaboration", "I find it easy to help a colleague who is stuck."),
    item("c6", "collaboration", "Group discussions usually slow me down.", true),
  ],
  drive: [
    item("d1", "drive", "I set myself goals that are a real stretch."),
    item("d2", "drive", "I keep going on a hard task even when progress is slow."),
    item("d3", "drive", "I'm content to do the minimum when nobody is checking.", true),
    item("d4", "drive", "I look for chances to take on more responsibility."),
    item("d5", "drive", "I measure my progress against clear targets."),
    item("d6", "drive", "Once a task gets difficult, I tend to lose interest.", true),
  ],
  composure: [
    item("s1", "composure", "I stay calm when plans change at the last minute."),
    item("s2", "composure", "Critical feedback stays on my mind for days.", true),
    item("s3", "composure", "I can think clearly under time pressure."),
    item("s4", "composure", "I get flustered when several things go wrong at once.", true),
    item("s5", "composure", "After a setback, I recover and refocus quickly."),
    item("s6", "composure", "I can disagree with someone without getting upset."),
  ],
};

/** Interleaved (one item per dimension in turn) so a page of five covers all five dimensions. */
export const PERSONALITY_ITEMS: PersonalityItem[] = Array.from({ length: 6 }, (_, i) =>
  WORK_STYLE_DIMENSIONS.map((d) => BY_DIMENSION[d][i]!),
).flat();

export type Band = "high" | "mid" | "low";

/** Plain-language copy per dimension and band. Neutral wording: no band is "bad". */
export const DIMENSION_COPY: Record<WorkStyleDimension, Record<Band, { strength: string; watchOut: string }>> = {
  openness: {
    high: {
      strength: "You're drawn to new ideas and approaches, which helps in roles that need fresh thinking.",
      watchOut: "Chasing new ideas can pull you away from finishing proven ones. Agree when to stop exploring.",
    },
    mid: {
      strength: "You balance trying new approaches with using what already works.",
      watchOut: "Be explicit about when a problem needs a new approach versus a known one.",
    },
    low: {
      strength: "You value proven methods, which brings reliability and consistency.",
      watchOut: "Set aside time now and then to test one new tool or approach, so change doesn't catch you off guard.",
    },
  },
  organisation: {
    high: {
      strength: "You plan ahead and track details, so people can rely on your work being complete and on time.",
      watchOut: "Heavy planning can slow you down when things change fast. Keep plans light enough to adjust.",
    },
    mid: {
      strength: "You're organised where it matters while staying flexible.",
      watchOut: "On long projects, a simple written plan helps keep track of loose ends.",
    },
    low: {
      strength: "You're comfortable working flexibly and switching tasks as needs change.",
      watchOut: "A short daily task list and calendar reminders can stop deadlines from sneaking up.",
    },
  },
  collaboration: {
    high: {
      strength: "You build on other people's ideas and help the team succeed together.",
      watchOut: "Seeking agreement on everything can slow decisions. Some calls are yours to make.",
    },
    mid: {
      strength: "You work well with others and on your own.",
      watchOut: "Say early whether a task is better done together or solo, so expectations match.",
    },
    low: {
      strength: "You're self-reliant and can make progress without much coordination.",
      watchOut: "Share progress and ask for input early, so others aren't surprised and you get help sooner.",
    },
  },
  drive: {
    high: {
      strength: "You set ambitious goals and keep pushing when work gets hard.",
      watchOut: "High drive can lead to overcommitting. Check your workload before taking on more.",
    },
    mid: {
      strength: "You work steadily towards goals without burning out.",
      watchOut: "Clear targets with dates can help you push harder when it really counts.",
    },
    low: {
      strength: "You keep a sustainable pace and aren't driven by pressure alone.",
      watchOut: "Breaking big goals into small, visible milestones can make progress feel more motivating.",
    },
  },
  composure: {
    high: {
      strength: "You stay steady under pressure, which calms others in a crisis.",
      watchOut: "Staying calm can look like not caring. Say out loud when something matters to you.",
    },
    mid: {
      strength: "You handle everyday pressure well and recover from setbacks.",
      watchOut: "In very intense periods, build in short breaks before decisions.",
    },
    low: {
      strength: "You notice problems and take feedback seriously, which can make you careful and thorough.",
      watchOut: "When pressure builds, pause, write down the next single step, and ask for help early.",
    },
  },
};

/** Work environments that tend to suit someone who is high on a dimension. */
export const ENVIRONMENTS_FOR_HIGH: Record<WorkStyleDimension, string> = {
  openness: "Roles with room to experiment, such as research, product discovery or early-stage teams",
  organisation: "Process-driven settings with clear plans and deadlines, such as operations, delivery or finance",
  collaboration: "Team-centred work with frequent collaboration, such as cross-functional squads or client-facing roles",
  drive: "Goal-oriented settings with measurable targets and growth paths, such as sales, startups or ownership-heavy roles",
  composure: "Fast-moving or high-pressure environments, such as incident response, live operations or customer escalations",
};
/** Suggestions when a dimension is low (framed as a fit, not a deficit). */
export const ENVIRONMENTS_FOR_LOW: Partial<Record<WorkStyleDimension, string>> = {
  openness: "Established teams with proven processes and well-defined methods",
  collaboration: "Roles with deep, independent focus time, such as individual-contributor specialist work",
  composure: "Steady, predictable environments with clear priorities and supportive managers",
};
