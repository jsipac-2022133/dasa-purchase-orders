
import "server-only";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";

export async function getCurrentUser() {
  const supabase = await createClient();

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  const profile = await prisma.user.findUnique({
    where: {
      authId: user.id,
    },
  });

  if (!profile || !profile.active) {
    return null;
  }

  return profile;
}

export async function requireUser() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  return user;
}

export async function requireInternalUser() {
  const user = await requireUser();

  if (user.role !== "INTERNAL") {
    redirect("/dashboard");
  }

  return user;
}
