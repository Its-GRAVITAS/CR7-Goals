// =====================================================================
// AdminPage.js: the HTML shell of the v2 admin page. The look comes from
// Assets/CSS/Admin.css (same design system as the site) and the logic
// from Assets/JS/Admin.js. No password or secret is ever in this page.
// __STATE__ is filled by the Worker: in, out, nopass or locked.
// =====================================================================
export const ADMIN_PAGE = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>لوحة التحكم · CR7 Goals v2</title>
<link rel="icon" href="/Assets/Icons/Favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Kufi+Arabic:wght@600;800&family=Noto+Sans+Arabic:wght@400;500;600&display=swap">
<link rel="stylesheet" href="/Assets/CSS/Admin.css">
<script type="module" src="/Assets/JS/Admin.js"></script>
</head>
<body class="admin" data-state="__STATE__" data-mode="__MODE__">
<main class="gate" id="gate">
 <div class="gate__card card">
  <p class="logo">CR<b>7</b></p>
  <h1 class="gate__title">لوحة التحكم</h1>
  <form class="gate__form" method="post" action="/admin/login" data-when="out">
   <label class="field"><span class="field__label">كلمة السر</span><input class="input" type="password" name="password" autocomplete="current-password" required autofocus></label>
   <p class="field__error" data-wrong hidden>كلمة السر غلط.</p>
   <button class="button button--primary" type="submit">دخول</button>
  </form>
  <p class="gate__text" data-when="nopass">الأدمن مقفل لأن كلمة السر مو مضافة. أضف <code>ADMIN_PASSWORD</code> كـ Secret في Worker اسمه <code>cr7-goals-v2</code> من لوحة Cloudflare، وبعدها حدّث الصفحة.</p>
  <p class="gate__text" data-when="locked">🔒 الدخول مقفل: كلمة السر انكتبت غلط <span data-tries></span> مرات. جرّب مرة ثانية بعد <span data-minutes></span> دقيقة.</p>
 </div>
</main>
<div class="admin-app" id="admin" hidden></div>
</body>
</html>`;
