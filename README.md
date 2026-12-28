# Site Audit Agent

An AI agent that reads a small-business website, finds up to three weaknesses, proves each one with a quote, and drafts a short outreach email that links to your example website. A person decides which websites to audit and sends the emails. The agent never sends anything.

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
    E --> G[Checks in code]
    G --> H[Report and email draft]
    H --> I[You send from Gmail]
```

Only one step is an agent: the audit. The model chooses which pages to open and when it has seen enough. Everything else is ordinary code, because those steps are always the same.

## Design decisions

- **One read-only tool.** All built-in tools are off. The agent can only call `fetch_page`, and only on the website being audited.
- **Quotes are checked in code.** The prompt asks the model not to invent anything, but a prompt is not a guarantee. Each quote must appear in the text of a page the agent opened, or the finding is removed. If any finding is removed, the email draft is dropped too.
- **"Missing" is not the same as "stated".** A quote can prove what a page says, not that something is absent. Findings such as "no opening hours" are marked for a manual check and are kept out of the email.
- **The email has to pass checks.** A draft is kept only if at least one finding is proven by the website's own words. If a demo link is set, the text must contain it. Otherwise the report says why there is no draft.
- **A person sends the email.** The review page shows the draft and an "Open in Gmail" link that fills in a new message. Placeholders left in the text, such as `[demo link]`, get a warning. An address on another company's domain gets a warning instead of the link. After sending, you tick "Email sent" on the page, and the mark is saved with the list.
- **Failure is a valid answer.** If a website does not open, the report gives the reason and contains no findings or email. Batch audits skip such websites before spending money.
- **Limits.** Each audit stops after 15 turns or at about $0.30. Audits during development cost $0.02 to $0.06.

## Example

From an audit of a fictional shop:

```markdown
### Online booking is unavailable

Customers who want to set up a visit online, especially after hours, hit a dead
end and may book elsewhere.

- Page: http://localhost:8766/contact
- Quote: "Online booking is currently unavailable."

### No phone number found

Drivers with a car problem usually want to call right away. The contact page I
opened shows a street and email but no phone number, so some may call another
shop.

- Page: http://localhost:8766/contact
- Quote: "12 Main Street. joe@joes-auto.example"
- Check manually: not found on the pages the agent opened

## Email

**Subject:** Booking and prices on your website

Hi Joe,

I was looking at your website and noticed it says "Online booking is currently
unavailable." The services page also says "Prices vary, please ask in person."
Someone comparing shops from home might move on before visiting.

I built an example website for car repair shops:
https://demo-auto-shop.example/

Would you be open to a short chat about your site?

Alex
```

The email uses the two proven findings and leaves out the one that needs a manual check.

## Getting started

You need Node.js 24, pnpm, Google Chrome (for screenshots) and an API key from the [Claude Console](https://platform.claude.com/).

```bash
pnpm install
cp .env.example .env   # then add your ANTHROPIC_API_KEY
```

Put your name and, if you like, your example website in `src/settings.ts`. Without a link the email gets a `[demo link]` placeholder that you replace by hand.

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
pnpm review                     # read the drafts, open them in Gmail, tick "Email sent"
```

Only `pnpm start` and `pnpm audit-approved` use the paid API. The website list is saved in `data/` and reports in `results/`. Git ignores both.

## Project structure

| File | Purpose |
| --- | --- |
| `src/settings.ts` | Your business type, example website and name |
| `src/agent.ts` | Prompt, limits and the agent run |
| `src/fetch-page-tool.ts` | The agent's only tool |
| `src/report.ts` | Schema of the agent's answer |
| `src/verify.ts` | Quote check |
| `src/draft.ts` | Decides whether the email draft is kept |
| `src/audit.ts` | One full audit: agent, checks, report |
| `src/osm.ts` | Shop search in OpenStreetMap |
| `src/screenshots.ts` | Screenshots and email search |
| `src/email-check.ts` | Flags emails on another company's domain |
| `src/review.ts`, `src/review-page.ts` | Local review page |

## Tests

```bash
pnpm typecheck
pnpm test
```

The tests run offline and do not call the API.

## Limitations

- During an audit the agent sees text and links. It does not run JavaScript or judge visual design.
- A confirmed quote proves that the text exists, not that the conclusion is right. Read the draft before sending it.
- The agent has not seen your example website, so the email only links to it.
- OpenStreetMap does not list every shop, and some entries are out of date.
- An email found on a page may belong to someone else. The domain check catches some of these cases, not all.
- Commercial email has legal rules that depend on the recipient's country. Check them before you send.

Shop data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the ODbL.

Built with the help of Claude Code.
