import { expect, test } from "./fixtures";

const MONDAY = 1;

test("rescheduling slipped tasks to next week can be undone", async ({
  page,
  signedIn,
}) => {
  const day = new Date(Date.now() - 3 * 86_400_000).toISOString().slice(0, 10);
  await signedIn.createTask({
    title: "File the expenses",
    startAt: `${day} 09:00:00`,
    endAt: `${day} 10:00:00`,
  });
  const storedStart = async () => (await signedIn.tasks())[0]?.startAt;
  const originalStart = await storedStart();
  await page.goto("/review");
  const slipped = page.getByRole("region", { name: "Slipped" });
  const slippedTask = slipped
    .getByRole("article")
    .filter({ hasText: "File the expenses" });
  await expect(slippedTask).toBeVisible();

  await slipped.getByRole("button", { name: "Reschedule" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Next week" }).click();
  await dialog.getByRole("button", { name: "Reschedule" }).click();

  await expect(page.getByText("Task rescheduled")).toBeVisible();
  await expect(slippedTask).toHaveCount(0);
  const movedStart = new Date((await storedStart()) ?? "");
  expect(movedStart.getUTCDay()).toBe(MONDAY);
  expect(movedStart.getTime()).toBeGreaterThan(Date.now());

  await page.getByRole("button", { name: "Undo" }).click();

  await expect(slippedTask).toBeVisible();
  expect(await storedStart()).toBe(originalStart);
});
