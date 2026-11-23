import { readFileSync, writeFileSync, existsSync } from "fs";
import { resolve } from "path";

export type IdeaStatus = "pending" | "approved" | "rejected";

export type Idea = {
  id: string;
  title: string;
  body: string;
  category: string;
  status: IdeaStatus;
  votes: number;
  createdAt: string;
  author: string;
};

const FILE = resolve("lib", "ideas-data.json");

function ensureFile(): Idea[] {
  if (!existsSync(FILE)) {
    writeFileSync(FILE, "[]", "utf-8");
  }
  const raw = readFileSync(FILE, "utf-8");
  try {
    return JSON.parse(raw) as Idea[];
  } catch {
    return [];
  }
}

export function getIdeas(): Idea[] {
  return ensureFile();
}

export function saveIdeas(ideas: Idea[]): void {
  writeFileSync(FILE, JSON.stringify(ideas, null, 2), "utf-8");
}

export function addIdea(idea: Omit<Idea, "id" | "status" | "votes" | "createdAt">): Idea {
  const ideas = getIdeas();
  const newIdea: Idea = {
    ...idea,
    id: `idea-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    status: "pending",
    votes: 0,
    createdAt: new Date().toISOString(),
  };
  ideas.push(newIdea);
  saveIdeas(ideas);
  return newIdea;
}

export function approveIdea(id: string): void {
  const ideas = getIdeas();
  const idea = ideas.find((i) => i.id === id);
  if (idea) {
    idea.status = "approved";
    saveIdeas(ideas);
  }
}

export function rejectIdea(id: string): void {
  const ideas = getIdeas();
  const idea = ideas.find((i) => i.id === id);
  if (idea) {
    idea.status = "rejected";
    saveIdeas(ideas);
  }
}

export function voteIdea(id: string, delta = 1): void {
  const ideas = getIdeas();
  const idea = ideas.find((i) => i.id === id);
  if (idea && idea.status === "approved") {
    idea.votes = Math.max(0, idea.votes + delta);
    saveIdeas(ideas);
  }
}
