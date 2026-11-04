// public/js/main.js
// Small client-side enhancements: mobile nav toggle, auto-dismiss alerts.

document.addEventListener('DOMContentLoaded', function () {
  // Mobile navigation toggle
  var toggle = document.getElementById('navToggle');
  var nav = document.getElementById('mainNav');
  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      nav.classList.toggle('open');
    });
    // Close nav when a link is clicked (mobile)
    nav.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () {
        nav.classList.remove('open');
      });
    });
  }

  // Auto-dismiss flash alerts after 5 seconds
  document.querySelectorAll('.alert').forEach(function (el) {
    setTimeout(function () {
      el.style.transition = 'opacity .5s, transform .5s';
      el.style.opacity = '0';
      el.style.transform = 'translateY(-8px)';
      setTimeout(function () { el.remove(); }, 500);
    }, 5000);
  });

  // Clamp product detail quantity to stock
  var qtyInput = document.getElementById('qtyInput');
  if (qtyInput) {
    qtyInput.addEventListener('change', function () {
      var max = parseInt(qtyInput.getAttribute('max'), 10);
      var min = parseInt(qtyInput.getAttribute('min'), 10) || 1;
      var v = parseInt(qtyInput.value, 10);
      if (isNaN(v) || v < min) qtyInput.value = min;
      if (v > max) { qtyInput.value = max; alert('Only ' + max + ' available in stock.'); }
    });
  }
});
