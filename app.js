// Public item catalog, no login, no build step. Reads the same Supabase project K Pro's desktop
// app already syncs items to (app/Utilities/CloudSync.js) - this page never writes anything, it
// only reads what a business has explicitly opted in to make public (see the RLS policies: a
// company's row and its items are only readable here once that company sets storefront_enabled
// to true from its own K Pro Settings). Ordering is a plain wa.me link the customer sends
// themselves - this page never sends anything on its own.
(function () {
  var SUPABASE_URL = 'https://wbmsvbioynbvelrozqlk.supabase.co';
  var SUPABASE_KEY = 'sb_publishable_KSbZVidGI898niB3dmLkMA_60PErfee';
  var supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

  var app = document.getElementById('app');
  var esc = function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  var digitsOnly = function digitsOnly(s) {
    return String(s || '').replace(/[^0-9]/g, '');
  };

  var initials = function initials(name) {
    var w = String(name || '').trim().split(/\s+/);
    return esc(((w[0] || '?')[0] || '?') + (w[1] ? w[1][0] : '')).toUpperCase();
  };

  var ICON_WA = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M17.5 14.4c-.3-.1-1.6-.8-1.8-.9-.2-.1-.4-.1-.6.1-.2.3-.7.9-.8 1-.1.2-.3.2-.6.1-.3-.1-1.2-.4-2.3-1.4-.9-.8-1.4-1.7-1.6-2-.2-.3 0-.5.1-.6l.4-.5c.1-.2.2-.3.2-.5.1-.2 0-.4 0-.5-.1-.1-.6-1.4-.8-1.9-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.3-.2.3-.9.9-.9 2.2s1 2.5 1.1 2.7c.1.2 2 3 4.7 4.2.7.3 1.2.5 1.6.6.7.2 1.3.2 1.7.1.6-.1 1.6-.7 1.9-1.3.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3z"/><path d="M12 2a10 10 0 00-8.6 15.1L2 22l5-1.3A10 10 0 1012 2zm0 18.2a8.2 8.2 0 01-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1120.2 12 8.2 8.2 0 0112 20.2z"/></svg>';
  var ICON_SEARCH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>';

  var renderNotice = function renderNotice(title, body) {
    app.innerHTML = '<div class="notice"><b>' + esc(title) + '</b>' + esc(body) + '</div>';
  };

  app.innerHTML = '<div class="skeleton">Loading catalog...</div>';

  var params = new URLSearchParams(location.search);
  var companyId = params.get('c');
  if (!companyId) {
    renderNotice("No shop specified", "This link is missing its shop ID.");
    return;
  }

  supabase.from('companies').select('id, name, phone, storefront_enabled').eq('id', companyId).single()
    .then(function (res) {
      if (res.error || !res.data || !res.data.storefront_enabled) {
        renderNotice("This shop hasn't set up its catalog", 'Ask them to turn on "Online Store" in K Pro Settings.');
        return null;
      }
      return res.data;
    })
    .then(function (company) {
      if (!company) return;
      return supabase.from('items').select('item_name, sale_price, stock_quantity, image_url').eq('company_id', companyId).eq('is_active', true).eq('show_in_store', true).order('item_name')
        .then(function (res) {
          if (res.error) {
            renderNotice('Could not load items', res.error.message);
            return;
          }
          renderCatalog(company, res.data || []);
        });
    })
    .catch(function (err) {
      renderNotice('Something went wrong', String(err && err.message || err));
    });

  function cardHtml(it, i, phoneDigits) {
    var price = Number(it.sale_price) || 0;
    var outOfStock = it.stock_quantity != null && Number(it.stock_quantity) <= 0;
    var addArea = '';
    if (phoneDigits) {
      addArea = outOfStock
        ? '<span class="btn off">Out of stock</span>'
        : '<div class="qty"><button type="button" class="qbtn" data-i="' + i + '" data-d="-1">-</button><span class="qn" id="qn' + i + '">0</span><button type="button" class="qbtn" data-i="' + i + '" data-d="1">+</button></div>';
    }
    var stockBadge = outOfStock ? '<div class="stock out">Out of stock</div>' : '';
    var thumb = it.image_url
      ? '<img class="thumb" src="' + esc(it.image_url) + '" alt="" loading="lazy">'
      : '<div class="thumb">' + initials(it.item_name) + '</div>';
    return '<div class="card" data-name="' + esc(it.item_name).toLowerCase() + '">' +
      thumb +
      '<div class="name">' + esc(it.item_name) + '</div>' +
      '<div class="price">Rs ' + price + '</div>' +
      stockBadge + addArea + '</div>';
  }

  function renderCatalog(company, items) {
    var phoneDigits = digitsOnly(company.phone);
    var head = '<header><div class="hd"><div class="logo">' + initials(company.name) + '</div><div style="flex:1"><h1>' + esc(company.name) + '</h1><p>Browse items and order on WhatsApp</p></div>' +
      (items.length ? '<div class="count">' + items.length + (items.length === 1 ? ' item' : ' items') + '</div>' : '') + '</div></header>';

    if (!items.length) {
      app.innerHTML = head + '<main><div class="empty">No items listed yet.</div></main><footer></footer>';
      return;
    }

    var cards = items.map(function (it, i) { return cardHtml(it, i, phoneDigits); }).join('');
    var searchBar = items.length > 6
      ? '<div class="searchWrap"><div class="searchBar">' + ICON_SEARCH + '<input id="q" type="search" placeholder="Search items"></div></div>'
      : '';
    var cartBar = phoneDigits
      ? '<div class="cartbar" id="cartbar"><div class="cartinfo"><b id="cartCount">0</b><span>items · <span id="cartTotal">Rs 0</span></span></div><button type="button" class="btn" id="cartSend">' + ICON_WA + 'Send order on WhatsApp</button></div>'
      : '';

    app.innerHTML = head + searchBar + '<main><div class="grid" id="grid">' + cards + '</div><div class="empty" id="noMatch" style="display:none">No items match your search.</div></main>' + cartBar + '<footer></footer>';

    var q = document.getElementById('q');
    if (q) {
      q.oninput = function () {
        var t = q.value.trim().toLowerCase();
        var any = false;
        Array.prototype.forEach.call(document.querySelectorAll('#grid .card'), function (c) {
          var hit = !t || c.getAttribute('data-name').indexOf(t) >= 0;
          c.style.display = hit ? '' : 'none';
          if (hit) any = true;
        });
        document.getElementById('noMatch').style.display = any ? 'none' : '';
      };
    }

    if (!phoneDigits) return;

    // Cart: qty per item index, kept only for this page view - nothing is sent until the
    // customer themselves taps "Send order on WhatsApp", same as the single-item link before.
    var cart = {};
    var cartbar = document.getElementById('cartbar');

    function updateCartBar() {
      var count = 0, total = 0;
      Object.keys(cart).forEach(function (i) {
        var qty = cart[i];
        if (qty > 0) { count += qty; total += qty * (Number(items[i].sale_price) || 0); }
      });
      document.getElementById('cartCount').textContent = count;
      document.getElementById('cartTotal').textContent = 'Rs ' + total;
      cartbar.classList.toggle('show', count > 0);
      document.body.classList.toggle('hasCart', count > 0);
    }

    Array.prototype.forEach.call(document.querySelectorAll('.qbtn'), function (b) {
      b.onclick = function () {
        var i = b.getAttribute('data-i');
        var qty = Math.max(0, (cart[i] || 0) + Number(b.getAttribute('data-d')));
        cart[i] = qty;
        document.getElementById('qn' + i).textContent = qty;
        updateCartBar();
      };
    });

    document.getElementById('cartSend').onclick = function () {
      var lines = [], total = 0;
      Object.keys(cart).forEach(function (i) {
        var qty = cart[i];
        if (qty <= 0) return;
        var it = items[i], price = Number(it.sale_price) || 0, sub = qty * price;
        total += sub;
        lines.push('- ' + it.item_name + ' x' + qty + ' (Rs ' + sub + ')');
      });
      if (!lines.length) return;
      var msg = 'Hi, I would like to order:\n' + lines.join('\n') + '\nTotal: Rs ' + total;
      window.open('https://wa.me/' + phoneDigits + '?text=' + encodeURIComponent(msg), '_blank', 'noopener');
    };
  }
})();
