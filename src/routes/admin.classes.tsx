import { createFileRoute } from "@tanstack/react-router";
import { AdminClassesPage } from "@/features/admin/pages/classes/AdminClassesPage";

export const Route = createFileRoute("/admin/classes")({
  component: AdminClassesPage,
});
