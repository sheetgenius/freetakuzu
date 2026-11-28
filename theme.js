// Apply the saved appearance before the first paint. System follows OS changes.
(() => {
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const choices = ['system', 'light', 'dark'];
  let choice = 'system';
  try {
    const saved = localStorage.getItem('nexus-theme');
    if (choices.includes(saved)) choice = saved;
  } catch {}
  function apply() {
    const resolved = choice === 'system' ? (media.matches ? 'dark' : 'light') : choice;
    document.documentElement.dataset.theme = resolved;
    document.documentElement.style.colorScheme = resolved;
  }
  apply();
  media.addEventListener('change', apply);
  document.addEventListener('DOMContentLoaded', () => {
    const select = document.getElementById('theme');
    if (!select) return;
    select.value = choice;
    select.addEventListener('change', () => {
      choice = select.value;
      try { localStorage.setItem('nexus-theme', choice); } catch {}
      apply();
    });
  });
})();
