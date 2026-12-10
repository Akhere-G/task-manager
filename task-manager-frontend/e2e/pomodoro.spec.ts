import { expect, test } from "./fixtures";

test("working through a Pomodoro session completes the task and updates the stats", async ({
  page,
  signedIn,
}) => {
  await page.clock.setFixedTime(new Date("2026-03-11T12:00:00Z"));
  await signedIn.createTask({
    title: "Deep work",
    startAt: "2026-03-11 13:00:00",
    endAt: "2026-03-11 14:00:00",
  });
  await page.goto("/");

  await page.getByRole("article").filter({ hasText: "Deep work" }).hover();
  await page.getByRole("button", { name: "Start task: Deep work" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Focus", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("25:00")).toBeVisible();

  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect(page.getByRole("button", { name: "Pause", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Pause", exact: true }).click();

  for (const session of [1, 2, 3]) {
    await expect(page.getByText(new RegExp(`^Focus\\W+session ${session} of 3$`, "i"))).toBeVisible();
    await page.getByRole("button", { name: "Finish early" }).click();
    if (session < 3)
      await page.getByRole("button", { name: "Skip rest" }).click();
  }
  await page.getByRole("button", { name: "Finish task" }).click();
  await expect(page.getByText("Complete task: Deep work?")).toBeVisible();
  await page.getByRole("button", { name: "Confirm" }).click();

  await expect(
    page.getByRole("heading", { level: 1, name: "All tasks" }),
  ).toBeVisible();
  await expect
    .poll(async () => (await signedIn.tasks()).map((t) => t.isCompleted))
    .toEqual([true]);

  await page.goto("/stats");
  const completionRate = page
    .getByRole("heading", { name: "Completion Rate" })
    .locator("..");
  await expect(completionRate).toContainText("100");
});
