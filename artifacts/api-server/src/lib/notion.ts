import { Client } from "@notionhq/client";

const tenantNotionKeys: Record<string, string | undefined> = {
  abby_personal: process.env.NOTION_API_KEY_ABBY_PERSONAL,
  radicl: process.env.NOTION_API_KEY_RADICL,
};

export function getNotionClient(tenantId: string): Client {
  const apiKey = tenantNotionKeys[tenantId];
  if (!apiKey) {
    throw new Error(
      `No Notion API key configured for tenant: ${tenantId}. Set NOTION_API_KEY_${tenantId.toUpperCase()} in environment variables.`
    );
  }
  return new Client({ auth: apiKey });
}
