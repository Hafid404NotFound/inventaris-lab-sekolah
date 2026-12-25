'use client'

import { useState, useEffect } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import { getUserSchoolProfile, SchoolProfile } from '@/lib/supabase-schools'
import {
  LayoutDashboard,
  FlaskConical,
  Package,
  ScanLine,
  Settings,
  LogOut,
  Menu,
  School,
  Building2
} from 'lucide-react'

interface DashboardLayoutProps {
  children: React.ReactNode
}

const navigation = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Pilih Lab', href: '/dashboard/labs', icon: FlaskConical },
  { name: 'Ruangan', href: '/ruangan', icon: School },
  { name: 'Barang', href: '/dashboard/items', icon: Package },
  { name: 'Scan QR', href: '/dashboard/scan', icon: ScanLine },
  { name: 'Pengaturan', href: '/dashboard/settings', icon: Settings },
]

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [schoolProfile, setSchoolProfile] = useState<SchoolProfile | null>(null)
  const { user, logout } = useAuth()
  const router = useRouter()
  const pathname = usePathname()
  const visibleNavigation = navigation
  const isAdmin = user?.role === 'super_admin' || user?.role === 'kepala_lab'

  useEffect(() => {
    if (!user) return
    let active = true
    const loadSchool = async () => {
      const profile = await getUserSchoolProfile(user.id, isAdmin)
      if (active) setSchoolProfile(profile)
    }
    void loadSchool()
    const handleSchoolUpdate = () => void loadSchool()
    window.addEventListener('inventorium:school-updated', handleSchoolUpdate)
    return () => {
      active = false
      window.removeEventListener('inventorium:school-updated', handleSchoolUpdate)
    }
  }, [isAdmin, user])

  const handleLogout = () => {
    logout()
    router.push('/login')
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Mobile sidebar backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed top-0 left-0 z-50 h-full w-64 bg-slate-900 text-white transform transition-transform duration-300 ease-in-out lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex flex-col h-full">
          {/* Logo */}
          <div className="flex items-center gap-3 p-6 border-b border-slate-700">
            <Image
              src="/logo.png"
              alt="Logo Universitas Negeri Malang dan TUK FMIPA UM"
              width={80}
              height={80}
              className="h-20 w-20 shrink-0 object-contain"
            />
            <div>
              <h1 className="text-xl font-bold">inventoriUM</h1>
              <p className="text-xs text-slate-400">Manajemen Lab Sekolah</p>
            </div>
          </div>

          {/* User info */}
          <div className="p-4 border-b border-slate-700">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-emerald-500 rounded-full flex items-center justify-center font-semibold">
                {user?.name?.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{user?.name}</p>
                <p className="text-xs text-slate-400 capitalize">{user?.role?.replace('_', ' ')}</p>
              </div>
            </div>
          </div>

          {/* Navigation */}
          <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
            {visibleNavigation.map((item) => {
              const isActive = pathname === item.href ||
                (item.href === '/ruangan' && (pathname.startsWith('/ruangan') || pathname.startsWith('/inventaris/ruangan'))) ||
                (item.href === '/dashboard/items' && (pathname.startsWith('/dashboard/items') || pathname.startsWith('/barang')))
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                    isActive
                      ? 'bg-white text-slate-900 font-semibold shadow-sm'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                  onClick={() => setSidebarOpen(false)}
                >
                  <item.icon className="w-5 h-5" />
                  <span className="text-sm font-medium">{item.name}</span>
                </Link>
              )
            })}
          </nav>

          {/* Logout */}
          <div className="p-4 border-t border-slate-700">
            <button
              onClick={handleLogout}
              className="flex items-center gap-3 px-4 py-3 w-full text-slate-300 hover:bg-slate-800 hover:text-white rounded-lg transition-colors"
            >
              <LogOut className="w-5 h-5" />
              <span className="text-sm font-medium">Keluar</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className="lg:pl-64">
        {/* Top bar */}
        <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
          <div className="flex items-center justify-between px-4 py-4">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg hover:bg-slate-100"
            >
              <Menu className="w-6 h-6 text-slate-600" />
            </button>
            <div className="flex-1 lg:hidden">
              <h1 className="text-lg font-semibold text-slate-800">inventoriUM</h1>
            </div>
            <div className="hidden lg:block">
              <h2 className="text-lg font-semibold text-slate-800">
                {visibleNavigation.find((item) => item.href === pathname)?.name || 'Dashboard'}
              </h2>
            </div>
            {schoolProfile && (schoolProfile.name || schoolProfile.logo_url) && (
              <div className="flex items-center gap-2.5 ml-auto pl-3">
                {schoolProfile.logo_url ? (
                  <img
                    src={schoolProfile.logo_url}
                    alt={schoolProfile.name || 'Logo Sekolah'}
                    className="w-8 h-8 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                    <Building2 className="w-4 h-4 text-slate-500" />
                  </div>
                )}
                <div className="hidden sm:block text-right min-w-0">
                  <p className="text-sm font-semibold text-slate-800 truncate max-w-[200px]">
                    {schoolProfile.name}
                  </p>
                  {(schoolProfile.city || schoolProfile.province) && (
                    <p className="text-[11px] text-slate-500 truncate max-w-[200px]">
                      {[schoolProfile.city, schoolProfile.province].filter(Boolean).join(', ')}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Page content */}
        <main className="p-4 lg:p-8">{children}</main>
      </div>
    </div>
  )
}