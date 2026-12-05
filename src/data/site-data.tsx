import { Calendar, BookOpen, Users, MessageSquare, Home, UserPlus, ShieldCheck } from "lucide-react";
import { ReactNode } from "react";

// ============================================
// TYPES
// ============================================

export interface Command {
  id: string;
  label: string;
  description: string;
  icon: ReactNode;
  href?: string;
}

export interface Event {
  id: string;
  title: string;
  date: string;
  time: string;
  location: string;
  description: string;
}

export interface BoardMember {
  id: string;
  name: string;
  role: string;
  email?: string;
}

export interface Resource {
  id: string;
  title: string;
  description: string;
  url: string;
  category: "exams" | "tools" | "courses";
}

export interface LokaalDetail {
  id: string;
  key: string;
  value: string;
}
export interface LokaalBlock {
  id: string;
  title: string;
  emoji: string;
  details: LokaalDetail[];
}

export interface Sponsor {
  id: string;
  name: string;
  description: string;
  url: string;
  emoji: string;
}

export interface CodeSnippet {
  id: string;
  filename: string;
  code: string;
}


// ============================================
// NAVIGATION COMMANDS
// ============================================

export const commands: Command[] = [
  {
    id: "events",
    label: "events",
    description: "View upcoming events and activities",
    icon: <Calendar className="w-5 h-5" />,
    href: "/events",
  },
  {
    id: "resources",
    label: "examenwiki",
    description: "Access exam resources and study materials",
    icon: <BookOpen className="w-5 h-5" />,
    href: "/resources",
  },
  {
    id: "about",
    label: "about",
    description: "Learn about ISW Leuven and the board",
    icon: <Users className="w-5 h-5" />,
    href: "/about",
  },
  {
    id: "contact",
    label: "contact",
    description: "Get in touch with the board",
    icon: <MessageSquare className="w-5 h-5" />,
    href: "/contact",
  },
  {
    id: "lokaal",
    label: "lokaal",
    description: "Room info, 3D printer & more",
    icon: <Home className="w-5 h-5" />,
    href: "/lokaal",
  },
  {
    id: "members",
    label: "members",
    description: "View information about our members",
    icon: <Users className="w-5 h-5" />,
    href: "/members",
  },
  {
    id: "member-signup",
    label: "signup",
    description: "Become an ISW member (10€ / year)",
    icon: <UserPlus className="w-5 h-5" />,
    href: "/member-signup",
  },
  {
    id: "privacy",
    label: "privacy",
    description: "Read how we handle your data (GDPR)",
    icon: <ShieldCheck className="w-5 h-5" />,
    href: "/privacypolicy",
  },
];

// ============================================
// PAGE TEXTS
// Also used as book-cipher sources by the game (src/game/book.ts).
// Editing these changes the in-game puzzles automatically, but the
// pre-computed 404 cipher in src/game/flags.ts must be regenerated.
// ============================================

export const aboutMission =
  "ISW (Informatics Student Working) is an association for and by students who like to be involved in computer science. " +
  "We give students the opportunity to share their knowledge with other students and gain a lot of experience. " +
  "ISW endeavors to bundle this experience and knowledge as much as possible, in order to achieve a whole range of services and activities that we offer to students.";

export const memberIntro =
  "A member of ISW is a student who is actively involved in the association. " +
  "Members have access to all services and activities offered by ISW, and they can also contribute to the association by participating in projects, events, and committees or just use our services. " +
  "Membership is open to all students who are interested in computer science and want to be part of our club.";

// ============================================
// EVENTS
// ============================================

