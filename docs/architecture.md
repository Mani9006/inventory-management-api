# Inventory Management API - Architecture Documentation

## Overview

The Inventory Management API is a RESTful service built with Node.js and Express that provides comprehensive inventory tracking, stock management, and reporting capabilities. The architecture follows a layered pattern with clear separation of concerns.

## System Architecture

```
+------------------------------------------------------------------+
|                         CLIENT APPLICATION                        |
|                    (Web, Mobile, CLI, etc.)                       |
+----------------------------+-------------------------------------+
                             |
                    HTTP/HTTPS
                             |
+----------------------------v-------------------------------------+
|                      EXPRESS SERVER                              |
|  +------------------+  +------------------+  +----------------+  |
|  |  Helmet (secure) |  |  CORS            |  |  Rate Limit    |  |
|  +------------------+  +------------------+  +----------------+  |
|  +------------------+  +------------------+  +----------------+  |
|  |  Body Parser     |  |  Auth Middleware |  |  Validation    |  |
|  +------------------+  +------------------+  +----------------+  |
+----------------------------+-------------------------------------+
                             |
+----------------------------v-------------------------------------+
|                        ROUTER LAYER                              |
|  /api/v1/products   /api/v1/categories  /api/v1/suppliers      |
|  /api/v1/movements  /api/v1/auth        /api/v1/dashboard      |
+----------------------------+-------------------------------------+
                             |
+----------------------------v-------------------------------------+
|                      CONTROLLER LAYER                            |
|  ProductController    CategoryController    SupplierController  |
|  MovementController                                                    |
+----------------------------+-------------------------------------+
                             |
+----------------------------v-------------------------------------+
|                        MODEL LAYER                               |
|  Product              Category             Supplier              |
|  Movement                                                        |
+----------------------------+-------------------------------------+
                             |
+----------------------------v-------------------------------------+
|                      DATA STORAGE                                |
|                     (JSON Files)                                 |
|  products.json   categories.json   suppliers.json               |
|  movements.json                                                  |
+------------------------------------------------------------------+
```

## Directory Structure

```
src/
  server.js            - Application entry point, Express configuration
  config/
    index.js           - Centralized configuration management
  middleware/
    auth.js            - JWT authentication and role-based access
    validation.js      - Joi input validation schemas
    rateLimiter.js     - Rate limiting middleware
    errorHandler.js    - Global error handling
  routes/
    products.js        - Product route definitions
    categories.js      - Category route definitions
    suppliers.js       - Supplier route definitions
    movements.js       - Movement route definitions
  controllers/
    productController.js    - Product business logic
    categoryController.js   - Category business logic
    supplierController.js   - Supplier business logic
    movementController.js   - Movement business logic
  models/
    Product.js         - Product data model with persistence
    Category.js        - Category data model
    Supplier.js        - Supplier data model
    Movement.js        - Movement data model
  utils/
    csvHandler.js      - CSV/JSON import and export
    paginator.js       - Pagination, sorting, filtering utilities
    logger.js          - Winston logging configuration
  swagger.json         - OpenAPI documentation
tests/
  test_products.js   - Product endpoint tests
  test_categories.js - Category endpoint tests
  test_validation.js - Input validation tests
  test_auth.js       - Authentication flow tests
data/
  .gitkeep            - Data directory placeholder
```

## Design Patterns

### 1. Layered Architecture
The application uses a classic 3-layer architecture:
- **Presentation Layer**: Routes and middleware
- **Business Logic Layer**: Controllers
- **Data Access Layer**: Models with JSON file persistence

### 2. Middleware Pattern
Express middleware functions handle cross-cutting concerns:
- Authentication (JWT verification)
- Input validation (Joi schemas)
- Rate limiting (express-rate-limit)
- Error handling (centralized)
- Request logging

### 3. Repository Pattern
Models encapsulate data access logic:
- In-memory caching for performance
- JSON file persistence for durability
- Standard CRUD interface across all models

### 4. Factory Pattern
The validation module uses a factory pattern to create validation middleware based on Joi schemas.

## Data Flow

### Create Product Flow
```
Client Request
  -> Rate Limiter
  -> Authentication (verify JWT)
  -> Authorization (check role)
  -> Validation (Joi schema)
  -> Route Handler
  -> ProductController.create()
  -> Product.create() (model)
  -> Save to JSON file
  -> Response with created product
```

