import { expect, test } from "./fixtures";

test.beforeEach(async ({ signedIn }) => {
  await signedIn.createTask({ title: "Alpha" });
});

test("hovering a task does not change the height of any row", async ({
  page,
  signedIn,
}) => {
  await signedIn.createTask({ title: "Beta" });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const rows = page.getByRole("article");
  await rows.nth(1).waitFor();

  const heights = async () => {
    const boxes = await rows.evaluateAll((nodes) =>
      nodes.map((node) => node.getBoundingClientRect().height),
    );
    return boxes;
  };
  const before = await heights();
  await rows.first().hover();
  expect(await heights()).toEqual(before);
});

test("task details are one dialog with labelled actions and no field labels", async ({
  page,
  signedIn,
}) => {
  const projectId = await signedIn.createProject("Work");
  await signedIn.createTask({
    title: "Quarterly numbers",
    projectId,
    priority: 1,
    startAt: "2099-03-02 09:00:00",
    endAt: "2099-03-02 10:30:00",
  });
  await page.goto("/");

  await page.getByRole("button", { name: "Open task: Quarterly numbers" }).click();

  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await expect(dialog).toContainText("Quarterly numbers");
  await expect(dialog).toContainText(/09:00\s*-\s*10:30/);
  await expect(dialog).toContainText("1h 30m");
  await expect(dialog).toContainText("Work");
  await expect(dialog.getByRole("img", { name: "Priority 1" })).toBeVisible();
  await expect(dialog.getByText(/^(Project|When|Priority)$/)).toHaveCount(0);
  for (const name of ["Delete", "Snooze", "Break down", "Edit", "Start focus"]) {
    await expect(dialog.getByRole("button", { name })).toBeVisible();
  }
});

test("a board column shows its whole name", async ({ page, signedIn }) => {
  const projectId = await signedIn.createProject("Roadmap");
  await signedIn.createTask({ title: "Plan", projectId });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(`/?layout=kanban&project=${projectId}`);

  const title = page.getByRole("heading", { name: "In Progress" });
  await expect(title).toBeVisible();
  const { scrollWidth, clientWidth } = await title.evaluate((node) => ({
    scrollWidth: node.scrollWidth,
    clientWidth: node.clientWidth,
  }));
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
});

test("a board card leaves out the project name inside a project", async ({
  page,
  signedIn,
}) => {
  const projectId = await signedIn.createProject("Roadmap");
  await signedIn.createTask({ title: "Plan", projectId });
  await page.goto(`/?layout=kanban&project=${projectId}`);

  const cards = page.getByRole("region", { name: "Unassigned" });
  await expect(cards.getByText("Plan")).toBeVisible();
  await expect(cards.getByText("Roadmap")).toHaveCount(0);
});
