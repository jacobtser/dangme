import { NextRequest, NextResponse } from "next/server";
import { getIdeas, addIdea, approveIdea, rejectIdea, voteIdea } from "@/lib/store";

export async function GET(req: NextRequest) {
  try {
    const url = new URL(req.url);
    const admin = url.searchParams.get("admin") === "1";
    const ideas = getIdeas();
    if (!admin) {
      const publicIdeas = ideas.filter((i) => i.status === "approved");
      return NextResponse.json({ ideas: publicIdeas });
    }
    return NextResponse.json({ ideas });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const action = (body.action as string) ?? "submit";

    if (action === "submit") {
      const title = String(body.title ?? "").trim();
      const bodyText = String(body.body ?? "").trim();
      const category = String(body.category ?? "General").trim();
      const author = String(body.author ?? "Anonymous").trim();
      if (!title || !bodyText) {
        return NextResponse.json({ error: "Title and body are required" }, { status: 400 });
      }
      const idea = addIdea({ title, body: bodyText, category, author });
      return NextResponse.json({ idea });
    }

    if (action === "approve") {
      const id = String(body.id ?? "");
      if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
      approveIdea(id);
      return NextResponse.json({ ok: true });
    }

    if (action === "reject") {
      const id = String(body.id ?? "");
      if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
      rejectIdea(id);
      return NextResponse.json({ ok: true });
    }

    if (action === "vote") {
      const id = String(body.id ?? "");
      if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
      voteIdea(id, 1);
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
