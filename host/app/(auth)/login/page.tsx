import { LoginForm } from "@/components/auth/login-form";
import { safeReturnTo } from "@/lib/auth/routing";
import type { LoginSearchParams } from "@/lib/auth/types";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<LoginSearchParams>;
}) {
  const params = await searchParams;
  return <LoginForm returnTo={safeReturnTo(params.returnTo)} />;
}
