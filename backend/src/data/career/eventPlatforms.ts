/**
 * Real platforms where students find hackathons, webinars and meetups. Links only: we never
 * list individual events here, so nothing on the Discover tab can be made up or out of date.
 */
export type EventPlatform = {
  id: string;
  name: string;
  url: string;
  description: string;
  kinds: ("hackathon" | "webinar" | "networking" | "competition")[];
  region: "India" | "Global";
};

export const EVENT_PLATFORMS: EventPlatform[] = [
  {
    id: "unstop",
    name: "Unstop",
    url: "https://unstop.com/hackathons",
    description: "Hackathons, case competitions and quizzes run by Indian companies and colleges.",
    kinds: ["hackathon", "competition"],
    region: "India",
  },
  {
    id: "devfolio",
    name: "Devfolio",
    url: "https://devfolio.co/hackathons",
    description: "Student-run and community hackathons across India, online and in person.",
    kinds: ["hackathon"],
    region: "India",
  },
  {
    id: "mlh",
    name: "Major League Hacking (MLH)",
    url: "https://mlh.io",
    description: "The official student hackathon league: weekend hackathons and Global Hack Weeks.",
    kinds: ["hackathon", "webinar"],
    region: "Global",
  },
  {
    id: "hack2skill",
    name: "Hack2skill",
    url: "https://hack2skill.com",
    description: "Hackathons and innovation challenges, many run with large tech companies.",
    kinds: ["hackathon", "competition"],
    region: "India",
  },
  {
    id: "devpost",
    name: "Devpost",
    url: "https://devpost.com/hackathons",
    description: "Online and in-person hackathons worldwide, with project galleries from past events.",
    kinds: ["hackathon"],
    region: "Global",
  },
  {
    id: "meetup",
    name: "Meetup",
    url: "https://www.meetup.com",
    description: "Local tech groups: talks, workshops and networking evenings in your city.",
    kinds: ["networking", "webinar"],
    region: "Global",
  },
  {
    id: "eventbrite",
    name: "Eventbrite",
    url: "https://www.eventbrite.com",
    description: "Search for tech talks, career fairs and workshops near you or online.",
    kinds: ["webinar", "networking"],
    region: "Global",
  },
  {
    id: "gdg",
    name: "Google Developer Groups",
    url: "https://gdg.community.dev",
    description: "Community-run chapters hosting DevFests, study jams and talks. Find the chapter in your city.",
    kinds: ["networking", "webinar", "hackathon"],
    region: "Global",
  },
];
