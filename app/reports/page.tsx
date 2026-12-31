import { redirect } from "next/navigation";

// Retire the standalone report-center UI without deleting its stored files.
export default function ReportsPage() {
  redirect("/research");
}
