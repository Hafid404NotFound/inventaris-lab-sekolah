import { supabase } from "@/lib/supabase";
import { getOrCreateDefaultSchool } from "@/lib/supabase-labs";

export interface SchoolProfile {
  id: string;
  name: string;
  address: string;
  logo_url: string | null;
  npsn: string;
  website: string;
  email: string;
  city: string;
  province: string;
}

export const EMPTY_SCHOOL_PROFILE: SchoolProfile = {
  id: "",
  name: "",
  address: "",
  logo_url: null,
  npsn: "",
  website: "",
  email: "",
  city: "",
  province: "",
};

function getLocalSchoolKey(userId: string) {
  return `inventorium_school_${userId}`;
}

export function readLocalSchoolProfile(userId: string): SchoolProfile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(getLocalSchoolKey(userId));
    if (!raw) return null;
    return { ...EMPTY_SCHOOL_PROFILE, ...JSON.parse(raw) };
  } catch {
    return null;
  }
}

export function saveLocalSchoolProfile(userId: string, profile: SchoolProfile) {
  if (typeof window === "undefined") return;
  localStorage.setItem(getLocalSchoolKey(userId), JSON.stringify(profile));
}

async function fetchSchoolRowById(schoolId: string): Promise<SchoolProfile | null> {
  const { data, error } = await supabase
    .from("schools")
    .select("id, name, address, logo_url, npsn, website, email, city, province")
    .eq("id", schoolId)
    .maybeSingle();

  if (!error && data) {
    return {
      id: data.id,
      name: data.name || "",
      address: data.address || "",
      logo_url: data.logo_url || null,
      npsn: data.npsn || "",
      website: data.website || "",
      email: data.email || "",
      city: data.city || "",
      province: data.province || "",
    };
  }

  // Fallback when optional columns (npsn, website, email, city, province) are not migrated yet.
  const { data: basicData } = await supabase
    .from("schools")
    .select("id, name, address, logo_url")
    .eq("id", schoolId)
    .maybeSingle();

  if (!basicData) return null;
  return {
    ...EMPTY_SCHOOL_PROFILE,
    id: basicData.id,
    name: basicData.name || "",
    address: basicData.address || "",
    logo_url: basicData.logo_url || null,
  };
}

export async function getUserSchoolProfile(
  userId: string,
  isAdmin: boolean,
): Promise<SchoolProfile | null> {
  try {
    const { data: accountData, error: accountError } = await supabase
      .from("participant_accounts")
      .select("school_id")
      .eq("id", userId)
      .maybeSingle();

    if (!accountError && accountData?.school_id) {
      const school = await fetchSchoolRowById(accountData.school_id);
      if (school) return school;
    }
  } catch {
    // Ignore when participant_accounts.school_id is not migrated yet.
  }

  const localSchool = readLocalSchoolProfile(userId);
  if (localSchool) return localSchool;

  if (isAdmin) {
    const defaultSchoolId = await getOrCreateDefaultSchool();
    return fetchSchoolRowById(defaultSchoolId);
  }

  return null;
}

export async function saveUserSchoolProfile(
  userId: string,
  isAdmin: boolean,
  profile: SchoolProfile,
): Promise<{ profile: SchoolProfile; warning?: string }> {
  let targetSchoolId = profile.id;
  let warning: string | undefined;

  if (!targetSchoolId) {
    try {
      const { data: accountData } = await supabase
        .from("participant_accounts")
        .select("school_id")
        .eq("id", userId)
        .maybeSingle();
      if (accountData?.school_id) {
        targetSchoolId = accountData.school_id;
      }
    } catch {
      // Fallback handled below
    }
  }

  if (!targetSchoolId && isAdmin) {
    targetSchoolId = await getOrCreateDefaultSchool();
  }

  const fullPayload = {
    name: profile.name.trim() || "Sekolah",
    address: profile.address.trim() || null,
    logo_url: profile.logo_url || null,
    npsn: profile.npsn.trim() || null,
    website: profile.website.trim() || null,
    email: profile.email.trim() || null,
    city: profile.city.trim() || null,
    province: profile.province.trim() || null,
  };

  const basicPayload = {
    name: fullPayload.name,
    address: fullPayload.address,
    logo_url: fullPayload.logo_url,
  };

  let savedId = targetSchoolId;

  if (targetSchoolId) {
    const { error: fullError } = await supabase
      .from("schools")
      .upsert({ id: targetSchoolId, ...fullPayload }, { onConflict: "id" });

    if (fullError) {
      const { error: basicError } = await supabase
        .from("schools")
        .upsert({ id: targetSchoolId, ...basicPayload }, { onConflict: "id" });
      if (basicError) throw basicError;
      warning =
        "Sebagian kolom (NPSN, kota, provinsi, website, email) menunggu migration Supabase.";
    }
  } else {
    const { data: insertedFull, error: insertFullError } = await supabase
      .from("schools")
      .insert(fullPayload)
      .select("id")
      .single();

    if (!insertFullError && insertedFull?.id) {
      savedId = insertedFull.id;
    } else {
      const { data: insertedBasic, error: insertBasicError } = await supabase
        .from("schools")
        .insert(basicPayload)
        .select("id")
        .single();
      if (insertBasicError || !insertedBasic?.id) {
        throw insertBasicError || new Error("Gagal menyimpan data sekolah.");
      }
      savedId = insertedBasic.id;
      warning =
        "Sebagian kolom (NPSN, kota, provinsi, website, email) menunggu migration Supabase.";
    }
  }

  if (!isAdmin && savedId) {
    const { error: linkError } = await supabase
      .from("participant_accounts")
      .update({ school_id: savedId })
      .eq("id", userId);
    if (linkError) {
      warning =
        "Data sekolah tersimpan, tetapi relasi ke akun peserta menunggu migration Supabase (school_id).";
    }
  }

  const savedProfile: SchoolProfile = {
    ...profile,
    id: savedId,
    name: fullPayload.name,
  };
  saveLocalSchoolProfile(userId, savedProfile);

  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("inventorium:school-updated"));
  }

  return { profile: savedProfile, warning };
}
