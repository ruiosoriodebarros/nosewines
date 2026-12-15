/* No Sé! — comportamento partilhado por todas as páginas (cesto, grelha, reveal) */
"use strict";

var eur = function (v) { return v.toFixed(2).replace(".", ",") + " €"; };
var CART_KEY = "nose-cart-v1";
var byId = function (id) { return PRODUCTS.find(function (p) { return p.id === id; }); };

/* ---- Cesto: persiste entre páginas ----
   Guardamos apenas {id, size, qty}. Guardar o produto inteiro meteria a imagem
   dentro do localStorage e estouraria a quota (~5MB) em poucos artigos.
   size é "" nos produtos sem tamanhos (bonés); o mesmo produto em tamanhos
   diferentes ocupa linhas diferentes. */
var MAX_QTY = 99;
function loadCart() {
  try {
    var raw = localStorage.getItem(CART_KEY);
    if (!raw) return [];
    var arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr
      .filter(function (l) { return l && byId(l.id) && l.qty > 0; })
      .map(function (l) {
        var p = byId(l.id);
        var size = (p.sizes && p.sizes.indexOf(l.size) !== -1) ? l.size : "";
        return { id: l.id, size: size, qty: Math.min(MAX_QTY, Math.floor(l.qty)) };
      });
  } catch (e) { return []; }
}
function saveCart() {
  try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (e) { /* modo privado */ }
}

var cart = loadCart();

function findLine(id, size) {
  return cart.find(function (l) { return l.id === id && l.size === (size || ""); });
}
function addToCart(id, size, qty) {
  size = size || "";
  qty = Math.max(1, Math.floor(qty || 1));
  var line = findLine(id, size);
  if (line) { line.qty = Math.min(MAX_QTY, line.qty + qty); }
  else { cart.push({ id: id, size: size, qty: Math.min(MAX_QTY, qty) }); }
  saveCart();
  renderCart();
}
function chQty(id, size, d) {
  var line = findLine(id, size);
  if (!line) return;
  line.qty = Math.min(MAX_QTY, line.qty + d);
  if (line.qty <= 0) cart = cart.filter(function (l) { return l !== line; });
  saveCart();
  renderCart();
}
function lineLabel(p, l) {
  return p.variant + (l.size ? " · Tam. " + l.size : "");
}
function cartTotal() {
  return cart.reduce(function (s, l) { return s + byId(l.id).price * l.qty; }, 0);
}

function renderCart() {
  var count = document.getElementById("cart-count");
  if (count) count.textContent = cart.reduce(function (s, l) { return s + l.qty; }, 0);

  var box = document.getElementById("drawer-items");
  var foot = document.getElementById("drawer-foot");
  if (!box || !foot) return;

  if (!cart.length) {
    box.innerHTML = '<p class="drawer-empty">Ainda não sabes o que queres?<br>Nós também não. Faz parte.</p>';
    foot.style.display = "none";
    return;
  }
  box.innerHTML = "";
  cart.forEach(function (l) {
    var p = byId(l.id);
    var el = document.createElement("div");
    el.className = "d-item";
    el.innerHTML =
      '<img src="' + p.img + '" alt="">' +
      '<div>' +
        '<p class="d-name">' + p.name + '</p>' +
        '<p class="d-var">' + lineLabel(p, l) + '</p>' +
        '<div class="d-qty">' +
          '<button aria-label="Menos" onclick="chQty(\'' + p.id + '\',\'' + l.size + '\',-1)">−</button>' +
          '<span>' + l.qty + '</span>' +
          '<button aria-label="Mais" onclick="chQty(\'' + p.id + '\',\'' + l.size + '\',1)">+</button>' +
        '</div>' +
      '</div>' +
      '<span class="d-price">' + eur(p.price * l.qty) + '</span>';
    box.appendChild(el);
  });
  document.getElementById("cart-total").textContent = eur(cartTotal());
  foot.style.display = "block";
}

function toggleCart(open) {
  var isOpen = document.body.classList.contains("cart-open");
  document.body.classList.toggle("cart-open", open === undefined ? !isOpen : open);
}

function checkout() {
  if (!cart.length) return;
  location.href = "/checkout/";
}

/* Cesto sincronizado entre separadores abertos */
window.addEventListener("storage", function (e) {
  if (e.key === CART_KEY) { cart = loadCart(); renderCart(); }
});
document.addEventListener("keydown", function (e) {
  if (e.key !== "Escape") return;
  if (document.body.classList.contains("prod-open")) { closeProduct(); return; }
  toggleCart(false);
});

/* ---- Janela de produto: escolher tamanho (roupa) e quantidade ---- */
var prodModal = null, prodState = null, prodReturnFocus = null;

