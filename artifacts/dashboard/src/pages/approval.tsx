import { useTenant } from "@/lib/tenant-context";
import { useListPendingApproval, useUpdateStudioOutput } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import { Check, X } from "lucide-react";

export default function Approval() {
  const { activeTenantId } = useTenant();
  const queryClient = useQueryClient();

  const { data: outputs = [], isLoading } = useListPendingApproval(
    { tenantId: activeTenantId! },
    { query: { enabled: !!activeTenantId, queryKey: ["listPendingApproval", activeTenantId] } }
  );

  const updateOutput = useUpdateStudioOutput();

  const handleApprove = (id: number) => {
    updateOutput.mutate({ id, data: { status: "approved", approvedAt: new Date().toISOString() } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["listPendingApproval"] });
        queryClient.invalidateQueries({ queryKey: ["dashboardSummary"] });
      }
    });
  };

  const handleReject = (id: number) => {
    updateOutput.mutate({ id, data: { status: "rejected" } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["listPendingApproval"] });
      }
    });
  };

  if (!activeTenantId) return null;

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Approval Queue</h1>
        <p className="text-muted-foreground mt-1">Review and approve studio outputs.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {isLoading ? (
          Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-64 w-full" />)
        ) : outputs.length === 0 ? (
          <div className="col-span-full text-center py-12 text-muted-foreground bg-card rounded-lg border border-border">
            No outputs pending approval.
          </div>
        ) : (
          outputs.map((output) => (
            <Card key={output.id} className="flex flex-col">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <CardTitle className="text-lg">Output #{output.id}</CardTitle>
                  <Badge variant="outline">{output.studioType.replace('_', ' ')}</Badge>
                </div>
                <div className="text-xs text-muted-foreground mt-2">
                  Created {format(new Date(output.createdAt), "MMM d, yyyy")}
                  {output.channel && ` • ${output.channel}`}
                </div>
              </CardHeader>
              <CardContent className="flex-1">
                <div className="bg-muted/50 p-4 rounded-md text-sm whitespace-pre-wrap max-h-48 overflow-y-auto">
                  {output.draftContent || "No draft content provided."}
                </div>
              </CardContent>
              <CardFooter className="flex justify-end gap-2 pt-4 border-t border-border">
                <Button 
                  variant="outline" 
                  className="text-destructive hover:bg-destructive/10"
                  onClick={() => handleReject(output.id)}
                  disabled={updateOutput.isPending}
                >
                  <X className="w-4 h-4 mr-2" />
                  Reject
                </Button>
                <Button 
                  className="bg-primary text-primary-foreground"
                  onClick={() => handleApprove(output.id)}
                  disabled={updateOutput.isPending}
                >
                  <Check className="w-4 h-4 mr-2" />
                  Approve
                </Button>
              </CardFooter>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
