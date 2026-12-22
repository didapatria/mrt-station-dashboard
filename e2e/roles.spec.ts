import { test, expect, API_URL } from "./fixtures/auth";

test("a new account is a viewer that changes nothing until an admin promotes it", async ({
  adminPage: page,
}) => {
  const created = await page.request.post(`${API_URL}/auth/register`, {
    data: {
      name: "New Viewer",
      email: `viewer-${Date.now()}@example.com`,
      password: "a-long-password",
      role: "ADMIN",
    },
  });
  expect(created.status()).toBe(201);
  const { user, token, permissions } = (await created.json()).data;
  expect(user.role).toBe("VIEWER");
  expect(permissions).toContain("incidents.view");
  expect(permissions).not.toContain("incidents.create");

  const asViewer = { Authorization: `Bearer ${token}` };
  const incident = { title: "Simulated: role test", severity: "LOW" };
  const promoteSelf = await page.request.patch(`${API_URL}/users/${user.id}/role`, {
    headers: asViewer,
    data: { role: "ADMIN" },
  });
  expect(promoteSelf.status()).toBe(403);
  const report = () => page.request.post(`${API_URL}/incidents`, { headers: asViewer, data: incident });
  expect((await report()).status()).toBe(403);
  expect((await page.request.get(`${API_URL}/system/status`, { headers: asViewer })).status()).toBe(403);

  const adminToken = await page.evaluate(() => localStorage.getItem("token"));
  const asAdmin = { Authorization: `Bearer ${adminToken}` };
  const promoted = await page.request.patch(`${API_URL}/users/${user.id}/role`, {
    headers: asAdmin,
    data: { role: "OPERATOR" },
  });
  expect(promoted.ok()).toBeTruthy();
  const reported = await report();
  expect(reported.status()).toBe(201);
  await page.request.delete(`${API_URL}/incidents/${(await reported.json()).data.id}`, { headers: asAdmin });
});
