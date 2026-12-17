"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import Sidebar from "@/components/admin/Sidebar";
import Header from "@/components/admin/Header";
import { X } from "lucide-react";
import { useAdminRole } from "@/lib/useAdminRole";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pathname = usePathname();
  const { role, loading } = useAdminRole();

  // 1. Never show Sidebar or Header on the login page
  if (pathname?.startsWith("/admin/login")) {
    return <>{children}</>;
  }

  // 2. Wait while verifying session & role
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-100">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-orange-200 border-t-orange-500" />
      </div>
    );
  }

  // 3. Do not render the admin sidebar/shell if the user has no valid role (redirecting to login)
  if (!role) {
    return null;
  }

  return (
    <div className="flex min-h-screen bg-gray-100">
      {/* Desktop Sidebar */}
      <div className="hidden md:block md:w-64 md:shrink-0">
        <div className="fixed inset-y-0 z-30 w-64 overflow-y-auto">
          <Sidebar role={role} />
        </div>
      </div>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/50 transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 flex w-64 flex-col overflow-y-auto bg-slate-950 text-white">
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="absolute right-4 top-4 rounded-lg p-1.5 text-gray-400 hover:bg-slate-800 hover:text-white"
              aria-label="Close Sidebar"
            >
              <X size={20} />
            </button>
            <Sidebar role={role} />
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <Header onOpenMobileMenu={() => setMobileMenuOpen(true)} />
        <main className="flex-1 p-4 sm:p-6 md:p-8">{children}</main>
      </div>
    </div>
  );
}