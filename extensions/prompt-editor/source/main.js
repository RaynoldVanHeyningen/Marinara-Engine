// Prompt Editor extension for Marinara Engine.
// Adds an "Open Prompt Editor" card to Settings -> Extensions that
// opens a modal editor for any registered prompt-override key.

(() => {
  const ENTRY_BUTTON_DATASET_FLAG = "mpeWired";
  const ENTRY_CARD_ID = "mpe-entry-card";

  let overlayEl = null;
  let selectedKey = null;
  let cachedList = [];

  // ── Helpers ────────────────────────────────────────────────────────────

  async function api(path, options) {
    return marinara.apiFetch("/prompt-overrides" + path, options);
  }

  function el(tag, attrs, ...children) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (k === "class") node.className = v;
        else if (k === "style" && typeof v === "object") Object.assign(node.style, v);
        else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
        else if (k === "html") node.innerHTML = v;
        else if (v === true) node.setAttribute(k, "");
        else if (v === false || v == null) {
          /* skip */
        } else node.setAttribute(k, String(v));
      }
    }
    for (const child of children) {
      if (child == null || child === false) continue;
      if (typeof child === "string") node.appendChild(document.createTextNode(child));
      else node.appendChild(child);
    }
    return node;
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  }

  // ── Settings entry-card injection ─────────────────────────────────────
  //
  // The Settings -> Extensions tab renders a "Import Extension" button.
  // We treat it as the anchor: when present in the DOM, inject our card
  // immediately before it. A MutationObserver re-checks on every DOM
  // mutation so the card reappears each time the tab is re-mounted.

  function findImportButton() {
    const buttons = document.querySelectorAll("button");
    for (const btn of buttons) {
      const text = btn.textContent || "";
      if (text.includes("Import Extension") && !btn.dataset[ENTRY_BUTTON_DATASET_FLAG]) {
        return btn;
      }
    }
    return null;
  }

  function buildEntryCard() {
    const openBtn = el(
      "button",
      { class: "mpe-entry-btn", onclick: openOverlay },
      el("span", { html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="14" height="14" style="vertical-align:-2px;margin-right:6px"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z"/></svg>' }),
      "Open Prompt Editor",
    );
    return el(
      "div",
      { class: "mpe-entry-card", id: ENTRY_CARD_ID },
      el("div", { class: "mpe-entry-row" },
        el("div", { class: "mpe-entry-text" },
          el("p", { class: "mpe-entry-title" }, "Prompt Editor"),
          el("p", { class: "mpe-entry-desc" }, "Edit any prompt-override key registered on the server. Default vs override side-by-side, live preview, reset-to-default."),
        ),
        openBtn,
      ),
    );
  }

  function tryInjectEntryCard() {
    // Re-inject if the existing card got unmounted (tab switch).
    const existing = document.getElementById(ENTRY_CARD_ID);
    if (existing && existing.isConnected) return;

    const importBtn = findImportButton();
    if (!importBtn) return;

    importBtn.dataset[ENTRY_BUTTON_DATASET_FLAG] = "1";
    const card = buildEntryCard();
    importBtn.parentElement?.insertBefore(card, importBtn);
  }

  // ── Overlay / modal ───────────────────────────────────────────────────

  async function openOverlay() {
    if (overlayEl) return;
    overlayEl = el("div", { class: "mpe-overlay", onclick: (e) => { if (e.target === overlayEl) closeOverlay(); } });
    const modal = el("div", { class: "mpe-modal" });
    const sidebar = el("aside", { class: "mpe-sidebar" });
    const detail = el("section", { class: "mpe-detail" });
    modal.appendChild(sidebar);
    modal.appendChild(detail);
    overlayEl.appendChild(modal);
    document.body.appendChild(overlayEl);

    sidebar.innerHTML = `
      <div class="mpe-sidebar-header">
        <h2>Prompt Overrides</h2>
        <button class="mpe-close" aria-label="Close">×</button>
      </div>
      <div class="mpe-list" data-list></div>`;
    sidebar.querySelector(".mpe-close").addEventListener("click", closeOverlay);

    detail.innerHTML = `<div class="mpe-detail-empty">Select a prompt on the left.</div>`;

    try {
      cachedList = await api("");
      renderSidebar(sidebar.querySelector("[data-list]"));
      if (cachedList.length === 1) selectKey(cachedList[0].key);
    } catch (err) {
      sidebar.querySelector("[data-list]").innerHTML =
        `<p style="padding:1rem;color:var(--destructive,#f87171);font-size:0.75rem">Failed to load: ${escapeHtml(err.message ?? err)}</p>`;
    }
  }

  function closeOverlay() {
    if (!overlayEl) return;
    overlayEl.remove();
    overlayEl = null;
    selectedKey = null;
  }

  // ── Sidebar list ───────────────────────────────────────────────────────

  function renderSidebar(container) {
    container.innerHTML = "";
    if (!cachedList.length) {
      container.innerHTML = `<p style="padding:1rem;color:var(--muted-foreground,#999);font-size:0.75rem">No prompts registered yet.</p>`;
      return;
    }
    for (const item of cachedList) {
      const status = item.hasOverride
        ? el("span", { class: "mpe-pill " + (item.enabled ? "mpe-pill-on" : "mpe-pill-off") }, item.enabled ? "Override" : "Disabled")
        : el("span", { class: "mpe-pill mpe-pill-off" }, "Default");
      const button = el(
        "button",
        {
          class: "mpe-list-item",
          "aria-selected": selectedKey === item.key ? "true" : "false",
          onclick: () => selectKey(item.key),
        },
        el("span", { class: "mpe-list-key" }, item.key),
        el("span", { class: "mpe-list-desc" }, item.description || ""),
        status,
      );
      container.appendChild(button);
    }
  }

  async function selectKey(key) {
    selectedKey = key;
    if (overlayEl) {
      const list = overlayEl.querySelector("[data-list]");
      if (list) renderSidebar(list);
    }
    const detail = overlayEl?.querySelector(".mpe-detail");
    if (!detail) return;
    detail.innerHTML = `<div class="mpe-detail-empty">Loading…</div>`;
    try {
      const [meta, def] = await Promise.all([api("/" + encodeURIComponent(key)), api("/" + encodeURIComponent(key) + "/default")]);
      renderDetail(detail, meta, def);
    } catch (err) {
      detail.innerHTML = `<div class="mpe-detail-empty" style="color:var(--destructive,#f87171)">Failed to load: ${escapeHtml(err.message ?? err)}</div>`;
    }
  }

  // ── Detail editor ──────────────────────────────────────────────────────

  function renderDetail(root, meta, def) {
    const initialTemplate = meta.override?.template ?? def.template;
    const initialEnabled = meta.override ? !!meta.override.enabled : true;

    root.innerHTML = "";
    root.appendChild(
      el(
        "div",
        { class: "mpe-detail-header" },
        el("h3", null, meta.key),
        el("p", null, meta.description || ""),
      ),
    );

    const body = el("div", { class: "mpe-detail-body" });

    // Variables
    const varsBox = el("div", { class: "mpe-vars" });
    for (const v of meta.variables ?? []) {
      varsBox.appendChild(
        el(
          "div",
          { class: "mpe-var-row" },
          el("span", { class: "mpe-var-name" }, "${" + v.name + "}"),
          el("span", { class: "mpe-var-desc" }, (v.description || "") + (v.example ? ` — example: ${v.example}` : "")),
        ),
      );
    }
    body.appendChild(el("div", null, el("p", { class: "mpe-section-label" }, "Available variables"), varsBox));

    // Default (read-only)
    const defaultArea = el("textarea", { class: "mpe-textarea", readonly: true, rows: 8 });
    defaultArea.value = def.template;
    body.appendChild(el("div", null, el("p", { class: "mpe-section-label" }, "Default template (with variable markers)"), defaultArea));

    // Override editor
    const overrideArea = el("textarea", { class: "mpe-textarea", rows: 10, "data-override": "true" });
    overrideArea.value = initialTemplate;
    body.appendChild(el("div", null, el("p", { class: "mpe-section-label" }, "Override template (use ${variable} markers)"), overrideArea));

    // Enabled toggle + actions
    const enabledInput = el("input", { type: "checkbox", checked: initialEnabled });
    const enabledLabel = el("label", { class: "mpe-toggle" }, enabledInput, " Enabled");
    const status = el("span", { class: "mpe-status" }, "");

    const saveBtn = el("button", { class: "mpe-btn mpe-btn-primary" }, "Save");
    const previewBtn = el("button", { class: "mpe-btn" }, "Preview");
    const resetBtn = el("button", { class: "mpe-btn mpe-btn-danger" }, "Reset");

    saveBtn.addEventListener("click", async () => {
      saveBtn.disabled = true;
      status.className = "mpe-status";
      status.textContent = "Saving…";
      try {
        await api("/" + encodeURIComponent(meta.key), {
          method: "PUT",
          body: JSON.stringify({ template: overrideArea.value, enabled: enabledInput.checked }),
        });
        cachedList = await api("");
        const list = overlayEl?.querySelector("[data-list]");
        if (list) renderSidebar(list);
        status.className = "mpe-status mpe-status-ok";
        status.textContent = "Saved.";
      } catch (err) {
        status.className = "mpe-status mpe-status-error";
        status.textContent = "Save failed: " + (err.message ?? err);
      } finally {
        saveBtn.disabled = false;
      }
    });

    previewBtn.addEventListener("click", async () => {
      const existing = root.querySelector("[data-preview]");
      if (existing) existing.remove();
      const preview = el("div", null, el("p", { class: "mpe-section-label" }, "Preview"), el("div", { class: "mpe-preview", "data-preview": "true" }, "Rendering…"));
      body.appendChild(preview);
      try {
        const res = await api("/" + encodeURIComponent(meta.key) + "/preview", {
          method: "POST",
          body: JSON.stringify({ template: overrideArea.value }),
        });
        preview.querySelector("[data-preview]").textContent = res.rendered ?? "";
      } catch (err) {
        preview.querySelector("[data-preview]").textContent = "Preview failed: " + (err.message ?? err);
      }
    });

    resetBtn.addEventListener("click", async () => {
      if (!confirm("Remove the override and revert to the built-in default?")) return;
      resetBtn.disabled = true;
      status.className = "mpe-status";
      status.textContent = "Resetting…";
      try {
        await api("/" + encodeURIComponent(meta.key), { method: "DELETE" });
        cachedList = await api("");
        const list = overlayEl?.querySelector("[data-list]");
        if (list) renderSidebar(list);
        overrideArea.value = def.template;
        enabledInput.checked = true;
        status.className = "mpe-status mpe-status-ok";
        status.textContent = "Reset to default.";
      } catch (err) {
        status.className = "mpe-status mpe-status-error";
        status.textContent = "Reset failed: " + (err.message ?? err);
      } finally {
        resetBtn.disabled = false;
      }
    });

    body.appendChild(el("div", { class: "mpe-row" }, saveBtn, previewBtn, resetBtn, enabledLabel, status));
    root.appendChild(body);
  }

  // ── Boot ───────────────────────────────────────────────────────────────

  function boot() {
    // Initial attempt (in case the Extensions tab is already mounted).
    tryInjectEntryCard();
    // Watch for future mounts. body.subtree is fine — handler is cheap.
    marinara.observe(document.body, () => tryInjectEntryCard(), { childList: true, subtree: true });
    // If the extension is disabled, the auto-cleanup tears down the
    // observer; also remove our injected card and any open overlay.
    marinara.onCleanup(() => {
      document.getElementById(ENTRY_CARD_ID)?.remove();
      closeOverlay();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
