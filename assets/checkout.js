/* No Sé! — Checkout (modo de demonstração)
   -------------------------------------------------------------------------
   Este ficheiro só corre na página /checkout/. Usa o carrinho e as funções
   globais definidas em nose.js (cart, byId, cartTotal, saveCart, renderCart).

   >>> PARA LIGAR PAGAMENTO REAL (Stripe / MB WAY) no futuro:
       muda PAY_MODE para "stripe" e liga a criação da sessão de pagamento
       no sítio marcado abaixo. Em modo "demo" nada é cobrado.               */
"use strict";
(function () {
  var app = document.getElementById("checkout");
  if (!app) return;

  var PAY_MODE = "demo";        // "demo" | "stripe"
  var SHIP_FLAT = 3.90;         // portes abaixo do limite
  var SHIP_FREE_FROM = 50;      // grátis a partir deste subtotal (€)

  var itemsBox = document.getElementById("co-items");
  var subEl    = document.getElementById("co-sub");
  var shipEl   = document.getElementById("co-ship");
  var totEl    = document.getElementById("co-tot");
  var form     = document.getElementById("co-form");
  var grid     = document.getElementById("co-grid");
  var action   = document.getElementById("co-action");
  var emptyBox = document.getElementById("co-empty");
  var doneBox  = document.getElementById("co-done");

  function money(v) { return v.toFixed(2).replace(".", ",") + " €"; }
  function shippingFor(sub) {
    return (sub <= 0 || sub >= SHIP_FREE_FROM) ? 0 : SHIP_FLAT;
  }

  function render() {
    if (!cart.length) {
      grid.style.display = "none";
      action.style.display = "none";
      emptyBox.style.display = "block";
      return;
    }
    grid.style.display = "";
    action.style.display = "";
    emptyBox.style.display = "none";

    itemsBox.innerHTML = "";
    cart.forEach(function (l) {
      var p = byId(l.id);
      if (!p) return;
      var row = document.createElement("div");
      row.className = "co-line";
      row.innerHTML =
        '<img src="' + p.img + '" alt="">' +
        '<div class="co-line-t"><p>' + p.name + '</p>' +
          '<span>' + lineLabel(p, l) + ' · ' + l.qty + '×</span></div>' +
        '<span class="co-line-p">' + money(p.price * l.qty) + '</span>';
      itemsBox.appendChild(row);
    });

    var sub = cartTotal();
    var ship = shippingFor(sub);
    subEl.textContent = money(sub);
    shipEl.textContent = ship === 0 ? "Grátis" : money(ship);
    totEl.textContent = money(sub + ship);
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!cart.length) return;
    if (!form.checkValidity()) { form.reportValidity(); return; }

    if (PAY_MODE === "stripe") {
      /* >>> AQUI entra o pagamento real:
         criar a Stripe Checkout Session e redirecionar para o pagamento.
         Requer a chave e a conta de produção do dono da loja.            */
      return;
    }

    /* ---- Modo demonstração: simula a encomenda ---- */
    var code = "NS-" + Date.now().toString(36).toUpperCase().slice(-6);
    document.getElementById("co-code").textContent = code;

    grid.style.display = "none";
    action.style.display = "none";
    emptyBox.style.display = "none";
    doneBox.style.display = "block";

    cart.length = 0;          // esvazia o cesto
    saveCart();
    renderCart();
    window.scrollTo(0, 0);
  });

  render();
})();
