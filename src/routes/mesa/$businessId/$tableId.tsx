import { createFileRoute } from "@tanstack/react-router";
import { GuestTable } from "@/components/mesa/guest-table";

export const Route = createFileRoute("/mesa/$businessId/$tableId")({
  component: MesaPage,
  head: () => ({ meta: [{ title: "Mesa · MESA" }] }),
});

function MesaPage() {
  const { businessId, tableId } = Route.useParams();
  return <GuestTable businessId={businessId} tableId={tableId} />;
}
