# Distribuidora Luna - TP App Web

Tercera entrega de App Web basada en una distribuidora de alimentos. La aplicacion esta organizada como monorepo con:

- `backend/`: servidor HTTP con API REST.
- `frontend/`: interfaz web que consume la API.

## Funcionalidades

- Listado de todos los productos alimenticios a la venta.
- Filtro de productos por categoria.
- Carrito de compras guardado en `localStorage`.
- Compra conectada con el back-end para generar una orden de pedido.

## Como ejecutar

```bash
npm start
```

Despues abrir:

```text
http://localhost:3000
```

## Endpoints principales

- `GET /api/products`: lista todos los productos.
- `GET /api/products?category=almacen`: filtra por categoria.
- `GET /api/categories`: lista categorias disponibles.
- `POST /api/orders`: crea una orden de compra.

Las ordenes se guardan en `backend/data/orders.json`.
