import { useTenant } from "@/lib/tenant-context";
import { useListStudioOutputs } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { format, isFuture, isPast } from "date-fns";
import { Calendar as CalendarIcon, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export default function CalendarPage() {
  const { activeTenantId } = useTenant();

  const { data: outputs = [], isLoading } = useListStudioOutputs(
    { tenantId: activeTenantId!, status: "scheduled" },
    { query: { enabled: !!activeTenantId, queryKey: ["listStudioOutputs", activeTenantId, "all", "scheduled"] } }
  );

  const sortedOutputs = [...outputs].sort((a, b) => {
    if (!a.scheduledAt) return 1;
    if (!b.scheduledAt) return -1;
    return new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime();
  });

  if (!activeTenantId) return null;

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Calendar View</h1>
        <p className="text-muted-foreground mt-1">Scheduled content timeline.</p>
      </div>

      <div className="relative border-l-2 border-muted pl-8 ml-4 space-y-8 pb-12">
        {isLoading ? (
          Array(3).fill(0).map((_, i) => <Skeleton key={i} className="h-32 w-full max-w-2xl" />)
        ) : sortedOutputs.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground bg-card rounded-lg border border-border max-w-2xl -ml-8">
            <CalendarIcon className="w-12 h-12 mx-auto mb-4 text-muted-foreground/50" />
            No content scheduled currently.
          </div>
        ) : (
          sortedOutputs.map((output) => {
            const isDone = output.scheduledAt ? isPast(new Date(output.scheduledAt)) : false;
            
            return (
              <div key={output.id} className="relative max-w-3xl">
                <div className={`absolute -left-[41px] p-2 rounded-full border-2 bg-background ${isDone ? 'border-muted-foreground text-muted-foreground' : 'border-primary text-primary'}`}>
                  <Clock className="w-4 h-4" />
                </div>
                
                <Card className={isDone ? 'opacity-60' : ''}>
                  <CardContent className="p-6">
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <div className="font-semibold text-lg flex items-center gap-2">
                          {output.scheduledAt ? format(new Date(output.scheduledAt), "EEEE, MMMM d, yyyy") : "Unscheduled"}
                          {output.scheduledAt && (
                            <span className="text-sm font-normal text-muted-foreground">
                              at {format(new Date(output.scheduledAt), "h:mm a")}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Badge variant="outline">{output.studioType.replace('_', ' ')}</Badge>
                        {output.channel && <Badge variant="secondary">{output.channel}</Badge>}
                      </div>
                    </div>
                    
                    <div className="text-sm text-foreground bg-muted/50 p-4 rounded-md line-clamp-3">
                      {output.draftContent || "No content provided."}
                    </div>
                  </CardContent>
                </Card>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
