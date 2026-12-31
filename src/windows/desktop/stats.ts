const byId = (id: string) => document.getElementById(id);

export function startStats() {
  const open = byId('openStats') as HTMLButtonElement;
  const show = (isShown: boolean) => {
    byId('home').hidden = isShown;
    byId('stats').hidden = !isShown;
  };

  open.addEventListener('click', async () => {
    open.disabled = true;

    try {
      // React and the charts are only loaded once they're needed
      const { showStats } = await import('../../features/stats/stats-page');

      show(true);
      showStats(byId('stats'), () => {
        show(false);
        open.focus();
      });
    } catch (e) {
      console.error('Could not open the stats page:', e);
      byId('setupSummary').textContent = 'Your stats could not be opened. Please restart the app.';
    }

    open.disabled = false;
  });
}