function buildProductModal() {
  var m = document.createElement("div");
  m.className = "prod";
  m.hidden = true;
  m.innerHTML =
    '<div class="prod-bg" data-close></div>' +
    '<div class="prod-box" role="dialog" aria-modal="true" aria-labelledby="prod-name">' +
      '<button class="prod-close" type="button" aria-label="Fechar" data-close>×</button>' +
      '<div class="prod-img"><img alt=""></div>' +
      '<div class="prod-info">' +
        '<p class="prod-var"></p>' +
        '<h2 class="prod-name" id="prod-name"></h2>' +
        '<p class="prod-price"></p>' +
        '<div class="prod-sizes">' +
          '<p class="prod-label" id="prod-size-l">Tamanho</p>' +
          '<div class="prod-size-btns" role="radiogroup" aria-labelledby="prod-size-l"></div>' +
          '<p class="prod-erro" role="alert"></p>' +
        '</div>' +
        '<p class="prod-label">Quantidade</p>' +
        '<div class="prod-qty">' +
          '<button type="button" aria-label="Menos" data-q="-1">−</button>' +
          '<span aria-live="polite"></span>' +
          '<button type="button" aria-label="Mais" data-q="1">+</button>' +
        '</div>' +
        '<button class="btn btn-solid prod-add" type="button">Adicionar ao cesto</button>' +
      '</div>' +
    '</div>';
  document.body.appendChild(m);

  m.addEventListener("click", function (e) {
    if (e.target.closest("[data-close]")) { closeProduct(); return; }
    var q = e.target.closest("[data-q]");
    if (q) {
      prodState.qty = Math.max(1, Math.min(MAX_QTY, prodState.qty + Number(q.dataset.q)));
      renderProduct();
      return;
    }
    var s = e.target.closest("[data-size]");
    if (s) { prodState.size = s.dataset.size; prodState.erro = false; renderProduct(); return; }
    if (e.target.closest(".prod-add")) {
      var p = byId(prodState.id);
      if (p.sizes && !prodState.size) { prodState.erro = true; renderProduct(); return; }
      addToCart(p.id, prodState.size, prodState.qty);
      closeProduct(true);
      toggleCart(true);
    }
  });
  /* Tab fica dentro da janela enquanto está aberta */
  m.addEventListener("keydown", function (e) {
    if (e.key !== "Tab") return;
    var f = m.querySelectorAll(".prod-box button");
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
  return m;
}

function renderProduct() {
  var p = byId(prodState.id);
  var m = prodModal;
  var img = m.querySelector(".prod-img img");
  if (img.getAttribute("src") !== p.img) img.src = p.img;
  img.alt = p.name + " " + p.variant;
  m.querySelector(".prod-var").textContent = p.variant;
  m.querySelector(".prod-name").textContent = p.name;
  m.querySelector(".prod-price").textContent = eur(p.price);
  m.querySelector(".prod-qty span").textContent = prodState.qty;
  m.querySelector('[data-q="-1"]').disabled = prodState.qty <= 1;
  m.querySelector('[data-q="1"]').disabled = prodState.qty >= MAX_QTY;

  var sizesBox = m.querySelector(".prod-sizes");
  sizesBox.hidden = !p.sizes;
  if (p.sizes) {
    m.querySelector(".prod-size-btns").innerHTML = p.sizes.map(function (s) {
      var on = s === prodState.size;
      return '<button type="button" role="radio" aria-checked="' + on + '" class="prod-size' + (on ? " on" : "") + '" data-size="' + s + '">' + s + '</button>';
    }).join("");
    m.querySelector(".prod-erro").textContent = prodState.erro ? "Escolhe um tamanho." : "";
  }
  m.querySelector(".prod-add").textContent = "Adicionar ao cesto · " + eur(p.price * prodState.qty);
}

function openProduct(id) {
  if (!byId(id)) return;
  if (!prodModal) prodModal = buildProductModal();
  prodReturnFocus = document.activeElement;
  prodState = { id: id, size: "", qty: 1, erro: false };
  renderProduct();
  prodModal.hidden = false;
  document.body.classList.add("prod-open");
  prodModal.querySelector(".prod-close").focus();
}

function closeProduct(keepFocusAway) {
  if (!prodModal || prodModal.hidden) return;
  prodModal.hidden = true;
  document.body.classList.remove("prod-open");
  if (!keepFocusAway && prodReturnFocus && prodReturnFocus.focus) prodReturnFocus.focus();
}

/* ---- Grelha da loja (só existe em loja.html) ---- */
var grid = document.getElementById("grid");
if (grid) {
  var renderGrid = function (cat) {
    cat = cat || "todos";
    grid.innerHTML = "";
    PRODUCTS.filter(function (p) { return cat === "todos" || p.cat === cat; }).forEach(function (p) {
      var card = document.createElement("article");
      card.className = "card reveal on";
      card.dataset.id = p.id;
      card.innerHTML =
        '<div class="card-img">' +
          '<img src="' + p.img + '" alt="' + p.name + ' ' + p.variant + '" loading="lazy">' +
          (p.hover ? '<img class="hover" src="' + p.hover + '" alt="" loading="lazy" aria-hidden="true">' : '') +
        '</div>' +
        '<div class="card-body">' +
          '<p class="card-name">' + p.name + '</p>' +
          '<p class="card-var">' + p.variant + '</p>' +
          '<div class="card-foot">' +
            '<span class="price">' + eur(p.price) + '</span>' +
            '<button class="add" data-id="' + p.id + '">Adicionar</button>' +
          '</div>' +
        '</div>';
      grid.appendChild(card);
    });
  };
  renderGrid();

  document.querySelectorAll(".filter").forEach(function (b) {
    b.addEventListener("click", function () {
      document.querySelectorAll(".filter").forEach(function (x) { x.classList.remove("active"); });
      b.classList.add("active");
      renderGrid(b.dataset.cat);
    });
  });

  /* Clicar na foto, no nome ou em "Adicionar" abre a janela do produto */
  grid.addEventListener("click", function (e) {
    var card = e.target.closest(".card");
    if (!card) return;
    if (e.target.closest(".add") || e.target.closest(".card-img") || e.target.closest(".card-name")) {
      openProduct(card.dataset.id);
    }
  });
}

/* ---- Newsletter (só existe em vinho.html) ---- */
var news = document.getElementById("news-form");
if (news) {
  news.addEventListener("submit", function (e) {
    e.preventDefault();
    news.style.display = "none";
    document.getElementById("news-ok").style.display = "block";
  });
}

/* ---- Cabeçalho sobre o hero: transparente e claro, até sair da imagem ---- */
var hero = document.querySelector(".hero");
var cabecalho = document.querySelector("header");
if (hero && cabecalho) {
  // A altura do cabeçalho muda quando as fontes carregam, por isso medimo-la
  // em vez de a fixar: o hero usa-a para subir para debaixo dele.
  var medeHeader = function () {
    document.documentElement.style.setProperty("--header-h", cabecalho.offsetHeight + "px");
  };
  var sincronizaHeader = function () {
    var limite = hero.offsetHeight - cabecalho.offsetHeight;
    document.body.classList.toggle("hero-top", window.scrollY < limite);
  };
  medeHeader();
  sincronizaHeader();
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { medeHeader(); sincronizaHeader(); });
  }
  window.addEventListener("scroll", sincronizaHeader, { passive: true });
  window.addEventListener("resize", function () { medeHeader(); sincronizaHeader(); });
}

