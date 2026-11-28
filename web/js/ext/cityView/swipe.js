// Swipe the City View's bottom sheet down to close it (phones). onDismiss runs after a drag of more
// than 80 px.
export function installSwipe(el, app, onDismiss) {
  if (el._cvSwipe) {
    return;
  }
  el._cvSwipe = true;
  let st = null;
  el.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" || !app.isMobile() || !el.classList.contains("cv-dock")) {
      return;
    }
    const fromHead = e.target.closest(".cv-grip, .cv-head");
    if ((!fromHead && el.scrollTop > 0) || e.target.closest("button, a, input, summary")) {
      return;
    }
    st = { y: e.clientY, id: e.pointerId, dy: 0, head: !!fromHead };
  });
  el.addEventListener("pointermove", (e) => {
    if (!st || e.pointerId !== st.id) {
      return;
    }
    st.dy = Math.max(0, e.clientY - st.y);
    if (st.dy > 6 && (st.head || el.scrollTop <= 0)) {
      el.classList.add("cv-dragging");
      el.style.transform = `translateY(${st.dy}px)`;
    }
  });
  const end = (e) => {
    if (!st || e.pointerId !== st.id) {
      return;
    }
    const dy = st.dy;
    st = null;
    el.classList.remove("cv-dragging");
    el.style.transform = "";
    if (dy > 80) {
      onDismiss();
    }
  };
  el.addEventListener("pointerup", end);
  el.addEventListener("pointercancel", end);
}
