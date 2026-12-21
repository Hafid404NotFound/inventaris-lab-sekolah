import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import WebSocket from "ws";

const STORAGE_BUCKET = "items";
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const EXTENSION_BY_TYPE: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

function getStorageClient() {
  const supabaseUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    "https://cjepqirlzsdbypuqfsma.supabase.co";
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    "";

  if (!supabaseKey) {
    throw new Error("Konfigurasi Supabase key tidak ditemukan di server.");
  }

  return createClient(supabaseUrl, supabaseKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    realtime: {
      transport:
        typeof globalThis.WebSocket !== "undefined"
          ? globalThis.WebSocket
          : (WebSocket as unknown as typeof globalThis.WebSocket),
    },
  });
}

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
        { error: "Format file tidak didukung." },
        { status: 400 },
      );
    }

    if (file.size > MAX_IMAGE_SIZE) {
      return NextResponse.json(
        { error: "Ukuran file terlalu besar. Maksimum 5MB." },
        { status: 400 },
      );
    }

    const supabase = getStorageClient();
    const filePath = `${randomUUID()}.${extension}`;
    const bytes = Buffer.from(await file.arrayBuffer());

    const { error: uploadError } = await supabase.storage
      .from(STORAGE_BUCKET)
      .upload(filePath, bytes, {
        contentType: file.type,
        cacheControl: "31536000",
        upsert: false,
      });

    if (uploadError) {
      console.error("Gagal mengunggah gambar ke Supabase Storage:", uploadError);
      return NextResponse.json(
        { error: uploadError.message || "Gagal mengunggah gambar ke storage." },
        { status: 500 },
      );
    }

    const { data: publicUrlData } = supabase.storage
      .from(STORAGE_BUCKET)
      .getPublicUrl(filePath);

    return NextResponse.json({
      url: publicUrlData.publicUrl,
      path: filePath,
    });
  } catch (error) {
    console.error("Gagal mengunggah gambar ke Supabase Storage:", error);
    return NextResponse.json(
      { error: "Gagal mengunggah gambar." },
      { status: 500 },
    );
  }
}
