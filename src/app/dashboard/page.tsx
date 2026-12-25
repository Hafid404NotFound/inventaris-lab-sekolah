"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { DashboardStats, Item, Lab } from "@/types/database";
import {
  Package,
  FlaskConical,
  AlertTriangle,
  TrendingUp,
  Clock,
} from "lucide-react";
import { getLabById, getLabs, getLabsBySchool } from "@/lib/supabase-labs";
import { getItemStats } from "@/lib/supabase-items";
import { getUserSchoolProfile } from "@/lib/supabase-schools";
import Link from "next/link";

export default function DashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats>({
    totalItems: 0,
    totalLabs: 0,
    lowStockAlerts: 0,
    activeLoans: 0,
  });
  const [recentLabs, setRecentLabs] = useState<Lab[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const isAdmin = user.role === "super_admin" || user.role === "kepala_lab";

    async function fetchDashboardData() {
      if (!user) return;
      try {
        setLoading(true);
        setError(null);

        let labs: Lab[] = [];
        let items: Pick<Item, "id" | "available_qty" | "min_stock_alert">[] = [];

        if (isAdmin) {
          // Super Admin / Kepala Lab melihat keseluruhan data semua sekolah
          const [labsResult, itemsResult] = await Promise.allSettled([
            getLabs(),
            getItemStats(),
          ]);

          if (cancelled) return;

          labs =
            labsResult.status === "fulfilled" && Array.isArray(labsResult.value)
              ? labsResult.value
              : [];
          items =
            itemsResult.status === "fulfilled" && Array.isArray(itemsResult.value)
              ? itemsResult.value
              : [];

          if (labsResult.status === "rejected" || itemsResult.status === "rejected") {
            console.error("Error fetching dashboard data:", {
              labsError:
                labsResult.status === "rejected" ? labsResult.reason : null,
              itemsError:
                itemsResult.status === "rejected" ? itemsResult.reason : null,
            });
            setError("Sebagian data dashboard gagal dimuat. Silakan coba lagi.");
          }
        } else {
          // Peserta hanya melihat data dari sekolahnya (dan lab miliknya)
          const userSchool = await getUserSchoolProfile(user.id, false);
          if (cancelled) return;

          if (userSchool?.id) {
            labs = (await getLabsBySchool(userSchool.id)) || [];
          }

          if (user.lab_id && !labs.some((lab) => lab.id === user.lab_id)) {
            try {
              const ownLab = await getLabById(user.lab_id);
              if (ownLab) labs = [ownLab, ...labs];
            } catch {
              // Ignore if own lab is unavailable
            }
          }

          if (cancelled) return;

          const labIds = labs.map((lab) => lab.id);
          items = await getItemStats(labIds);
          if (cancelled) return;
        }

        // Calculate stats
        const totalItems = items.length;
        const totalLabs = labs.length;
        const lowStockAlerts = items.filter(
          (item) =>
            item &&
            typeof item.available_qty === "number" &&
            typeof item.min_stock_alert === "number" &&
            item.available_qty <= item.min_stock_alert,
        ).length;

        setStats({
          totalItems,
          totalLabs,
          lowStockAlerts,
          activeLoans: 0,
        });

        setRecentLabs(labs);
      } catch (err) {
        if (cancelled) return;
        console.error("Error fetching dashboard data:", err);
        setError("Gagal memuat data dashboard. Silakan coba lagi.");
        setStats({
          totalItems: 0,
          totalLabs: 0,
          lowStockAlerts: 0,
          activeLoans: 0,
        });
        setRecentLabs([]);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void fetchDashboardData();
    return () => {
      cancelled = true;
    };
  }, [reloadTick, user]);

  const statCards = [
    {
      title: "Total Item",
      value: stats.totalItems,
      icon: Package,
      color: "bg-blue-500",
      trend: "+12%",
    },
    {
      title: "Total Lab",
      value: stats.totalLabs,
      icon: FlaskConical,
      color: "bg-emerald-500",
      trend: "+0%",
    },
    {
      title: "Stok Menipis",
      value: stats.lowStockAlerts,
      icon: AlertTriangle,
      color: "bg-amber-500",
      trend: "+2",
    },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Welcome */}
      <div>
        <h1 className="text-2xl font-bold text-slate-800">
          Selamat datang, {user?.name}!
        </h1>
        <p className="text-slate-600 mt-1">
          Berikut adalah ringkasan aktivitas laboratorium hari ini.
        </p>
      </div>

      {error && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setReloadTick((n) => n + 1)}
            className="shrink-0 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 cursor-pointer"
          >
            Coba Lagi
          </button>
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((stat) => (
          <div
            key={stat.title}
            className="bg-white rounded-xl p-6 shadow-sm border border-slate-200 hover:shadow-md transition"
          >
            <div className="flex items-center justify-between">
              <div className={`p-3 rounded-lg ${stat.color}`}>
                <stat.icon className="w-6 h-6 text-white" />
              </div>
              <div className="flex items-center gap-1 text-sm text-emerald-600">
                <TrendingUp className="w-4 h-4" />
                {stat.trend}
              </div>
            </div>
            <div className="mt-4">
              <p className="text-3xl font-bold text-slate-800">{stat.value}</p>
              <p className="text-sm text-slate-600 mt-1">{stat.title}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Recent Labs */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200">
        <div className="p-6 border-b border-slate-200">
          <h2 className="text-lg font-semibold text-slate-800">Laboratorium</h2>
          <p className="text-sm text-slate-600 mt-1">
            Daftar laboratorium di sekolah Anda
          </p>
        </div>
        <div className="divide-y divide-slate-200">
          {recentLabs.map((lab) => (
            <div
              key={lab.id}
              className="p-6 hover:bg-slate-50 transition cursor-pointer"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-4">
                  <div className="p-3 bg-emerald-100 rounded-lg">
                    <FlaskConical className="w-6 h-6 text-emerald-600" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-slate-800">{lab.name}</h3>
                    <p className="text-sm text-slate-600 mt-1">
                      {lab.category}
                    </p>
                    <div className="flex items-center gap-4 mt-2 text-sm text-slate-500">
                      <span>{lab.pic_name}</span>
                      <span>•</span>
                      <span>{lab.location}</span>
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="flex items-center gap-1 text-sm text-slate-500">
                    <Clock className="w-4 h-4" />
                    <span>Aktif</span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="bg-linear-to-r from-emerald-500 to-emerald-600 rounded-xl p-6 text-white">
        <h2 className="text-lg font-semibold mb-4">Aksi Cepat</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Link
            href="/dashboard/items"
            className="bg-white/20 hover:bg-white/30 transition rounded-lg p-4 text-center block"
          >
            <Package className="w-6 h-6 mx-auto mb-2" />
            <span className="text-sm">Tambah Item</span>
          </Link>
          <Link
            href="/dashboard/labs"
            className="bg-white/20 hover:bg-white/30 transition rounded-lg p-4 text-center block"
          >
            <FlaskConical className="w-6 h-6 mx-auto mb-2" />
            <span className="text-sm">Kelola Lab</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
