import { createFileRoute } from "@tanstack/react-router";
import { MyReportsView } from "@/features/shared/reports/MyReportsView";

export const Route = createFileRoute("/enseignant/signalements")({
  component: MyReportsView,
});
