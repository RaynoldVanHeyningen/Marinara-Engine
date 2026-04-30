import test from "node:test";
import assert from "node:assert/strict";
import Fastify from "fastify";
import { promptOverridesRoutes } from "../src/routes/prompt-overrides.routes.js";

async function buildPromptOverridesApp() {
  const app = Fastify();
  app.decorate("db", {});
  await app.register(promptOverridesRoutes);
  return app;
}

test("prompt override defaults return editable variable markers while preview resolves examples", async () => {
  const app = await buildPromptOverridesApp();
  try {
    const defaultRes = await app.inject({
      method: "GET",
      url: "/sprites.expressionSheet/default",
    });

    assert.equal(defaultRes.statusCode, 200);
    const defaultBody = defaultRes.json<{ template: string }>();
    assert.match(defaultBody.template, /\$\{expressionCount\}/);
    assert.match(defaultBody.template, /\$\{cols\}/);
    assert.match(defaultBody.template, /\$\{appearance\}/);
    assert.doesNotMatch(defaultBody.template, /EXACTLY 6 total portrait cells/);

    const previewRes = await app.inject({
      method: "POST",
      url: "/sprites.expressionSheet/preview",
      payload: { template: defaultBody.template },
    });

    assert.equal(previewRes.statusCode, 200);
    const previewBody = previewRes.json<{ rendered: string }>();
    assert.match(previewBody.rendered, /EXACTLY 6 total portrait cells/);
    assert.match(previewBody.rendered, /strict 2 columns by 3 rows grid/);
    assert.doesNotMatch(previewBody.rendered, /\$\{expressionCount\}/);
  } finally {
    await app.close();
  }
});
