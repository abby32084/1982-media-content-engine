import { useTenant } from "@/lib/tenant-context";
import {
  useGetTenant, useUpdateTenant, useHealthCheck,
  useListSubscriptions, useListMirrorEvents, useGetSyncStatus,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { formatDistanceToNow } from "date-fns";

const settingsSchema = z.object({
  displayName: z.string().min(1, "Name is required"),
  channels: z.string().optional(),
  postingCadence: z.string().optional(),
  activeStudios: z.string().optional(),
  audienceLanes: z.string().optional(),
  notionApiKeyRef: z.string().optional(),
  notionBrainDbId: z.string().optional(),
  slackBotTokenRef: z.string().optional(),
});

const syncHealthConfig: Record<string, { label: string; color: string }> = {
  green: { label: "Healthy", color: "bg-emerald-500" },
  yellow: { label: "Stale", color: "bg-amber-400" },
  red: { label: "Error / Not configured", color: "bg-red-500" },
};

export default function Settings() {
  const { activeTenantId } = useTenant();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: tenant, isLoading } = useGetTenant(activeTenantId!, {
    query: { enabled: !!activeTenantId, queryKey: ["getTenant", activeTenantId] }
  });

  const { data: health } = useHealthCheck();
  const { data: subscriptions } = useListSubscriptions();
  const { data: mirrorEvents } = useListMirrorEvents(
    { tenantId: activeTenantId! },
    { query: { enabled: !!activeTenantId, queryKey: ["listMirrorEvents", activeTenantId] } }
  );
  const { data: syncStatus } = useGetSyncStatus(
    { tenantId: activeTenantId! },
    { query: { enabled: !!activeTenantId, queryKey: ["syncStatus", activeTenantId] } }
  );

  const updateTenant = useUpdateTenant();

  const form = useForm<z.infer<typeof settingsSchema>>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      displayName: "",
      channels: "",
      postingCadence: "",
      activeStudios: "",
      audienceLanes: "",
      notionApiKeyRef: "",
      notionBrainDbId: "",
      slackBotTokenRef: "",
    },
  });

  useEffect(() => {
    if (tenant) {
      form.reset({
        displayName: tenant.displayName,
        channels: tenant.channels || "",
        postingCadence: tenant.postingCadence || "",
        activeStudios: tenant.activeStudios || "",
        audienceLanes: tenant.audienceLanes || "",
        notionApiKeyRef: tenant.notionApiKeyRef || "",
        notionBrainDbId: (tenant as any).notionBrainDbId || "",
        slackBotTokenRef: tenant.slackBotTokenRef || "",
      });
    }
  }, [tenant, form]);

  const onSubmit = (data: z.infer<typeof settingsSchema>) => {
    if (!activeTenantId) return;
    updateTenant.mutate({ id: activeTenantId, data }, {
      onSuccess: () => {
        toast({ title: "Settings saved", description: "Tenant configuration updated." });
        queryClient.invalidateQueries({ queryKey: ["getTenant"] });
        queryClient.invalidateQueries({ queryKey: ["syncStatus"] });
      },
      onError: () => {
        toast({ title: "Error", description: "Failed to save settings.", variant: "destructive" });
      }
    });
  };

  if (!activeTenantId) return null;

  const syncCfg = syncStatus?.syncHealth ? syncHealthConfig[syncStatus.syncHealth] : null;

  return (
    <div className="p-8 max-w-4xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground mt-1">Configure tenant properties and integrations.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Brand Configuration</CardTitle>
          <CardDescription>Core identity and content output targets.</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map(i => <Skeleton key={i} className="h-10 w-full" />)}
            </div>
          ) : (
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                <FormField control={form.control} name="displayName" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Display Name</FormLabel>
                    <FormControl><Input {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <FormField control={form.control} name="channels" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Channels</FormLabel>
                      <FormControl><Input placeholder="linkedin, newsletter" {...field} /></FormControl>
                      <FormDescription>Comma-separated list</FormDescription>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="postingCadence" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Posting Cadence</FormLabel>
                      <FormControl><Input placeholder="e.g. 3x/week" {...field} /></FormControl>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="activeStudios" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Active Studios</FormLabel>
                      <FormControl><Input placeholder="linkedin_post, newsletter" {...field} /></FormControl>
                      <FormDescription>Comma-separated studio types</FormDescription>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="audienceLanes" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Audience Lanes</FormLabel>
                      <FormControl><Input placeholder="Founders, Marketers" {...field} /></FormControl>
                      <FormDescription>Comma-separated audience segments</FormDescription>
                    </FormItem>
                  )} />
                </div>

                {/* Notion Integration Section */}
                <div className="pt-4 border-t border-border space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-semibold">Notion Integration</h3>
                    {syncCfg && (
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${syncCfg.color}`} />
                        <span className="text-xs text-muted-foreground">{syncCfg.label}</span>
                        {syncStatus?.lastSyncAt && (
                          <span className="text-xs text-muted-foreground">
                            — last sync {formatDistanceToNow(new Date(syncStatus.lastSyncAt))} ago
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <FormField control={form.control} name="notionApiKeyRef" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Notion API Key Env Ref</FormLabel>
                        <FormControl><Input placeholder="NOTION_API_KEY_ABBY_PERSONAL" {...field} /></FormControl>
                        <FormDescription>Name of the env var holding the Notion integration secret</FormDescription>
                      </FormItem>
                    )} />
                    <FormField control={form.control} name="notionBrainDbId" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Notion Brain Database ID</FormLabel>
                        <FormControl><Input placeholder="abc123def456..." {...field} /></FormControl>
                        <FormDescription>32-character ID from your Notion database URL</FormDescription>
                      </FormItem>
                    )} />
                  </div>
                </div>

                {/* Slack Section */}
                <div className="pt-4 border-t border-border space-y-4">
                  <h3 className="text-base font-semibold">Other Integrations</h3>
                  <FormField control={form.control} name="slackBotTokenRef" render={({ field }) => (
                    <FormItem className="max-w-sm">
                      <FormLabel>Slack Bot Token Ref</FormLabel>
                      <FormControl><Input placeholder="SLACK_BOT_TOKEN_ABBY" {...field} /></FormControl>
                      <FormDescription>Name of the env var holding the Slack bot token</FormDescription>
                    </FormItem>
                  )} />
                </div>

                <div className="flex justify-end pt-2">
                  <Button type="submit" disabled={updateTenant.isPending}>
                    {updateTenant.isPending ? "Saving…" : "Save Settings"}
                  </Button>
                </div>
              </form>
            </Form>
          )}
        </CardContent>
      </Card>

      {/* System Info */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">System Status</CardTitle>
          </CardHeader>
          <CardContent>
            {health ? (
              <div className="space-y-1 text-muted-foreground">
                <p>API: <span className="text-foreground font-medium">{health.status}</span></p>
                <p>Schema: <span className="text-foreground font-mono text-xs">{health.schemaVersion}</span></p>
              </div>
            ) : <Skeleton className="h-10 w-full" />}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Platform Stats</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-1 text-muted-foreground">
              <p>Subscriptions: <span className="text-foreground font-medium">{subscriptions?.length ?? 0}</span></p>
              <p>Mirror Events: <span className="text-foreground font-medium">{mirrorEvents?.length ?? 0}</span></p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Sync Diagnostics</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-1 text-muted-foreground">
              <p>Configured: <span className="text-foreground font-medium">{syncStatus?.isConfigured ? "Yes" : "No"}</span></p>
              <p>Last errors: <span className={`font-medium ${syncStatus?.lastSyncErrors! > 0 ? "text-red-500" : "text-foreground"}`}>
                {syncStatus?.lastSyncErrors ?? 0}
              </span></p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
