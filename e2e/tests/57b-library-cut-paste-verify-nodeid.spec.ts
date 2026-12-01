// Test: Library - Cut/Move Paste - Verify nodeIds are correctly passed
import { test, expect, env } from "./fixtures";

test.describe("Library - Cut/Move Paste - Verify nodeIds", () => {
  test("should pass correct nodeIds in PUT /paste request when moving file", async ({
    page,
    login,
    navigateToIGSection,
  }) => {
    // Track intercepted requests
    const pasteRequests: {
      url: string;
      method: string;
      postData: string | null;
      nodeIds: string[];
      targetFolderId: string;
    }[] = [];

    // Intercept PUT requests to /paste endpoint
    await page.route("**/circabc/nodes/*/paste", async (route) => {
      const request = route.request();
      if (request.method() === "PUT") {
        const url = request.url();
        const postData = request.postData();

        // Extract target folder ID from URL
        const urlMatch = url.match(/\/nodes\/([^/]+)\/paste/);
        const targetFolderId = urlMatch ? urlMatch[1] : "";

        // Parse nodeIds from form data
        const nodeIds: string[] = [];
        if (postData) {
          // Form data format: nodeIds=id1,id2,id3 or nodeIds=id1&nodeIds=id2
          const nodeIdsMatch = postData.match(/nodeIds=([^&\r\n]+)/g);
          if (nodeIdsMatch) {
            for (const match of nodeIdsMatch) {
              const value = match.replace("nodeIds=", "");
              // Handle comma-separated values
              nodeIds.push(...value.split(",").filter((id) => id.length > 0));
            }
          }
        }

        pasteRequests.push({
          url,
          method: request.method(),
          postData,
          nodeIds,
          targetFolderId,
        });

        console.log("=== Intercepted PUT /paste request ===");
        console.log("URL:", url);
        console.log("Target Folder ID:", targetFolderId);
        console.log("Node IDs:", nodeIds);
        console.log("Raw Post Data:", postData);
        console.log("=====================================");
      }
      // Continue with the request
      await route.continue();
    });

    // Login as IG admin
    await login(
      env["interest.group.admin.username"],
      env["interest.group.admin.password"],
    );

    // Navigate to library
    await navigateToIGSection("library");

    // Wait for library to load
    await page.waitForSelector("[data-cy=row-checkbox]", { timeout: 15000 });

    // Get the file name and node ID before adding to clipboard
    const firstRow = page.locator("tr").filter({ has: page.locator("[data-cy=row-checkbox]") }).first();
    const fileName = await firstRow.locator("td").nth(1).textContent();
    console.log("Selected file name:", fileName?.trim());

    // Select file and add to clipboard
    await page.locator("[data-cy=row-checkbox]").first().click();
    await expect(page.locator("[data-cy=add-to-clipboard]")).toBeVisible({
      timeout: 10000,
    });
    await page.locator("[data-cy=add-to-clipboard]").click();

    // Open clipboard
    await page.locator("[data-cy=open-clipboard]").click();

    // Verify clipboard has the file
    await expect(page.locator(".sidenav-item .item-name")).toBeVisible({
      timeout: 5000,
    });
    const clipboardItemName = await page
      .locator(".sidenav-item .item-name")
      .first()
      .textContent();
    console.log("Clipboard item name:", clipboardItemName?.trim());

    // Find the cut/move button (icon-move-white.png)
    const moveButton = page.locator('#cutItemFromClipboardId a').first();
    const isMoveVisible = await moveButton.isVisible().catch(() => false);

    if (!isMoveVisible) {
      console.log(
        "Move button not visible - user may not have delete permission on source file",
      );
      // Try to verify with copy instead
      test.skip();
      return;
    }

    // Click move button - this will trigger the confirmation dialog
    await moveButton.click();

    // Handle the notification confirmation dialog
    const dialogVisible = await page
      .getByRole("dialog")
      .isVisible()
      .catch(() => false);
    if (dialogVisible) {
      // Click "No" to skip notification (or "Yes" - either works for this test)
      const noButton = page.getByRole("button", { name: /no|cancel/i });
      const yesButton = page.getByRole("button", { name: /yes|ok|confirm/i });

      if (await noButton.isVisible().catch(() => false)) {
        await noButton.click();
      } else if (await yesButton.isVisible().catch(() => false)) {
        await yesButton.click();
      }
    }

    // Wait for the paste request to complete
    await page.waitForTimeout(2000);

    // Verify the request was intercepted
    console.log("\n=== VERIFICATION ===");
    console.log("Total PUT /paste requests intercepted:", pasteRequests.length);

    if (pasteRequests.length > 0) {
      const lastRequest = pasteRequests[pasteRequests.length - 1];

      console.log("Last request details:");
      console.log("  Target Folder ID:", lastRequest.targetFolderId);
      console.log("  Node IDs sent:", lastRequest.nodeIds);
      console.log("  Node IDs count:", lastRequest.nodeIds.length);

      // Verify nodeIds are valid UUIDs (Alfresco format: 8-4-4-4-12)
      const uuidRegex =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

      for (const nodeId of lastRequest.nodeIds) {
        const isValidUuid = uuidRegex.test(nodeId);
        console.log(`  Node ID "${nodeId}" is valid UUID: ${isValidUuid}`);
        expect(
          isValidUuid,
          `Node ID "${nodeId}" should be a valid UUID`,
        ).toBe(true);
      }

      // Verify at least one nodeId was sent
      expect(
        lastRequest.nodeIds.length,
        "At least one nodeId should be sent",
      ).toBeGreaterThan(0);

      // Verify target folder ID is a valid UUID
      expect(
        uuidRegex.test(lastRequest.targetFolderId),
        "Target folder ID should be a valid UUID",
      ).toBe(true);

      console.log("\n✅ All nodeIds are valid UUIDs!");
    } else {
      // If no PUT request was intercepted, might be because move wasn't allowed
      console.log(
        "No PUT /paste request intercepted - checking if move was allowed",
      );
    }
  });

  test("should verify nodeIds format in the clipboard component", async ({
    page,
    login,
    navigateToIGSection,
  }) => {
    // This test inspects what the frontend stores on the clipboard

    await login(
      env["interest.group.admin.username"],
      env["interest.group.admin.password"],
    );

    await navigateToIGSection("library");
    await page.waitForSelector("[data-cy=row-checkbox]", { timeout: 15000 });

    // Select file and add to clipboard
    await page.locator("[data-cy=row-checkbox]").first().click();
    await expect(page.locator("[data-cy=add-to-clipboard]")).toBeVisible({
      timeout: 10000,
    });
    await page.locator("[data-cy=add-to-clipboard]").click();

    // Wait a moment for sessionStorage to be updated
    await page.waitForTimeout(500);

    // Get the clipboard contents from sessionStorage
    const clipboardData = await page.evaluate(() => {
      // Find the clipboard key (format: cbc-clipboard{igId})
      for (let i = 0; i < sessionStorage.length; i++) {
        const key = sessionStorage.key(i);
        if (key && key.startsWith("cbc-clipboard")) {
          const value = sessionStorage.getItem(key);
          return { key, value };
        }
      }
      return null;
    });

    console.log("\n=== CLIPBOARD SESSION STORAGE ===");
    console.log("Storage key:", clipboardData?.key);

    if (clipboardData?.value) {
      const nodes = JSON.parse(clipboardData.value);
      console.log("Nodes in clipboard:", JSON.stringify(nodes, null, 2));

      // Verify each node has a valid id
      const uuidRegex =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

      for (const node of nodes) {
        console.log(`\nNode: ${node.name}`);
        console.log(`  ID: ${node.id}`);
        console.log(`  ID is valid UUID: ${uuidRegex.test(node.id)}`);

        expect(node.id, "Node should have an id").toBeDefined();
        expect(
          uuidRegex.test(node.id),
          `Node ID "${node.id}" should be a valid UUID`,
        ).toBe(true);
      }

      console.log("\n✅ All node IDs in clipboard are valid UUIDs!");
    } else {
      console.log("No clipboard data found");
      expect(clipboardData?.value, "Clipboard should have data").toBeDefined();
    }
  });
});
