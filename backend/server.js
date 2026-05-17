const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 3000;
const ROOT_DIR = path.join(__dirname, "..");
const FRONTEND_DIR = path.join(ROOT_DIR, "frontend");
const PRODUCTS_FILE = path.join(__dirname, "data", "products.json");
const ORDERS_FILE = path.join(__dirname, "data", "orders.json");

const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml"
};

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function writeJson(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
}

function sendJson(response, statusCode, data) {
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
  });
  response.end(JSON.stringify(data));
}

function parseBody(request) {
  return new Promise((resolve, reject) => {
    let body = "";

    request.on("data", chunk => {
      body += chunk.toString();
    });

    request.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (error) {
        reject(error);
      }
    });
  });
}

function getProducts(queryParams) {
  const products = readJson(PRODUCTS_FILE);
  const category = queryParams.get("category");
  const type = queryParams.get("type");

  return products.filter(product => {
    const matchesCategory = !category || product.category === category;
    const matchesType = !type || product.type === type;
    return matchesCategory && matchesType;
  });
}

function createOrder(payload) {
  const products = readJson(PRODUCTS_FILE);
  const orders = readJson(ORDERS_FILE);
  const items = Array.isArray(payload.items) ? payload.items : [];
  const customer = payload.customer || {};

  if (!customer.name || !customer.email) {
    return { error: "El nombre y el email del comprador son obligatorios." };
  }

  if (items.length === 0) {
    return { error: "El carrito esta vacio." };
  }

  const orderItems = items.map(item => {
    const product = products.find(currentProduct => currentProduct.id === Number(item.id));

    if (!product) {
      throw new Error(`Producto inexistente: ${item.id}`);
    }

    const quantity = Math.max(1, Number(item.quantity) || 1);

    if (quantity > product.stock) {
      throw new Error(`No hay stock suficiente de ${product.name}.`);
    }

    return {
      id: product.id,
      name: product.name,
      category: product.category,
      quantity,
      unitPrice: product.price,
      subtotal: product.price * quantity
    };
  });

  const total = orderItems.reduce((sum, item) => sum + item.subtotal, 0);
  const order = {
    id: `ORD-${Date.now()}`,
    date: new Date().toISOString(),
    customer: {
      name: customer.name,
      email: customer.email,
      phone: customer.phone || ""
    },
    items: orderItems,
    total
  };

  orders.push(order);
  writeJson(ORDERS_FILE, orders);

  return { order };
}

function serveStaticFile(request, response) {
  const requestPath = decodeURIComponent(new URL(request.url, `http://${request.headers.host}`).pathname);
  const safePath = requestPath === "/" ? "/index.html" : requestPath;
  const filePath = path.normalize(path.join(FRONTEND_DIR, safePath));

  if (!filePath.startsWith(FRONTEND_DIR)) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }

  fs.readFile(filePath, (error, content) => {
    if (error) {
      response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Archivo no encontrado");
      return;
    }

    const extension = path.extname(filePath);
    response.writeHead(200, { "Content-Type": contentTypes[extension] || "application/octet-stream" });
    response.end(content);
  });
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host}`);

  if (request.method === "OPTIONS") {
    sendJson(response, 204, {});
    return;
  }

  try {
    if (request.method === "GET" && url.pathname === "/api/products") {
      sendJson(response, 200, getProducts(url.searchParams));
      return;
    }

    if (request.method === "GET" && url.pathname === "/api/categories") {
      const products = readJson(PRODUCTS_FILE);
      const categories = [...new Set(products.map(product => product.category))];
      sendJson(response, 200, categories);
      return;
    }

    if (request.method === "POST" && url.pathname === "/api/orders") {
      const payload = await parseBody(request);
      const result = createOrder(payload);

      if (result.error) {
        sendJson(response, 400, { message: result.error });
        return;
      }

      sendJson(response, 201, result.order);
      return;
    }

    if (url.pathname.startsWith("/api/")) {
      sendJson(response, 404, { message: "Ruta de API no encontrada." });
      return;
    }

    serveStaticFile(request, response);
  } catch (error) {
    sendJson(response, 500, { message: error.message || "Error interno del servidor." });
  }
});

server.listen(PORT, () => {
  console.log(`Servidor iniciado en http://localhost:${PORT}`);
});
