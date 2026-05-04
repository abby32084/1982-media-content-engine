import { useState } from "react";
import { useTenant } from "@/lib/tenant-context";
import {
  useGetDashboardSummary,
  useGetRecentActivity,
  useGetSyncStatus,
  useTriggerSync,
  useCreateIdea,
  getGetDashboardSummaryQueryKey,
  getGetRecentActivityQueryKey,
  getGetSyncStatusQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import {
  Lightbulb, CheckSquare, Send, Film, Activity,
  RefreshCw, Plus, Wifi, WifiOff, AlertCircle
} from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";

const quickIdeaSchema = z.object({
  title: z.string().min(1, "Title is required"),
  intent: z.string().optional(),
});

function SyncHealthDot({ health }: { health?: string }) {
  if (!health) return null;
  const cfg: Record<string, { color: string; label: string }> = {
    green: { color: "bg-emerald-500", label: "Synced" },
    yellow: { color: "bg-amber-400", label: "Stale" },
    red: { color: "bg-red-500", label: "Error" },
  };
  const c = cfg[health] ?? cfg.yellow;
  return (
    <span className="flex items-center gap-1.5">
      <span className={`inline-block w-2 h-2 rounded-full ${c.color} animate-pulse`} />
      <span className="text-xs font-medium text-muted-foreground">{c.label}</span>
    </span>
  );
}

export default function Dashboard() {
  const { activeTenantId } = useTenant();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [isQuickIdeaOpen, setIsQuickIdeaOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  const { data: summary, isLoading: isSummaryLoading } = useGetDashboardSummary(
    { tenantId: activeTenantId! },
    { query: { enabled: !!activeTenantId, queryKey: ["dashboardSummary", activeTenantId] } }
  );

  const { data: activity = [], isLoading: isActivityLoading } = useGetRecentActivity(
    { tenantId: activeTenantId!, limit: 10 },
    { query: { enabled: !!activeTenantId, queryKey: ["recentActivity", activeTenantId] } }
  );

  const { data: syncStatus } = useGetSyncStatus(
    { tenantId: activeTenantId! },
    { query: { enabled: !!activeTenantId, queryKey: ["syncStatus", activeTenantId], refetchInterval: 30000 } }
  );

  const triggerSync = useTriggerSync();
  const createIdea = useCreateIdea();

  const form = useForm<z.infer<typeof quickIdeaSchema>>({
    resolver: zodResolver(quickIdeaSchema),
    defaultValues: { title: "", intent: "thought_leadership" },
  });

  const handleManualSync = async () => {
    if (!activeTenantId || isSyncing) return;
    setIsSyncing(true);
    try {
      const result = await triggerSync.mutateAsync({ data: { tenantId: activeTenantId, direction: "pull" } });
      toast({
        title: result.success ? "Sync complete" : "Sync finished with errors",
        description: result.message,
        variant: result.success ? "default" : "destructive",
      });
      queryClient.invalidateQueries({ queryKey: ["dashboardSummary"] });
      queryClient.invalidateQueries({ queryKey: ["recentActivity"] });
      queryClient.invalidateQueries({ queryKey: ["syncStatus"] });
    } catch {
      toast({ title: "Sync failed", description: "Could not connect to Notion.", variant: "destructive" });
    } finally {
      setIsSyncing(false);
    }
  };

  const onQuickIdea = (data: z.infer<typeof quickIdeaSchema>) => {
    if (!activeTenantId) return;
    createIdea.mutate(
      { data: { tenantId: activeTenantId, title: data.title, intent: data.intent, status: "raw", sourceType: "manual" } },
      {
        onSuccess: () => {
          setIsQuickIdeaOpen(false);
          form.reset();
          toast({ title: "Idea captured", description: `"${data.title}" added to backlog.` });
          queryClient.invalidateQueries({ queryKey: ["dashboardSummary"] });
          queryClient.invalidateQueries({ queryKey: ["listIdeas"] });
        },
      }
    );
  };

  const activityTypeColor: Record<string, string> = {
    idea_created: "bg-blue-500",
    notion_sync_pull: "bg-purple-500",
    notion_sync_push: "bg-violet-500",
    studio_output_approved: "bg-emerald-500",
    studio_output_published: "bg-green-600",
  };

  if (!activeTenantId) return null;

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-8">
      {/* Header + Quick Actions */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground mt-1">Overview of your content engine.</p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={handleManualSync}
            disabled={isSyncing || !syncStatus?.isConfigured}
            className="flex items-center gap-2"
          >
            <RefreshCw className={`h-4 w-4 ${isSyncing ? "animate-spin" : ""}`} />
            {isSyncing ? "Syncing…" : "Sync Notion"}
          </Button>
          <Dialog open={isQuickIdeaOpen} onOpenChange={setIsQuickIdeaOpen}>
            <DialogTrigger asChild>
              <Button size="sm" className="flex items-center gap-2">
                <Plus className="h-4 w-4" />
                Quick Idea
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Capture Quick Idea</DialogTitle>
              </DialogHeader>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onQuickIdea)} className="space-y-4">
                  <FormField
                    control={form.control}
                    name="title"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>What's the idea?</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g. The cost of not building in public" autoFocus {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="intent"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Intent</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="personal_brand">Personal Brand</SelectItem>
                            <SelectItem value="radicl_promotional">Promotional</SelectItem>
                            <SelectItem value="thought_leadership">Thought Leadership</SelectItem>
                            <SelectItem value="educational">Educational</SelectItem>
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )}
                  />
                  <div className="flex justify-end pt-2">
                    <Button type="submit" disabled={createIdea.isPending}>
                      {createIdea.isPending ? "Saving…" : "Save Idea"}
                    </Button>
                  </div>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        <StatCard title="Total Ideas" value={summary?.totalIdeas} icon={Lightbulb} isLoading={isSummaryLoading} />
        <StatCard title="This Week" value={summary?.ideasThisWeek} icon={Lightbulb} isLoading={isSummaryLoading} />
        <StatCard title="Pending Approval" value={summary?.pendingApproval} icon={CheckSquare} isLoading={isSummaryLoading} />
        <StatCard title="Published (Month)" value={summary?.publishedThisMonth} icon={Send} isLoading={isSummaryLoading} />
        <StatCard title="Active Studios" value={summary?.activeStudios} icon={Film} isLoading={isSummaryLoading} />
      </div>

      {/* Sync Status Banner */}
      <Card className="border-border/60">
        <CardContent className="p-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            {syncStatus?.isConfigured ? (
              <Wifi className="h-5 w-5 text-muted-foreground" />
            ) : (
              <WifiOff className="h-5 w-5 text-muted-foreground" />
            )}
            <div>
              <div className="flex items-center gap-3">
                <span className="text-sm font-medium">Notion Sync</span>
                <SyncHealthDot health={syncStatus?.syncHealth} />
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                {!syncStatus?.isConfigured
                  ? "Not configured — add Notion Brain DB ID in Settings"
                  : syncStatus.lastSyncAt
                  ? `Last synced ${formatDistanceToNow(new Date(syncStatus.lastSyncAt))} ago${syncStatus.lastSyncErrors > 0 ? ` • ${syncStatus.lastSyncErrors} errors` : ""}`
                  : "No sync run yet"}
              </p>
            </div>
          </div>
          {syncStatus?.lastSyncErrors! > 0 && (
            <div className="flex items-center gap-1.5 text-amber-600 text-xs font-medium">
              <AlertCircle className="h-4 w-4" />
              {syncStatus?.lastSyncErrors} errors in last sync
            </div>
          )}
          {!syncStatus?.isConfigured && (
            <Badge variant="outline" className="text-muted-foreground text-xs">Setup required</Badge>
          )}
        </CardContent>
      </Card>

      {/* Activity + Intents */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Activity className="h-5 w-5" />
              Recent Activity
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isActivityLoading ? (
              <div className="space-y-4">
                {[1, 2, 3].map(i => <Skeleton key={i} className="h-12 w-full" />)}
              </div>
            ) : activity.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground text-sm">No recent activity.</div>
            ) : (
              <div className="space-y-3">
                {activity.map(item => (
                  <div key={item.id} className="flex items-start gap-3 pb-3 border-b border-border last:border-0 last:pb-0">
                    <div className={`w-2 h-2 mt-2 rounded-full shrink-0 ${activityTypeColor[item.type] ?? "bg-muted-foreground"}`} />
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{item.description}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {format(new Date(item.createdAt), "MMM d, h:mm a")}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Top Intents</CardTitle>
          </CardHeader>
          <CardContent>
            {isSummaryLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map(i => <Skeleton key={i} className="h-8 w-full" />)}
              </div>
            ) : summary?.topIntents && summary.topIntents.length > 0 ? (
              <div className="space-y-3">
                {summary.topIntents.map((intent, idx) => {
                  const max = summary.topIntents[0]?.count ?? 1;
                  const pct = Math.round((intent.count / max) * 100);
                  return (
                    <div key={intent.intent}>
                      <div className="flex items-center justify-between text-sm mb-1">
                        <span className="font-medium capitalize">{intent.intent.replace(/_/g, " ")}</span>
                        <span className="text-muted-foreground tabular-nums">{intent.count}</span>
                      </div>
                      <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full bg-primary rounded-full transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground text-sm">No data yet.</div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function StatCard({
  title, value, icon: Icon, isLoading,
}: {
  title: string; value?: number; icon: any; isLoading: boolean;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{title}</CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-8 w-14" />
        ) : (
          <div className="text-2xl font-bold tabular-nums">{value ?? 0}</div>
        )}
      </CardContent>
    </Card>
  );
}
