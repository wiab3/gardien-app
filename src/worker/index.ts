import { EXTRACT_CONTRACT_QUEUE, SEND_WEEKLY_DIGEST_QUEUE, getBoss } from "@/lib/queue";
import { handleExtractContract } from "@/worker/jobs/extract-contract";
import { handleSendWeeklyDigest } from "@/worker/jobs/send-weekly-digest";

async function main() {
  const boss = await getBoss();
  // `.work()`'s handler always receives a batch array (pg-boss WorkHandler<T>
  // signature), even with batchSize: 1 — hence `[job]`. Pinned explicitly so a
  // future change to fetch more jobs per batch can't silently drop 1..N-1
  // unprocessed (this handler only ever looks at the first array element).
  await boss.work<{ contractId: number }>(
    EXTRACT_CONTRACT_QUEUE,
    { batchSize: 1 },
    async ([job]) => {
      await handleExtractContract(job);
    },
  );
  console.log(`Worker listening on "${EXTRACT_CONTRACT_QUEUE}"`);

  // FR10: "lundi matin" — tz is required, otherwise pg-boss evaluates the
  // cron in UTC (8h UTC != 8h heure française). Idempotent upsert, safe to
  // call on every worker start.
  await boss.schedule(SEND_WEEKLY_DIGEST_QUEUE, "0 8 * * 1", null, { tz: "Europe/Paris" });
  // Pinned for the same reason as EXTRACT_CONTRACT_QUEUE above — consistent,
  // unambiguous behavior if this queue ever receives more than one queued
  // job at once (e.g. a manual trigger overlapping the cron fire).
  await boss.work(SEND_WEEKLY_DIGEST_QUEUE, { batchSize: 1 }, async () => {
    await handleSendWeeklyDigest();
  });
  console.log(`Worker listening on "${SEND_WEEKLY_DIGEST_QUEUE}" (cron: Mon 08:00 Europe/Paris)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
