# Simple Blog App (Blogging Platform)

A fully functional, responsive, and minimalist blogging platform built using Node.js, Express.js, MongoDB, and EJS. The project incorporates Model-View-Controller (MVC) architecture, JSON Web Tokens (JWT) & session-based authentication, and an Admin Portal for managing users and articles.

---

## 🛠️ Technology Stack

- **Backend**: Node.js & Express.js
- **Database**: MongoDB (via Mongoose ODM)
- **View Engine**: EJS (with Bootstrap 5 layout styling)
- **Authentication**: JWT (JSON Web Tokens) & `express-session` cookies
- **Command Line Parsing**: `yargs` CLI argument integration

---

## 📂 Project Structure

```
server/
├── config/             # Database connection setup
├── controllers/        # Business logic controllers (User, Post, Comment, Admin)
├── middleware/         # Authentication & role-based validation middleware
├── models/             # Mongoose schemas (User, Post, Comment)
├── public/             # Static frontend assets (CSS layout, Auth, Dashboard scripts)
├── routes/             # Router mappings (Page views, User, Post, Admin REST endpoints)
├── views/              # EJS dynamic page templates & layouts
├── app.js              # Server entry point
├── package.json        # Dependencies list
└── seedSuperAdmin.js   # Admin user seeding script
```

---

## 🚀 Getting Started

### Prerequisites

Make sure you have Node.js and MongoDB installed locally and running.

### 1. Install Dependencies

Navigate into the server directory and run:

```bash
cd server
npm install
```

### 2. Configure Environment Variables

Create a `.env` file in the root of the `server/` directory:

```env
PORT=3000
MONGO_URI=mongodb://localhost:27017/blogapp
JWT_SECRET=your_super_secret_key_change_this_in_production
JWT_EXPIRE=7d
```

### 3. Seed Default Admin User

Run the seeding script to create a default administrator account:

```bash
npm run seed:super-admin
```

This creates an account with the following credentials:
- **Email**: `admin@example.com`
- **Password**: `adminpassword123`

---

## 🏁 How to Run

### Run Local Dev Server
```bash
npm run dev
```

### CLI Command Options (via yargs)

The application supports command line arguments parsed via `yargs`:

- **Configure custom port**: Use `--port` or `-p` flag:
  ```bash
  node app.js --port 4000
  ```
- **Auto-seed admin user on start**: Use `--seed` or `-s` flag:
  ```bash
  node app.js --seed
  ```

---

## 🔗 Endpoint Map

### Root Page Rendering Routes
- `GET /` - Public home feed featuring server-side pagination.
- `GET /posts/:id` - Single post viewer with nested discussion comments.
- `GET /dashboard` - Secure user dashboard workspace.
- `GET /logout` - Secure session clear and redirect.

### User Authentication Routes
- `POST /register` - Register a new user (`username`, `password`).
- `POST /login` - Login (`username`, `password`).
- `POST /logout` - Revoke authentication.

### Blog Management Routes
- `GET /posts` - View all blog posts.
- `GET /posts/:id` - View single blog post.
- `POST /posts` - Create post (`title`, `content`).
- `PUT /posts/:id` - Edit post (`title`, `content`).
- `DELETE /posts/:id` - Delete post.

### Comment Management Routes
- `POST /posts/:id/comments` - Post comment on article (`content`).
- `GET /posts/:id/comments` - Fetch all comments on article.

### Admin Portal Routes
- `POST /admin/login` - Admin login (`username`, `password`).
- `GET /admin/users` - View all user directories.
- `PUT /admin/users/:id` - Modify user role details.
- `DELETE /admin/users/:id` - Delete user account.
- `GET /admin/posts` - View all articles.
- `PUT /admin/posts/:id` - Edit any article title or status.
- `DELETE /admin/posts/:id` - Delete any article.
