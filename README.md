
# Full-Stack CRM & ERP

A full-stack CRM and ERP platform designed for managing sales, invoices, inventory, purchases, customers, suppliers, finance, HR operations, loans, rewards, reporting, and role-based business operations.

## Overview

This project provides a centralized business management platform combining CRM and ERP functionality in a single system.

The repository contains separated frontend and backend source packages while the application architecture supports a Node.js/Express API, MongoDB persistence, authentication, role-based authorization, and a responsive web interface.

## Core Modules

- Dashboard & Business Overview
- Customer Management
- Sales & Invoice Management
- Supplier Management
- Purchase Management
- Inventory & Stock Management
- Sales Returns
- Expense Management
- Bank Management
- Mobile Banking
- Loan Management
- HR & Employee Management
- Mistri / Technician Management
- Reward Token Management
- Reports & Analytics
- User Management
- Role & Permission Management
- Business Settings

## Technology Stack

### Frontend

- HTML5
- CSS3
- JavaScript
- Responsive Web UI
- Same-origin REST API integration

### Backend

- Node.js
- Express.js
- MongoDB
- Mongoose
- JWT Authentication
- bcrypt
- REST APIs
- Multer
- CORS

### Development & Deployment

- Git & GitHub
- Docker
- npm
- Environment-based configuration

## Repository Structure

```text
fullstack-crm-erp/
├── MS_Liton_CRM_Frontend/
│   └── frontend/
│       ├── assets/
│       ├── css/
│       ├── js/
│       └── *.html
│
├── MS_Liton_CRM_Backend/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── scripts/
│   ├── utils/
│   ├── index.js
│   ├── package.json
│   └── .env.example
│
├── docs/
│   └── screenshots/
│
├── .gitignore
└── README.md
```

## Application Architecture

The backend is built with Express.js and exposes REST API endpoints under `/api`.

MongoDB is used as the primary database through Mongoose.

Authentication and authorization are handled using JWT, password hashing, user roles, and granular permissions.

The production architecture can serve the frontend and backend from the same Node.js application, allowing the browser to communicate with relative `/api` endpoints.

## Local Setup

Clone the repository:

```bash
git clone https://github.com/shakhawwat/fullstack-crm-erp.git
cd fullstack-crm-erp
```

Copy the frontend into the backend application's frontend directory:

```bash
cp -r MS_Liton_CRM_Frontend/frontend MS_Liton_CRM_Backend/frontend
```

Enter the backend directory:

```bash
cd MS_Liton_CRM_Backend
```

Install dependencies:

```bash
npm install
```

Create the environment file:

```bash
cp .env.example .env
```

Configure your MongoDB connection, JWT secret, and administrator credentials in `.env`.

Start the application:

```bash
npm start
```

Open:

```text
http://localhost:5000
```

## Security

Production secrets are intentionally excluded from this repository.

Never commit:

- MongoDB credentials
- JWT secrets
- Production `.env` files
- Administrator passwords
- API keys
- Private certificates or keys

Use `.env.example` only as a configuration template.

## Portfolio Screenshots

Application screenshots are maintained under:

```text
docs/screenshots/
```

Screenshots should use demonstration data and must not expose private customer, financial, authentication, or production information.

## Author

**Md. Shakhawat Hossain**

Applied AI & Software Engineer

GitHub: [@shakhawwat](https://github.com/shakhawwat)
