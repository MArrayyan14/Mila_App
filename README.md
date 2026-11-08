# Mila? – Campus Lost and Found Web Application

**Mila?** is a campus-focused Lost and Found web application designed to make reporting, finding, and recovering lost belongings easier within a university.

Currently, lost and found information is often scattered across WhatsApp groups, class chats, social media, and word of mouth. Important posts can easily get buried, making it difficult to locate items or verify ownership.

Mila? aims to solve this by providing a centralized platform where students and staff can report lost or found items, search listings, submit ownership claims, and coordinate the recovery process.

## Features

### 1. User Authentication and Account Management
- Register using a university email address.
- Secure login and logout using session-based authentication.
- Password hashing and password reset functionality.
- Manage profile information, including contact details and profile picture.
- View personal listings and submitted claims.

### 2. Lost and Found Listings
- Create listings for lost and found items.
- Add titles, descriptions, categories, locations, dates, and images.
- Edit or delete listings created by the user.
- Track listing statuses throughout the recovery process.

### 3. Search and Filtering
- Search listings by title and description.
- Filter by item type, category, location, date range, and status.
- Sort listings by most recent, oldest, or alphabetical order.
- Browse listings through paginated results.

### 4. Claims and Recovery Workflow
- Submit claims for found items.
- Provide proof of ownership and optional supporting images.
- Allow listing owners to review, accept, or reject claims.
- Reveal relevant contact details after a claim is accepted.
- Mark items as recovered after the physical handover.

### 5. Administrator Panel
- View platform activity through an administrative dashboard.
- Monitor listing and claim activity.
- Add, rename, and retire item categories and campus locations.
- Manage the available categories and locations used when creating listings.

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React, HTML, CSS, JavaScript |
| Backend | Node.js, Express.js |
| Database | PostgreSQL |
| Authentication | Express Session, bcrypt |
| Image Hosting | Cloudinary |
| API Architecture | REST API |

## Database Structure

The application uses a relational PostgreSQL database.

The planned database consists of five main entities:

- **Users:** Stores account and profile information.
- **Listings:** Stores lost and found item reports.
- **Claims:** Stores ownership claims submitted by users.
- **Categories:** Stores available item categories.
- **Locations:** Stores predefined campus locations.

Foreign key relationships connect users, listings, claims, categories, and locations.

## API

The backend will expose a versioned REST API under:

```text
/api/v1
```

The API will handle authentication, user accounts, listings, search and filtering, claims, recovery, and administrative operations.

## Project Structure

The project follows a frontend-backend architecture:

```text
Mila/
│
├── frontend/       # React application
│
├── backend/        # Node.js and Express API
│
├── database/      # Database-related files
│
└── README.md
```

*The directory structure will be updated to reflect the actual implementation.*

## Development Approach

The project is being developed as part of the Software Engineering course at the Institute of Business Administration (IBA), Karachi.

The team follows an iterative development approach, with project planning, requirements documentation, database design, API design, and implementation organized around development milestones and sprints.

## Team

**Team Chai Code**
Ameer Abdullah 30535
Raahim Siddiqui 30542
Usman Iftikhar 29126
Arrayyan Asad 30557

*This repository contains the development of Mila?, a university-focused Lost and Found platform. Features and implementation details are subject to the project's defined scope and development progress.*
