import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";

const TODAY = new Date("2026-03-11T12:00:00Z");
const WEEKLY_STANDUP = {
  title: "Standup",
  startAt: "2026-03-09 09:00:00",
  endAt: "2026-03-09 10:00:00",
  repeatBy: "weekly",
};

const weekOf = (day: string) =>
  `/?layout=calendar&view=month&cal=week&current_date=${day}T00:00:00.000Z`;

async function dragToNextDay(page: Page, event: Locator) {
  await event.scrollIntoViewIfNeeded();
  const from = await event.boundingBox();
  const columns = page.locator(".rbc-time-content .rbc-day-slot");
  const firstColumn = await columns.nth(0).boundingBox();
  const secondColumn = await columns.nth(1).boundingBox();
  if (!from || !firstColumn || !secondColumn)
    throw new Error("Calendar is not laid out");

  const x = from.x + from.width / 2;
  const y = from.y + 8;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 10, y + 10, { steps: 5 });
  await page.mouse.move(x + (secondColumn.x - firstColumn.x), y, { steps: 10 });
  await page.mouse.up();
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(TODAY);
});

test("dragging a ghost moves the whole series to the new weekday", async ({
  page,
  signedIn,
}) => {
  await signedIn.createTask(WEEKLY_STANDUP);
  await page.goto(weekOf("2026-03-16"));
  const standup = page.locator(".rbc-event").filter({ hasText: "Standup" });
  await expect(standup).toHaveCount(1);

  await dragToNextDay(page, standup);

  await expect
    .poll(async () =>
      (await signedIn.tasks()).map((t) => [t.startAt, t.repeatDays]),
    )
    .toEqual([["2026-03-10T09:00:00Z", [1]]]);
  await page.reload();
  await expect(standup).toHaveCount(1);
  await expect(
    page.locator(".rbc-day-slot").nth(1).locator(".rbc-event"),
  ).toHaveCount(1);
});

test("the week view reads on a 24-hour clock", async ({ page, signedIn }) => {
  await signedIn.createTask({
    title: "Design review",
    startAt: "2026-03-11 14:00:00",
    endAt: "2026-03-11 15:30:00",
  });
  await page.goto(weekOf("2026-03-11"));

  const review = page.locator(".rbc-event").filter({ hasText: "Design review" });
  await expect(review).toContainText(/14:00\s*[-–]\s*15:30/);
  await expect(page.locator(".rbc-time-gutter")).toContainText("13:00");
  await expect(page.locator(".rbc-time-view")).not.toContainText(/\b[AP]M\b/i);
});

test("an event title stays readable on its project colour", async ({
  page,
  signedIn,
}) => {
  const projectId = await signedIn.createProject("Roadmap");
  await signedIn.createTask({
    title: "Quick sync",
    projectId,
    startAt: "2026-03-11 09:00:00",
    endAt: "2026-03-11 09:15:00",
  });
  await page.goto(weekOf("2026-03-11"));

  const sync = page.locator(".rbc-event").filter({ hasText: "Quick sync" });
  await expect(sync).toBeVisible();
  const titleBox = await sync.getByText("Quick sync").boundingBox();
  const eventBox = await sync.boundingBox();
  expect(titleBox?.height ?? 0).toBeGreaterThan(0);
  expect((titleBox?.y ?? 0) + (titleBox?.height ?? 0)).toBeLessThanOrEqual(
    (eventBox?.y ?? 0) + (eventBox?.height ?? 0) + 1,
  );
});
