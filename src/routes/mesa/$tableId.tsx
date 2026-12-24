import { createFileRoute } from "@tanstack/react-router";
import { GuestTable } from "@/components/mesa/guest-table";

export const Route = createFileRoute("/mesa/$tableId")({
  component: MesaPage,
  head: () => ({ meta: [{ title: "Mesa · MESA" }] }),
});

function MesaPage() {
  const { tableId } = Route.useParams();
  return <GuestTable businessId="norte" tableId={tableId} />;
}
