import { useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";

export function OwnerApp() {
  const navigate = useNavigate();
  useEffect(() => {
    void navigate({ to: "/negocio/$businessId", params: { businessId: "norte" }, replace: true });
  }, [navigate]);
  return <main className="min-h-dvh bg-bg" />;
}
