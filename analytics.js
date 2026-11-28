// Keep local walkthroughs and private browsing preferences out of production reports.
(() => {
  if (location.hostname.replace(/^www\./, '') !== 'freetakuzu.com' ||
      navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl) return;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', 'G-NDZRH5QDQP');
  const tag = document.createElement('script');
  tag.async = true;
  tag.src = 'https://www.googletagmanager.com/gtag/js?id=G-NDZRH5QDQP';
  document.head.appendChild(tag);
})();
