import { runAgent } from "./agent.js";
import { saveReport } from "./save-report.js";
import { verifyWeaknesses } from "./verify.js";

const siteUrl = process.argv[2];
if (!siteUrl || !URL.canParse(siteUrl)) {
  console.error("Пример запуска: pnpm start https://site.com");
  process.exit(1);
}

const pages = new Map<string, string>();
const report = await runAgent(siteUrl, pages);
const verified = verifyWeaknesses(report.weaknesses, pages);
const path = await saveReport(siteUrl, report, verified);

console.log(
  `Подтверждено: ${verified.confirmed.length}, отклонено: ${verified.rejected.length}`,
);
console.log(`Отчёт сохранён: ${path}`);
