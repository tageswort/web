// The steps of each path are folded on a phone, where they would fill several screens.
// Without this script they stay folded and can still be opened.
if (matchMedia("(min-width: 48rem)").matches) {
  for (const path of document.querySelectorAll(".ai-lanes details")) path.open = true;
}