/* ---- Reveal on scroll ---- */
var io = new IntersectionObserver(function (es) {
  es.forEach(function (x) {
    if (x.isIntersecting) { x.target.classList.add("on"); io.unobserve(x.target); }
  });
}, { threshold: .12 });
document.querySelectorAll(".reveal").forEach(function (el) { io.observe(el); });

renderCart();


/* ---- Verificação de idade (18+): pergunta uma vez por browser ---- */
(function () {
  try { if (localStorage.getItem("nose-idade") === "ok") return; } catch (e) {}
  var d = document.createElement("div");
  d.className = "idade"; d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true"); d.setAttribute("aria-labelledby", "idade-t");
  d.innerHTML = '<div class="idade-box"><p class="logo">NO SÉ<span class="bang">!</span></p>' +
    '<h2 class="idade-t" id="idade-t">Tens 18 anos ou mais?</h2>' +
    '<p class="idade-s">Para entrar no No Sé! tens de ter idade legal para beber álcool no teu país.</p>' +
    '<div class="idade-btns"><button class="btn btn-solid" type="button" data-idade="sim">Sim, tenho</button>' +
    '<button class="btn btn-ghost" type="button" data-idade="nao">Não</button></div>' +
    '<p class="idade-nao" hidden>Ainda não. Volta quando puderes brindar connosco.</p></div>';
  document.body.appendChild(d);
  document.body.classList.add("idade-on");
  d.querySelector('[data-idade="sim"]').addEventListener("click", function () {
    try { localStorage.setItem("nose-idade", "ok"); } catch (e) {}
    d.remove(); document.body.classList.remove("idade-on");
  });
  d.querySelector('[data-idade="nao"]').addEventListener("click", function () {
    d.querySelector(".idade-btns").hidden = true;
    d.querySelector(".idade-nao").hidden = false;
  });
})();
