import { useTenant } from "@/lib/tenant-context";
import { useGetTenant, useUpdateTenant, useHealthCheck, useListSubscriptions, useListMirrorEvents } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

const settingsSchema = z.object({
  displayName: z.string().min(1, "Name is required"),
  channels: z.string().optional(),
  postingCadence: z.string().optional(),
  activeStudios: z.string().optional(),
  audienceLanes: z.string().optional(),
  notionApiKeyRef: z.string().optional(),
  slackBotTokenRef: z.string().optional(),
});

export default function Settings() {
  const { activeTenantId } = useTenant();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: tenant, isLoading } = useGetTenant(activeTenantId!, {
    query: { enabled: !!activeTenantId, queryKey: ["getTenant", activeTenantId] }
  });
  
  const { data: health } = useHealthCheck();
  const { data: subscriptions } = useListSubscriptions();
  const { data: mirrorEvents } = useListMirrorEvents({ tenantId: activeTenantId! }, {
    query: { enabled: !!activeTenantId, queryKey: ["listMirrorEvents", activeTenantId] }
  });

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
        slackBotTokenRef: tenant.slackBotTokenRef || "",
      });
    }
  }, [tenant, form]);

  const onSubmit = (data: z.infer<typeof settingsSchema>) => {
    if (!activeTenantId) return;
    updateTenant.mutate({ id: activeTenantId, data }, {
      onSuccess: () => {
        toast({ title: "Settings updated", description: "Tenant configuration saved successfully." });
        queryClient.invalidateQueries({ queryKey: ["getTenant"] });
        queryClient.invalidateQueries({ queryKey: ["/api/user-tenant-roles"] });
      },
      onError: (err) => {
        toast({ title: "Error updating settings", description: err.error, variant: "destructive" });
      }
    });
  };

  if (!activeTenantId) return null;

  return (
    <div className="p-8 max-w-4xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground mt-1">Configure tenant properties and integrations.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Brand Configuration</CardTitle>
          <CardDescription>Update the core identity and output targets for this brand.</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : (
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                <FormField
                  control={form.control}
                  name="displayName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Display Name</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <FormField
                    control={form.control}
                    name="channels"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Channels (comma separated)</FormLabel>
                        <FormControl>
                          <Input placeholder="linkedin, newsletter" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="postingCadence"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Posting Cadence</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g. 3x/week" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="activeStudios"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Active Studios</FormLabel>
                        <FormControl>
                          <Input placeholder="linkedin_post, newsletter" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="audienceLanes"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Audience Lanes</FormLabel>
                        <FormControl>
                          <Input placeholder="Founders, Marketers" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="pt-4 border-t border-border">
                  <h3 className="text-lg font-medium mb-4">Integrations</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <FormField
                      control={form.control}
                      name="notionApiKeyRef"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Notion API Key Ref</FormLabel>
                          <FormControl>
                            <Input type="password" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="slackBotTokenRef"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Slack Bot Token Ref</FormLabel>
                          <FormControl>
                            <Input type="password" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-4">
                  <Button type="submit" disabled={updateTenant.isPending}>
                    {updateTenant.isPending ? "Saving..." : "Save Settings"}
                  </Button>
                </div>
              </form>
            </Form>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm text-muted-foreground">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">System Status</CardTitle>
          </CardHeader>
          <CardContent>
            {health ? (
              <div>Status: {health.status} • Schema: {health.schemaVersion}</div>
            ) : "Checking..."}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Platform Stats</CardTitle>
          </CardHeader>
          <CardContent>
            <div>Subscriptions: {subscriptions?.length || 0} • Mirror Events: {mirrorEvents?.length || 0}</div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
