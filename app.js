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

  var renderNotice = function renderNotice(title, body) {
    app.innerHTML = '<div class="notice"><b>' + esc(title) + '</b>' + esc(body) + '</div>';
  };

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
      return supabase.from('items').select('item_name, sale_price, stock_quantity').eq('company_id', companyId).eq('is_active', true).order('item_name')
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

  function renderCatalog(company, items) {
    var phoneDigits = digitsOnly(company.phone);
    var head = '<header><h1>' + esc(company.name) + '</h1><p>Browse items and order on WhatsApp</p></header>';

    if (!items.length) {
      app.innerHTML = head + '<main><div class="empty">No items listed yet.</div></main>';
      return;
    }

    var cards = items.map(function (it) {
      var price = Number(it.sale_price) || 0;
      var orderLink = '';
      if (phoneDigits) {
        var msg = 'Hi, I would like to order: ' + it.item_name + ' (Rs ' + price + ')';
        orderLink = '<a class="btn" target="_blank" rel="noopener" href="https://wa.me/' + phoneDigits + '?text=' + encodeURIComponent(msg) + '">Order on WhatsApp</a>';
      }
      var stockNote = it.stock_quantity != null && Number(it.stock_quantity) <= 0 ? '<div class="stock">Out of stock</div>' : '';
      return '<div class="card"><div class="name">' + esc(it.item_name) + '</div><div class="price">Rs ' + price + '</div>' + stockNote + orderLink + '</div>';
    }).join('');

    app.innerHTML = head + '<main><div class="grid">' + cards + '</div></main>';
  }
})();
