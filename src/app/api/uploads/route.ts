import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { folderToBucket, savePrivateFile } from "@/lib/storage";

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const folderRaw = String(formData.get("folder") || "memories");
    const bucketName = folderToBucket(folderRaw);
    const entries = formData.getAll("files");
    const single = formData.get("file");

    const files: File[] = [];
    for (const item of entries) {
      if (item instanceof File) files.push(item);
    }
    if (single instanceof File) files.push(single);

    if (files.length === 0) {
      return NextResponse.json(
        { error: "No image files provided." },
        { status: 400 }
      );
    }

    const saved = [];
    for (const file of files) {
      saved.push(await savePrivateFile(file, user.coupleId, bucketName));
    }

    return NextResponse.json({ files: saved }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Upload failed" },
      { status: 400 }
    );
  }
}
