const status = document.getElementById("copy-status");

function fallbackCopy(text) {
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.append(area);
  area.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  area.remove();
  return ok;
}

document.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-copy]");
  if (!button) return;

  const block = button.closest(".code-block");
  const code = block?.querySelector("code");
  if (!code) return;

  const text = code.innerText.replace(/\n+$/, "");

  try {
    let copied = false;
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        copied = true;
      } catch {
        copied = false;
      }
    }
    if (!copied) copied = fallbackCopy(text);
    if (!copied) throw new Error("copy failed");

    button.dataset.copied = "true";
    if (status) status.textContent = button.dataset.copiedMessage || "Copied";
    window.clearTimeout(button.copyTimer);
    button.copyTimer = window.setTimeout(() => {
      delete button.dataset.copied;
    }, 1800);
  } catch {
    if (status) status.textContent = button.dataset.copyFailedMessage || "Copy failed";
  }
});

for (const link of document.querySelectorAll(".mobile-menu a")) {
  link.addEventListener("click", () => {
    link.closest("details")?.removeAttribute("open");
  });
}
