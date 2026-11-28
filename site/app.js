(function () {
  'use strict';

  // نجيب قائمة الصور دائماً جديدة (بدون كاش) حتى الصور المرفوعة تطلع فوراً
  fetch('data.json?v=' + Date.now(), { cache: 'no-store' })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(start)
    .catch(function () {
      document.getElementById('gallery').innerHTML =
        '<div class="empty"><strong>ما تحمّل المعرض</strong>تأكد من الإنترنت وحدّث الصفحة</div>';
    });

  function start(data) {
  data = data || { shop: {}, categories: [] };
  var shop = data.shop || {};
  var cats = data.categories || [];
  var $ = function (id) { return document.getElementById(id); };

  // ===== معلومات المحل والأزرار الثابتة =====
  if (shop.name) {
    $('shop-name').textContent = shop.name;
    document.querySelector('.foot-name').textContent = shop.name;
  }
  if (shop.tagline) $('shop-tagline').textContent = shop.tagline;
  $('year').textContent = new Date().getFullYear();

  function waLink(text) {
    var url = 'https://wa.me/' + (shop.whatsapp || '9647880500061');
    return text ? url + '?text=' + encodeURIComponent(text) : url;
  }
  $('btn-wa').href = waLink(shop.whatsappMessage);
  if (shop.phone) {
    // نحوّل 07xxxxxxxxx إلى +9647xxxxxxxxx حتى يشتغل الاتصال من أي مكان
    var tel = shop.phone.replace(/\s+/g, '');
    if (/^0/.test(tel)) tel = '+964' + tel.slice(1);
    $('btn-call').href = 'tel:' + tel;
  }
  if (shop.mapUrl) {
    $('btn-map').href = shop.mapUrl;
    $('btn-map').hidden = false;
  }

  // ===== الأقسام =====
  var tabs = $('tabs');
  var gallery = $('gallery');
  var current = null;

  cats.forEach(function (c) {
    var b = document.createElement('button');
    b.className = 'tab';
    b.type = 'button';
    b.setAttribute('role', 'tab');
    b.dataset.id = c.id;
    b.innerHTML = '<span></span><span class="n"></span>';
    b.firstChild.textContent = c.label;
    b.lastChild.textContent = c.items.length;
    b.addEventListener('click', function () { show(c.id, true); });
    tabs.appendChild(b);
  });

  function show(id, fromClick) {
    var cat = cats.filter(function (c) { return c.id === id; })[0] || cats[0];
    if (!cat) return;
    current = cat;
    Array.prototype.forEach.call(tabs.children, function (b) {
      b.setAttribute('aria-selected', b.dataset.id === cat.id ? 'true' : 'false');
    });
    if (fromClick) {
      try { history.replaceState(null, '', '#' + cat.id); } catch (e) {}
      var top = tabs.offsetTop;
      if (window.scrollY > top) window.scrollTo({ top: top, behavior: 'instant' in window ? 'instant' : 'auto' });
    }
    render(cat);
  }

  function render(cat) {
    gallery.textContent = '';
    if (!cat.items.length) {
      gallery.innerHTML = '<div class="empty"><strong>قريباً</strong>راح نضيف صور ' + escapeHtml(cat.label) + ' هنا</div>';
      return;
    }
    var grid = document.createElement('div');
    grid.className = 'grid';
    var frag = document.createDocumentFragment();
    cat.items.forEach(function (it, i) {
      var a = document.createElement('a');
      a.className = 'tile';
      a.href = it.src;
      a.style.backgroundImage = 'url("' + it.lq + '")';
      a.setAttribute('aria-label', cat.label + ' — صورة ' + (i + 1));
      var img = document.createElement('img');
      img.alt = cat.label + ' ' + (i + 1);
      img.decoding = 'async';
      img.width = 300;
      img.height = 300;
      // أول صفّين يتحمّلون فوراً، والباقي تدريجياً عند النزول
      img.loading = i < 6 ? 'eager' : 'lazy';
      if (i < 2) img.setAttribute('fetchpriority', 'high');
      img.onload = function () { img.classList.add('loaded'); };
      img.src = it.thumb;
      if (img.complete) img.classList.add('loaded');
      a.appendChild(img);
      a.addEventListener('click', function (e) {
        e.preventDefault();
        openViewer(cat, i);
      });
      frag.appendChild(a);
    });
    grid.appendChild(frag);
    gallery.appendChild(grid);
  }

  // ===== العارض: سحب يمين/يسار + تكبير بالإصبعين =====
  var askIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12.05 2.5a9.4 9.4 0 0 0-8.1 14.2l-1.2 4.3 4.4-1.15A9.43 9.43 0 1 0 12.05 2.5"/></svg>';
  var pswp = null;

  function openViewer(cat, index) {
    if (typeof PhotoSwipe === 'undefined') { location.href = cat.items[index].src; return; }
    var tiles = gallery.querySelectorAll('.tile');
    pswp = new PhotoSwipe({
      dataSource: cat.items.map(function (it, i) {
        return {
          src: it.src,
          width: it.w,
          height: it.h,
          msrc: it.thumb,
          alt: cat.label + ' ' + (i + 1),
          element: tiles[i],
          thumbCropped: true,
        };
      }),
      index: index,
      bgOpacity: 1,
      showHideAnimationType: 'zoom',
      initialZoomLevel: 'fit',
      secondaryZoomLevel: 2.5,
      maxZoomLevel: 4,
      closeTitle: 'إغلاق',
      zoomTitle: 'تكبير',
      arrowPrevTitle: 'السابق',
      arrowNextTitle: 'التالي',
      errorMsg: 'ما انفتحت الصورة',
      indexIndicatorSep: ' / ',
    });

    pswp.on('uiRegister', function () {
      pswp.ui.registerElement({
        name: 'ask',
        title: 'اسأل عن هذا الشغل بالواتساب',
        order: 8,
        isButton: true,
        appendTo: 'bar',
        html: askIcon + '<span>اسأل عنها</span>',
        onClick: function () {
          var it = cat.items[pswp.currIndex];
          var link = new URL(it.src, location.href).href;
          window.open(waLink('هلا، أريد أستفسر عن هذا الشغل (' + cat.label + '):\n' + link), '_blank', 'noopener');
        },
      });
    });

    // زر الرجوع بالموبايل يسكّر الصورة بدل ما يطلع من الموقع
    var closedByBack = false;
    try { history.pushState({ pswp: true }, ''); } catch (e) {}
    var onPop = function () { closedByBack = true; if (pswp) pswp.close(); };
    window.addEventListener('popstate', onPop);
    pswp.on('destroy', function () {
      window.removeEventListener('popstate', onPop);
      if (!closedByBack && history.state && history.state.pswp) history.back();
      pswp = null;
    });

    pswp.init();
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // نفتح القسم من الرابط (#hidada) أو أول قسم بيه صور
  var fromHash = decodeURIComponent((location.hash || '').slice(1));
  var start = cats.filter(function (c) { return c.id === fromHash; })[0] ||
    cats.filter(function (c) { return c.items.length; })[0] || cats[0];
  if (start) show(start.id, false);
  else gallery.innerHTML = '<div class="empty"><strong>المعرض فارغ</strong>شغّل الأمر npm run build</div>';
  }
})();
