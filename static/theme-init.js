try {
  const _t = localStorage.getItem("theme");
  if (_t) document.documentElement.setAttribute("data-theme", _t);
} catch (_e) {
  // localStorage unavailable
}