### Stock Movement Flow
```
Client Request (POST /movements)
  -> Rate Limiter
  -> Authentication + Authorization
  -> Validation
  -> MovementController.createMovement()
  -> Find product -> Calculate new quantity
  -> Product.updateQuantity() 
  -> Movement.create() (record history)
  -> Save both product and movement
  -> Response with movement details
```

## Authentication Flow

```
Client Login
  -> POST /api/v1/auth/login
  -> Validate credentials
  -> Generate JWT token
  -> Return token + user info

Authenticated Request
  -> Extract Bearer token from header
  -> Verify JWT signature
  -> Attach user to request
  -> Check role authorization
  -> Proceed to route handler
```

## Role-Based Access Control

| Role     | Products | Categories | Suppliers | Movements | Delete |
|----------|----------|------------|-----------|-----------|--------|
| admin    | CRUD     | CRUD       | CRUD      | CRUD      | Yes    |
| manager  | CRU      | CRU        | CRU       | CRU       | No     |
| viewer   | Read     | Read       | Read      | Read      | No     |

## Data Persistence Strategy

The API uses JSON file storage with the following characteristics:

- **In-Memory Cache**: All data is loaded into memory on first access
- **Lazy Loading**: Data files are loaded only when needed
- **Write-Through**: Every modification writes to disk immediately
- **JSON Format**: Human-readable, easy to inspect and backup
- **File Structure**: One file per entity type in the `data/` directory

### Performance Considerations
- In-memory cache provides fast reads
- Write-through ensures data durability
- Suitable for small to medium datasets (< 100,000 records)
- For production at scale, migrate to a database (MongoDB, PostgreSQL)

## Error Handling Strategy

Errors are handled through a centralized middleware that:

1. **Categorizes errors** by type (validation, authentication, not found, etc.)
2. **Logs errors** with context (path, method, user, stack trace)
3. **Returns structured responses** with error codes and messages
4. **Hides sensitive info** in production (no stack traces)

### Error Response Format
```json
{
  "success": false,
  "error": {
    "code": "NOT_FOUND",
    "message": "Product not found with identifier: prod_xxx"
  },
  "meta": {
    "timestamp": "2024-01-15T10:30:00.000Z"
  }
}
```

## Rate Limiting Strategy

| Endpoint Type   | Window  | Max Requests | Purpose                    |
|-----------------|---------|-------------|---------------------------|
| Default (all)   | 15 min  | 100         | General API protection    |
| Auth            | 15 min  | 10          | Prevent brute force       |
| Bulk ops        | 1 hour  | 30          | Limit resource-intensive  |
| Read-heavy      | 1 min   | 120         | Allow high read traffic   |

## API Versioning

The API uses URL-based versioning:
- Current version: `/api/v1/`
- Future versions: `/api/v2/` (new features), `/api/v1/` (stable)

Versioning is configured in `config/index.js` and applied via the router in `server.js`.

## Security Measures

1. **Helmet**: Sets secure HTTP headers
2. **CORS**: Configurable cross-origin policies
3. **JWT**: Stateless authentication with configurable expiration
4. **Rate Limiting**: Prevents abuse and DDoS
5. **Input Validation**: Strict schema validation on all inputs
6. **Role-Based Access**: Granular permission control
7. **Error Masking**: No sensitive info in production errors

## Monitoring & Logging

- **Winston Logger**: Structured logging with multiple transports
- **Log Levels**: debug (dev), info (prod), error (always)
- **Log Files**: `logs/app.log`, `logs/error.log`, `logs/exceptions.log`
- **Request Logging**: Method, path, query, IP for every request
- **Error Logging**: Full context including stack traces

## Future Scalability

To scale this application, consider:

1. **Database Migration**: Replace JSON files with PostgreSQL or MongoDB
2. **Caching Layer**: Add Redis for frequently accessed data
3. **Queue System**: Use RabbitMQ/Redis for bulk operations
4. **Microservices**: Split into Product, Inventory, and Reporting services
5. **Containerization**: Docker containers with docker-compose
6. **Cloud Deployment**: AWS/GCP/Azure with auto-scaling
7. **API Gateway**: For rate limiting, authentication, and routing
