try {
  document.documentElement.classList.toggle('dark', localStorage.getItem('bv_creative_hub_theme') !== 'light');
} catch {
  document.documentElement.classList.add('dark');
}
