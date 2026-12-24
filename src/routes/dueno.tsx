import { createFileRoute } from "@tanstack/react-router";
import { OwnerApp } from "@/components/mesa/owner-app";

export const Route = createFileRoute("/dueno")({
  component: OwnerApp,
  head: () => ({ meta: [{ title: "Dueño · MESA" }] }),
});
