import { requireAuth } from "@/lib/auth";
import MainLayout from "@/components/layout/MainLauout";
export const instant = false;
export default async function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {

  const user = await requireAuth();

  return (
    <MainLayout user={user}>
      {children}
    </MainLayout>
  );
}