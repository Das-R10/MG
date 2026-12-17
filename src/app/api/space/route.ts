import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { getCoupleSpace, updateCoupleSpace } from "@/lib/repository";

export async function GET() {
  const user = await requireApiUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const space = await getCoupleSpace(user.coupleId);
  if (!space) {
    return NextResponse.json({ error: "Couple space not found" }, { status: 404 });
  }
  return NextResponse.json({ space, user });
}

export async function PATCH(request: Request) {
  const user = await requireApiUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const updated = await updateCoupleSpace(user.coupleId, {
      title: typeof body.title === "string" ? body.title : undefined,
      relationshipStartDate:
        typeof body.relationshipStartDate === "string"
          ? body.relationshipStartDate
          : undefined,
      welcomeMessage:
        typeof body.welcomeMessage === "string" ? body.welcomeMessage : undefined,
      letterTitle:
        typeof body.letterTitle === "string" ? body.letterTitle : undefined,
      letterContent:
        typeof body.letterContent === "string" ? body.letterContent : undefined,
      christmasLetterContent:
        typeof body.christmasLetterContent === "string"
          ? body.christmasLetterContent
          : undefined,
      partnerAName:
        typeof body.partnerAName === "string" ? body.partnerAName : undefined,
      partnerBName:
        typeof body.partnerBName === "string" ? body.partnerBName : undefined,
    });
    return NextResponse.json({ space: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Update failed" },
      { status: 400 }
    );
  }
}
