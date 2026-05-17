const API_URL = "";
const CART_KEY = "distribuidora-luna-cart";

const productsGrid = document.querySelector("#products-grid");
const categoryFilter = document.querySelector("#category-filter");
const resultSummary = document.querySelector("#result-summary");
const cartPanel = document.querySelector("#cart-panel");
const cartItems = document.querySelector("#cart-items");
const cartTotal = document.querySelector("#cart-total");
const cartCount = document.querySelector("#cart-count");
const checkoutForm = document.querySelector("#checkout-form");
const checkoutMessage = document.querySelector("#checkout-message");

let products = [];
let cart = loadCart();

const moneyFormatter = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  maximumFractionDigits: 0
});

function loadCart() {
  const savedCart = localStorage.getItem(CART_KEY);
  return savedCart ? JSON.parse(savedCart) : [];
}

function saveCart() {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
}

function formatMoney(value) {
  return moneyFormatter.format(value);
}

async function fetchProducts(category = "") {
  const searchParams = category ? `?category=${encodeURIComponent(category)}` : "";
  const response = await fetch(`${API_URL}/api/products${searchParams}`);

  if (!response.ok) {
    throw new Error("No se pudieron cargar los productos.");
  }

  products = await response.json();
  renderProducts();
}

async function fetchCategories() {
  const response = await fetch(`${API_URL}/api/categories`);
  const categories = await response.json();

  categories.forEach(category => {
    const option = document.createElement("option");
    option.value = category;
    option.textContent = category;
    categoryFilter.appendChild(option);
  });
}

function renderProducts() {
  productsGrid.innerHTML = "";
  resultSummary.textContent = `${products.length} producto${products.length === 1 ? "" : "s"} encontrado${products.length === 1 ? "" : "s"}`;

  if (products.length === 0) {
    productsGrid.innerHTML = '<p class="empty-state">No hay productos para esta categoria.</p>';
    return;
  }

  products.forEach(product => {
    const article = document.createElement("article");
    article.className = "product-card";
    article.innerHTML = `
      <img src="${product.image}" alt="${product.name}">
      <div class="product-content">
        <div class="product-meta">
          <span class="tag">${product.category}</span>
          <span class="price">${formatMoney(product.price)}</span>
        </div>
        <h3>${product.name}</h3>
        <p>${product.description}</p>
        <button class="add-button" type="button" data-product-id="${product.id}">Agregar al carrito</button>
      </div>
    `;

    productsGrid.appendChild(article);
  });
}

function addToCart(productId) {
  const product = products.find(currentProduct => currentProduct.id === Number(productId));
  const existingItem = cart.find(item => item.id === product.id);

  if (existingItem) {
    existingItem.quantity += 1;
  } else {
    cart.push({
      id: product.id,
      name: product.name,
      price: product.price,
      quantity: 1
    });
  }

  saveCart();
  renderCart();
  openCart();
}

function updateQuantity(productId, quantityChange) {
  const item = cart.find(currentItem => currentItem.id === Number(productId));

  if (!item) {
    return;
  }

  item.quantity += quantityChange;

  if (item.quantity <= 0) {
    cart = cart.filter(currentItem => currentItem.id !== Number(productId));
  }

  saveCart();
  renderCart();
}

function removeFromCart(productId) {
  cart = cart.filter(item => item.id !== Number(productId));
  saveCart();
  renderCart();
}

function getCartTotal() {
  return cart.reduce((total, item) => total + item.price * item.quantity, 0);
}

function renderCart() {
  cartItems.innerHTML = "";
  cartCount.textContent = cart.reduce((total, item) => total + item.quantity, 0);
  cartTotal.textContent = formatMoney(getCartTotal());

  if (cart.length === 0) {
    cartItems.innerHTML = '<p class="empty-state">Todavia no agregaste productos.</p>';
    return;
  }

  cart.forEach(item => {
    const element = document.createElement("div");
    element.className = "cart-item";
    element.innerHTML = `
      <div>
        <strong>${item.name}</strong>
        <span>${formatMoney(item.price)} x ${item.quantity}</span>
      </div>
      <div class="quantity-controls">
        <button type="button" data-decrease="${item.id}" aria-label="Restar unidad">-</button>
        <span>${item.quantity}</span>
        <button type="button" data-increase="${item.id}" aria-label="Sumar unidad">+</button>
      </div>
      <button class="remove-button" type="button" data-remove="${item.id}">Quitar</button>
    `;

    cartItems.appendChild(element);
  });
}

function openCart() {
  cartPanel.classList.add("is-open");
  cartPanel.setAttribute("aria-hidden", "false");
}

function closeCart() {
  cartPanel.classList.remove("is-open");
  cartPanel.setAttribute("aria-hidden", "true");
}

async function checkout(event) {
  event.preventDefault();
  checkoutMessage.textContent = "";

  if (cart.length === 0) {
      checkoutMessage.textContent = "Agrega productos antes de generar la compra.";
    return;
  }

  const formData = new FormData(checkoutForm);
  const payload = {
    customer: {
      name: formData.get("name"),
      email: formData.get("email"),
      phone: formData.get("phone")
    },
    items: cart.map(item => ({
      id: item.id,
      quantity: item.quantity
    }))
  };

  const response = await fetch(`${API_URL}/api/orders`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });

  const result = await response.json();

  if (!response.ok) {
    checkoutMessage.textContent = result.message || "No se pudo generar la orden.";
    return;
  }

  cart = [];
  saveCart();
  renderCart();
  checkoutForm.reset();
  checkoutMessage.textContent = `Orden ${result.id} generada correctamente.`;
}

productsGrid.addEventListener("click", event => {
  const button = event.target.closest("[data-product-id]");

  if (button) {
    addToCart(button.dataset.productId);
  }
});

cartItems.addEventListener("click", event => {
  const increaseButton = event.target.closest("[data-increase]");
  const decreaseButton = event.target.closest("[data-decrease]");
  const removeButton = event.target.closest("[data-remove]");

  if (increaseButton) {
    updateQuantity(increaseButton.dataset.increase, 1);
  }

  if (decreaseButton) {
    updateQuantity(decreaseButton.dataset.decrease, -1);
  }

  if (removeButton) {
    removeFromCart(removeButton.dataset.remove);
  }
});

categoryFilter.addEventListener("change", event => {
  fetchProducts(event.target.value);
});

document.querySelector("[data-open-cart]").addEventListener("click", openCart);
document.querySelector("[data-close-cart]").addEventListener("click", closeCart);
checkoutForm.addEventListener("submit", checkout);

fetchCategories();
fetchProducts();
renderCart();
