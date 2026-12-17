import { NextResponse } from "next/server";
import { isSupabaseConfigured, requireApiUser } from "@/lib/auth";
import { getStorageUsage } from "@/lib/repository";

export async function GET() {
  const user = await requireApiUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const usage = await getStorageUsage(user.coupleId);
  return NextResponse.json({
    ...usage,
    mode: isSupabaseConfigured() ? "supabase" : "local",
  });
}
