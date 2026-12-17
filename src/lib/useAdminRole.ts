"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { supabase } from "@/lib/supabase";

export type AdminRole = "super_admin" | "camp_registrar" | null;

const REGISTRAR_ALLOWED_PATHS = [
  "/admin/camp-registrations",
  "/admin/onsite-registration",
  "/admin/team-roster"
];

export function useAdminRole() {
  const [role, setRole] = useState<AdminRole>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    let isMounted = true;

    async function checkRole() {
      if (pathname === "/admin/login") {
        if (isMounted) setLoading(false);
        return;
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();

      // Not logged in -> send straight to login page
      if (!user?.email) {
        if (isMounted) {
          setRole(null);
          setLoading(false);
        }
        router.replace("/admin/login");
        return;
      }

      const { data } = await supabase
        .from("admin_roles")
        .select("role")
        .ilike("email", user.email.trim())
        .maybeSingle();

      const userRole = (data?.role as AdminRole) || null;

      if (isMounted) {
        setRole(userRole);
        setLoading(false);
      }

      if (
        userRole === "camp_registrar" &&
        !REGISTRAR_ALLOWED_PATHS.some((p) => pathname.startsWith(p))
      ) {
        router.replace("/admin/camp-registrations");
      }
    }

    checkRole();

    return () => {
      isMounted = false;
    };
  }, [pathname, router]);

  return { role, loading };
}