export const events: Event[] = [
  {
    id: "1",
    title: "Warmste Gamenight",
    date: "2025-12-04",
    time: "19:00-23:00",
    location: "Campus Connect - Hemisfeer",
    description: "in in videogames? Daag je vrienden uit in Mario Kart, Just Dance, FiFa en nog veel meer andere spelletjes! Liever bordspellen? We hebben een enorme selectie klaarstaan. Van MTG (Magic: The Gathering) Catan, Poker ♦️ en nog een hele hoop andere. Kom mee gamen, lachen en warmte verspreiden voor dit goede doel. Iedereen is welkom 🔥 ",
  },
  {
    id: "2",
    title: "Github Workshop 1",
    date: "2026-10-13",
    time: "15:00-16:30",
    location: "C106",
    description: "Explaining how Git, the best and worst thing ever works. We will cover the basics of version control, how to use Git for your projects, and how to collaborate with others using GitHub. Whether you're a beginner or just looking to brush up on your skills, this workshop will provide you with the knowledge and tools you need to effectively use Git and GitHub in your development workflow.",
  },
  {
    id: "3",
    title: "Github Workshop 2",
    date: "2026-10-14",
    time: "15:00-16:30",
    location: "C106",
    description: "Explaining how Git, the best and worst thing ever works. We will cover the basics of version control, how to use Git for your projects, and how to collaborate with others using GitHub. Whether you're a beginner or just looking to brush up on your skills, this workshop will provide you with the knowledge and tools you need to effectively use Git and GitHub in your development workflow.",
  },
  {
    id: "4",
    title: "Movie Night",
    date: "2026-10-28",
    time: "18:30",
    location: "Aula",
    description: "Movie night in the aula, on the big screen, with popcorn and snacks. Grab a seat and bring your friends.",
  },
  {
    id: "5",
    title: "Laser Shooting",
    date: "2026-11-19",
    time: "19:00",
    location: "Block D (the whole thing)",
    description: "Laser shooting across the whole of Block D. Pick a team, grab a gun, and hunt each other down through the corridors.",
  },
];

/* Local YYYY-MM-DD, comparable with Event.date */
const todayIso = (now: Date) =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

/* Events as /events shows them: upcoming (soonest first), then past (latest first).
   The game's events book cipher (src/game/book.ts) reads them in this same order. */
export function splitEvents(now = new Date()): { upcoming: Event[]; past: Event[] } {
  const today = todayIso(now);
  return {
    upcoming: events.filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date)),
    past: events.filter((e) => e.date < today).sort((a, b) => b.date.localeCompare(a.date)),
  };
}

export function eventsInPageOrder(now = new Date()): Event[] {
  const { upcoming, past } = splitEvents(now);
  return [...upcoming, ...past];
}

// ============================================
// BOARD MEMBERS
// ============================================

export const boardMembers: BoardMember[] = [
  { id: "1", name: "Bryan Pao", role: "Penningmeester" },
  { id: "2", name: "Thomas Peelman", role: "Voorzitter" },
  { id: "3", name: "Simon Van Dooren", role: "Socials"},
  { id: "4", name: "Lander Goffings", role: "Systeembeheerder" },
  { id: "5", name: "Gleb Tanakov", role: "PR-meester en Website + Events" },
  { id: "6", name: "Jonas Van Bussel", role: "Secretaris"},
  { id: "7", name: "Daniel Pereira", role: "Verantwoordelijke informatie buitenlandse studenten & Events" },
];

// ============================================
// RESOURCES
// ============================================

export const resources: Resource[] = [
  {
    id: "1",
    title: "ExamWikipedia",
    description: "Collection of past exams and solutions",
    url: "https://wiki.iswleuven.be",
    category: "exams",
  },
  {
    id: "2",
    title: "Toledo (KU Leuven)",
    description: "Official course materials and announcements",
    url: "https://toledo.kuleuven.be",
    category: "courses",
  },
  {
    id: "3",
    title: "Wolfram Alpha",
    description: "Computational engine for math problems",
    url: "https://wolframalpha.com",
    category: "tools",
  },
  
  {
    id: "5",
    title: "Symbolab",
    description: "Step-by-step math solver",
    url: "https://symbolab.com",
    category: "tools",
  },
  {
    id: "6",
    title: "KU Leuven Bibliotheek",
    description: "Access to academic papers and books",
    url: "https://bib.kuleuven.be",
    category: "courses",
  },
  {
    id: "8",
    title: "Quizlet",
    description: "Flashcards and study sets",
    url: "https://quizlet.com",
    category: "tools",
  },
  {
    id: "9",
    title: "Zotero",
    description: "Free citation manager for papers",
    url: "https://zotero.org",
    category: "tools",
  },
  {
    id: "10",
    title: "Overleaf",
    description: "LaTeX editor for reports and theses",
    url: "https://overleaf.com",
    category: "tools",
  },
  {
    id: "11",
    title: "Google Scholar",
    description: "Search academic papers and citations",
    url: "https://scholar.google.com",
    category: "tools",
  },
];

