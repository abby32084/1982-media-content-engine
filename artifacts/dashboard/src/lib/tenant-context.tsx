import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { useListUserTenantRoles } from "@workspace/api-client-react";
import { UserTenantRole } from "@workspace/api-client-react/src/generated/api.schemas";

interface TenantContextType {
  activeTenantId: number | null;
  setActiveTenantId: (id: number) => void;
  activeTenant: UserTenantRole | null;
  tenants: UserTenantRole[];
  isLoading: boolean;
}

const TenantContext = createContext<TenantContextType | undefined>(undefined);

export function TenantProvider({ children }: { children: ReactNode }) {
  const [activeTenantId, setActiveTenantIdState] = useState<number | null>(() => {
    const stored = localStorage.getItem("activeTenantId");
    return stored ? parseInt(stored, 10) : null;
  });

  const { data: tenants = [], isLoading } = useListUserTenantRoles();

  useEffect(() => {
    if (!isLoading && tenants.length > 0) {
      if (!activeTenantId || !tenants.some((t) => t.tenantId === activeTenantId)) {
        setActiveTenantIdState(tenants[0].tenantId);
        localStorage.setItem("activeTenantId", tenants[0].tenantId.toString());
      }
    }
  }, [tenants, isLoading, activeTenantId]);

  const setActiveTenantId = (id: number) => {
    setActiveTenantIdState(id);
    localStorage.setItem("activeTenantId", id.toString());
  };

  const activeTenant = tenants.find((t) => t.tenantId === activeTenantId) || null;

  return (
    <TenantContext.Provider
      value={{
        activeTenantId,
        setActiveTenantId,
        activeTenant,
        tenants,
        isLoading,
      }}
    >
      {children}
    </TenantContext.Provider>
  );
}

export function useTenant() {
  const context = useContext(TenantContext);
  if (context === undefined) {
    throw new Error("useTenant must be used within a TenantProvider");
  }
  return context;
}
