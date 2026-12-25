"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import {
  EMPTY_SCHOOL_PROFILE,
  getUserSchoolProfile,
  saveUserSchoolProfile,
  SchoolProfile,
} from "@/lib/supabase-schools";
import {
  User,
  Building2,
  Bell,
  Shield,
  Database,
  Save,
  Mail,
  Phone,
  MapPin,
  Globe,
  Users,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  Upload,
  Search,
} from "lucide-react";

type ParticipantSchool = {
  id: string;
  name: string;
  npsn?: string | null;
  city?: string | null;
  province?: string | null;
  logo_url?: string | null;
};

type Participant = {
  id: string;
  nup: string;
  name: string;
  email?: string | null;
  role?: "super_admin" | "kepala_lab" | "peserta" | null;
  lab_id?: string | null;
  school_id?: string | null;
  schools?: ParticipantSchool | ParticipantSchool[] | null;
};

export default function SettingsPage() {
  const { user, updateUser } = useAuth();
  const [activeTab, setActiveTab] = useState("profile");
  const [saveMessage, setSaveMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState({
    name: "",
    email: "",
    phone: "",
  });
  const [school, setSchool] = useState<SchoolProfile>({
    ...EMPTY_SCHOOL_PROFILE,
    name: "SMA Negeri 1 Jakarta",
    address: "Jl. Pendidikan No. 1, Jakarta Pusat",
  });
  const [logoUploading, setLogoUploading] = useState(false);
  const [participantSearch, setParticipantSearch] = useState("");
  const [notifications, setNotifications] = useState({
    stock_alert: true,
    expiring_items: true,
    loan_reminders: true,
    damage_reports: true,
    new_loans: true,
  });
  const [system, setSystem] = useState({
    language: "id",
    timezone: "Asia/Jakarta",
    dateFormat: "DD/MM/YYYY",
    theme: "light",
  });
  const [security, setSecurity] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [showPasswords, setShowPasswords] = useState({
    current: false,
    next: false,
    confirm: false,
    participant: false,
  });
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [participantForm, setParticipantForm] = useState({
    id: "",
    nup: "",
    name: "",
    password: "",
    email: "",
    role: "peserta" as Participant["role"],
  });
  const [participantLoading, setParticipantLoading] = useState(false);
  const [participantSaving, setParticipantSaving] = useState(false);
  const isAdmin = user?.role === "super_admin" || user?.role === "kepala_lab";
  const currentTab = isAdmin
    ? activeTab
    : activeTab === "school" || activeTab === "security"
      ? activeTab
      : "security";

  useEffect(() => {
    if (!user) return;
    if (isAdmin) {
      // Initialize settings from the authenticated user and local browser storage.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setProfile({ name: user.name || "", email: user.email || "", phone: "" });
      const savedSettings = localStorage.getItem("inventorium_settings");
      if (savedSettings) {
        try {
          const parsed = JSON.parse(savedSettings);
          setSchool((current) => ({ ...current, ...parsed.school }));
          setNotifications((current) => ({ ...current, ...parsed.notifications }));
          setSystem((current) => ({ ...current, ...parsed.system }));
          setProfile((current) => ({ ...current, ...parsed.profile }));
        } catch {
          localStorage.removeItem("inventorium_settings");
        }
      }
    }

    const loadDatabaseSettings = async () => {
      try {
        const loadedSchool = await getUserSchoolProfile(user.id, isAdmin);
        if (loadedSchool) {
          setSchool(loadedSchool);
        } else if (!isAdmin) {
          setSchool(EMPTY_SCHOOL_PROFILE);
        }

        if (isAdmin) {
          const { data: userSettings } = await supabase
            .from("user_settings")
            .select("phone, notifications, system")
            .eq("user_id", user.id)
            .maybeSingle();

          if (userSettings) {
            setProfile((current) => ({ ...current, phone: userSettings.phone || "" }));
            setNotifications((current) => ({ ...current, ...(userSettings.notifications || {}) }));
            setSystem((current) => ({ ...current, ...(userSettings.system || {}) }));
          }
        }
      } catch (error) {
        console.warn("Pengaturan Supabase belum tersedia, memakai penyimpanan lokal:", error);
      }
    };
    void loadDatabaseSettings();
  }, [isAdmin, user]);

  useEffect(() => {
    if (!isAdmin) return;
    const loadParticipants = async () => {
      setParticipantLoading(true);
      const { data: fullData, error: fullError } = await supabase
        .from("participant_accounts")
        .select("id, nup, name, email, role, lab_id, school_id, schools(id, name, npsn, city, province, logo_url)")
        .order("name", { ascending: true });

      if (!fullError && fullData) {
        setParticipants(fullData as Participant[]);
        setParticipantLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from("participant_accounts")
        .select("id, nup, name, email, role, lab_id")
        .order("name", { ascending: true });
      if (error) setErrorMessage(`Peserta gagal dimuat: ${error.message}`);
      setParticipants((data || []) as Participant[]);
      setParticipantLoading(false);
    };
    void loadParticipants();
  }, [isAdmin]);

  if (!user) return null;

  const tabs = isAdmin
    ? [
        { id: "profile", name: "Profil", icon: User },
        { id: "school", name: "Sekolah", icon: Building2 },
        { id: "notifications", name: "Notifikasi", icon: Bell },
        { id: "security", name: "Keamanan", icon: Shield },
        { id: "system", name: "Sistem", icon: Database },
        { id: "participants", name: "Peserta", icon: Users },
      ]
    : [
        { id: "security", name: "Ganti Password", icon: Shield },
        { id: "school", name: "Sekolah Saya", icon: Building2 },
      ];

  const resetParticipantForm = () => {
    setParticipantForm({ id: "", nup: "", name: "", password: "", email: "", role: "peserta" });
  };

  const handleParticipantSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMessage("");
    setSaveMessage("");
    const nup = participantForm.nup.trim();
    const name = participantForm.name.trim();
    if (!nup || !name) {
      setErrorMessage("NUP dan nama peserta wajib diisi.");
      return;
    }
    setParticipantSaving(true);
    try {
      const payload = {
        nup,
        name,
        email: participantForm.email.trim() || null,
        role: participantForm.role || "peserta",
        ...(participantForm.id
          ? (participantForm.password ? { password: participantForm.password } : {})
          : { password: nup }),
      };
      const query = participantForm.id
        ? supabase.from("participant_accounts").update(payload).eq("id", participantForm.id).select("id, nup, name, email, role, lab_id").single()
        : supabase.from("participant_accounts").insert(payload).select("id, nup, name, email, role, lab_id").single();
      const { data, error } = await query;
      if (error) throw error;
      setParticipants((current) => participantForm.id
        ? current.map((item) => item.id === participantForm.id ? data as Participant : item)
        : [...current, data as Participant].sort((a, b) => a.name.localeCompare(b.name)));
      resetParticipantForm();
      setSaveMessage("Data peserta berhasil disimpan.");
    } catch (error) {
      setErrorMessage(`Peserta gagal disimpan: ${error instanceof Error ? error.message : "NUP mungkin sudah digunakan"}`);
    } finally {
      setParticipantSaving(false);
    }
  };

  const handleParticipantDelete = async (participant: Participant) => {
    if (participant.id === user.id) {
      setErrorMessage("Akun admin yang sedang digunakan tidak dapat dihapus.");
      return;
    }
    if (!window.confirm(`Hapus akun ${participant.name}?`)) return;
    const { error } = await supabase.from("participant_accounts").delete().eq("id", participant.id);
    if (error) {
      setErrorMessage(`Peserta gagal dihapus: ${error.message}`);
      return;
    }
    setParticipants((current) => current.filter((item) => item.id !== participant.id));
    setSaveMessage("Peserta berhasil dihapus.");
  };

  const updatePassword = async () => {
    if (!security.currentPassword || !security.newPassword || !security.confirmPassword) {
      throw new Error("Password saat ini, password baru, dan konfirmasi password wajib diisi.");
    }
    if (security.newPassword !== security.confirmPassword) {
      throw new Error("Konfirmasi password baru tidak cocok.");
    }
    if (security.newPassword.length < 6) {
      throw new Error("Password baru minimal 6 karakter.");
    }
    const { data: account } = await supabase
      .from("participant_accounts")
      .select("id")
      .eq("id", user.id)
      .eq("password", security.currentPassword)
      .maybeSingle();
    if (!account) throw new Error("Password saat ini salah.");
    const { error: passwordError } = await supabase
      .from("participant_accounts")
      .update({ password: security.newPassword })
      .eq("id", user.id);
    if (passwordError) throw passwordError;
  };

  const handleLogoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setErrorMessage("File logo harus berupa gambar (PNG, JPG, atau WebP).");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setErrorMessage("Ukuran logo maksimal 2MB.");
      return;
    }

    setLogoUploading(true);
    setErrorMessage("");
    setSaveMessage("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch("/api/upload-image", {
        method: "POST",
        body: formData,
      });
      const result = await response.json();
      if (!response.ok || !result.url) {
        throw new Error(result.error || "Gagal mengunggah logo.");
      }
      setSchool((current) => ({ ...current, logo_url: result.url }));
      setSaveMessage("Logo berhasil diunggah. Klik Simpan Perubahan untuk menyimpan.");
    } catch (error) {
      setErrorMessage(
        `Gagal mengunggah logo: ${error instanceof Error ? error.message : "Kesalahan tidak diketahui"}`,
      );
    } finally {
      setLogoUploading(false);
      event.target.value = "";
    }
  };

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);
    setSaveMessage("");
    setErrorMessage("");

    try {
      if (!isAdmin) {
        if (currentTab === "school") {
          if (!school.name.trim()) throw new Error("Nama sekolah wajib diisi.");
          const { profile: savedSchool, warning } = await saveUserSchoolProfile(
            user.id,
            false,
            school,
          );
          setSchool(savedSchool);
          setSaveMessage(
            warning
              ? `Data sekolah tersimpan dengan catatan: ${warning}`
              : "Data sekolah berhasil disimpan.",
          );
          return;
        }

        await updatePassword();
        setSecurity({ currentPassword: "", newPassword: "", confirmPassword: "" });
        setSaveMessage("Password berhasil diperbarui.");
        return;
      }

      const warnings: string[] = [];
      if (!profile.name.trim()) throw new Error("Nama lengkap wajib diisi.");
      if (security.newPassword || security.confirmPassword || security.currentPassword) {
        await updatePassword();
      }

      const { error: profileError } = await supabase
        .from("participant_accounts")
        .update({ name: profile.name.trim(), email: profile.email.trim() || null })
        .eq("id", user.id);
      if (profileError) throw profileError;

      const { profile: savedSchool, warning: schoolWarning } =
        await saveUserSchoolProfile(user.id, true, school);
      setSchool(savedSchool);
      if (schoolWarning) warnings.push(schoolWarning);

      const { error: settingsError } = await supabase
        .from("user_settings")
        .upsert({
          user_id: user.id,
          phone: profile.phone.trim() || null,
          notifications,
          system,
          updated_at: new Date().toISOString(),
        }, { onConflict: "user_id" });
      if (settingsError) {
        warnings.push("Preferensi telepon/notifikasi tersimpan di perangkat ini. Jalankan migration Supabase agar tersimpan lintas perangkat.");
      }

      const settings = { profile, school, notifications, system };
      localStorage.setItem("inventorium_settings", JSON.stringify(settings));
      localStorage.setItem("inventorium_user", JSON.stringify({ ...user, name: profile.name.trim(), email: profile.email.trim() || null }));
      updateUser({ name: profile.name.trim(), email: profile.email.trim() || null });
      setSecurity({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setSaveMessage(
        warnings.length > 0
          ? `Pengaturan tersimpan dengan catatan: ${warnings.join(" ")}`
          : "Pengaturan berhasil disimpan.",
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Kesalahan tidak diketahui";
      setErrorMessage(`Pengaturan gagal disimpan: ${message}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Pengaturan</h1>
        <p className="text-slate-600 mt-1">
          {isAdmin ? "Kelola pengaturan akun dan aplikasi" : "Perbarui password akun Anda"}
        </p>
      </div>

      {/* Success Message */}
      {saveMessage && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-lg">
          {saveMessage}
        </div>
      )}
      {errorMessage && (
        <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-lg">
          {errorMessage}
        </div>
      )}

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        {/* Tabs */}
        <div className="border-b border-slate-200">
          <nav className="flex overflow-x-auto">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-6 py-4 font-medium transition whitespace-nowrap ${
                    currentTab === tab.id
                      ? "text-emerald-600 border-b-2 border-emerald-600"
                      : "text-slate-600 hover:text-slate-800"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.name}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Tab Content */}
        <div className="p-6">
          {currentTab === "participants" && (
            <div className="space-y-6">
              <div>
                <h3 className="font-semibold text-slate-800">Kelola Peserta</h3>
                <p className="text-sm text-slate-600 mt-1">
                  Admin dapat membuat dan mengatur akun login peserta diklat.
                </p>
              </div>

              <form onSubmit={handleParticipantSave} className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-slate-50 rounded-lg">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">NUP</label>
                  <input
                    value={participantForm.nup}
                    onChange={(event) => setParticipantForm({ ...participantForm, nup: event.target.value })}
                    required
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-emerald-500"
                    placeholder="Contoh: 0002"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Nama Peserta</label>
                  <input
                    value={participantForm.name}
                    onChange={(event) => setParticipantForm({ ...participantForm, name: event.target.value })}
                    required
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-emerald-500"
                    placeholder="Nama lengkap"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      type={showPasswords.participant ? "text" : "password"}
                      value={participantForm.id ? participantForm.password : participantForm.nup}
                      onChange={(event) => setParticipantForm({ ...participantForm, password: event.target.value })}
                      disabled={!participantForm.id}
                      className="w-full px-4 py-2 pr-11 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-emerald-500"
                      placeholder={participantForm.id ? "Kosongkan jika tidak berubah" : "Otomatis sama dengan NUP"}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPasswords((prev) => ({ ...prev, participant: !prev.participant }))}
                      aria-label={showPasswords.participant ? "Sembunyikan password" : "Perlihatkan password"}
                      className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-700"
                    >
                      {showPasswords.participant ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {participantForm.id ? "Kosongkan jika password tidak ingin diubah." : "Password peserta baru otomatis sama dengan NUP."}
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Email (opsional)</label>
                  <input
                    type="email"
                    value={participantForm.email}
                    onChange={(event) => setParticipantForm({ ...participantForm, email: event.target.value })}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-emerald-500"
                    placeholder="peserta@email.com"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Hak Akses</label>
                  <select
                    value={participantForm.role || "peserta"}
                    onChange={(event) => setParticipantForm({ ...participantForm, role: event.target.value as Participant["role"] })}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="peserta">Peserta</option>
                    <option value="kepala_lab">Kepala Lab</option>
                    <option value="super_admin">Super Admin</option>
                  </select>
                </div>
                <div className="flex items-end gap-2">
                  <button type="submit" disabled={participantSaving} className="bg-emerald-600 text-white px-5 py-2 rounded-lg hover:bg-emerald-700 disabled:opacity-50">
                    {participantSaving ? "Menyimpan..." : participantForm.id ? "Simpan Perubahan" : "Tambah Peserta"}
                  </button>
                  {participantForm.id && (
                    <button type="button" onClick={resetParticipantForm} className="px-5 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-white">
                      Batal
                    </button>
                  )}
                </div>
              </form>

              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={participantSearch}
                  onChange={(event) => setParticipantSearch(event.target.value)}
                  placeholder="Cari nama, NUP, sekolah, kota, atau provinsi..."
                  className="w-full pl-9 pr-4 py-2 border border-slate-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {participantLoading ? (
                <p className="text-sm text-slate-500">Memuat daftar peserta...</p>
              ) : participants.length === 0 ? (
                <p className="text-sm text-slate-500">Belum ada akun peserta.</p>
              ) : (
                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-left text-slate-600">
                      <tr>
                        <th className="px-4 py-3">NUP</th>
                        <th className="px-4 py-3">Nama</th>
                        <th className="px-4 py-3">Sekolah &amp; Daerah</th>
                        <th className="px-4 py-3">Role</th>
                        <th className="px-4 py-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {participants
                        .filter((participant) => {
                          const query = participantSearch.trim().toLowerCase();
                          if (!query) return true;
                          const pSchool = Array.isArray(participant.schools)
                            ? participant.schools[0]
                            : participant.schools;
                          return [
                            participant.nup,
                            participant.name,
                            pSchool?.name,
                            pSchool?.city,
                            pSchool?.province,
                            pSchool?.npsn,
                          ]
                            .filter(Boolean)
                            .some((val) => String(val).toLowerCase().includes(query));
                        })
                        .map((participant) => {
                          const pSchool = Array.isArray(participant.schools)
                            ? participant.schools[0]
                            : participant.schools;
                          return (
                        <tr key={participant.id}>
                          <td className="px-4 py-3 font-mono">{participant.nup}</td>
                          <td className="px-4 py-3">{participant.name}</td>
                          <td className="px-4 py-3">
                            {pSchool ? (
                              <div className="flex items-center gap-2.5">
                                {pSchool.logo_url ? (
                                  <img
                                    src={pSchool.logo_url}
                                    alt={pSchool.name}
                                    className="w-7 h-7 rounded object-cover border border-slate-200 shrink-0"
                                  />
                                ) : (
                                  <div className="w-7 h-7 rounded bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                                    <Building2 className="w-3.5 h-3.5 text-slate-400" />
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <p className="font-medium text-slate-800 truncate">
                                    {pSchool.name}
                                    {pSchool.npsn ? ` (${pSchool.npsn})` : ""}
                                  </p>
                                  {(pSchool.city || pSchool.province) && (
                                    <p className="text-xs text-slate-500 truncate">
                                      {[pSchool.city, pSchool.province].filter(Boolean).join(", ")}
                                    </p>
                                  )}
                                </div>
                              </div>
                            ) : (
                              <span className="text-slate-400 text-xs">Belum diisi</span>
                            )}
                          </td>
                          <td className="px-4 py-3 capitalize">{(participant.role || "peserta").replace("_", " ")}</td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <button type="button" title="Edit peserta" onClick={() => setParticipantForm({ id: participant.id, nup: participant.nup, name: participant.name, password: "", email: participant.email || "", role: participant.role || "peserta" })} className="p-2 text-slate-600 hover:text-emerald-600">
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button type="button" title="Hapus peserta" onClick={() => void handleParticipantDelete(participant)} className="p-2 text-slate-600 hover:text-red-600">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* Profile Tab */}
          {currentTab === "profile" && (
            <div className="space-y-6">
              <div className="flex items-center gap-6">
                <div className="relative">
                  <div className="w-24 h-24 bg-emerald-100 rounded-full flex items-center justify-center">
                    <span className="text-3xl font-bold text-emerald-600">
                      {user?.name?.charAt(0).toUpperCase()}
                    </span>
                  </div>
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-slate-800">
                    {user?.name}
                  </h3>
                  <p className="text-slate-600 capitalize">
                    {user?.role?.replace("_", " ")}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Nama Lengkap
                  </label>
                  <input
                    type="text"
                    value={profile.name}
                    onChange={(event) => setProfile({ ...profile, name: event.target.value })}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Email
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-5 h-5" />
                    <input
                      type="email"
                      value={profile.email}
                      onChange={(event) => setProfile({ ...profile, email: event.target.value })}
                      className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    No. Telepon
                  </label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-5 h-5" />
                    <input
                      type="tel"
                      value={profile.phone}
                      onChange={(event) => setProfile({ ...profile, phone: event.target.value })}
                      placeholder="+62 xxx xxxx xxxx"
                      className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Role
                  </label>
                  <input
                    type="text"
                    value={user?.role?.replace("_", " ").toUpperCase()}
                    disabled
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg bg-slate-50 text-slate-600"
                  />
                </div>
              </div>
            </div>
          )}

          {/* School Tab */}
          {currentTab === "school" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center gap-6">
                <div className="relative">
                  {school.logo_url ? (
                    <img
                      src={school.logo_url}
                      alt={school.name || "Logo Sekolah"}
                      className="w-24 h-24 rounded-lg object-cover border border-slate-200 bg-white"
                    />
                  ) : (
                    <div className="w-24 h-24 bg-slate-100 rounded-lg flex items-center justify-center border-2 border-dashed border-slate-300">
                      <Building2 className="w-8 h-8 text-slate-400" />
                    </div>
                  )}
                </div>
                <div className="space-y-2">
                  <div>
                    <h3 className="text-lg font-semibold text-slate-800">
                      Logo Sekolah
                    </h3>
                    <p className="text-slate-600 text-sm">
                      Format: PNG, JPG, WebP (Max 2MB)
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg text-sm font-medium hover:bg-emerald-100 cursor-pointer transition">
                      <Upload className="w-4 h-4" />
                      <span>{logoUploading ? "Mengunggah..." : "Unggah Logo"}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleLogoUpload}
                        disabled={logoUploading}
                        className="hidden"
                      />
                    </label>
                    {school.logo_url && (
                      <button
                        type="button"
                        onClick={() => setSchool({ ...school, logo_url: null })}
                        className="px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded-lg transition"
                      >
                        Hapus Logo
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Nama Sekolah
                  </label>
                  <input
                    type="text"
                    value={school.name}
                    onChange={(event) => setSchool({ ...school, name: event.target.value })}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    NPSN
                  </label>
                  <input
                    type="text"
                    value={school.npsn}
                    onChange={(event) => setSchool({ ...school, npsn: event.target.value })}
                    placeholder="Nomor Pokok Sekolah Nasional"
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Alamat
                  </label>
                  <div className="relative">
                    <MapPin className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-5 h-5" />
                    <textarea
                      rows={3}
                      value={school.address}
                      onChange={(event) => setSchool({ ...school, address: event.target.value })}
                      className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Kota / Kabupaten
                  </label>
                  <input
                    type="text"
                    value={school.city}
                    onChange={(event) => setSchool({ ...school, city: event.target.value })}
                    placeholder="Contoh: Kota Malang"
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Provinsi
                  </label>
                  <input
                    type="text"
                    value={school.province}
                    onChange={(event) => setSchool({ ...school, province: event.target.value })}
                    placeholder="Contoh: Jawa Timur"
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Website
                  </label>
                  <div className="relative">
                    <Globe className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-5 h-5" />
                    <input
                      type="url"
                      value={school.website}
                      onChange={(event) => setSchool({ ...school, website: event.target.value })}
                      placeholder="https://sekolah.sch.id"
                      className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Email Sekolah
                  </label>
                  <input
                    type="email"
                      value={school.email}
                      onChange={(event) => setSchool({ ...school, email: event.target.value })}
                    placeholder="info@sekolah.sch.id"
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Notifications Tab */}
          {currentTab === "notifications" && (
            <div className="space-y-6">
              <h3 className="font-semibold text-slate-800">
                Preferensi Notifikasi
              </h3>

              <div className="space-y-4">
                {[
                  {
                    id: "stock_alert",
                    label: "Peringatan Stok Menipis",
                    description:
                      "Dapatkan notifikasi saat item mencapai minimum stok",
                  },
                  {
                    id: "expiring_items",
                    label: "Item Kadaluarsa",
                    description:
                      "Dapatkan notifikasi untuk item yang akan kadaluarsa",
                  },
                  {
                    id: "loan_reminders",
                    label: "Pengingat Peminjaman",
                    description:
                      "Dapatkan pengingat untuk peminjaman yang belum dikembalikan",
                  },
                  {
                    id: "damage_reports",
                    label: "Laporan Kerusakan",
                    description:
                      "Dapatkan notifikasi saat ada laporan kerusakan",
                  },
                  {
                    id: "new_loans",
                    label: "Peminjaman Baru",
                    description: "Dapatkan notifikasi saat ada peminjaman baru",
                  },
                ].map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between p-4 bg-slate-50 rounded-lg"
                  >
                    <div>
                      <p className="font-medium text-slate-800">{item.label}</p>
                      <p className="text-sm text-slate-600">
                        {item.description}
                      </p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={notifications[item.id as keyof typeof notifications]}
                        onChange={(event) =>
                          setNotifications({
                            ...notifications,
                            [item.id]: event.target.checked,
                          })
                        }
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-slate-300 peer-focus:ring-2 peer-focus:ring-emerald-500 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600" />
                    </label>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Security Tab */}
          {currentTab === "security" && (
            <div className="space-y-6">
              <h3 className="font-semibold text-slate-800">
                {isAdmin ? "Keamanan Akun" : "Ganti Password"}
              </h3>

              <div className="space-y-4">
                {[
                  { key: "currentPassword" as const, toggleKey: "current" as const, label: "Password Saat Ini" },
                  { key: "newPassword" as const, toggleKey: "next" as const, label: "Password Baru" },
                  { key: "confirmPassword" as const, toggleKey: "confirm" as const, label: "Konfirmasi Password Baru" },
                ].map((field) => {
                  const isVisible = showPasswords[field.toggleKey];
                  return (
                    <div key={field.key}>
                      <label className="block text-sm font-medium text-slate-700 mb-2">
                        {field.label}
                      </label>
                      <div className="relative">
                        <input
                          type={isVisible ? "text" : "password"}
                          value={security[field.key]}
                          onChange={(event) => setSecurity({ ...security, [field.key]: event.target.value })}
                          className="w-full px-4 py-2 pr-11 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPasswords((prev) => ({ ...prev, [field.toggleKey]: !prev[field.toggleKey] }))}
                          aria-label={isVisible ? `Sembunyikan ${field.label}` : `Perlihatkan ${field.label}`}
                          className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-700"
                        >
                          {isVisible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {isAdmin && (
                <div className="border-t border-slate-200 pt-6">
                  <h4 className="font-medium text-slate-800 mb-4">Sesi Aktif</h4>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between p-4 bg-slate-50 rounded-lg">
                      <div>
                        <p className="font-medium text-slate-800">
                          Chrome di Windows
                        </p>
                        <p className="text-sm text-slate-600">
                          Jakarta, Indonesia • Aktif sekarang
                        </p>
                      </div>
                      <span className="text-sm text-emerald-600 font-medium">
                        Sesi ini
                      </span>
                    </div>
                    <div className="flex items-center justify-between p-4 bg-slate-50 rounded-lg">
                      <div>
                        <p className="font-medium text-slate-800">
                          Firefox di Android
                        </p>
                        <p className="text-sm text-slate-600">
                          Jakarta, Indonesia • 2 hari lalu
                        </p>
                      </div>
                      <button className="text-red-600 hover:text-red-700 text-sm font-medium">
                        Revoke
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* System Tab */}
          {currentTab === "system" && (
            <div className="space-y-6">
              <h3 className="font-semibold text-slate-800">
                Pengaturan Sistem
              </h3>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Bahasa
                  </label>
                  <select value={system.language} onChange={(event) => setSystem({ ...system, language: event.target.value })} className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none">
                    <option value="id">Bahasa Indonesia</option>
                    <option value="en">English</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Zona Waktu
                  </label>
                  <select value={system.timezone} onChange={(event) => setSystem({ ...system, timezone: event.target.value })} className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none">
                    <option value="Asia/Jakarta">WIB (UTC+7)</option>
                    <option value="Asia/Makassar">WITA (UTC+8)</option>
                    <option value="Asia/Jayapura">WIT (UTC+9)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Format Tanggal
                  </label>
                  <select value={system.dateFormat} onChange={(event) => setSystem({ ...system, dateFormat: event.target.value })} className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none">
                    <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                    <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                    <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                  </select>
                </div>
              </div>

              <div className="border-t border-slate-200 pt-6">
                <h4 className="font-medium text-slate-800 mb-4">Tema</h4>
                <div className="grid grid-cols-3 gap-4">
                  {[
                    {
                      id: "light",
                      name: "Terang",
                      bg: "bg-white border-slate-300",
                    },
                    {
                      id: "dark",
                      name: "Gelap",
                      bg: "bg-slate-800 border-slate-700",
                    },
                    {
                      id: "auto",
                      name: "Otomatis",
                      bg: "bg-gradient-to-r from-white to-slate-800 border-slate-300",
                    },
                  ].map((theme) => (
                    <button
                      key={theme.id}
                      onClick={() => setSystem({ ...system, theme: theme.id })}
                      className={`p-4 rounded-lg border-2 transition ${
                        theme.id === system.theme
                          ? "border-emerald-500"
                          : "border-transparent"
                      }`}
                    >
                      <div className={`w-full h-12 rounded ${theme.bg} mb-2`} />
                      <p className="text-sm font-medium text-slate-800">
                        {theme.name}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="border-t border-slate-200 pt-6">
                <h4 className="font-medium text-slate-800 mb-4">Database</h4>
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-4 bg-slate-50 rounded-lg">
                    <div>
                      <p className="font-medium text-slate-800">Export Data</p>
                      <p className="text-sm text-slate-600">
                        Download semua data dalam format JSON
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        const blob = new Blob([JSON.stringify({ profile, school, notifications, system }, null, 2)], { type: "application/json" });
                        const url = URL.createObjectURL(blob);
                        const link = document.createElement("a");
                        link.href = url;
                        link.download = "inventorium-settings.json";
                        link.click();
                        URL.revokeObjectURL(url);
                      }}
                      className="text-emerald-600 hover:text-emerald-700 text-sm font-medium"
                    >
                      Export
                    </button>
                  </div>
                  <div className="flex items-center justify-between p-4 bg-red-50 rounded-lg">
                    <div>
                      <p className="font-medium text-red-800">Reset Data</p>
                      <p className="text-sm text-red-600">
                        Hapus semua data dan reset ke default
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        if (window.confirm("Reset preferensi lokal? Data inventaris tidak akan dihapus.")) {
                          localStorage.removeItem("inventorium_settings");
                          setNotifications({ stock_alert: true, expiring_items: true, loan_reminders: true, damage_reports: true, new_loans: true });
                          setSystem({ language: "id", timezone: "Asia/Jakarta", dateFormat: "DD/MM/YYYY", theme: "light" });
                          setSaveMessage("Preferensi lokal berhasil direset.");
                        }
                      }}
                      className="text-red-600 hover:text-red-700 text-sm font-medium"
                    >
                      Reset
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Save Button */}
          <div className="pt-6 border-t border-slate-200">
            <button
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center gap-2 bg-emerald-600 text-white px-6 py-3 rounded-lg hover:bg-emerald-700 transition"
            >
              <Save className="w-5 h-5" />
              <span>{saving ? "Menyimpan..." : "Simpan Perubahan"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
