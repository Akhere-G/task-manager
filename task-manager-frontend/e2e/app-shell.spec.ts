import { expect, test } from "./fixtures";

test.use({ viewport: { width: 375, height: 812 } });

test("opens the menu on a phone and closes it after following a link", async ({
  page,
  signedIn,
}) => {
  void signedIn;
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Close menu" })).toBeHidden();

  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(page.getByRole("button", { name: "Close menu" })).toBeVisible();

  await page.getByRole("link", { name: "Settings" }).click();

  await expect(page).toHaveURL(/\/settings$/);
  await expect(page.getByRole("button", { name: "Close menu" })).toBeHidden();
});