// ============================================
// LOKAAL (ROOM) DETAILS
// ============================================
export const lokaalBlocks: LokaalBlock[] = [
  {
    id: "room",
    title: "Room Status",
    emoji: "🚪",
    details: [
      { id: "r1", key: "Open", value: "Maybe." },
      { id: "r2", key: "Location", value: "Block B, Basement" },
      { id: "r3", key: "Access", value: "Anyone if an active member is present" },
    ],
  },
  {
    id: "printer",
    title: "3D Printer",
    emoji: "🖨️",
    details: [
      { id: "p1", key: "Model", value: "Bambu Lab A1" },
      { id: "p2", key: "Material", value: "Filament (PLA black)" },
      { id: "p3", key: "Cost", value: "€0.08/g for single use,if (member && pay_for_semester) 19 euro else 29 euro per school year" },
      { id: "p4", key: "Booking", value: "Message the PR-meester" },
    ],
  },
  {
    id: "servers",
    title: "For Sale: Servers",
    emoji: "🖥️",
    details: [
      { id: "s1", key: "What", value: "Industrial rack servers, used but in perfect condition" },
      { id: "s2", key: "RAM", value: "Up to 72 GB of DDR3 server RAM" },
      { id: "s3", key: "Storage", value: "Lots of it" },
      { id: "s4", key: "Specs", value: "Exact specs coming soon" },
      { id: "s5", key: "Price", value: "Cheap, and negotiable" },
      { id: "s6", key: "Interested?", value: "Drop by the room (Block B, Basement) or ask the board, see ./contact" },
    ],
  },

];

// ============================================
// SPONSORS
// ============================================

export const sponsors: Sponsor[] = [
  {
    id: "1",
    name: "UCLL Leuven",
    description: "Host university",
    url: "https://ucll.be",
    emoji: "🏛️",
  },
  {
    id: "2",
    name: "ekinops",
    description: "Ekinops is a leading provider of open and fully interoperable layer 1, 2 and 3 solutions to service providers around the world.",
    url: "http://www.ekinops.com",
    emoji: "🤝",
  },
  {
    id: "3",
    name: "Placeholder Sponsor",
    description: "Your company here",
    url: "#",
    emoji: "🤝",
  },
];

// ============================================
// FLOATING CODE SNIPPETS
// ============================================

export const codeSnippets: CodeSnippet[] = [
  {
    id: "1",
    filename: "hello.py",
    code: `def greet(name):
    return f"Hello, {name}!"
print(greet("ISW"))`,
  },
  {
    id: "2",
    filename: "fibonacci.js",
    code: `const fib = (n) =>
  n <= 1 ? n
  : fib(n-1) + fib(n-2);`,
  },
  {
    id: "3",
    filename: "main.rs",
    code: `fn main() {
    println!("ISW Leuven");
    let x = 42;
}`,
  },
  {
    id: "4",
    filename: "sort.c",
    code: `void swap(int *a, int *b) {
    int t = *a;
    *a = *b;
    *b = t;
}`,
  },
  {
    id: "5",
    filename: "query.sql",
    code: `SELECT name, role
FROM praesidium
WHERE active = true;`,
  },
  {
    id: "6",
    filename: "style.css",
    code: `.terminal {
  background: #0a0a0a;
  color: #00ff00;
  font-family: monospace;
}`,
  },
  {id: "7",
    filename: "app.jsx",
    code: `import React from 'react';
const App = () => <h1>ISW Leuven</h1>;
export default App;`,
  },
  {id: "8",
    filename: "Pages.tsx",
    code: `/about
    /contact
    /events
    /resources
    /lokaal
    /adult
    /catgirls`,
  },
  {id: "9",
    filename: "types.ts",
    code: `Konami Code Hook — ↑↑↓↓←→←→BA
  `}
];

