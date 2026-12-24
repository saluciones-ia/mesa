import { createFileRoute } from "@tanstack/react-router";
import { PlatformApp } from "@/components/mesa/platform-app";

export const Route = createFileRoute("/panel")({
  component: PlatformApp,
  head: () => ({ meta: [{ title: "Negocios · MESA" }] }),
});
