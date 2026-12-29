import { dueToday, expect, test } from "./fixtures";

const card = (page: import("@playwright/test").Page, title: string) =>
  page.getByRole("article").filter({ hasText: title });

test("snoozing a task to tomorrow moves it from Today to Upcoming", async ({
  page,
  signedIn,
}) => {
  const day = new Date().toISOString().slice(0, 10);
  await signedIn.createTask({
    title: "Pay the invoice",
    ...dueToday(),
  });
  await page.goto("/");
  const today = page.getByRole("region", { name: "Today" });
  await expect(
    today.getByRole("article").filter({ hasText: "Pay the invoice" }),
  ).toBeVisible();

  await card(page, "Pay the invoice").hover();
  await card(page, "Pay the invoice")
    .getByRole("button", { name: /Snooze task/ })
    .click();
  await page.getByRole("menuitem", { name: "Tomorrow" }).click();

  await expect(
    page
      .getByRole("region", { name: "Upcoming" })
      .getByRole("article")
      .filter({ hasText: "Pay the invoice" }),
  ).toBeVisible();
  const stored = (await signedIn.tasks()).find(
    (t) => t.title === "Pay the invoice",
  );
  expect(stored?.startAt).not.toContain(day);
});

test("a snooze suggested by the daily brief can be undone", async ({
  page,
  signedIn,
}) => {
  const day = new Date().toISOString().slice(0, 10);
  await signedIn.createTask({ title: "Send the report", ...dueToday() });
  const storedStart = async () => (await signedIn.tasks())[0]?.startAt;
  const originalStart = await storedStart();
  const listedIn = (name: "Today" | "Upcoming") =>
    page
      .getByRole("region", { name })
      .getByRole("article")
      .filter({ hasText: "Send the report" });
  await page.goto("/");

  await page.getByRole("button", { name: "Open daily brief" }).click();
  const brief = page.getByRole("dialog", { name: "Daily brief" });
  await brief.getByRole("button", { name: "Move it to tomorrow" }).click();
  await expect(page.getByText("Move it to tomorrow done")).toBeVisible();
  await brief.getByRole("button", { name: "close" }).click();

  await expect(listedIn("Upcoming")).toBeVisible();
  expect(await storedStart()).not.toContain(day);

  await page.getByRole("button", { name: "Undo" }).click();

  await expect(listedIn("Today")).toBeVisible();
  expect(await storedStart()).toBe(originalStart);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test("the snooze options open in a drawer that stays on screen", async ({
    page,
    signedIn,
  }) => {
    await signedIn.createTask({ title: "Practise piano", ...dueToday() });
    await page.goto("/");
    await page
      .getByRole("button", { name: "Open task: Practise piano" })
      .click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Snooze" })
      .click();

    const tomorrow = page.getByRole("menuitem", { name: "Tomorrow" });
    await expect(tomorrow).toBeInViewport({ ratio: 1 });
    await tomorrow.click();

    await expect(page.getByRole("dialog")).toHaveCount(0);
  });
});
