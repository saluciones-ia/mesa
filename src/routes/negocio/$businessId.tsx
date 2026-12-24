import { createFileRoute } from "@tanstack/react-router";
import { StaffDoor } from "@/components/mesa/staff-app";

export const Route = createFileRoute("/negocio/$businessId")({
  component: NegocioPage,
  head: () => ({ meta: [{ title: "Equipo · MESA" }] }),
});

function NegocioPage() {
  const { businessId } = Route.useParams();
  return <StaffDoor businessId={businessId} />;
}
