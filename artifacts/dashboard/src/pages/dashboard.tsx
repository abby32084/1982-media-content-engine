import { useTenant } from "@/lib/tenant-context";
import { useGetDashboardSummary, useGetRecentActivity } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Lightbulb, CheckSquare, Send, Film, Activity } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";

export default function Dashboard() {
  const { activeTenantId } = useTenant();

  const { data: summary, isLoading: isSummaryLoading } = useGetDashboardSummary(
    { tenantId: activeTenantId! },
    { query: { enabled: !!activeTenantId, queryKey: ["dashboardSummary", activeTenantId] } }
  );

  const { data: activity = [], isLoading: isActivityLoading } = useGetRecentActivity(
    { tenantId: activeTenantId!, limit: 10 },
    { query: { enabled: !!activeTenantId, queryKey: ["recentActivity", activeTenantId] } }
  );

  if (!activeTenantId) return null;

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground mt-1">Overview of your content engine.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard title="Total Ideas" value={summary?.totalIdeas} icon={Lightbulb} isLoading={isSummaryLoading} />
        <StatCard title="Ideas This Week" value={summary?.ideasThisWeek} icon={Lightbulb} isLoading={isSummaryLoading} />
        <StatCard title="Pending Approval" value={summary?.pendingApproval} icon={CheckSquare} isLoading={isSummaryLoading} />
        <StatCard title="Published (Month)" value={summary?.publishedThisMonth} icon={Send} isLoading={isSummaryLoading} />
        <StatCard title="Active Studios" value={summary?.activeStudios} icon={Film} isLoading={isSummaryLoading} />
      </div>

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
              <div className="text-center py-8 text-muted-foreground">No recent activity.</div>
            ) : (
              <div className="space-y-4">
                {activity.map(item => (
                  <div key={item.id} className="flex items-start gap-4 pb-4 border-b border-border last:border-0 last:pb-0">
                    <div className="w-2 h-2 mt-2 rounded-full bg-primary shrink-0" />
                    <div>
                      <p className="text-sm font-medium">{item.description}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {format(new Date(item.createdAt), "MMM d, yyyy h:mm a")} • {item.type}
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
              <div className="space-y-4">
                {[1, 2, 3].map(i => <Skeleton key={i} className="h-8 w-full" />)}
              </div>
            ) : summary?.topIntents && summary.topIntents.length > 0 ? (
              <div className="space-y-4">
                {summary.topIntents.map(intent => (
                  <div key={intent.intent} className="flex items-center justify-between">
                    <span className="text-sm font-medium">{intent.intent}</span>
                    <span className="text-sm text-muted-foreground bg-muted px-2 py-1 rounded">{intent.count}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">No data available.</div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon: Icon, isLoading }: { title: string; value?: number; icon: any; isLoading: boolean }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-8 w-16" />
        ) : (
          <div className="text-2xl font-bold">{value ?? 0}</div>
        )}
      </CardContent>
    </Card>
  );
}
