import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";

const STORAGE_BUCKET = "items";
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const EXTENSION_BY_TYPE: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

const DEFAULT_SUPABASE_URL = "https://cjepqirlzsdbypuqfsma.supabase.co";
const DEFAULT_SUPABASE_KEY = "sb_publishable_EP9d3m4YpNtgn38KZO1UdQ_r6Haikeh";

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "File gambar wajib diisi." },
        { status: 400 },
      );
    }

    const extension = EXTENSION_BY_TYPE[file.type];
    if (!extension) {
      return NextResponse.json(
        { error: "Format file tidak didukung. Gunakan JPG, PNG, WebP, atau GIF." },
        { status: 400 },
      );
    }

    if (file.size > MAX_IMAGE_SIZE) {
      return NextResponse.json(
        { error: "Ukuran file terlalu besar. Maksimum 5MB." },
        { status: 400 },
      );
    }

    const supabaseUrl = (
      process.env.NEXT_PUBLIC_SUPABASE_URL || DEFAULT_SUPABASE_URL
    ).replace(/\/+$/, "");
    const supabaseKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      DEFAULT_SUPABASE_KEY;

    const filePath = `${randomUUID()}.${extension}`;
    const bytes = new Uint8Array(await file.arrayBuffer());

    const uploadResponse = await fetch(
      `${supabaseUrl}/storage/v1/object/${STORAGE_BUCKET}/${filePath}`,
      {
        method: "POST",
        headers: {
          apikey: supabaseKey,
          Authorization: `Bearer ${supabaseKey}`,
          "Content-Type": file.type,
          "Cache-Control": "max-age=31536000",
          "x-upsert": "false",
        },
        body: bytes,
      },
    );

    if (!uploadResponse.ok) {
      const errorText = await uploadResponse.text();
      console.error("Supabase Storage upload error:", uploadResponse.status, errorText);
      return NextResponse.json(
        {
          error: `Gagal mengunggah gambar ke storage (${uploadResponse.status}).`,
        },
        { status: 500 },
      );
    }

    const publicUrl = `${supabaseUrl}/storage/v1/object/public/${STORAGE_BUCKET}/${filePath}`;

    return NextResponse.json({
      url: publicUrl,
      path: filePath,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal mengunggah gambar.";
    console.error("Gagal mengunggah gambar ke Supabase Storage:", error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
