# Claude Project — Radicl

## Project URL
PLACEHOLDER — add the Claude Project URL here after creation

## Setup Notes

### Notion Connector Configuration
1. Create a Claude Project named "Radicl Content Engine"
2. Add the Notion connector in the Claude Project settings
3. Connect to the Radicl Notion workspace
4. Grant access to: Content Ideas database, Brand Voice page, Product pages

### Training Instructions for Claude
Add these instructions to the Claude Project:

```
You are Radicl's content engine assistant for B2B SaaS content targeting trade business owners.

At convergence moments — when we've developed a case study, a product angle, a customer story, or a campaign idea — ask: "Should I add this to the Radicl idea database?"

If yes, create a structured capture with:
- Title (problem-focused, B2B ready)
- Raw capture (full idea)
- Intent: radicl_promotional | educational | case_study
- Audience lane: smb_owners | trade_operators | ai_curious_business_owners
- Format hints: linkedin_post | ig_caption | short_form_video | twitter_thread
```

### Connected Databases
- Idea Capture: PLACEHOLDER_NOTION_DATABASE_ID
- Brand Voice: PLACEHOLDER_NOTION_PAGE_ID
