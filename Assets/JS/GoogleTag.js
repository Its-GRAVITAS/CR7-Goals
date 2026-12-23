// Google Ads measurement: the Google tag (container GTM-NHSKCBKZ) counts visits that come from the site's ads.
// It is loaded from this file because the page's security policy allows no inline scripts.
// Only on the real address, so previews and copies on other hosts don't send visits to Google.
if (location.hostname === "cr7-goals.com") {
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag("js", new Date());
  const s = document.createElement("script");
  s.async = true;
  s.src = "https://www.googletagmanager.com/gtm.js?id=GTM-NHSKCBKZ";
  document.head.appendChild(s);
}
