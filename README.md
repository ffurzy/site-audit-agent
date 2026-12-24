# Site Audit Agent

An AI agent that reads a small-business website, finds up to three weaknesses, proves each one with a quote, and drafts a short email to the owner. A person decides which websites to audit and what to do with the drafts. The agent never sends anything.

Built with TypeScript and the [Claude Agent SDK](https://code.claude.com/docs/en/agent-sdk/overview). Car repair shops are the example industry.

![Review page with fictional shops](docs/review.png)

## How it works

```mermaid
flowchart LR
    A[OpenStreetMap] --> B[Website list]
    B --> C[Screenshots and emails]
    C --> D{Human review}
    D -->|approved| E[AI agent]
    E <--> F[fetch_page tool]
    E --> G[Quote check]
    G --> H[Report and email draft]
```

Only one step is an agent: the audit. The model chooses which pages to open and when it has seen enough. Everything else is ordinary code, because those steps are always the same.

## Design decisions

- **One read-only tool.** All built-in tools are off. The agent can only call `fetch_page`, and only on the website being audited.
- **Quotes are checked in code.** The prompt asks the model not to invent anything, but a prompt is not a guarantee. Each quote must appear in the text of a page the agent opened, or the finding is removed. If any finding is removed, the email draft is left out too.
- **"Missing" is not the same as "stated".** A quote can prove what a page says, not that something is absent. Findings such as "no opening hours" are marked for a manual check.
- **Failure is a valid answer.** If a website does not open, the report gives the reason and contains no findings or email.
- **Limits.** Each audit stops after 15 turns or at about $0.30. Audits during development cost $0.02 to $0.06.

## Example

From an audit of a fictional shop:

```markdown
### Online booking is unavailable

Customers who want to book a visit, especially after hours, are stopped here
and offered no other way to book on that page.

- Page: http://localhost:8766/contact
- Quote: "Online booking is currently unavailable."

### No phone number found

I found no phone number on the home, services or contact pages. Drivers with a
car problem usually want to call right away, and may call another shop instead.

- Page: http://localhost:8766/contact
- Quote: "12 Main Street. joe@joes-auto.example"
- Check manually: not found on the pages the agent opened
```

## Getting started

You need Node.js 24, pnpm, Google Chrome (for screenshots) and an API key from the [Claude Console](https://platform.claude.com/).

```bash
pnpm install
cp .env.example .env   # then add your ANTHROPIC_API_KEY
```

Audit one website:

```bash
pnpm start https://example.com
```

Or run the whole process:

```bash
pnpm find-sites "New York" 20   # add up to 20 new websites to the list
pnpm screenshots                # take screenshots and look for emails
pnpm review                     # approve or reject at http://localhost:4000
pnpm audit-approved             # audit the approved websites
```

Only `pnpm start` and `pnpm audit-approved` use the paid API. The website list is saved in `data/` and reports in `results/`. Git ignores both.

## Project structure

| File | Purpose |
| --- | --- |
| `src/agent.ts` | Prompt, limits and the agent run |
| `src/fetch-page-tool.ts` | The agent's only tool |
| `src/report.ts` | Schema of the agent's answer |
| `src/verify.ts` | Quote check |
| `src/audit.ts` | One full audit: agent, check, report |
| `src/osm.ts` | Shop search in OpenStreetMap |
| `src/screenshots.ts` | Screenshots and email search |
| `src/review.ts`, `src/review-page.ts` | Local review page |

## Tests

```bash
pnpm typecheck
pnpm test
```

The tests run offline and do not call the API.

## Limitations

- During an audit the agent sees text and links. It does not run JavaScript or judge visual design.
- A confirmed quote proves that the text exists, not that the conclusion is right. Read the report before using it.
- OpenStreetMap does not list every shop, and some entries are out of date.
- An email found on a page may belong to someone else, such as a domain seller.

Shop data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the ODbL.

Built with the help of Claude Code.
